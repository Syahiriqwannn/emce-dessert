-- =====================================================================
-- MIGRATION 006 - order date rules + customer order tracking
-- Run ONCE after 005 (SQL Editor > New query > Run).
-- Safe: does NOT delete existing data. Can be run again without harm.
--
-- 1) Settings for order dates (edit in Admin > Settings > Order dates)
-- 2) create_order() refuses dates that break those rules
-- 3) full_order_dates(): which days have reached the daily limit (no order details)
-- 4) order_status(): a customer sees ONE order, only with its order no. + phone
-- =====================================================================

insert into public.settings (setting_key, setting_value) values
  ('order_lead_days', '1'),
  ('closed_weekdays', ''),
  ('closed_dates', ''),
  ('max_orders_per_day', '0')
on conflict (setting_key) do nothing;

create index if not exists idx_orders_wanted_date on public.orders (wanted_date);

drop function if exists public.create_order(text, text, text, date, text, text, text, jsonb, numeric, numeric, numeric, text, text);
create function public.create_order(
  p_customer    text,
  p_method      text,
  p_area        text,
  p_date        date,
  p_time        text,
  p_note        text,
  p_lang        text,
  p_items       jsonb,
  p_lat         numeric default null,
  p_lng         numeric default null,
  p_distance_km numeric default null,
  p_phone       text    default null,
  p_address     text    default null
) returns bigint
language plpgsql security definer set search_path = public as $$
declare
  v_order     bigint;
  v_item      jsonb;
  v_qty       integer;
  v_pid       bigint;
  v_vid       bigint;
  v_pname     text;
  v_pprice    numeric;
  v_active    boolean;
  v_vname     text;
  v_vprice    numeric;
  v_anames    text;
  v_asum      numeric;
  v_unit      numeric;
  v_total     numeric := 0;
  v_on_req    boolean := false;
  v_count     integer := 0;
  v_slat      numeric;
  v_slng      numeric;
  v_straight  numeric;
  v_dist      numeric := null;
  v_fee       numeric := 0;
  v_today     date;
  v_lead      integer;
  v_max       integer;
  v_s         text;
begin
  if coalesce(btrim(p_customer), '') = '' or length(p_customer) > 60 then
    raise exception 'Invalid customer name';
  end if;
  if p_method not in ('pickup', 'delivery') then
    raise exception 'Invalid method';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array'
     or jsonb_array_length(p_items) = 0 or jsonb_array_length(p_items) > 50 then
    raise exception 'Invalid items';
  end if;


  -- Order date rules (Admin > Settings > Order dates). Same rules as src/lib/booking.ts.
  if p_date is null then
    raise exception 'BOOKING_DATE_REQUIRED';
  end if;
  v_today := (now() at time zone 'Asia/Kuala_Lumpur')::date;
  select setting_value into v_s from settings where setting_key = 'order_lead_days';
  v_lead := coalesce(least(nullif(left(regexp_replace(coalesce(v_s, ''), '\D', '', 'g'), 4), '')::int, 365), 0);
  if p_date < v_today + v_lead then
    raise exception 'BOOKING_TOO_EARLY';
  end if;
  v_s := null;
  select setting_value into v_s from settings where setting_key = 'closed_weekdays';
  if extract(dow from p_date)::int::text = any (regexp_split_to_array(btrim(coalesce(v_s, '')), '\s*,\s*')) then
    raise exception 'BOOKING_CLOSED';
  end if;
  v_s := null;
  select setting_value into v_s from settings where setting_key = 'closed_dates';
  if to_char(p_date, 'YYYY-MM-DD') = any (regexp_split_to_array(btrim(coalesce(v_s, '')), '\s*[,\n]\s*')) then
    raise exception 'BOOKING_CLOSED';
  end if;
  v_s := null;
  select setting_value into v_s from settings where setting_key = 'max_orders_per_day';
  v_max := coalesce(nullif(left(regexp_replace(coalesce(v_s, ''), '\D', '', 'g'), 4), '')::int, 0);
  if v_max > 0 then
    -- one order at a time per day, so two customers can't both take the last slot
    perform pg_advisory_xact_lock(hashtext('emce_order_day'), p_date - date '2000-01-01');
    if (select count(*) from orders where wanted_date = p_date and status <> 'cancelled') >= v_max then
      raise exception 'BOOKING_FULL';
    end if;
  end if;

  -- Distance + COD fee (delivery with a valid pin only)
  if p_method = 'delivery' and p_lat between -90 and 90 and p_lng between -180 and 180 then
    select coalesce((select nullif(btrim(setting_value), '')::numeric from settings where setting_key = 'store_lat'), 1.9),
           coalesce((select nullif(btrim(setting_value), '')::numeric from settings where setting_key = 'store_lng'), 102.96)
      into v_slat, v_slng;
    v_straight := 2 * 6371 * asin(least(1, sqrt(
      power(sin(radians(p_lat - v_slat) / 2), 2) +
      cos(radians(v_slat)) * cos(radians(p_lat)) * power(sin(radians(p_lng - v_slng) / 2), 2))));
    -- road distance is never shorter than straight-line, and rarely > 3x it
    v_dist := round(greatest(v_straight, least(coalesce(p_distance_km, v_straight), v_straight * 3)), 2);
    v_fee := case when v_dist <= 15 then 5 else 10 end;
  end if;

  insert into orders (customer_name, method, area, wanted_date, wanted_time, note, lang, lat, lng, distance_km, cod_fee, phone, address)
  values (btrim(p_customer), p_method, left(nullif(btrim(p_area), ''), 100), p_date,
          left(nullif(btrim(p_time), ''), 10), left(nullif(btrim(p_note), ''), 300), left(p_lang, 5),
          case when v_dist is not null then round(p_lat, 6) end,
          case when v_dist is not null then round(p_lng, 6) end,
          v_dist, v_fee,
          left(nullif(btrim(p_phone), ''), 20),
          case when p_method = 'delivery' then left(nullif(btrim(p_address), ''), 300) end)
  returning id into v_order;

  for v_item in select * from jsonb_array_elements(p_items) loop
    v_qty := least(greatest(coalesce((v_item ->> 'qty')::integer, 1), 1), 99);
    v_pid := (v_item ->> 'pid')::bigint;
    v_vid := coalesce((v_item ->> 'vid')::bigint, 0);

    select product_name, price, is_active into v_pname, v_pprice, v_active
    from products where id = v_pid;
    if not found or not v_active then continue; end if;

    v_vname := null; v_vprice := null;
    if v_vid <> 0 then
      select variation_name, variation_price into v_vname, v_vprice
      from product_variations where id = v_vid and product_id = v_pid;
      if not found then continue; end if;
    elsif exists (select 1 from product_variations where product_id = v_pid) then
      continue; -- a size must be chosen
    end if;

    select string_agg(addon_name, ', ' order by id), coalesce(sum(addon_price), 0)
      into v_anames, v_asum
    from product_addons
    where product_id = v_pid
      and id in (select x::bigint from jsonb_array_elements_text(coalesce(v_item -> 'addons', '[]'::jsonb)) as x);

    v_unit := coalesce(v_vprice, v_pprice);
    if v_unit is null then
      v_on_req := true;
    else
      v_unit := v_unit + v_asum;
      v_total := v_total + v_unit * v_qty;
    end if;

    insert into order_items (order_id, product_id, product_name, variation_name, addons, unit_price, qty)
    values (v_order, v_pid, v_pname, v_vname, v_anames, v_unit, v_qty);
    v_count := v_count + 1;
  end loop;

  if v_count = 0 then
    raise exception 'No orderable items'; -- rolls back the order row too
  end if;

  -- total = items only; cod_fee is stored separately
  update orders set total = v_total, has_price_on_request = v_on_req where id = v_order;
  return v_order;
end $$;
revoke all on function public.create_order(text, text, text, date, text, text, text, jsonb, numeric, numeric, numeric, text, text) from public;
grant execute on function public.create_order(text, text, text, date, text, text, text, jsonb, numeric, numeric, numeric, text, text) to anon, authenticated;

-- Days that already have max_orders_per_day orders (cancelled ones don't count).
-- Only dates are returned, never order details.
drop function if exists public.full_order_dates(date, date);
create function public.full_order_dates(p_from date, p_to date) returns setof date
language plpgsql stable security definer set search_path = public as $$
declare
  v_s   text;
  v_max integer;
begin
  select setting_value into v_s from settings where setting_key = 'max_orders_per_day';
  v_max := coalesce(nullif(left(regexp_replace(coalesce(v_s, ''), '\D', '', 'g'), 4), '')::int, 0);
  if v_max <= 0 or p_from is null or p_to is null then
    return;
  end if;
  return query
    select o.wanted_date from orders o
    where o.wanted_date between p_from and least(p_to, p_from + 180) and o.status <> 'cancelled'
    group by o.wanted_date
    having count(*) >= v_max;
end $$;
revoke all on function public.full_order_dates(date, date) from public;
grant execute on function public.full_order_dates(date, date) to anon, authenticated;

-- One order for the "Track my order" page. Needs the order no. AND the phone used
-- for it (digits, e.g. 60123456789), so nobody can browse other people's orders.
drop function if exists public.order_status(bigint, text);
create function public.order_status(p_id bigint, p_phone text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object(
    'id', o.id,
    'status', o.status,
    'created_at', o.created_at,
    'wanted_date', o.wanted_date,
    'method', o.method,
    'customer', split_part(btrim(o.customer_name), ' ', 1),
    'total', o.total,
    'cod_fee', o.cod_fee,
    'on_request', o.has_price_on_request,
    'items', coalesce((
      select jsonb_agg(jsonb_build_object(
        'name', i.product_name, 'variation', i.variation_name, 'addons', i.addons,
        'qty', i.qty, 'unit_price', i.unit_price) order by i.id)
      from order_items i where i.order_id = o.id), '[]'::jsonb))
  from orders o
  where o.id = p_id
    and o.phone is not null
    and length(regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')) >= 9
    and o.phone = regexp_replace(coalesce(p_phone, ''), '\D', '', 'g')
$$;
revoke all on function public.order_status(bigint, text) from public;
grant execute on function public.order_status(bigint, text) to anon, authenticated;

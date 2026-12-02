-- =====================================================================
-- MIGRATION 004 - customer map pin + automatic COD delivery fee
-- Run ONCE (SQL Editor > New query > Run), also after schema.sql on a fresh install.
-- Safe: does NOT delete existing data. Can be run again without harm.
--
-- COD fee: distance <= 15 km -> RM5, > 15 km -> RM10.
-- The distance is re-checked here against the store origin (settings
-- store_lat / store_lng), so the browser cannot lower the fee.
-- =====================================================================

alter table public.orders add column if not exists lat         numeric(9,6);
alter table public.orders add column if not exists lng         numeric(9,6);
alter table public.orders add column if not exists distance_km numeric(8,2);
alter table public.orders add column if not exists cod_fee     numeric(10,2) not null default 0;

-- Default store origin (edit in Admin > Settings)
insert into public.settings (setting_key, setting_value) values
  ('store_lat', '1.900000'),
  ('store_lng', '102.960000')
on conflict (setting_key) do nothing;

-- Replace create_order with a version that also takes the map pin.
drop function if exists public.create_order(text, text, text, date, text, text, text, jsonb);
drop function if exists public.create_order(text, text, text, date, text, text, text, jsonb, numeric, numeric, numeric);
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
  p_distance_km numeric default null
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

  insert into orders (customer_name, method, area, wanted_date, wanted_time, note, lang, lat, lng, distance_km, cod_fee)
  values (btrim(p_customer), p_method, left(nullif(btrim(p_area), ''), 100), p_date,
          left(nullif(btrim(p_time), ''), 10), left(nullif(btrim(p_note), ''), 300), left(p_lang, 5),
          case when v_dist is not null then round(p_lat, 6) end,
          case when v_dist is not null then round(p_lng, 6) end,
          v_dist, v_fee)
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
revoke all on function public.create_order(text, text, text, date, text, text, text, jsonb, numeric, numeric, numeric) from public;
grant execute on function public.create_order(text, text, text, date, text, text, text, jsonb, numeric, numeric, numeric) to anon, authenticated;

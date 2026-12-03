# EMCÈ DESSERT — Next.js + Supabase

Online menu and ordering site for EMCÈ DESSERT, with an admin panel.
Built with **Next.js 16** (App Router, TypeScript, React 19). Database, admin login and product photos run on
**Supabase**; the site deploys to **Vercel**. Customers order through WhatsApp: the order is saved first, then
WhatsApp opens with the message already written.

## Features

**Website (Malay / English)**
- Homepage, product catalogue (search, category filter, price sort), product pages with sizes, add-ons and
  photo gallery, About and Contact pages.
- Cart stored in the browser, with a sticky "In your cart" bar on product pages.
- Checkout: name, phone, pickup or delivery, full address, and a **map pin that follows the typed address**
  (OpenStreetMap). The **COD fee is automatic**: RM5 within 15 km of the shop, RM10 beyond.
- **Booking calendar**: closed days, holidays, fully booked days and too-soon days can't be picked.

**Admin (`/admin`)**
- Dashboard and sales report.
- **Orders**: search, filters, bulk status / delete, CSV export, and an order detail pop-up.
- **Products**: add / edit with a live preview, photo gallery, sizes and add-ons, duplicate,
  **drag-and-drop featured order**, and **bulk available / sold out**.
- **Settings**: business info, shop location on a map (with the 15 km zone), order date rules
  (days ahead, weekly rest days, closed-dates calendar, max orders per day) and **CSV data backup**.

## 1. Set up Supabase (one time)

1. Create a project at <https://supabase.com>.
2. **SQL Editor → New query** → paste all of [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   This creates the tables, Row Level Security policies, the public **`product-images`** storage bucket
   (3 MB, JPG/PNG/WEBP) and seed data. ⚠️ Re-running it resets products, categories and settings.
3. Then run every file in [`supabase/migrations/`](supabase/migrations) **in order** (see
   [Database updates](#database-updates-migrations)).
4. **Create an admin login**
   - **Authentication → Users → Add user → Create new user**: email + password, tick *Auto Confirm User*.
   - In the SQL Editor (with that email):
     ```sql
     insert into public.admins (user_id, email)
     select id, email from auth.users where email = 'you@example.com';
     ```
   Only users listed in `public.admins` can open `/admin` or change data (enforced by RLS, not just the UI).
   Each admin needs their own email (Gmail tip: `you+admin2@gmail.com` counts as a different email).
5. Recommended: **Authentication → Sign In / Providers → Email → turn off "Allow new users to sign up"**.
6. **Project Settings → API Keys**: copy the *Project URL* and the *publishable* (or legacy *anon*) key.

If the storage bucket was not created: Storage → New bucket → `product-images`, **Public** on, 3 MB limit,
MIME types `image/jpeg, image/png, image/webp`, then run only the `STORAGE` section of `schema.sql`.

## 2. Run locally

```bash
cp .env.example .env.local     # fill in the two Supabase values
npm install
npm run dev                    # http://localhost:3000
```

| Script | What it does |
|---|---|
| `npm run dev` | Development server with hot reload |
| `npm run build` / `npm start` | Production build / run it |
| `npm run lint` | ESLint (Next.js rules, including the React Compiler checks) |
| `npm run typecheck` | TypeScript check |

⚠️ Local development uses the **same Supabase database** as the live site, so test orders are real data.

## 3. Deploy to Vercel

1. Import the GitHub repo in Vercel (framework preset: Next.js).
2. Environment variables: `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`
   (or the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`). Optional: `NEXT_PUBLIC_SITE_URL` once you have your own domain.
3. Every push to `main` deploys automatically. The build doesn't need the database.

No service-role key is needed: every admin change runs as the logged-in admin, and RLS checks it.

**CI:** [`.github/workflows/ci.yml`](.github/workflows/ci.yml) runs lint, typecheck and build on every push
and pull request.

## Routes

| Public | |
|---|---|
| `/` | Home: hero, featured products, categories, about, contact |
| `/products`, `/products/[id]` | Catalogue and product details |
| `/about`, `/contact` | Business info from Settings (COD fee shown automatically) |
| `/cart` | Cart, order details, booking calendar, delivery map → WhatsApp |
| `/api/cart-data?ids=1,2` | Fresh prices / availability for the cart |
| `/api/orders` (POST) | Saves an order (prices, COD fee and date rules re-checked in the database) |

| Admin (guarded by `src/proxy.ts` + a server-side admin check on every page and action) | |
|---|---|
| `/admin/login`, `/admin/forgot-password`, `/admin/reset-password` | Sign in, password reset by email, change password |
| `/admin` | Dashboard |
| `/admin/sales` | Sales report |
| `/admin/orders` | Orders table + detail pop-up |
| `/admin/products`, `/admin/products/new`, `/admin/products/[id]/edit` | Products |
| `/admin/categories` | Categories (can't delete one that still has products) |
| `/admin/settings` | Settings + data backup |
| `/admin/export/{orders,order-items,products,settings}` | CSV backup downloads |

## Project layout

```
src/
  proxy.ts                       session refresh + /admin guard (Next.js 16 "proxy", formerly middleware)
  app/(site)/                    public website (own root layout + site.css)
  app/(admin)/                   admin panel (own root layout + admin.css)
    admin/actions.ts             all admin Server Actions
    admin/export/[kind]/route.ts CSV backup downloads
  app/api/                       cart-data, orders
  components/site, components/admin
  lib/
    booking.ts                   order date rules (shared by cart, API and admin)
    delivery.ts                  distance + COD fee rules
    cart.ts                      browser cart (localStorage) + useCart() hook
    i18n.ts                      Malay / English text
    supabase/                    Supabase clients (server, browser, public)
supabase/
  schema.sql                     full schema for a new project
  migrations/                    changes for an existing database (run in order)
```

## Good to know
- Pages are rendered fresh on every request (`dynamic = 'force-dynamic'`, Supabase fetches use `no-store`),
  and every admin change calls `revalidatePath('/', 'layout')`, so edits show up immediately.
- Prices, the COD fee and the order date rules are **always recalculated in the database** (`create_order`),
  so nothing sent from the browser can change them.
- Maps use **Leaflet** with OpenStreetMap tiles; address search uses OpenStreetMap Nominatim. No API keys needed.
- Product photos are stored in the `product-images` bucket; `products.image` holds the file name or a full URL.
- Put a `hero.jpg` in `public/` to change the homepage background.

## Database updates (migrations)

`supabase/schema.sql` is the base schema. For an existing database, run each new file in
`supabase/migrations/` once, in order, in the SQL Editor (they never delete data):

| File | Adds |
|---|---|
| `002_addons_soldout.sql` | Product add-ons, sold-out products shown publicly |
| `003_orders_gallery_sorting.sql` | Orders saved from the cart, product photo gallery, featured order, duplicate |
| `004_order_location_cod.sql` | Customer map pin + automatic COD delivery fee |
| `005_order_phone_address.sql` | Customer phone number + full delivery address on orders |
| `006_booking_rules_tracking.sql` | Order date rules (days ahead, closed days, daily limit) |
| `007_remove_order_tracking.sql` | Removes the old "Track order" lookup function (feature removed) |

Always run a new migration **before** pushing the code that needs it.

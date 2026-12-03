# EMCÈ DESSERT — Next.js + Supabase

Next.js 15 (App Router, TypeScript) version of the EMCÈ DESSERT PHP/MySQL site.
Database, admin login and product images all run on **Supabase**; the app deploys to **Vercel**.

## 1. Set up Supabase (one time)

1. Create a project at <https://supabase.com>.
2. **SQL Editor → New query** → paste all of [`supabase/schema.sql`](supabase/schema.sql) → **Run**.
   This creates the tables, Row Level Security policies, the `save_product` function,
   the public **`product-images`** storage bucket (3 MB, JPG/PNG/WEBP) and all seed data.
   ⚠️ Re-running it resets products/categories/settings to the seed data.
3. **Create your admin login**
   - **Authentication → Users → Add user → Create new user**: enter email + password, tick *Auto Confirm User*.
   - In the SQL Editor run (with your email):
     ```sql
     insert into public.admins (user_id, email)
     select id, email from auth.users where email = 'you@example.com';
     ```
   Only users listed in `public.admins` can open `/admin` or change data (enforced by RLS, not just the UI).
4. Recommended: **Authentication → Sign In / Providers → Email → turn off "Allow new users to sign up"**,
   so nobody can create accounts through the API (they still couldn't edit anything, but it keeps things tidy).
5. **Project Settings → API**: copy the *Project URL* and *anon public* key.

### If the bucket was not created by the SQL
Storage → New bucket → name `product-images`, **Public bucket** on, file size limit 3 MB,
allowed MIME types `image/jpeg, image/png, image/webp`. Then run only the
`STORAGE` section of `schema.sql` to add the policies.

## 2. Run locally

```bash
cp .env.example .env.local     # then fill in the two values
npm install
npm run dev                    # http://localhost:3000
npm run lint                   # ESLint (also runs on GitHub for every push, with typecheck + build)
```

## 3. Deploy to Vercel

1. Push this `emce-nextjs` folder to a Git repo (or set it as the **Root Directory** in Vercel).
2. Import it in Vercel. Framework preset: Next.js (auto-detected).
3. Add environment variables: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` (or the legacy `NEXT_PUBLIC_SUPABASE_ANON_KEY`).
4. Deploy. `npm run build` does not need the database, so builds never fail because of Supabase.

`SUPABASE_SERVICE_ROLE_KEY` is only needed for **Admin > Users** (adding / removing admin logins). Every other admin change runs as the logged-in admin, and RLS checks it. Add it as a server-only variable (never `NEXT_PUBLIC_`).

## Routes

| Public | |
|---|---|
| `/` | Home: hero, featured products, categories, about, WhatsApp CTA |
| `/products` | Catalog with search, category filter, price sort |
| `/products/[id]` | Details, variation picker, quantity, Add to Cart, related products |
| `/about`, `/contact` | Business info from Settings |
| `/cart` | Cart (browser localStorage) → pre-filled WhatsApp order message |
| `/api/cart-data?ids=1,2` | Fresh prices/availability for the cart |

| Admin (protected by `src/middleware.ts` + server-side admin check) | |
|---|---|
| `/admin/login` | Email + password (Supabase Auth) |
| `/admin` | Dashboard stats + recently added products |
| `/admin/products` | List, activate/deactivate, delete |
| `/admin/products/new`, `/admin/products/[id]/edit` | Product form with image upload + variations |
| `/admin/categories` | Add / edit / delete (blocked while a category has products) |
| `/admin/settings` | Business name, WhatsApp number, delivery, hours… |

## How changes show up immediately
- Every page uses `export const dynamic = 'force-dynamic'` and the Supabase client uses `cache: 'no-store'`.
- Every admin Server Action calls `revalidatePath('/', 'layout')` after a change, which also clears the
  browser's router cache.

## Project layout
```
src/
  middleware.ts                  session refresh + /admin guard
  app/(site)/                    public site (own root layout + site.css = original style.css)
  app/(admin)/                   admin (own root layout + admin.css = original admin.css)
    admin/actions.ts             all Server Actions (login, products, categories, settings)
  app/api/cart-data/route.ts     cart price lookup
  components/site, components/admin
  lib/                           Supabase clients, data access, formatting, validation
supabase/schema.sql              PostgreSQL schema + RLS + storage + seed
```

## Differences from the PHP version
- Admin login uses **email** instead of a username (Supabase Auth). The old `admins` table / bcrypt hash is not migrated.
- Unavailable (inactive) products are **hidden** from the public site (RLS only lets the public read active
  products). The PHP site showed them blurred as "Not Available". To get that back, change the
  `"Public can read active products"` policy (and the variations policy) to `using (true)`; the UI for it still exists.
- Product images are stored in the `product-images` bucket. The `image` column holds the object name
  (e.g. `emce_20261125_213604_c58d8188.jpg`) or a full `https://` URL.
- To move the existing product photos over: upload the `emce_*.jpg` files to the bucket
  (Storage → product-images → Upload), then set `products.image` to each file name, or simply
  re-upload them from the admin product form.
- The hero background still points to `/hero.jpg` (as in the PHP CSS). Put a `hero.jpg` in `public/` to use one.

## Database updates (migrations)
`supabase/schema.sql` is the full, up-to-date schema for a **new** project.
If your database was created earlier, run each new file in `supabase/migrations/`
once, in order, in the SQL Editor (they never delete data):

| File | Adds |
|---|---|
| `002_addons_soldout.sql` | Product add-ons, sold-out products shown publicly |
| `003_orders_gallery_sorting.sql` | Orders saved from the cart, product photo gallery, featured order, duplicate |
| `004_order_location_cod.sql` | Customer map pin + automatic COD delivery fee |
| `005_order_phone_address.sql` | Customer phone number + full delivery address on orders |
| `006_booking_rules_tracking.sql` | Order date rules (lead days, closed days, daily limit) + customer "Track order" page |

Always run a new migration **before** pushing the code that needs it.

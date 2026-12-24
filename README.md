# JO-FASHION Full-Stack Starter

A responsive men's fashion storefront with product categories, product details, local cart, checkout/order submission, optional payment-proof upload, and an authenticated admin dashboard.

## 1. Configure Supabase
1. Create a Supabase project.
2. Open **Project Settings → API** and copy the Project URL and `anon` / publishable key.
3. Put both values in `config.js`. Never use the `service_role` key in browser code.
4. Open **SQL Editor**, paste all of `supabase.sql`, and run it.
5. In **Authentication → Users**, create the store administrator using an email and a strong password.
6. Copy that user's UUID. In SQL Editor run:
   ```sql
   insert into public.admin_users(user_id)
   values ('PASTE-AUTH-USER-UUID-HERE');
   ```
7. Open `admin.html`, sign in with that administrator email/password, and add products.

## 2. Deploy to Vercel
1. Upload this folder to a GitHub repository.
2. In Vercel choose **Add New → Project**, import the repository.
3. Framework preset: **Other**; build command and output directory can remain empty/default.
4. Deploy. Add a custom domain later if desired.

## 3. Important business setup
- Store location and contacts are set to Filidooro, Ashewa Meda; 0923444289; Telegram @Jo_fashio.
- Prices and product stock must be entered by the admin. Example prices visible in supplied Telegram screenshots are only examples and must be confirmed before publishing.
- The checkout saves orders as `pending`; admin must confirm payment manually. Do not advertise payment account numbers until the owner confirms the exact account details.
- Delivery charges are not calculated in this starter; agree delivery fee with the customer and update the order flow before going live.
- No customer account/order tracking or automated email/SMS is included yet. Those require additional secure backend functions and verified provider credentials.

## 4. Test before launch
- Add test products with correct photos, prices, sizes, colors, and stock.
- Place a test order and verify it appears in Admin → Orders.
- Upload a payment screenshot and verify admin can open it.
- Test the website on Android and desktop.
- Do not accept real payments until you have tested database policies, order totals, stock checks, spam protection, and payment confirmation.

## Files
- `index.html`, `styles.css`, `app.js`: storefront
- `admin.html`, `admin.js`: admin dashboard
- `config.js`: Supabase public project config
- `supabase.sql`: tables, RLS policies, and storage buckets

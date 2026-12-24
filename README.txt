JO-FASHION UPDATED FULL-STACK FRONTEND
Files: index.html, styles.css, app.js, admin.html, admin.js, config.js, supabase.sql.

SETUP
1. Keep all files in the same Vercel project root.
2. In config.js set your real Supabase project URL and sb_publishable_... key. Never use sb_secret_ or service_role in browser code.
3. Run supabase.sql in the SQL Editor of that same Supabase project.
4. Create an admin user in Supabase Authentication > Users, then insert its UUID:
   INSERT INTO public.admin_users(user_id) VALUES ('YOUR_AUTH_USER_UUID') ON CONFLICT DO NOTHING;
5. Deploy. Storefront: / ; Admin: /admin.html.
6. Add products in Admin > Products. Upload product photos there.

ORDER FLOW
Customer selects product, size, color, quantity, then Order Now or Add to Cart. Checkout collects name, phone, delivery address, payment method and optional proof screenshot. Orders are stored as pending. Admin manually reviews proof and updates status.

IMPORTANT
- No payment gateway is connected; CBE/Telebirr/Awash are payment method labels only. Confirm actual payment details directly with the store before transfer.
- Orders and payment screenshots are not automatically verified.
- This is a frontend starter. For production, add server-side checkout validation, stock reservation/decrement, CAPTCHA/rate limiting and stronger upload ownership controls.
- Do not commit secret keys. If a secret key was exposed, rotate/revoke it in Supabase.

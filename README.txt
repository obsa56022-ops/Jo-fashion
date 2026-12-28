JO-FASHION PREMIUM UPDATE

INCLUDED
- Existing storefront, cart, product details, checkout and admin product/order tools retained.
- Brand palette: green + red + black; purple is a small accent (approximately 10%).
- Admin multi-image hero slideshow: upload 10+ images together; homepage automatically rotates them every 5 seconds.
- Customer order receipt shown immediately after successful checkout, localized in the selected English, Afaan Oromoo or Amharic language, with Print / Save as PDF.
- About, Contact, Privacy, Terms, Returns and Delivery information pages.
- SEO title/description and responsive styling.

REQUIRED SETUP
1. Keep all files in the same Vercel project root.
2. Configure config.js with your real Supabase Project URL and Publishable key (never use secret/service_role keys in browser code).
3. Run the FULL updated supabase.sql in your Supabase SQL Editor. It adds site_settings, reviews and hero_slides tables/policies plus the hero-images storage bucket and existing schema/storage setup.
4. Create an admin user in Supabase Authentication > Users, then run:
   INSERT INTO public.admin_users(user_id) VALUES ('YOUR_AUTH_USER_UUID') ON CONFLICT DO NOTHING;
5. Deploy. Storefront: / ; Admin: /admin.html.
6. Admin > Hero Slideshow uploads multiple images and manages the rotating homepage banner. Upload at least 10 images for the intended 10+ photo slideshow. Admin > Reviews approves or hides customer reviews. After a customer submits an order, the localized receipt opens automatically and can be printed or saved as PDF.

IMPORTANT
- config.js intentionally still contains placeholders. Add your own Supabase credentials before the site can load products or save orders.
- No payment gateway is connected. CBE/Telebirr/Awash are payment labels only; confirm payment details with the store.
- Checkout currently rechecks live price and stock, but does not atomically reserve/decrement stock. Production checkout should use a server-side function, rate limiting/CAPTCHA and transaction-safe stock handling.
- Return timeframe, delivery fee and delivery estimate were not supplied. The policy pages explicitly ask customers to confirm these with the store rather than inventing promises.
- Public reviews are held for admin approval before display.
- Keep secrets out of browser files and public repositories.

REVIEWS PERMISSION FIX
If the website displays "permission denied for table reviews", open
Supabase Dashboard > SQL Editor > New query. Run FIX-REVIEWS-PERMISSION.sql.
This adds PostgreSQL GRANT privileges as well as the RLS policies. RLS policies
alone do not grant table privileges. Then reload the website (hard refresh).

HERO SLIDES PERMISSION FIX: If you see "permission denied for table hero_slides", run FIX-HERO-SLIDES-PERMISSION.sql in Supabase SQL Editor. The full supabase.sql also includes these grants.

Order IDs shown to customers and admins use the same short sequential format: 00001, 00002, 00003, etc. The database UUID remains internal.

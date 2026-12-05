OLAF SHOP v2 — new storefront (Midnight Vault)
==============================================

What this folder is
- A brand-new set of pages (HTML, CSS and JS written from scratch).
- It does NOT use any old page markup or old CSS.
- It uses the SAME backend as the current site, by loading the existing files
  from the project root, unchanged:
    /supabase-client.js   products, orders, coupons, points, slip upload
    /platform-store.js    login state
    /supplier-catalog.js  499K products
    /supplier-store.js    499K checkout (quote + createCheckout)
    /extra-products.js    software products
    /age-gate.js          18+ handling
    /slip-qr-scanner.js   reads the QR on payment slips
  and the same API routes (/api/verify-slip, /api/admin-supplier, /api/products-index).

Pages
- /v2/               home
- /v2/products.html  all games, filters, search, sort
- /v2/product.html   product detail + checkout + QR payment + slip upload
- /v2/topup.html     buy OLAF Point

Pages not rebuilt yet still link to the current site (same login session):
login, register, profile/inventory, rentals, software store, free games, random.

How to go live
1. Keep this folder at the project root as "v2" and deploy as usual.
   The new site is then at  https://olafshop.com/v2/  while the old site keeps working.
2. Test on the live URL: log in, buy something cheap with a real slip, top up Point.
3. When happy, the root pages can be switched over in a later step.

Remove it: delete the v2 folder. Nothing else in the project was changed.

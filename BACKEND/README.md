# Serena Jewelry Express + MongoDB API

This backend serves the Serena Jewelry app only. Product, review, news, order, voucher, campaign banner, user, and push-token data use the MongoDB database configured in `BACKEND/.env`.

## Run locally

1. Keep the existing `.env`, or copy `.env.example` to `.env` and set `MONGODB_URI`.
2. Run `npm install`.
3. Run `npm start`; if the `products` collection is empty, the backend creates it and seeds six sample Serena products. The API listens on port `4000` by default and binds to all network interfaces for LAN devices.

If Serena Jewelry API is already running on that port, another `npm start` detects it and exits without an `EADDRINUSE` stack trace. If a different program occupies the port, stop that program or set another `PORT` in `.env`.

For local development, CORS allows localhost and private LAN IPv4 origins, so changing Wi-Fi does not require updating `CORS_ORIGINS`. The phone and computer must be on the same network; allow Node.js through Windows Firewall for Private networks if the health endpoint cannot be reached from the phone.

Run `npm run seed:demo` manually if you want to add any missing sample products later. Existing documents with the same product names are not overwritten.

## Serena Jewelry endpoints

- `GET /api/products`
- `GET /api/news` returns published articles; `GET /api/admin/news` lists drafts and published articles (admin only).
- `POST /api/admin/news`, `PUT /api/admin/news/:articleId`, `DELETE /api/admin/news/:articleId` manage articles (admin only).
- `GET /api/vouchers` lists active, unexpired vouchers; `GET /api/admin/vouchers`, `POST /api/admin/vouchers`, `PUT /api/admin/vouchers/:voucherId`, and `DELETE /api/admin/vouchers/:voucherId` manage vouchers (admin only for management routes).
- `GET /api/banner` returns the active launch banner; `/api/admin/banners` supports admin create/list/update/delete, and `POST /api/admin/banner-images` uploads its image.
- `GET /api/market/gold` returns cached XAU/USD quotes and in-memory samples from the public Gold-API source.
- `GET /api/reviews`, `GET /api/products/:productId/reviews`
- `POST /api/reviews` (authentication required)
- `GET /api/orders`, `POST /api/orders` (authentication required)
- `POST /api/device-tokens` (authentication required)
- `GET /api/admin/products`, `POST /api/admin/products`, `PUT /api/admin/products/:productId`, `DELETE /api/admin/products/:productId`
- `POST /api/admin/product-images` uploads a product image; admin only. Public image files are served from `/uploads/products/:filename`.
- Banner images are served from `/uploads/banners/:filename`; only one banner can be active, and the app shows it when opened.
- `GET /api/admin/reviews`, `PUT /api/admin/reviews/:reviewId`, `DELETE /api/admin/reviews/:reviewId`
- `GET /api/admin/orders` lists recent orders with customer and item details; admin only.
- `PATCH /api/admin/orders/:orderId` updates an order status; admin only.
- WebSocket `ws://localhost:4000/api/live` publishes product, review, news and order changes.

Order creation requires a shipping address (8-300 characters). The API stores it with the order and includes it, along with item snapshots, in customer and admin order responses.

Admin access is granted by the existing user's `isAdmin` field or the `ADMIN_EMAILS` allowlist in the backend environment. Never put MongoDB credentials in the mobile app.

Admins choose JPEG, PNG, or WebP images from the device photo library. The API validates the file type and signature, limits uploads to 10 MB, and stores them under `BACKEND/uploads/products`; that directory is excluded from Git. Keep it when redeploying the backend so product images remain available.

Admins can write, edit, publish, unpublish, and delete news articles. The market endpoint samples international XAU/USD at most once per minute, keeps up to six hours of samples in memory, and loses that history when the backend restarts. It does not convert international prices into domestic prices; the app links to SJC's official price page for local quotes.

Vouchers support percentage or fixed-amount discounts, minimum subtotals, optional percentage discount caps, expiry dates, and an active toggle. Order totals are calculated and validated by the backend. A `SERENA5` voucher matching the previous fixed offer is seeded once when the vouchers collection is first created.

MongoDB Change Streams provide immediate notices for changes made outside this API when the database runs as a replica set. The mobile app polls periodically as a fallback for standalone MongoDB instances.

# FitForMe — interactive frontend prototype

A frontend-only implementation of the FitForMe SRS (ISYS3416 A1, Group 1 Team 05), styled with the
**Studio Minimalist** design system (monochrome, Inter, sharp corners, generous whitespace).

There is **no backend**. FitForMe's server logic and all four external services are simulated
in the browser and persisted in `localStorage` / `sessionStorage`.

## Run

```bash
npm install
npm run dev        # http://localhost:5173
```

Camera try-on needs `localhost` or HTTPS. Without a camera, choose **Use demo mannequin**.

## Test accounts (local prototype only)

| Email | Password | Role |
| --- | --- | --- |
| admin@fitforme.vn | Admin1234 | Admin |
| an@fitforme.vn | Customer1 | Customer (verified) |
| binh@fitforme.vn | Customer1 | Customer (unverified) |

The footer's **Demo tools** page (`#/demo`) has these accounts, a payment-timeout switch,
service logs, a "fail next catalogue load" switch and **Reset demo data**.

## Pages (UI/UX guideline §1)

| # | Page | Route |
| --- | --- | --- |
| 1 | Home | `#/` |
| 2 | Register / Login (+ verify, reset) | `#/auth`, `#/verify`, `#/reset` |
| 3 | Catalogue | `#/shop` |
| 4 | Garment Details | `#/garment/:id` |
| 5 | Customisation | `#/customise` |
| 6 | 3D Preview & Virtual Try-On | `#/preview` |
| 7 | Shopping Cart | `#/cart` |
| 8 | Checkout / Order Confirmation | `#/checkout`, `#/checkout/result` |
| 9 | Admin Catalogue Management | `#/admin/catalogue` |
| 10 | Admin Order Management | `#/admin/orders`, `#/admin/orders/:id` |

## Simulated third-party services (`src/services/`)

| SRS service | Module | How it's simulated |
| --- | --- | --- |
| Email Service (C-08) | `emailService.js` | Messages go to a mock inbox at `#/mailbox` (opens in a new tab). |
| Payment Gateway (C-03, C-05) | `paymentGateway.js`, `pages/gateway.js` | Hosted "PayGate Sandbox" page collects delivery details; results go back as an **HMAC-SHA256-signed callback**. Refunds are idempotent per transaction. Includes decline, cancel and invalid-signature test buttons. |
| Inventory System (C-06, C-09) | `inventory.js` | Separate storage key holds official stock. `reserve()` is all-or-nothing and synchronous, so it's atomic. |
| Live Camera / AR SDK (C-07) | `arEngine.js`, `pages/tryon.js` | `getUserMedia` plus an on-device heuristic tracker (edge energy in the body band, luminance for low light). Frames are never stored or uploaded. Demo mannequin feed and test switches for tracking loss, low light and low FPS. |

`backend.js` is FitForMe's own logic: accounts (PBKDF2-hashed passwords, 60-min idle sessions,
5-attempt lockout), catalogue, cart, orders (30-min payment expiry, late-payment refund), admin
status workflow with compare-and-set updates, and an access-denied log.

## Notes

- The UI is in English. Prices are in VND, and dates use DD/MM/YYYY in Vietnam time (UTC+7).
- The 3D preview is built with CSS 3D transforms (front, back and side planes), not a model loader.
  The admin "3D model file" field stores only the file name.
- Uploaded images are downscaled before storage so they fit within browser storage limits.
- Registering with an email containing `+fail` simulates an account-creation failure (UC-01 AF3).

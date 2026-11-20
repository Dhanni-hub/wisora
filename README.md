# Wisora

Wisora is a digital products store for practical guides and developer resources.

- **Wisora Life:** communication resources, practical guides and everyday toolkits.
- **Wisora Tech:** programming guides, developer references and technical toolkits.

The application includes a responsive storefront, persistent guest cart, customer accounts, My Library, an authenticated admin CMS, private Supabase Storage uploads, server-side Paystack checkout, paid-order download protection and audit logging.

## Technology

- TanStack Start and React
- TanStack Router and Query
- Supabase Auth, Postgres, Storage and Row Level Security
- Drizzle migration files
- Paystack server-side transaction APIs
- Vitest

## Local setup

Requirements: Node.js 20+ and npm.

```sh
git clone https://github.com/Dhanni-hub/wisora.git
cd wisora
npm install
npm run dev
```

Copy the required values below into `.env.local` or your hosting project secrets. Never put `SUPABASE_SERVICE_ROLE_KEY` or `PAYSTACK_SECRET_KEY` in a `VITE_` variable or frontend source.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `SUPABASE_URL` | Yes | Supabase project URL |
| `SUPABASE_PUBLISHABLE_KEY` | Yes | Browser-safe Supabase publishable key |
| `SUPABASE_SERVICE_ROLE_KEY` | Server only | Trusted server operations and private file access |
| `VITE_SUPABASE_URL` | Yes | Supabase public URL used by frontend links |
| `VITE_SUPABASE_PUBLISHABLE_KEY` | Yes | Browser Supabase publishable key |
| `PAYSTACK_SECRET_KEY` | For payments | Server-only Paystack secret key |
| `PAYSTACK_PUBLIC_KEY` | Optional UI reference | Paystack public key; do not use it for server verification |
| `PAYSTACK_CALLBACK_URL` | For payments | Public checkout return URL, for example `https://your-domain.com/checkout` |

## Supabase database and storage

Apply the SQL migrations in `drizzle/migrations/` to the Supabase project in numerical order. Existing user, profile, order and product data is not reset by these migrations.

Create a private Storage bucket named `wisora-files`. Configure admin/editor access with the existing `wisora_admin_storage` policy. Upload genuine product files through the Products section of the admin dashboard. There is no public download bucket.

The `payment_records` migration adds server-side payment state and stores provider event information for idempotent Paystack processing.

## Admin CMS

The authenticated Admin area edits site identity and theme settings, homepage content and sections, the four primary navigation labels, footer/social links, department copy and imagery, published content pages, and product details. Wisora Life includes editable filters for social intelligence, conversation, online networking, relationships, and professional communication. Product changes do not rewrite historical order snapshots. Content is stored in the existing `content` JSON records; no new schema migration is required for these CMS settings.

Save a product before uploading its cover or attaching its files. Cover images are stored in the existing private `wisora-files` bucket and displayed using expiring signed URLs. The attachment uploader accepts multiple private files, including PDFs, up to 50 MB each. Logos, favicons, and social-sharing images use a site-relative path or a public HTTPS URL. Discounts, bundles, refunds, and additional admin-role management are not implemented.

The storefront refreshes its shared content cache after admin saves and listens for Supabase Realtime changes. Enable Realtime for the `content`, `products`, and `orders` tables in Supabase so other open browsers update immediately; navigation and window focus also refetch current store data.

## Paystack setup

1. Create a Paystack account and obtain test keys.
2. Set `PAYSTACK_SECRET_KEY` and `PAYSTACK_CALLBACK_URL` in server secrets.
3. Set `PAYSTACK_PUBLIC_KEY` only if client UI integration needs it.
4. Register `https://your-domain.com/api/paystack/webhook` as the webhook URL in Paystack.
5. Test with Paystack test credentials and test cards.
6. Switch to live credentials only after policy, product prices and genuine files are ready.

Checkout is not enabled until valid credentials are configured. The app never trusts browser-side payment success: order release requires server verification or a valid signed webhook followed by Paystack verification.

## Tests and build

```sh
npm test
npm run build
npm run lint
```

## Security notes

- Product prices are re-read from Supabase during checkout.
- Pending orders and payment records are created before provider initialization.
- Verification validates reference, amount, currency and `success` status.
- Webhook signatures are checked and provider event IDs are idempotent.
- Downloads require a paid order owned by the authenticated customer.
- Download links expire after 120 seconds.

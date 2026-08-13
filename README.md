# Spraxe

A full e-commerce platform built for retail in Bangladesh — product catalog, seller onboarding, admin operations, and customer support, all in one Next.js app backed by Supabase.

## What it does

Spraxe covers the whole retail loop, not just a storefront:

- **Storefront** — browse by category, search, product detail pages, cart, and checkout (Cash on Delivery, with bKash/Nagad support)
- **Accounts** — email/password auth via Supabase, order history, saved addresses, wishlist
- **Selling** — sellers apply through a submission flow; approved products go live after admin review
- **Admin dashboard** — product, order, and customer management, SEO tooling, moderation workspace, bulk actions, impersonation for support, and detailed report drill-downs
- **Support desk** — customers open tickets for inquiries, complaints, or refund requests
- **Invoices** — generated and viewable per order, with PDF export (`html2pdf.js`)
- **Content** — a blog section, featured product collections, and a category comparison tool

## Tech stack

Next.js 13.5 · React 18 · TypeScript · Tailwind CSS · shadcn/ui (Radix primitives) · Supabase (Postgres, Auth, Storage) · Google Analytics

## Database

The schema covers `profiles` (with role: customer/seller/admin), `categories`, `products`, `seller_applications`, `cart_items`, `orders` + `order_items`, `addresses`, `support_tickets`, and `site_settings` — all with Row Level Security enabled. Migrations live under `supabase/`.

## Getting started

```bash
npm install
cp .env.example .env   # fill in your Supabase project URL + anon key
npm run dev
```

A `Dockerfile` is included for containerized deployment.

## Related

This is the actively developed version of the platform. An earlier, simpler build (same core storefront, without the seller/admin/SEO layer) lives in [`spraxe-web`](https://github.com/roni2026/spraxe-web). Native mobile clients are in [`spraxeapp-kotlin`](https://github.com/roni2026/spraxeapp-kotlin) / [`spraxeappnativereact`](https://github.com/roni2026/spraxeappnativereact) for customers, and [`spraxesupport-kotlin`](https://github.com/roni2026/spraxesupport-kotlin) / [`spraxesupportappnativereact`](https://github.com/roni2026/spraxesupportappnativereact) for staff.

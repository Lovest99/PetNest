# PetNest.com — Where Pets Find Their Home

PetNest.com is a mobile-first pet marketplace for Zimbabwe connecting families, verified breeders, registered animal shelters, and pet service providers.

## Architecture Overview

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Radix UI primitives (customized shadcn/ui foundation), React Router v7, TanStack Query, React Hook Form + Zod, Zustand (in-memory session state), Recharts, and Framer Motion (`motion`).
- **Backend API & SSR Meta Server**: Express 4 (`server.ts`, `server/auth.ts`, `server/db.ts`) serving typed `/api/*` endpoints, dynamic Open Graph / SEO meta injection, `/robots.txt`, `/sitemap.xml`, and atomic durable JSON persistence (`data/petnest-db.json`).
- **Design System**: Deep midnight navy (`#0F1D36`), forest emerald (`#1B6B4A`), warm cream (`#FAF8F4`), editorial typography (`Fraunces`, `Plus Jakarta Sans`, `IBM Plex Mono`), 44px+ touch targets, mobile bottom sheets, and replaceable geometric brand mark (`src/components/brand/PetNestLogo.tsx`).

## Route Map

- **Public Marketplace**: `/`, `/pets`, `/pets/:slug`, `/breeders`, `/breeders/:slug`, `/shelters`, `/shelters/:slug`, `/services`, `/services/:category`, `/services/:category/:slug`, `/pricing`, `/how-it-works`, `/safety`, `/about`, `/contact`, `/faq`, `/report`, `/legal/:doc` (`terms`, `privacy`, `animal-welfare`, `breeder-code`, `refunds`).
- **Auth & Onboarding**: `/register` (`+263` default), `/login`, `/verify-phone`, `/verify-email`, `/forgot-password`, `/reset-password`, `/onboarding/roles`.
- **User Dashboard (18 screens)**: `/dashboard`, `/dashboard/profile`, `/dashboard/organisation`, `/dashboard/verification`, `/dashboard/listings`, `/dashboard/listings/new`, `/dashboard/listings/:id/edit`, `/dashboard/inbox`, `/dashboard/inbox/:threadId`, `/dashboard/enquiries`, `/dashboard/applications`, `/dashboard/favourites`, `/dashboard/saved-searches`, `/dashboard/subscription`, `/dashboard/payments`, `/dashboard/receipts`, `/dashboard/settings`, `/dashboard/notifications`.
- **Admin & Moderation Console (18 screens)**: `/admin`, `/admin/moderation`, `/admin/verifications`, `/admin/listings`, `/admin/users`, `/admin/profiles`, `/admin/reports`, `/admin/messages`, `/admin/payments`, `/admin/subscriptions`, `/admin/plans`, `/admin/promos`, `/admin/content`, `/admin/catalogues`, `/admin/notifications`, `/admin/settings`, `/admin/audit`, `/admin/staff`.

## Environment Variables

See `.env.example` for all supported variables:

- `APP_URL` — Public base URL used for canonical URLs, Open Graph tags, and sitemap generation.
- `SESSION_SECRET` — HMAC secret for signing session tokens (generated securely at runtime if omitted in development).
- `ADMIN_PASSCODE` — Optional environment-managed administrator passcode. When not set, the first visitor to `/admin` can claim and set the admin password once via the built-in setup flow.
- `SMS_PROVIDER_API_KEY` — Optional SMS gateway key for production `+263` OTP delivery.
- `SMTP_URL` — Optional SMTP connection string for transactional emails.
- `PAYMENT_GATEWAY_SECRET` — Optional server-side payment gateway secret (EcoCash, Paynow, or card processor).

## Safety, Compliance & Launch Rules

- **Suburb-Only Public Locations**: Private street addresses are never exposed in public marketplace listings or profiles.
- **Anti-Deposit Reminder**: Every animal profile and enquiry surface displays a persistent reminder never to pay a deposit before viewing the animal.
- **Minimum Age & Health Disclosures**: Listings enforce configurable species minimum ages (8 weeks default for dogs and cats) and mandatory health disclosures before submission.
- **Private Verification Vault**: Uploaded IDs, kennel registrations, and welfare certificates are restricted to the owner and authorized moderators.
- **Founding Member Offer**: Promo code `FOUNDING100` grants eligible breeders and service providers 3 months free on Pro plans (up to 100 redemptions).
- **Legal Placeholders**: All `/legal/*` pages are editable in `/admin/content` and clearly marked as draft legal templates awaiting PetNest sign-off.

## Scripts

- `npm run dev` — Starts the Express + Vite server on port 3000.
- `npm run build` — Compiles the production frontend bundle into `dist/`.
- `npm start` — Runs the production Express server on port 3000.
- `npm run lint` — Runs TypeScript type-checking (`tsc --noEmit`).

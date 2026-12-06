# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users
- **Business owners (who the homepage must convince):** people who run a small appointment-based business: hair salons, barbershops, nail studios, lashes and brows, spas, makeup, tattoo, consultations. Usually one person or a small team, booking today by WhatsApp messages and a paper or phone notebook. They decide on the phone, between clients.
- **Two markets with equal weight:** the international version (citora-app.com, English and Spanish, prices in USD and local currency, PayPal) for businesses in the US, Latin America and Spain, many of them Spanish-speaking; and the Cuba version (/cu/, Spanish only, CUP/USD, transfer payments). The homepage is the same piece for both, with market-specific copy.
- **Their clients** (who book): people who arrive from an Instagram bio, a WhatsApp status or a shared link, on a phone.

## Product Purpose
Citora gives each business its own booking app in five minutes: a public page with its services, prices, photos and reviews where clients pick a service, day and time and book without calling; and a panel with the agenda, clients, payments and statistics. Success: a business that used to answer every booking by WhatsApp now gets bookings on its own while it works or sleeps, with fewer no-shows.

## Positioning
- Built for the WhatsApp-first, Spanish-speaking small business: booking links shared on Instagram and WhatsApp, WhatsApp message templates, reminders, and a Cuba version that works with local payment and connectivity realities.
- Each business gets *its own* app (its name, logo, colors, link, installable on the client's phone), not a listing in a marketplace.
- No account needed for clients: they book and get a link to view, change or cancel.

## Operating Context
- Owners set up from the phone in about five minutes; free trial (3 to 5 days, set by the admin); paid monthly.
- International plans: Básico, Pro and Equipo (prices from the database, `get_public_prices`). Cuba plans: Solo and Equipo.
- Payments to Citora: PayPal and card (international), bank transfer (Cuba).
- Clients book through the public page; owners get push notifications; clients can get email confirmations and reminders (Pro and Equipo, international).

## Capabilities and Constraints
- Stack: React 18 + Vite + Tailwind on GitHub Pages; Supabase (Postgres, Edge Functions). Single landing component (`src/pages/Landing.tsx`) serves both markets via `IS_INT`.
- Bilingual: every visible string goes through `t()`/`tx()` with English in `src/lib/i18n.en.ts`; Cuba is Spanish only.
- Cuba visitors often have slow, expensive mobile data: the homepage must stay light and must not depend on heavy media to communicate.
- Real features to show: online booking 24/7, owner agenda with notifications, WhatsApp messages and reminders, client records, reviews, gallery, payments and statistics, coupons and packages, waitlist, team with per-person schedules and links, deposits, card/PayPal deposit at booking (international), email reminders (international), installable app.

## Brand Commitments
- Name: Citora. The user granted total freedom over logo, color, type and visual style for the homepage redesign (2026-12-06).

## Evidence on Hand
- Real business owners' testimonials: available, to be supplied by the user (none in the repo yet). Never invent quotes.
- Real businesses using Citora that may be shown: available, to be named by the user (with permission). None hardcoded yet.
- Real figures: to come from the database through an aggregated, anonymous public query; never invent or round up.
- No press, logos of clients or case studies in the repo.

## Product Principles
1. The product shows itself: the page proves what Citora does by showing a booking happening, not by describing it.
2. Phone first and data-light: every decision is judged on a mid-range phone on mobile data first.
3. Honest proof only: real numbers, real businesses, real words, or clearly labelled demonstrations.
4. Two markets, one voice: the same clarity for a salon in Miami and a barbershop in Havana, without assuming the US.

## Accessibility & Inclusion
WCAG 2.2 AA for text contrast and targets (44 px on touch); respect reduced motion with an intentional alternative; Spanish and English parity.

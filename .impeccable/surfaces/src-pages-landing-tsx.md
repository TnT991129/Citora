---
version: 1
slug: "src-pages-landing-tsx"
primary_target: "src/pages/Landing.tsx"
related_targets: ["src/pages/landing"]
---

# Surface brief: Citora homepage (src/pages/Landing.tsx)

Mode: Persuade. Both markets (international root and /cu/) with equal weight; one component, market copy via IS_INT.
Audience: salon, barbershop, nails, lashes, spa owners deciding on a phone between clients. Action: «Crear mi app gratis» (/crear); secondary «Entrar».
Proof: real aggregated figures (get_public_stats, hidden under thresholds), real testimonials and real businesses from src/pages/landing/proof.ts (empty until the user supplies them; sections hide when empty). Demonstrations are labelled as examples.
Constraints: data-light for Cuba (no raster hero, one display font file), WCAG AA, reduced motion alternative, ES/EN parity.

## Direction contract
THESIS: The page is one working day of a business. Every section is an hour (the time sits in the left column, as in a diary), bookings drop into their slots by themselves, and scrolling moves the day from morning light to the night of closing. It refuses the category default of a hero with a phone mockup over a row of feature cards. (Replaced «El tocador del salón», which the user rejected on 2026-12-06.)
OWN-WORLD: Day light as ground: morning cream #fff0dc to noon white to afternoon peach #fbe6d8, then dusk into night #1b1f3b for the closing section and the footer (#13162b). Ink #14161f; hairline hour rules rgb(20 22 31 / 0.11). Citora coral #f0532e marks «now» and the one italic word per display heading (coral-ink #b8360f for small text). Booking slots carry their own business tints (coral, teal, lilac, amber). Display face Fraunces 500 roman and italic, self-hosted (about 41 KB of latin files); body is the app's Inter; every number is tabular. The primary action is an ink pill; on the night section it is a coral pill with ink text.
STORY: The visitor recognises their own day, sees bookings arrive in it by themselves, books one themselves in the free slot, then follows the day: the messages chaos at 2 p.m., set-up by 9:30 one morning, the features pinned to the agenda, the calculator, the plans, the questions, and the night when tomorrow fills itself.
FIRST VIEWPORT: Hour rules from 9:00 to 1:00 run across the whole hero behind the copy. The headline «Tu agenda se llena sola» (italic coral «llena»), the lede, the ink «Crear mi app gratis» with «¿Ya tienes cuenta? Entrar» beside it, and the trust list sit on the left. The day's agenda sits on the right: bookings drop in, a coral «ahora» line crosses only the agenda, and the free 10:30 to 12:30 slot holds a working demo (service, time, confirm) that autoplays until touched; the booking then drops into its slot as «Nueva». On a phone the agenda follows the copy.
FORM: assigned grounded candidate 6 of re-roll round 1 (La jornada), chosen by the user on 2026-12-06 after seeing code sketches, with the canon card as their fallback. Raises: a «now» line and per-section «now» hour (daylight section); a fixed three-step size scale for slot, appointment and day (star atlas); one tabular voice for every number (Ikeda); every figure shows trend (night six-pack, for the owner dashboard reach); the week reflows by whole days (doujin catalog); each business tint is a signal on its slots (chromatophore).
Signature interaction: a booking completes and drops into its slot (it falls, unblurs and settles). Motion grammar: «caer en su hueco», played once on load as the morning's bookings, again on each demo booking, and at night as tomorrow fills.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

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
THESIS: The category standard, played straight at full craft (the user took the standing exit on 2026-12-06 after rejecting «El tocador del salón» and «La jornada»). Familiar on purpose: a booking-app homepage that a salon owner understands in seconds, made distinctive by craft and motion, never by a costume.
OWN-WORLD: White ground with #fafafa bands, ink #111827 (slate-900), slate-600 secondary text, Citora coral (#f0532e accents; #d9461f for the primary button with white text at 19px bold; #c93c19 for small coral text). Headlines in self-hosted Plus Jakarta Sans 800 (about 12 KB); body in the app font. Soft offset shadows, 28px radii, one dark band (the lit sentence) and one dark closing panel.
STORY: Hero with the self-booking phone, business-type marquee, real proof (hidden until real), before/after switch, three steps with a sticky phone, a bento of features, a sentence that lights up while scrolling, the calculator, plans, questions, and a closing panel where booking alerts arrive.
FIRST VIEWPORT: Headline «Tu agenda se llena sola» rising word by word with a rotating coral «mientras…» line, the lede, the coral «Crear mi app gratis» and grey «Ver cómo funciona», the trust list; the animated phone (a client books by itself) with floating owner notifications on the right, labelled as an example. «Entrar» lives in the header.
FORM: standing exit (canon). Craft bar set by Citora's own app and the best booking-SaaS homepages; no named products were given.
Motion: word-mask rise on load, rotating phrase with blur-in, looping phone demo, floating cards, marquee, before/after switch with sliding thumb and blur crossfade (auto-switches once), sticky phone that changes screen per step with a filling progress line, bento animations (bell ring, growing bars, stars, cycling brand colours, cursor spotlight), scroll-lit sentence, count-up calculator, rotating border on the recommended plan, smooth accordion, cascading alerts. Reduced motion turns all of it off.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

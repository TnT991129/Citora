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
THESIS: The page is the salon's vanity mirror: the business is the mirror, and every booking that comes in lights a bulb and tucks its note into the frame. It refuses the category default of a dark hero with a phone mockup and a row of feature cards.
OWN-WORLD: Cherry-lacquer frame colour drenching the page (#9b0f32 family, deep #5c0a20 for shadow and footer), silvered mirror panes (cool #e9eef1 to #c9d3d9 with diagonal reflection streaks) that hold all reading content, warm bulbs (#ffe9b8 glow) set into the frame edges, paper booking slips (#fff7ec) tucked at angles into frame corners, plum-black ink #24101a. Display face Shrikhand (retro salon signage), body the app's Inter. Primary action is a lit-bulb gold lozenge with ink text.
STORY: The visitor recognises their own station mirror, sees bookings arrive by themselves (bulbs light, notes tuck in), tries a real booking inside the mirror, understands each business gets its own app, checks plans and price, and creates their app.
FIRST VIEWPORT: Full-viewport lacquer frame with a ring of bulbs; headline «Tu agenda se llena sola» in Shrikhand on the frame top-left, rotating «mientras…» line under it, the gold «Crear mi app gratis» and «Entrar» right under; the mirror pane fills the right half on desktop and sits below the headline on phone, holding a working four-step demo booking (service → day → time → listo) that tucks a slip into the frame and lights the next bulb; it autoplays until touched.
FORM: assigned grounded candidate 6 of 7 (El tocador del salón); seed:5c2201f39e064d26. Raises: real step wizard in the mirror (shareware), bookings print themselves as slips (terminal), frame bulbs are the section navigation (secession), only the reflection drifts while reading stays still (cracktro), slips show states pedida, confirmada, recordada, atendida (raku), features explained by notes pinned to the exact part of the app (tensegrity).
Signature interaction: a booking completes, the slip flies into the frame and the next bulb flickers on. Motion grammar: "encender" (bulb flicker-on with warm glow) and "meter la nota" (slip slides and settles with a slight rotation), orchestrated once on load as a clockwise wave of bulbs.
FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

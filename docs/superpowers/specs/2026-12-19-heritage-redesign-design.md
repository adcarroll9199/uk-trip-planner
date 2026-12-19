# Heritage guidebook redesign — design

## Intent
The app works and its data is good, but it looks generic ("straight from Claude").
The group loves history, culture and local food, so the app should feel like a
well-loved heritage travel guide (mockup A, chosen 2026-12-19).

## Goals
- Apply the guidebook look to every screen: Today, Itinerary, Map, Bookings,
  Places (My Places + Ideas), To-do, Settings, dialogs, banners, weather card.
- Light mode: cream paper (#f6f1e7), ink text, racing green (#1f4d3a) as the main
  colour, burgundy (#7a2632) for labels, food and must-see stars.
- Dark mode (chosen option 1): a "leather-bound" version — deep green-black
  background, cream text, same fonts, brighter green/burgundy tints for contrast.
- Fonts: Fraunces (headings, place names, big numbers) and Source Sans 3 (body),
  self-hosted woff2 files (OFL licence) so they work offline; precached by sw.js.
- Drawn line icons (inline SVG) replace the ☀ ☰ ⌖ ✈ ★ ✓ ⚙ menu symbols.
- Layout touches from the mockup:
  - Today: eyebrow "Day 3 of 10 · London" + big serif "Wednesday 3 June";
    before the trip, a big serif countdown.
  - Today's plan and each Itinerary day: a timeline (time · round icon · name/sub-line),
    green dots for sights, burgundy for food, other kinds keep a distinct icon.
  - Section labels as small letter-spaced burgundy caps with a thin rule.
  - Cards: off-white with a thin warm border, small radius.
  - Ideas: small "History"/"Food" label (from the idea's type), serif name,
    italic serif summary, highlights, "More info" + "+ Add" on one row.
  - Sub-tabs (Places, Bookings): underlined tabs instead of pill buttons.
- Looks good at small phone (360), phone (390), tablet (820), laptop (1280).

## Non-goals
- No new features, no change to what's shown beyond layout/labels.
- No change to stored data: collections, field names, the trip link, Firestore
  code (store.js, firestore-backend.js) stay untouched.

## Anti-goals (failure even if it "works")
- Any saved entry, or any field of one, no longer visible after the redesign.
- Text contrast below WCAG AA (4.5:1 body) in light or dark mode.
- Tap targets under 44px, or the app breaking offline.
- Copying a real brand's look (e.g. a specific guidebook publisher or TfL).

## Approaches
1. **Restyle in place (chosen):** new styles, fonts and icons; small markup
   changes in the view files for the heading, timeline, labels and tabs. Keeps
   every feature and the data layer as-is; lowest risk.
2. Rebuild the screens from scratch: rejected — risks saved data and working
   features for no gain over 1.

## Data safety check (required before publishing)
- An automated browser test seeds a trip with every collection (flights, lodging,
  cars, places, todos, settings) and every field the edit forms support, renders
  each screen in the new design, and asserts every value appears on screen.
- All existing unit and browser tests keep passing.

## Left to the builder
Exact spacing, sizes, icon drawings, dark-mode tints (within the contrast rule),
how the timeline handles flights/cars/check-in entries, laptop sidebar styling.

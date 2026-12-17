# UK Trip Planner — Design

## Why
Five people are taking a UK trip next year. They need one shared place, like a
binder everyone can write in, for planning before the trip and for daily use on
their phones during it, including when there's no signal.

## Goals
- Track flights, lodging, rental car, a to-do list, and places to visit, including suggested "must-see" places.
- A scrollable, zoomable map with pins for every place, hotel, airport and car pickup.
- Works on phones, tablets and laptops. Can be added to the home screen and opens like an app.
- All 5 people can edit, and changes show up on everyone's device within seconds.
- Works offline on the trip. Edits made offline sync once back online.
- Access is by private link only, with no accounts.

## Non-goals
- No logins, user accounts or permissions per person.
- No booking or payments inside the app. It records bookings made elsewhere.
- No turn-by-turn navigation. A "Directions" button hands off to Google/Apple Maps.
- No downloading the whole UK map for offline use.

## Anti-goals (it fails if…)
- It needs signal to show tonight's hotel address or a confirmation number.
- Two people editing at once makes one person's change disappear.
- Someone needs instructions to use it.

## Constraints
- Free to run (GitHub Pages + Firebase free tier + OpenStreetMap).
- Anyone holding the link can view and edit, like a spare house key. Don't store passport numbers or card details in it.

## Approaches considered
- A. Claude-hosted page: no setup, but every editor needs a Claude account and an invite, and offline is weak. Rejected.
- **B. Web app on GitHub Pages + Firebase Firestore (chosen):** works with just a link, real-time sync, built-in offline support, free.
- C. Google Sheet backend: familiar, but editing by link alone needs workarounds, it's slow, and offline is weak. Rejected.

## What the user decided
- Used for planning and actively during the trip.
- Private link, no accounts.
- Approach B. The user already has a GitHub account. Firebase will be set up together.

## Design (builder's calls, marked)

### Screens (bottom tab bar on phones, side menu on laptops)
1. **Today** (opens first while the trip is on; before the trip it shows a countdown and open to-dos):
   tonight's lodging (address, check-in, confirmation), today's flights, car pickup/return
   if today, places planned for today, and a mini map.
2. **Itinerary**: day-by-day list for the whole trip. Each day shows lodging, flights, car events and planned places in time order.
3. **Map**: OpenStreetMap via Leaflet. Pins are colored by type (lodging, sight, food, airport, car, other). Must-see pins are starred.
   Tap a pin for details, edit, and Directions. "Locate me" button. Filters by type and by day.
4. **Bookings**: Flights, Lodging and Car sub-tabs, each a list of cards with add/edit/delete.
5. **Places**: the trip's places plus an **Ideas** list of pre-filled UK must-sees (builder's call: ~30
   well-known spots across England, Scotland, Wales, with short notes). Adding an idea copies it into the trip.
6. **To-do**: items with assignee (one of the five names), optional due date, done checkbox. Done items move to the bottom.

### Records
- Flight: airline, flight number, from/to airport (with map location), depart/arrive date+time (local times as entered), confirmation, travelers, notes.
- Lodging: name, address + location, check-in/out date+time, confirmation, cost, link, notes.
- Car: company, pickup/return place + location, pickup/return date+time, confirmation, notes.
- Place: name, type, location, must-see flag, assigned day (optional), link, notes.
- To-do: text, assignee, due date, done.
- Every record stores "last edited by <name>" and a timestamp.

### Adding locations
Search by name/address (OpenStreetMap's free Nominatim search, UK-biased), or tap-and-hold on the map to drop a pin.

### Who's who without accounts (builder's call)
On first open, the device asks "Who are you?" with the five names (editable in Settings) and remembers the answer. It's only used for "added by" labels and to-do assignees.

### Sharing & data
- Data lives in Firestore under `trips/<long random trip code>/<collection>/<id>`, with one document per item so simultaneous edits don't overwrite each other.
- The link looks like `https://<user>.github.io/uk-trip/#<tripcode>`. Security rules allow read/write only to documents inside a trip, and listing trips is blocked, so the code itself acts as the key.
- Settings: trip name, dates, the five traveler names, a "Copy share link" button.

### Offline
- A service worker caches the app itself, and Firestore's offline persistence keeps the data on each device.
- Map tiles you've viewed are cached (with a size cap). An "Offline" badge shows when there's no signal.

### Tech (builder's calls)
- Plain HTML/CSS/JavaScript modules with no build step. Firebase JS SDK and Leaflet are loaded from a CDN and cached by the service worker.
- Hosted on GitHub Pages from a new repo. The user creates the Firebase project with step-by-step guidance and pastes its public web config into `config.js`. That config is not secret; the security rules protect the data.
- Mobile-first layout, large tap targets, light/dark modes.

## Left to the builder
Visual styling, exact Ideas list content, tile cache size, empty-state wording.

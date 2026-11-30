# Feature: Ziyarat Planner (map, opening times, route)

You are working in my Umrah Trip Planner monorepo. **Read the existing code first and copy its style exactly.** Don't rewrite anything unrelated. Work in small steps, run the tests after each step, and update the docs at the end (see "Docs to keep updated").

## What the feature is
A new **Ziyarat** tab on the trip page. The pilgrim sees the well-known places to visit in Madinah and Makkah on a map and in a list, sees whether each place is open now and the best time to go, ticks the places they want, and gets a suggested visiting order with distances, an estimated travel time and an "Open route in Google Maps" button. They can save a plan for a day of their trip.

## My code style (follow it exactly)
Look at these files before writing anything, and write new code the same way:
- **Server** (CommonJS, Express 5, Mongoose 9):
  - Business rules go in **pure services** in `server/src/services` (no database, no network, no `Date.now()` inside; pass `now` in). Examples: `crowdService.js`, `bestTimesService.js`, `miqatService.js`, `reminderService.js`.
  - Static reference data goes in `server/src/data/*.js` (see `hotels.js`: a plain `module.exports = [...]` with a short comment on top saying what the data is and how reliable it is).
  - Public endpoints that need no login and no database go in `server/src/routes/planning.js`, using the same `bad(res, err)` pattern and `dateRange()` helper. Add their paths to the `NO_DB` list in `server/api/index.js`.
  - Logged-in endpoints that change a trip go through `tripController` / `tripService` and the existing trip routes, with `throw httpError(status, message)` (`utils/http.js`) and the central error handler. Controllers stay thin.
  - Comments are short and explain **why**, not what. One-line JSDoc on exported functions.
- **Client** (React 19, Vite, Tailwind v4, react-i18next):
  - Trip tabs live in `client/src/components/trip/*Tab.jsx` and are registered in the `TABS` and `TAB_ICONS` maps in `client/src/pages/TripDetail.jsx`. Each tab gets `{ trip, setTrip, setError }`.
  - Use the shared UI from `components/ui` (`Alert`, `Section`, `Field`, `OptionButton`, `Loading`, `Skeleton`), the `Icon` component, the `card` class, the `useFetch` hook, and `api` / `errorMessage` from `api/client.js`.
  - Every visible string goes through `t()`, with keys in **both** `client/src/i18n/locales/en.json` and `ar.json`.
  - RTL: use logical Tailwind classes (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`), never `ml-`/`mr-`/`left-`/`right-`. Numbers use the same `Intl` style as `utils/format.js` / `utils/geo.js` (Latin digits in Arabic).
  - Reuse `distanceMeters`, `formatDistance`, `mapsUrl` and `getPosition` from `client/src/utils/geo.js` instead of writing new ones.
  - Heavy code is lazy-loaded (see `App.jsx`). The map must be lazy-loaded too, so it is not in the first download.
- **Tests**: Jest unit tests in `server/tests/*.test.js` with fixed dates; integration tests in `server/tests/integration/*.itest.js` (node:test + supertest + in-memory MongoDB, helpers in `setup.js` / `expect.js`).

## 1. Data: `server/src/data/ziyarat.js`
A list of places. Each place:
```js
{
  id: 'quba',                       // stable slug, used in saved plans
  city: 'Madinah',                  // 'Madinah' | 'Makkah'
  name: 'Masjid Quba',
  nameAr: 'مسجد قباء',
  category: 'mosque',               // 'mosque' | 'mountain' | 'cemetery' | 'historic' | 'museum' | 'holy-site'
  lat: 24.4393, lng: 39.6173,       // approximate, see note below
  hours: { type: 'prayer' },        // see "Opening times"
  visitMinutes: 45,                 // typical time spent there
  bestTime: 'Saturday morning, or after Fajr to avoid crowds',  // short, practical
  note: 'Praying two rak\'ahs in Masjid Quba is a Sunnah.',      // one or two facts, no rulings
  noteAr: '...',
  bestTimeAr: '...',
  menOnly: false,                   // true where women can't enter (e.g. Jannat al-Baqi)
}
```
Include these places (approximate coordinates; **verify every coordinate on a map before release** and keep the comment saying they are approximate):

**Madinah**
| id | Name | Arabic | lat, lng (approx.) | hours | Notes to include |
| --- | --- | --- | --- | --- | --- |
| `nabawi` | Masjid an-Nabawi (start point) | المسجد النبوي | 24.4672, 39.6112 | always | Start point only, not a stop |
| `quba` | Masjid Quba | مسجد قباء | 24.4393, 39.6173 | prayer | First mosque built in Islam; praying two rak'ahs there is a Sunnah |
| `qiblatayn` | Masjid al-Qiblatayn | مسجد القبلتين | 24.4843, 39.5791 | prayer | Where the qiblah changed to the Kaaba |
| `uhud` | Mount Uhud and the Martyrs' cemetery (Sayyid al-Shuhada) | جبل أحد ومقبرة الشهداء | 24.5056, 39.6150 | always (open area) | Site of the Battle of Uhud; Hamza (RA) is buried there |
| `seven-mosques` | The Seven Mosques (al-Khandaq) | المساجد السبعة | 24.4794, 39.5989 | prayer | Area of the Battle of the Trench |
| `baqi` | Jannat al-Baqi | بقيع الغرقد | 24.4672, 39.6170 | fixed: after Fajr and after Asr, varies | Men only; visiting is short and supervised |
| `ghamama` | Masjid al-Ghamama | مسجد الغمامة | 24.4655, 39.6083 | prayer | Near the Prophet's mosque; Eid prayer place |

**Makkah**
| id | Name | Arabic | lat, lng (approx.) | hours | Notes to include |
| --- | --- | --- | --- | --- | --- |
| `haram` | Masjid al-Haram (start point) | المسجد الحرام | 21.4225, 39.8262 | always | Start point only, not a stop |
| `nour` | Jabal al-Nour (Cave of Hira) | جبل النور (غار حراء) | 21.4576, 39.8593 | always (open area) | Where the first revelation came. The climb takes about 1–1.5 hours each way; go after Fajr, take water, not for people with heart or knee problems |
| `hira-district` | Hira Cultural District | حي حراء الثقافي | 21.4560, 39.8560 | fixed, varies (ticketed) | Museum about the revelation at the foot of Jabal al-Nour |
| `thawr` | Jabal Thawr | جبل ثور | 21.3776, 39.8500 | always (open area) | The cave where the Prophet ﷺ and Abu Bakr (RA) hid during the Hijrah; a hard climb |
| `mina` | Mina | منى | 21.4133, 39.8933 | always (open area) | Tent city used during Hajj |
| `muzdalifah` | Muzdalifah | مزدلفة | 21.3833, 39.9372 | always (open area) | Between Mina and Arafat |
| `arafat` | Arafat and Jabal al-Rahmah | عرفات وجبل الرحمة | 21.3549, 39.9841 | always (open area) | Plain of Arafat, main pillar of Hajj |
| `aisha` | Masjid Aisha (at-Tan'eem) | مسجد عائشة (التنعيم) | 21.4724, 39.7843 | always | The nearest miqat for people inside Makkah who want to do another Umrah |
| `jiranah` | Masjid al-Ji'ranah | مسجد الجعرانة | 21.5638, 39.9555 | prayer | Another miqat for people inside Makkah |

Content rules:
- Facts only, short, and widely agreed. **Never say a place has a special ritual or extra reward unless it is in an authentic hadith** (Quba is the main one). No claims that visiting Mina, Arafat, Jabal al-Nour or the caves is a religious act. Add one line in the UI: "Visiting these places is not part of Umrah."
- **Never invent exact opening hours or ticket prices.** Where hours change (Baqi, the Hira Cultural District, museums), say "Hours change, check before you go" and store `hoursCheckedOn: '2026-11-27'`.

## 2. Pure service: `server/src/services/ziyaratService.js`
- `listPlaces(city)`: places for that city, without the start points; throw `Error` for an unknown city (same style as `miqatService`).
- `startPoint(city)`: Masjid an-Nabawi or Masjid al-Haram.
- `openStatus(place, now, prayerTimesForDay)` → `{ status: 'open' | 'closed' | 'check' | 'outdoor', label }`:
  - `always` → open; open-area places → `outdoor` with a heat warning between 11:00 and 16:00 Saudi time.
  - `prayer` (mosques) → open from Fajr until one hour after Isha, using `prayerTimes(city, date)` from `prayerTimesService`.
  - `fixed` with changing hours → `check`.
  - Use Asia/Riyadh time everywhere, like `reminderService` does.
- `distanceMeters(a, b)` (haversine, same formula as the client's `utils/geo.js`).
- `planRoute({ city, start, placeIds })` → `{ stops: [{ place, legMeters, legMinutes, arriveOffsetMin }], totalMeters, driveMinutes, visitMinutes, totalMinutes }`:
  - Validate the ids (unknown id → `Error`), max 8 stops, no duplicates.
  - Order the stops with **nearest neighbour** from the start point (simple and easy to explain). Keep this in its own function, so a better algorithm can replace it later.
  - Travel time is an **estimate**: straight-line distance × 1.4 (road factor) at 30 km/h in the city. Name these constants at the top of the file with a comment saying they are estimates.
- `googleMapsDirectionsUrl(start, stops)`: `https://www.google.com/maps/dir/?api=1&origin=lat,lng&destination=lat,lng&waypoints=lat,lng|lat,lng&travelmode=driving` (URL-encode the waypoints).

## 3. Endpoints
Public (in `planning.js`, add the paths to `NO_DB`):
- `GET /api/ziyarat?city=Madinah&date=YYYY-MM-DD` → places with `openStatus` for that date (`now` = the current time if the date is today, else 09:00 Saudi time on that date).
- `GET /api/ziyarat/route?city=Madinah&places=quba,uhud,qiblatayn&fromLat=&fromLng=` → `planRoute` result plus `mapsUrl`. `fromLat`/`fromLng` are optional; without them the route starts at the Haram of that city. Validate the numbers and keep them inside Saudi Arabia.

Logged in (trip owner only, through the existing trip routes and `tripService`):
- Add `ziyarat: [{ day: Date, city, placeIds: [String], createdAt }]` to the `Trip` model (max 10 plans; the day must be inside the trip and the city must match the stay on that day — reuse the existing itinerary helpers).
- `PUT /api/trips/:id/ziyarat` `{ plans: [...] }` → validated in the service, returns the updated trip.
- Include `ziyarat` in the trip JSON the client already gets. **Do not** include it in the public share link unless it already shares the itinerary (check `getShared` and do the same as for stays).
- Add one line to `assistantPrompt.buildTripContext`: "Ziyarat planned: 28 Dec Madinah: Quba, Uhud", so the AI assistant knows the plan. Update its unit test.

## 4. Client
- Install `leaflet` and `react-leaflet` (versions that support React 19). Use **OpenStreetMap tiles** (`https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png`) with the required attribution "© OpenStreetMap contributors". No API key. Import `leaflet/dist/leaflet.css` only inside the lazy map component. Fix Leaflet's default marker icons for Vite (import the PNGs and set `L.Icon.Default`), or use `L.divIcon` with the stop number.
- `client/src/components/trip/ZiyaratTab.jsx`, registered in `TABS` and `TAB_ICONS` (label "Ziyarat" / "الزيارات"):
  - City switch (Madinah / Makkah), defaulting to the city of the selected day's stay. Day picker limited to the trip's dates.
  - **List** of places as cards: name (Arabic name under it), category icon, open-status badge ("Open now", "Closed", "Outdoor – hot at midday", "Check hours"), best time, visit length, note, "Men only" badge, a checkbox to add it to today's route, and a "Directions" link (`mapsUrl`).
  - **Map** (`ZiyaratMap.jsx`, loaded with `React.lazy` + `Suspense` showing a `Skeleton`): markers for all places, numbered markers and a polyline in visiting order for the selected ones, the start point marked. The map fits all markers. Height about 360 px on mobile; the list stays usable without the map.
  - "Start from: the Haram / my current location". The location option uses `getPosition()` only after the user clicks, and shows a clear message if permission is denied.
  - **Route summary** under the map: stops in order with leg distance and minutes, total distance, estimated driving time + visiting time, the heat warning if needed, "Times are estimates", and a big **"Open route in Google Maps"** button.
  - "Save to my trip" → `PUT /api/trips/:id/ziyarat`, then `setTrip(updated)`. Show saved plans for each day with "Load" and "Delete".
  - Show the line "Visiting these places is not part of Umrah" and "Hours change, check before you go" where they apply.
- Everything translated in `en.json` and `ar.json`, and correct in RTL (the map itself stays left-to-right; the cards and summary mirror).
- Check the first-download size didn't grow: run `npm run build` in `client` and compare the main chunk with before. The Leaflet code must be in its own chunk.

## 5. Tests
- Unit (`server/tests/ziyaratService.test.js`), with fixed dates:
  - every place has an id, both names, a city, a category, and coordinates inside a box around its city (Madinah: lat 24.3–24.6, lng 39.4–39.8; Makkah: lat 21.3–21.6, lng 39.7–40.1); ids are unique
  - `openStatus`: a mosque is closed at 02:00 and open at 10:00 Saudi time; an outdoor place shows the heat warning at 13:00; a `fixed` place returns `check`
  - `planRoute`: nearest-neighbour order is right for a small hand-made example; totals add up; unknown id, duplicate id and more than 8 stops throw
  - `googleMapsDirectionsUrl` puts the start as origin, the last stop as destination and the others as waypoints
- Integration (`server/tests/integration/ziyarat.itest.js`): the public endpoints return 200 / 400 for good and bad input; `PUT /api/trips/:id/ziyarat` saves a plan, rejects a day outside the trip or a wrong city (400), and returns 404 for someone else's trip.
- All existing tests must still pass (`npm test` in `server`).

## 6. Docs to keep updated
These files track the project's work. Update them as part of this feature, in the same style they already use:
- `README.md`:
  - the feature list at the top and the "Features" section: add the Ziyarat Planner
  - the problem → feature table: add a row such as "Which places should I visit in Madinah, and in what order?"
  - the architecture tree: the new data file, service, tab, map component and test files
  - the API table: the new endpoints
  - the tech stack row: Leaflet + OpenStreetMap
  - the test count line (`npm test  # x unit + y integration tests`) with the real new numbers
  - add a screenshot placeholder line for `docs/screenshots/ziyarat.jpg` (I will add the image)
- `server/.env.example`: nothing new is needed; say so in your summary.
- Keep the code comments up to date where you change existing functions (e.g. `buildTripContext`).

## Rules
- Follow my existing code style; don't reformat files you don't need to change.
- No new paid services or API keys. No new backend package; only `leaflet` and `react-leaflet` on the client.
- No invented opening hours, prices or religious claims (see the content rules).
- Keep business logic in pure services, controllers thin, errors through `httpError`.
- At the end, show me: the files you changed, the new test counts, the main bundle size before and after, and how to try the feature locally.

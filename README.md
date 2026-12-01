# 🕋 Umrah Trip Planner

A full-stack MERN app that helps pilgrims (zaireen) plan and perform Umrah: a **Makkah + Madinah itinerary** with hotels and intercity transport, **prayer times** with the **quietest time for Tawaf**, **miqat guidance**, a step-by-step **Umrah companion with Tawaf and Sa'i round counters**, **passport and vaccine checks** for every traveller, a **budget and expense tracker** in your home currency, a **read-only link to share the plan with family**, and **group mode** for families and Umrah groups: join by code or QR, a **bilingual lost-pilgrim card**, **meeting points**, opt-in **live location**, and a **leader dashboard** (CSV import, QR roll call, announcements, shared Tawaf/Sa'i progress). Fully bilingual (**English / Arabic**) with a mirrored right-to-left layout.

**Live demo:** https://umrah-trip-planner.vercel.app · **API:** https://umrah-trip-planner-api.vercel.app/api/health

## Screenshots

| Group mode: members & live location | Lost-pilgrim card (Arabic + English, QR) |
| --- | --- |
| ![Group members](docs/screenshots/group-members.jpg) | ![Lost card](docs/screenshots/lost-card.jpg) |

| Meeting points | Group page (Arabic, RTL) | Public card behind the QR code |
| --- | --- | --- |
| ![Meeting points](docs/screenshots/group-meeting.jpg) | ![Group in Arabic](docs/screenshots/group-ar.jpg) | ![Public lost card](docs/screenshots/lost-card-public-ar.jpg) |

| Trip overview | Prayer times & best time for Tawaf |
| --- | --- |
| ![Overview](docs/screenshots/overview.jpg) | ![Prayer times](docs/screenshots/prayer.jpg) |

| Ziyarat planner | Leader dashboard |
| --- | --- |
| ![Ziyarat](docs/screenshots/ziyarat.jpg) | ![Leader dashboard](docs/screenshots/leader-dashboard.jpg) |

| Umrah guide (Arabic, RTL) | Budget & expenses |
| --- | --- |
| ![Umrah guide in Arabic](docs/screenshots/guide-ar.jpg) | ![Budget](docs/screenshots/budget.jpg) |

| Travellers & document checks | Wizard: intercity transport | Shared plan (Arabic) |
| --- | --- | --- |
| ![Travellers](docs/screenshots/travellers.jpg) | ![Transport step](docs/screenshots/wizard-transport.jpg) | ![Shared plan](docs/screenshots/share-ar.jpg) |

## Problems it solves

| Pilgrim problem | Feature |
| --- | --- |
| "How much will the whole trip cost, Madinah and Makkah together?" | Multi-city itinerary (up to 6 stays) with hotel per stay, Haramain train / bus / private car between cities, 15% VAT on hotels, total in SAR **and** your home currency |
| "When is the Haram least crowded?" | Prayer times for every day (Umm al-Qura method) with a crowd badge per prayer and the **best window for Tawaf** (Fridays, Ramadan and summer heat taken into account) |
| "Where do I put on ihram?" | **Miqat guidance** from your origin region and route (e.g. Pakistan → Yalamlam; Madinah first → Dhul Hulayfah), including the train caveat |
| "I lost count of my rounds!" | **Umrah companion**: ihram → Tawaf (7) → Sa'i (7, Safa↔Marwah direction shown) → Halq/Taqsir, with big tap counters, the Talbiyah, and rites enforced in order. Counts completed Umrahs |
| "Will my passport be accepted?" | **Document checks**: passport must be valid 6 months after arrival, meningitis vaccine required, missing travellers flagged. Only the expiry date is stored, never the passport number |
| "Are we over budget?" | **Budget planner** (flights, visa, food per person per day, ziyarat, shopping) + **expense tracker** with spent-vs-planned per category; enter expenses in SAR or your currency |
| "My family wants to know where we are staying." | **Share link**: read-only itinerary + prayer times, no private data, can be revoked |
| "What do I still need to prepare?" | Default 12-item preparation checklist |
| "My elderly father got separated from us in the crowd." | **Group mode**: a leader creates a group, everyone joins with a 6-letter code or QR. Each member gets a **printable lost card** in Arabic + English (name, group, leader's phone, today's hotel with its Arabic name and address, next meeting point, Saudi emergency number, QR code) to show Haram security or a taxi driver |
| "Where do we meet after Isha?" | **Meeting points** set by the leader (place, time, note), shown to everyone and on the lost card |
| "Where is everyone right now?" | **Opt-in live location** for 15–120 minutes: members see each other's last position, distance and a map link; it switches off by itself |
| "Is everyone on the bus?" | **Leader dashboard**: import the group from a spreadsheet, scan each lost-card QR (or tick by hand), and see who is still missing, with a call button |
| "Which places should I visit in Madinah, and in what order?" | **Ziyarat planner**: a map and a nearest-stop route for Madinah and Makkah, with opening status, a Google Maps link, and the plan saved on the trip. Visiting these places is not part of Umrah |

## Features (technical)

- **Auth**: register / login with bcrypt-hashed passwords and JWT (7 days). Token in `localStorage`, attached by an Axios interceptor; a 401 logs the user out.
- **Pricing on the server only**: `POST /api/trips/quote` and `POST /api/trips` use the same `calculateItineraryCost()`, so the review screen shows exactly what is saved.
  - hotels: `nights × price × ceil(people / 2) rooms` per stay, then **+15% VAT**
  - transport (VAT included): train SAR 160 / person, bus SAR 80 / person, private car SAR 550 / car of 4
- **Itinerary validation**: 1–6 stays, each ≥ 1 night, in date order without overlap, ≤ 90 nights (Umrah visa), hotel must be in the stay's city, a transport mode for every city change, warning if there is no Makkah stay.
- **Prayer times** computed astronomically (no external API): Fajr at 18.5°, Asr standard, Isha = Maghrib + 90 min (120 in Ramadan), Saudi time. Verified against published Makkah timetables in tests.
- **Crowd + best time** rules: Fridays, Ramadan and Maghrib/Isha are High; Fajr/Dhuhr on Saturday Medium; mid-morning usually quietest; summer afternoons flagged for heat. Ramadan detection uses the Umm al-Qura Hijri calendar from `Intl`.
- **Ritual state machine** on the server: Sa'i can't start before 7 Tawaf rounds, Halq not before 7 Sa'i rounds, "complete" only when all steps are done. The client saves optimistically and queues requests so fast taps arrive in order.
- **Currency conversion**: SAR → USD (official 3.75 peg), PKR, INR, BDT, IDR, MYR, GBP, EUR, TRY, EGP, AED (approximate reference rates).
- **Legacy data migration**: trips created by the first version (single city/hotel) are upgraded to the multi-stay format the first time they are read.
- **Bilingual UI** with react-i18next (incl. Arabic plural forms), `dir="rtl"` and Tailwind logical properties; Hijri dates shown next to Gregorian.
- **Group mode**:
  - 6-character join codes from an unambiguous alphabet (no 0/O, 1/I/L), unique per group; the leader can issue a new code, which invalidates the old one.
  - Roles: the leader manages meeting points, the linked trip, imports and roles; an assistant can run roll call and see phones, bus and room; members can edit their own details or leave.
  - The group's hotel for *today* comes from the leader's itinerary (`currentStay`), so the lost card is always up to date.
  - Each member has a random 32-hex `cardToken`; the QR opens a public card that never includes locations or the join code. Imported pilgrims with no account get the same card, and keep it if they later join with the same phone.
  - Live location: only fixed durations (15/30/60/120 min), server-side expiry, positions older than 5 minutes flagged as stale, positions sent at most every 30 s while the page is open, the group page refreshes every 20 s.
  - Hotel Arabic names/addresses fall back to the seed data, so older databases need no migration.
- **Reminders (Web Push)**: meeting points 5 minutes ahead, transfers, hotel check-out, passport expiry, the Nusuk permit, and optional prayer times. Rules live in `reminderService` (no database). Delivery is `runDueNotifications(now)`, which is safe to call repeatedly.
- **AI Pilgrim Assistant**: a logged-in chat that answers practical Umrah questions from the selected trip. Answers stream from OpenRouter, are marked as guidance rather than a fatwa, and stop at a daily question limit.
- **Ziyarat planner**: places in Madinah and Makkah with approximate coordinates, open / closed / outdoor status from prayer times, a nearest-stop driving estimate, and an OpenStreetMap view. Plans (up to 10, 8 stops each) are saved on the trip. No extra API key.
- **Group leader dashboard**:
  - CSV import (English or Arabic headers, up to 250 rows) for pilgrims who have no account. Duplicates and bad rows are skipped. Each new person gets a printable lost card.
  - QR roll call for the leader or an assistant: one open call at a time, missing people listed first with a call button, manual ticks, and an offline queue that retries when the phone is back online. Scanning the same card twice does not count twice.
  - Announcements: one message, saved in the app and sent as a push. 10 per group per Saudi day.
  - Tawaf and Sa'i progress only for members who turn sharing on. Turning it off clears what the leader could see. Plain members never see other people's phones, bus, room or progress.
- **Clean architecture**: thin Express controllers that `throw httpError(...)`; business rules in pure services (`tripService`, `groupService`, `ritualService`, `costService`, `reminderService`…) that are unit-tested without a database. Client pages use React Query hooks and shared UI (`Alert`, `Section`, `Field`, `OptionButton`, `Tabs`); the wizard is one component per step; heavy pages (including the QR scanner) are code-split with `React.lazy`.

## Tech stack

| Layer | Tools |
| --- | --- |
| Frontend | React 19, Vite, Tailwind CSS v4, React Router, TanStack Query, Axios, Zod, i18next / react-i18next, Leaflet, OpenStreetMap, papaparse, jsqr (camera QR uses `BarcodeDetector` when the browser has it) |
| Backend | Node.js, Express 5, Mongoose, JSON Web Tokens, bcryptjs, dotenv, cors, web-push |
| Database | MongoDB Atlas |
| Testing | Jest + Supertest (unit / HTTP), Node test runner + mongodb-memory-server (integration) |
| Hosting | Vercel (client and serverless API), auto-deploy on push |

## Project structure

```
umrah-trip-planner/
├── client/
│   ├── src/api/                   one React Query hook per endpoint, Axios, Zod checks
│   ├── src/components/ui/         Alert, Loading, Section, Field, OptionButton
│   ├── src/components/            Layout, Tabs, AuthForm, CrowdBadge, LanguageSwitcher, MiqatCard, ProtectedRoute
│   ├── src/components/wizard/     one component per wizard step
│   ├── src/components/trip/       OverviewTab, PrayerTab, GuideTab, BudgetTab, TravellersTab, ChecklistTab, ZiyaratTab, ZiyaratMap
│   ├── src/components/group/      MembersTab, MeetingTab, SettingsTab, DashboardTab, QrScanner, LostCardView, QrCode
│   ├── src/context/AuthContext.jsx
│   ├── public/                    sw.js, manifest.webmanifest, icons, samples/group-members.csv
│   ├── src/hooks/                 useLocationSharing, usePushNotifications, useMeetingAlarm, useAssistantChat, useBusy
│   ├── src/i18n/                  en.json, ar.json
│   ├── src/pages/                 Login, Register, Dashboard, NewTrip, TripDetail, SharedTrip,
│   │                              Groups, GroupDetail, JoinGroup, LostCard, NotificationSettings, Assistant
│   ├── src/utils/                 format, itinerary, geo, memberImport
│   └── vercel.json
├── server/
│   ├── api/index.js               Vercel serverless entry
│   ├── src/app.js                 Express app + central error handler
│   ├── src/controllers/           auth, trip, group, notification, assistant (thin: validate → service → respond)
│   ├── src/models/                User, Hotel, Trip, Group, PushSubscription, NotificationLog,
│   │                              AssistantConversation, AssistantUsage, AssistantFeedback
│   ├── src/routes/                auth, hotels, trips, groups, notifications, assistant, cron, planning
│   ├── src/data/                  hotels, ziyarat places
│   ├── src/services/              trip, group, ritual, hotel, cost, crowd, prayerTimes, bestTimes,
│   │                              miqat, budget, currency, document, checklist, reminder, notification,
│   │                              assistantPrompt, assistant, openRouterClient, ziyarat
│   ├── src/utils/http.js          httpError, validate, assertId, cleanString
│   ├── src/seed.js                8 hotels (upsert, safe to re-run)
│   └── tests/                     Jest unit tests (incl. groupDashboard.test.js) + integration/ (node:test, in-memory MongoDB)
└── docs/screenshots/
```

## Getting started

```bash
git clone https://github.com/abeelmazhar/Umrah-Trip-Planner.git
cd Umrah-Trip-Planner
npm run install:all
cp server/.env.example server/.env   # fill MONGO_URI and JWT_SECRET
npm run seed                         # 8 hotels
npm run dev:server                   # http://localhost:5000
npm run dev:client                   # http://localhost:5173
npm test                             # 137 unit + 40 integration tests
```

| Variable | Where | Description |
| --- | --- | --- |
| `MONGO_URI` | server | MongoDB Atlas connection string (secret) |
| `JWT_SECRET` | server | Long random string used to sign tokens (secret) |
| `JWT_EXPIRES_IN` | server | Token lifetime, e.g. `7d` |
| `CLIENT_ORIGIN` | server | Allowed CORS origin(s), comma-separated |
| `PORT` | server (local) | API port, default `5000` |
| `VITE_API_URL` | client (production) | API base URL; empty locally (Vite proxies `/api`) |
| `VAPID_PUBLIC_KEY` | server | Web Push public key (`npm run vapid --prefix server`) |
| `VAPID_PRIVATE_KEY` | server | Web Push private key (secret, never commit it) |
| `VAPID_SUBJECT` | server | `mailto:` contact shown to the push service |
| `CRON_SECRET` | server | Bearer token for `POST /api/cron/notifications` (secret) |
| `OPENROUTER_API_KEY` | server | OpenRouter API key for the pilgrim assistant (secret, never sent to the browser) |
| `ASSISTANT_MODEL` | server | OpenRouter model id, default `anthropic/claude-opus-5.5` |
| `ASSISTANT_DAILY_LIMIT` | server | Questions per user per Saudi day, default `30` |

## API

All responses are JSON. 🔒 = requires `Authorization: Bearer <token>`.

| Method | Endpoint | Auth | Description |
| --- | --- | --- | --- |
| GET | `/api/health` | | Health check |
| POST | `/api/auth/register` | | `{ name, email, password, preferredLanguage? }` → `{ token, user }` |
| POST | `/api/auth/login` | | `{ email, password }` → `{ token, user }` |
| GET / PATCH | `/api/auth/me` | 🔒 | Current user / save `preferredLanguage` |
| GET | `/api/hotels?city=Makkah` | | Hotels, nearest to the Haram first |
| POST | `/api/trips/quote` | 🔒 | Price an itinerary without saving (stays, transfers, VAT, miqat, home-currency total) |
| POST | `/api/trips` | 🔒 | `{ title?, people, originRegion, homeCurrency, stays: [{ city, hotelId, checkIn, checkOut }], transferModes: [] }` |
| GET | `/api/trips` | 🔒 | My trips, each with `insights` (route, miqat, budget, spending, document checks, currency) |
| GET / DELETE | `/api/trips/:id` | 🔒 | One trip / delete it |
| PATCH | `/api/trips/:id` | 🔒 | Update `title`, `originRegion`, `homeCurrency`, `travellers[]`, `budget{}` |
| PATCH | `/api/trips/:id/checklist/:itemId` | 🔒 | `{ done }` |
| POST | `/api/trips/:id/expenses` | 🔒 | `{ category, amountSAR, note? }` |
| DELETE | `/api/trips/:id/expenses/:expenseId` | 🔒 | Remove an expense |
| PATCH | `/api/trips/:id/ritual` | 🔒 | `{ ihram?, tawafRounds?, saiRounds?, halq? }` or `{ action: "complete" \| "reset" }` |
| POST / DELETE | `/api/trips/:id/share` | 🔒 | Create / revoke a read-only share link |
| GET | `/api/share/:token` | | Shared itinerary (no travellers, budget or expenses) |
| POST | `/api/groups` | 🔒 | Create a group `{ name, leaderPhone?, tripId? }` (you become leader) |
| GET | `/api/groups` | 🔒 | My groups (role, member count, who is sharing, next meeting point) |
| POST | `/api/groups/join` | 🔒 | `{ code, phone? }` join by code |
| GET | `/api/groups/:id` | 🔒 | Group: today's hotel, members with live locations, meeting points, my lost card |
| PATCH / DELETE | `/api/groups/:id` | 🔒 leader | Rename, leader phone, linked trip / delete group |
| POST | `/api/groups/:id/code` | 🔒 leader | New join code (old one stops working) |
| PATCH | `/api/groups/:id/me` | 🔒 | My name, phone, and `shareProgress` (Tawaf/Sa'i visible to the leader) |
| DELETE | `/api/groups/:id/members/:memberId` | 🔒 | Leader removes a member, or a member leaves |
| POST | `/api/groups/:id/members/import` | 🔒 leader | `{ rows }` from a CSV → `{ added, skipped, errors }` |
| GET | `/api/groups/:id/members/export.csv` | 🔒 leader | CSV of names, phones, bus, room and lost-card links |
| PATCH | `/api/groups/:id/members/:memberId` | 🔒 leader | Set `assistant` or `member`, plus bus, room, note, name, phone |
| POST | `/api/groups/:id/roll-calls` | 🔒 leader/assistant | `{ title }` starts the one open roll call (409 if one is already open) |
| GET | `/api/groups/:id/roll-calls/:rollId` | 🔒 leader/assistant | Present and missing lists |
| POST | `/api/groups/:id/roll-calls/:rollId/check` | 🔒 leader/assistant | `{ scan }` (lost-card QR) or `{ memberId }`. A repeat scan stays counted once. Another group's card is 404 |
| DELETE | `/api/groups/:id/roll-calls/:rollId/check/:memberId` | 🔒 leader/assistant | Undo a check |
| POST | `/api/groups/:id/roll-calls/:rollId/close` | 🔒 leader/assistant | Close the roll call |
| POST | `/api/groups/:id/announcements` | 🔒 leader | `{ text }` saved and pushed. 10 per group per Saudi day (429) |
| GET | `/api/groups/:id/announcements` | 🔒 | Announcements for everyone in the group |
| GET | `/api/groups/:id/dashboard` | 🔒 leader/assistant | Counts, open roll call, progress, last 5 announcements |
| POST / DELETE | `/api/groups/:id/meeting-points[/:pointId]` | 🔒 leader | Add / remove a meeting point |
| PUT | `/api/groups/:id/location` | 🔒 | `{ lat, lng, accuracy?, minutes? }` start (with minutes) or update sharing |
| DELETE | `/api/groups/:id/location` | 🔒 | Stop sharing and forget the position |
| GET | `/api/lost/:token` | | Public lost card behind the QR code (no location, no join code) |
| GET | `/api/notifications/vapid-public-key` | | Public key the browser uses to subscribe |
| POST | `/api/notifications/subscribe` | 🔒 | Upsert this device's push subscription |
| POST | `/api/notifications/unsubscribe` | 🔒 | `{ endpoint }` remove this device |
| GET / PUT | `/api/notifications/preferences` | 🔒 | Reminder toggles, prayer lead time, quiet hours |
| POST | `/api/notifications/test` | 🔒 | Send a test push to the current user's devices |
| POST | `/api/cron/notifications` | cron | `Authorization: Bearer <CRON_SECRET>`. Runs due reminders. 401 without the secret |
| GET | `/api/assistant/status` | 🔒 | `{ enabled, dailyLimit, usedToday }`. `enabled` is false until `OPENROUTER_API_KEY` is set |
| GET / DELETE | `/api/assistant/conversation?tripId=` | 🔒 | Saved chat for that trip, or for no trip. 404 if the trip is not yours |
| POST | `/api/assistant/chat` | 🔒 | `{ question, tripId?, language }` → Server-Sent Events (`delta`, `done`, `refusal`, `error`) |
| POST | `/api/assistant/feedback` | 🔒 | `{ tripId?, messageIndex, rating: up\|down, comment? }` |
| GET | `/api/prayer-times?city=&date=&days=` | | Prayer times (up to 31 days) |
| GET | `/api/best-times?city=&date=&days=` | | Prayer times + crowd per prayer + quiet windows + heat warning |
| GET | `/api/crowd?date=&prayer=` | | Crowd level for a date (and prayer) |
| GET | `/api/miqat?origin=&firstCity=` | | Miqat for an origin region and first city |
| GET | `/api/ziyarat?city=&date=` | | Places for Madinah or Makkah with open / closed / outdoor status |
| GET | `/api/ziyarat/route?city=&places=&fromLat=&fromLng=` | | Nearest-stop route, estimated time, and a Google Maps link. Start is the Haram unless a Saudi location is sent |
| PUT | `/api/trips/:id/ziyarat` | 🔒 | `{ plans: [{ day, city, placeIds }] }` save up to 10 plans. The day must fall on that city's stay |
| GET | `/api/meta` | | Transport prices, origin regions, currencies, expense categories |

## Reminders & notifications

Reminders are Web Push messages. Times in the text are Saudi time (Asia/Riyadh, UTC+3). A reminder is sent only in a short window after it becomes due (15 minutes, or 5 minutes for a meeting), so a missed cron run does not deliver it hours late. Each reminder has a deterministic key, stored in `NotificationLog` before it is sent, so a second run does not send it again. Editing a meeting time changes the key; deleting the meeting point means it is no longer generated.

| Reminder | When | Notes |
| --- | --- | --- |
| Group meeting | 5 minutes before `time` | Urgent. If it was added inside that 5 minutes, it is sent on the next run as long as the time has not passed. |
| Transfer | 20:00 the evening before, and 2 hours before departure | Departure is 10:00 on the travel date (the itinerary stores a date, not a clock time). "Wear ihram before boarding" is added only for a train/bus/taxi **to Makkah** when ihram is not done yet. |
| Hotel check-out | 20:00 the evening before, and 09:00 on the day | Names the hotel and city. |
| Passport | On the next cron run, and again at 09:00 thirty days before the trip | Only when the expiry is less than 6 months after the trip ends. The text names the traveller and nothing else about the passport. |
| Nusuk permit | 09:00 each day, from 7 days before the start until the start date | Stops once the Nusuk checklist item is done. |
| Prayer times | `minutesBefore` the selected prayer (default 15, off until you opt in) | Only on days a stay puts you in Makkah or Madinah. |

Quiet hours (off by default, 23:00–04:00) skip the non-urgent reminders. Meeting, transfer and Fajr reminders are never skipped.

**iPhone:** Web Push works only after the site is added to the Home Screen, on iOS 16.4 or later. The settings page explains this when it detects Safari outside the installed app.

### Keys and environment

From the repo root:

```bash
npm run vapid --prefix server
```

Put the printed public and private keys in `server/.env` as `VAPID_PUBLIC_KEY` and `VAPID_PRIVATE_KEY`. Set `VAPID_SUBJECT` to a `mailto:` address (a placeholder is fine) and `CRON_SECRET` to a long random string. Do not commit `server/.env`.

On the Vercel **API** project (Root Directory `server`), add the same four variables: `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`. Redeploy after saving them.

Locally, `server/src/index.js` calls `runDueNotifications` every 60 seconds, so reminders work without an external scheduler. The Vercel entry (`server/api/index.js`) does **not** start a timer: a serverless function is frozen between requests, and the Hobby cron limit is once a day.

### cron-job.org (production, every minute)

1. Create a free account at [cron-job.org](https://cron-job.org).
2. Create a job with URL `https://umrah-trip-planner-api.vercel.app/api/cron/notifications` (your API host + `/api/cron/notifications`).
3. Method **POST**, schedule **every minute**.
4. Add the header `Authorization: Bearer <CRON_SECRET>` using the same secret stored in Vercel.
5. Save. A call without that header gets `401`. The JSON body is `{ checked, sent, skipped, failed }`.

## AI Pilgrim Assistant

A chat panel on the right of every logged-in page. The **Ask the assistant** button in the corner opens and closes it, and the same button on a trip opens the panel with that trip selected. The reply is in the language of the question. If a trip is selected, the answer can use that trip's cities, dates, hotels, transfers, today's prayer times, and Umrah progress.

Every answer is **guidance, not a fatwa**. The page says so, and religious answers tell the user to confirm with a qualified scholar or the Haram guidance desks. A medical emergency is answered by telling the user to call **911** or **997**.

**Privacy.** The server sends the question, recent chat, and a short trip summary to OpenRouter (city, hotel name, distance to the Haram, dates, transfer mode, prayer times, ihram / Tawaf / Sa'i progress, and the app language). OpenRouter forwards that to the model named in `ASSISTANT_MODEL`. The request does **not** include traveller names, passport dates, phone numbers, or emails. The API key stays on the server.

**Cost controls.** Each user gets `ASSISTANT_DAILY_LIMIT` questions per Saudi day (default 30). Answers are asked to stay around 150 words, and `max_tokens` is 1024. Chat is also limited to 10 requests per IP per minute. Without `OPENROUTER_API_KEY` the chat route returns `503`. The panel still opens and explains that, and sending a question waits until the key is set.

Create a key at [openrouter.ai/keys](https://openrouter.ai/keys), then set `OPENROUTER_API_KEY` in `server/.env` (and on the Vercel API project). `ASSISTANT_MODEL` defaults to `anthropic/claude-opus-5.5`. Any model id from the OpenRouter catalog works. Redeploy the API after saving the variables. The browser does not need a new env var.

## Deployment

Two Vercel projects from this one repository (free, no card). Every push to `main` redeploys both.

1. **MongoDB Atlas**: free cluster, database user, Network Access `0.0.0.0/0` (Vercel has no fixed IPs), seed the hotels.
2. **API**: Vercel project with Root Directory `server`, preset **Other** (so `api/index.js` with the cached DB connection is used). Env: `MONGO_URI`, `JWT_SECRET`, `JWT_EXPIRES_IN`, `CLIENT_ORIGIN`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`, `CRON_SECRET`, `OPENROUTER_API_KEY`, `ASSISTANT_MODEL`, `ASSISTANT_DAILY_LIMIT`. Then point cron-job.org at `POST /api/cron/notifications` (see above). The assistant function allows 60 seconds (`server/vercel.json`).
3. **Client**: Vercel project with Root Directory `client` (Vite). Env: `VITE_API_URL`. `client/vercel.json` rewrites deep links to `index.html`.
4. Put the client URL in the API's `CLIENT_ORIGIN` and redeploy.

`render.yaml` is kept as an optional alternative (Render asks for card verification).

## Notes

- Hotel prices, transport fares and exchange rates are illustrative reference values (update them in `server/src/data/hotels.js`, `costService.js` and `currencyService.js`).
- Crowd levels and best times are rule-based estimates, not live data. Miqat and ritual guidance is general; pilgrims should confirm with a scholar or group leader.
- `bcryptjs` is used instead of native `bcrypt` so installs work everywhere without build tools.

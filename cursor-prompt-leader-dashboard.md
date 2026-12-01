# Feature: Group leader dashboard with QR attendance

You are working in my Umrah Trip Planner monorepo. **Read the existing code first and copy its style exactly.** Don't rewrite anything unrelated. Work in small steps, run the tests after each step, and update the docs at the end (see "Docs to keep updated").

## What the feature is
Umrah companies move groups of 40 to 200 people. Group mode already has members, meeting points, live location and the bilingual lost-pilgrim card (with a QR code). This feature adds a **leader dashboard** inside a group so one leader can run a whole group:

1. **Import members from a spreadsheet (CSV)**, including elderly pilgrims who have no smartphone or account. Each imported member gets a lost-pilgrim card the leader can print.
2. **Roll call / QR attendance:** before the bus leaves, the leader (or an assistant) scans each pilgrim's lost-card QR code with the phone camera. The screen shows who is checked in and, most importantly, **who is missing**, with a call button.
3. **Announcements:** one message to the whole group, sent as a push notification and shown in the app.
4. **Tawaf and Sa'i progress:** the leader sees who has finished Tawaf and Sa'i (only for members who agreed to share it).

## My code style (follow it exactly)
Look at these files before writing anything:
- **Server** (CommonJS, Express 5, Mongoose 9):
  - Group code lives in `server/src/models/Group.js`, `server/src/services/groupService.js` (pure: parsing, validation, building views; no database, `now` passed in), `server/src/controllers/groupController.js` (thin; uses `loadGroup(req, { leaderOnly })`, `presentGroup`, `throw httpError(...)`), `server/src/routes/groups.js`.
  - Push notifications: reuse `notificationService` (`sendToSubscriptions`, `payloadFor`, `deliveryOptions`, `mapLimit`) and the `PushSubscription` model. Tests replace `pushTransport.sendNotification`, like `tests/integration/notifications.itest.js`.
  - Ritual progress is saved by `tripController.updateRitual` with `ritualService.applyRitualUpdate`.
  - The public lost card: `GET /api/lost/:token` (`getLostCard`), tokens are 32 hex characters.
  - Comments are short and explain **why**. One-line JSDoc on exported functions.
- **Client** (React 19, Vite, Tailwind v4, react-i18next):
  - The group page is `client/src/pages/GroupDetail.jsx` with tabs in a `TABS` map (`members`, `meeting`, `card`, `settings`) and components in `client/src/components/group/` (`MembersTab`, `MeetingTab`, `LostCardView`, `QrCode`, `SettingsTab`).
  - Use the shared UI from `components/ui` (`Alert`, `Section`, `Field`, `OptionButton`, `Loading`, `Skeleton`), the `Icon` component, the `card` class, `useFetch`, and `api` / `errorMessage` from `api/client.js`.
  - Every visible string through `t()`, with keys in **both** `en.json` and `ar.json`. Logical Tailwind classes only (`ms-`, `me-`, `ps-`, `pe-`, `start-`, `end-`). Heavy code lazy-loaded.
- **Tests**: Jest unit tests in `server/tests/*.test.js` with fixed dates; integration tests in `server/tests/integration/*.itest.js` (node:test + supertest + in-memory MongoDB, helpers in `setup.js` / `expect.js`).

## 1. Data model changes (`Group.js`)
- `memberSchema`:
  - `userId` becomes **optional**. Add `source: { type: String, enum: ['app', 'import'], default: 'app' }`. An imported member has no `userId` until they claim their place (see 2).
  - `role`: add `'assistant'` → `['leader', 'assistant', 'member']`. Assistants can run roll calls and see the member list with phones; only the leader can import, remove, send announcements and change roles.
  - Optional fields for imported members: `gender` (`male`/`female`), `bus` (max 20 chars), `room` (max 20 chars), `note` (max 120 chars).
  - `shareProgress: { type: Boolean, default: false }` and `progress: { tawafRounds: Number, saiRounds: Number, halq: Boolean, completedUmrahs: Number, updatedAt: Date }`.
- New sub-documents on the group (keep the group document small: cap them):
  - `rollCalls: [{ title (e.g. "Bus to Quba", max 80), createdBy (member id), createdAt, closedAt, checks: [{ memberId, at, method: 'qr' | 'manual', by (member id) }] }]`. Keep only the **last 20** roll calls.
  - `announcements: [{ text (max 280), createdAt, sentBy, pushSent: Number }]`. Keep only the **last 50**.
- Index: the existing `members.cardToken` index is used to find a member from a scanned QR code.
- Maximum group size: **250 members** (enforce in the service, with a clear error).

## 2. Pure service functions (`groupService.js`), all unit-tested
- `parseImportRows(rows)`: takes rows already parsed from CSV (array of objects). Accepted columns, case-insensitive, English or Arabic headers: `name`/`الاسم` (required), `phone`/`الهاتف`, `gender`/`الجنس`, `bus`/`الحافلة`, `room`/`الغرفة`, `note`/`ملاحظة`. Trims values, validates phones with the existing `parsePhone`, maps gender words (`male`, `m`, `ذكر` / `female`, `f`, `أنثى`). Returns `{ valid: [...], errors: [{ row, message }] }`. Max 250 rows. Skips fully empty rows.
- `findDuplicates(existingMembers, rows)`: flags rows whose phone already belongs to a member (same group), so the import doesn't create doubles.
- `cardTokenFromScan(text)`: accepts the full URL from the QR (`https://<host>/lost/<token>`), a path, or the bare token; returns the 32-hex token or `null`. Never trust the host part.
- `rollCallView(rollCall, members)`: `{ present: [...], missing: [...], total, presentCount }`, sorted by name; `missing` includes phone, bus and room so the leader can call or check. Only `role: 'member'`/`'assistant'`/`'leader'` count; removed members are ignored.
- `applyCheck(rollCall, memberId, method, by, now)`: adds a check; checking the same member twice is a no-op (idempotent), and checks on a closed roll call throw.
- `progressView(members)`: for members with `shareProgress`, `{ name, tawafRounds, saiRounds, halq, status: 'not-started' | 'tawaf' | 'sai' | 'done', updatedAt }`; members who don't share show `status: 'hidden'`.
- `parseAnnouncement(text)`: trims, 2–280 characters.
- `canManage(member, action)`: one place that decides who can do what (`import`, `rollCall`, `announce`, `removeMember`, `setRole`), so the controller never repeats role checks.

## 3. Endpoints (`routes/groups.js` → `groupController.js`)
All need auth and group membership; the role rules come from `canManage`.
- `POST /api/groups/:id/members/import` `{ rows: [...] }` (leader) → `{ added, skipped, errors }`. Creates imported members with a new `cardToken` each (use the existing token generator). Body limit stays within the app's 100 kB JSON limit (250 short rows fit).
- `PATCH /api/groups/:id/members/:memberId` (leader) `{ role?, bus?, room?, note?, displayName?, phone? }`.
- `GET /api/groups/:id/members/export.csv` (leader) → CSV of name, phone, bus, room, lost-card link, so the company can print badges. Set `Content-Disposition: attachment`.
- **Claiming an imported place:** when a user joins with the group code (existing `POST /api/groups/join`) and their phone matches an imported member without a `userId`, link that member to the user instead of creating a second one (keep the same `cardToken`, so printed cards keep working).
- Roll call (leader or assistant):
  - `POST /api/groups/:id/roll-calls` `{ title }` → starts one; only one open roll call at a time (409 if another is open).
  - `POST /api/groups/:id/roll-calls/:rollId/check` `{ scan }` or `{ memberId }` → resolves the token with `cardTokenFromScan`; **404 with a clear message if the QR belongs to someone outside this group**; returns the updated `rollCallView` plus the checked member's name (for the "✓ Ahmed Khan" confirmation).
  - `DELETE /api/groups/:id/roll-calls/:rollId/check/:memberId` → undo a wrong check.
  - `POST /api/groups/:id/roll-calls/:rollId/close`; `GET /api/groups/:id/roll-calls/:rollId`.
- Announcements (leader): `POST /api/groups/:id/announcements` `{ text }` → saves it and sends a push to every member with a subscription, using `sendToSubscriptions` with `tag: group-<id>-announcement`, `urgent: true`, `url: /groups/<id>`. Limit: **10 announcements per group per day** (429 after that). `GET /api/groups/:id/announcements` for everyone in the group.
- Progress:
  - `PATCH /api/groups/:id/me` (existing) accepts `shareProgress: true | false`.
  - After `tripController.updateRitual` saves, copy the new `ritual` to `progress` on every group where this user is a member **and** `shareProgress` is true (one `updateMany` with an array filter; keep this in a small helper in `groupService` + one DB call in the controller). Stop sharing → clear `progress`.
  - `GET /api/groups/:id/dashboard` (leader or assistant) → `{ counts: { members, withApp, imported, sharingLocation, sharingProgress }, openRollCall, lastRollCall, progress, announcements (last 5) }`.
- `presentGroup` must **not** leak other members' phones, bus/room or progress to plain members; only leader and assistants get them. Add tests for this.

## 4. Client
- New **"Dashboard"** tab in `GroupDetail` (`TABS.dashboard`), shown only to the leader and assistants, lazy-loaded (`React.lazy`) because the QR scanner is heavy.
- `components/group/DashboardTab.jsx`:
  - **Counts** at the top (members, with the app, imported, sharing location, sharing progress).
  - **Roll call card:** "Start roll call" (title, e.g. "Bus to Quba"), a big **"Scan QR"** button, a manual list with a check box per member (for pilgrims who lost their card), and the live **Missing** list first (name, bus, room, Call button), then Present. "Close roll call" when everyone is there. Show "12 of 40 present".
  - **Announcements card:** text box (280 max, counter), Send, and the last announcements with how many devices received the push.
  - **Progress card:** a table of members with Tawaf x/7, Sa'i x/7, status badge; "not shared" for members who didn't opt in.
  - **Import card:** choose a CSV file → parse it **in the browser** with `papaparse` → show a preview table with errors per row and duplicates marked → "Import N members". A link to download a sample CSV (`public/samples/group-members.csv` with English and Arabic headers). "Export CSV" button.
- `components/group/QrScanner.jsx`:
  - Use the camera with `getUserMedia({ video: { facingMode: 'environment' } })`.
  - Decode with the browser's `BarcodeDetector` when it exists; otherwise fall back to `jsqr` on frames drawn to a canvas (about 5 frames per second, to save battery).
  - After a good scan: vibrate (`navigator.vibrate(80)`), show "✓ Name" for 1.5 s, and ignore the same code for 3 s so one card isn't counted again and again.
  - Clear messages for: camera permission denied, no camera, and a QR that isn't from this group.
  - Stop the camera when the scanner closes or the tab is hidden.
- **Weak network inside the Haram:** if a check-in request fails because the phone is offline, keep it in a small queue in `localStorage`, show it as "pending" in the list, and send the queue when the connection comes back (`online` event). The server's `applyCheck` is idempotent, so a retry never double-counts.
- **Members' side:**
  - Announcements show at the top of the group page (latest first) and arrive as push notifications.
  - In **Settings**: a toggle "Share my Tawaf and Sa'i progress with my group leader" (off by default), with one line explaining who can see it.
  - Members tab: plain members see names only (as today); leader/assistants see phone, bus and room.
- New packages (client only): `papaparse` and `jsqr`. No new server packages.
- All new text in `en.json` and `ar.json`; correct in right-to-left.

## 5. Tests
- Unit (`server/tests/groupDashboard.test.js`), fixed dates:
  - `parseImportRows`: English and Arabic headers, missing name → error with the row number, bad phone → error, gender words in both languages, empty rows skipped, more than 250 rows rejected.
  - `findDuplicates` by phone.
  - `cardTokenFromScan`: full URL, path, bare token, a URL from another host still returns the token, junk → `null`.
  - `applyCheck`: idempotent; closed roll call throws.
  - `rollCallView`: missing/present split and counts; removed members ignored.
  - `progressView`: statuses, hidden when not shared.
  - `canManage`: leader vs assistant vs member for every action.
- Integration (`server/tests/integration/groupDashboard.itest.js`):
  - leader imports 3 rows (1 invalid) → 2 added, 1 error; a member can't import (403).
  - a user who joins with a phone that matches an imported member is linked to it (same `cardToken`), not added twice.
  - roll call: start, check by scan URL, check the same person again (still 1), check a QR from another group (404), manual check, missing list, close; a second open roll call → 409.
  - announcement sends one push per subscription (fake `pushTransport`), the 11th in a day → 429, a plain member can't announce (403).
  - progress: member turns on sharing, updates ritual on their trip, leader sees it on the dashboard; turning sharing off hides it.
  - a plain member's `GET /api/groups/:id` contains no other member's phone, bus, room or progress.
- All existing tests must still pass (`npm test` in `server`).

## 6. Docs to keep updated
These files track the project's work. Update them in the same style they already use:
- `README.md`: the feature list and Features section (Group leader dashboard), the problem → feature table (e.g. "Is everyone on the bus?"), the architecture tree (new components and test files), the API table (all new endpoints), the tech stack (`papaparse`, `jsqr`, `BarcodeDetector`), the real new test counts on the `npm test` line, and a screenshot placeholder for `docs/screenshots/leader-dashboard.jpg`.
- Code comments wherever you change existing functions (`presentGroup`, `joinGroup`, `updateRitual`).

## Rules
- Follow my existing code style; don't reformat files you don't need to change.
- Privacy: phones, bus/room and progress are visible only to the leader and assistants. Progress is shared only after the member opts in. The public lost-card page must stay exactly as private as it is today.
- Keep business rules in pure services, controllers thin, errors through `httpError`.
- No paid services or API keys. Only `papaparse` and `jsqr` as new client packages.
- At the end, show me: the files you changed, the new test counts, and how to try the roll call locally (two browsers: leader and member, plus scanning a printed lost card).

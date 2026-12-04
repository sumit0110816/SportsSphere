# SportSync / SportSphere — Complete Technical Documentation

**SportSync (SportSphere)** is a multi-role sports management and talent discovery platform connecting **Student Athletes**, **Tournament Organizers**, **Coaches & Scouts**, and **Platform Administrators** across 5 interconnected Vite applications.

---

## 1. System Architecture & Applications

| Application | Directory | Port | Role / Purpose | Primary Entry Point & Stack |
| :--- | :--- | :---: | :--- | :--- |
| **Athlete Dashboard** | `miniproject-student-dashboard` | `3000` | Competition discovery, Haversine nearby map, registrations, interactive calendar, scholarships, Cloudinary + Firestore highlights, public CV | `index.html` → `js/app.js`, `js/api.js`, `js/cloudinary.js`, Tailwind CSS CDN, Firebase SDK, Vite |
| **Organizer Studio** | `organizer2` | `3001` | Tournament creation, Admin sanction tracking, athlete registration review, announcements, reusable Cloudinary service | React 19, TypeScript, Vite, Tailwind CSS |
| **Coach Pro Hub** | `sportsphere-coach-platform` | `3002` | Athlete scouting radar, sanctioned tournament calendar, match film viewer, notifications drawer, reusable Cloudinary service | React 19, TypeScript, Vite, Tailwind CSS |
| **Admin Governance Console** | `sportsphere-admin` | `3003` | 14 governance modules: Overview, Users, Coach/Organizer Verification, Event Approvals, Scholarships & Grants, Moderation, Performance, Reports, Payments, Announcements, Analytics, Audit Logs, Settings | React 19, TypeScript, Vite, Firebase |
| **Central Auth Gateway** | `sportsphere-auth` | `3004` | Multi-role signup/login, Firebase Auth, Admin approval/rejection/suspension gating, cross-port session handoff | React 19, TypeScript, Vite, Firebase |

All 5 `vite.config.ts` files configure `strictPort: true` so ports `3000`–`3004` never silently shift.

---

## 2. Backend Architecture (Hybrid 3-Part System)

SportSync uses a **3-part backend** (no separate Express/SQL server is required for local development):

### A. Firebase (Authentication + Cloud Firestore)
* **Project ID:** `sportssphere-1e126`
* **Firebase Authentication:** Email/Password and Google Sign-In in `sportsphere-auth` (`:3004`) and inline inside `miniproject-student-dashboard/js/app.js` (`:3000`).
* **Cloud Firestore:**
  * **`highlights` collection** — Stores published image/video highlights (`userId`, `athleteName`, `sport`, `caption`, `mediaUrl`, `publicId`, `mediaType`, `duration`, `createdAt: serverTimestamp()`, `status`). Streamed in real time via `onSnapshot`.
  * **`users` collection** — User profile & role records.
* **Security Rules (`firestore.rules`):**
  * Public/authenticated read on `highlights` where `status == 'published'` (or owner read).
  * Create restricted to `request.auth.uid == request.resource.data.userId` and `duration <= 30` for videos.
  * Update/delete restricted to owner (`request.auth.uid == resource.data.userId`) or admin custom claim.

### B. Firebase Cloud Functions (Production Trusted Backend — Prepared)
Located in `functions/src/index.ts` (Node.js 20, TypeScript, not deployed by default):
* **`getCloudinaryUploadSignature`** — Verifies Firebase Auth ID token and returns `{ signature, timestamp, apiKey, cloudName, folder }` for signed uploads.
* **`validateAndPublishHighlight`** — Verifies Firebase Auth ID token, queries Cloudinary Admin Resource API using server-side secrets to confirm format (`jpg/jpeg/png/mp4/webm`), size, and `duration <= 30s`, destroys invalid assets, and writes to Firestore `highlights` with `FieldValue.serverTimestamp()`.
* **`deleteHighlightAsset`** — Verifies ownership (`highlight.userId === uid` or admin), deletes the asset from Cloudinary, and removes the Firestore document.

### C. Vite Node.js Middleware (`sharedSyncPlugin`) + `sharedSyncDb.json`
Each dashboard's `vite.config.ts` runs a `sharedSyncPlugin` middleware exposing `/api/sync/*` endpoints backed by `d:\yess\sharedSyncDb.json`:

| Collection in `sharedSyncDb.json` | Purpose |
| :--- | :--- |
| `users` | User accounts, assigned `roles`, and `status` (`approved`, `active`, `pending`, `rejected`, `suspended`) |
| `coachApplications` | Coach credential applications & verification status |
| `organizerApplications` | Organizer Dean NOC / college ID applications & verification status |
| `events` | Organizer-created tournaments (`pending` → Admin `published` / `rejected`) |
| `registrations` | Athlete tournament registrations (`bibNumber`, `laneInfo`, `organizerStatus`) |
| `scholarships` | Admin-created scholarship grants |
| `scholarshipApplications` | Athlete scholarship submissions & Admin audit decisions |
| `notifications` | Admin broadcast announcements & targeted scholarship award alerts |
| `athleteCvs` | Saved public Athlete CVs keyed by `handle` |

#### Key `/api/sync/*` Endpoints
* `GET /api/sync/all` — Full `sharedSyncDb.json` snapshot
* `GET /api/sync/check-status?email=...&role=...` — Auth gating & suspension check (`:3004`)
* `POST /api/sync/update-user-status`, `POST /api/sync/update-user-roles` — Admin user governance (`:3003`)
* `GET /api/sync/events`, `POST /api/sync/publish-event`, `POST /api/sync/update-event-status` — Tournament lifecycle
* `GET /api/sync/registrations`, `POST /api/sync/register-event`, `POST /api/sync/update-registration-status` — Athlete ↔ Organizer registration sync
* `GET /api/sync/scholarships`, `POST /api/sync/create-scholarship`, `GET /api/sync/scholarship-applications`, `POST /api/sync/apply-scholarship`, `POST /api/sync/review-scholarship` — Scholarship lifecycle
* `GET /api/sync/notifications`, `POST /api/sync/broadcast-notification` — Cross-portal announcements
* `GET /api/sync/athlete-cv?handle=...`, `POST /api/sync/save-athlete-cv` — Persistent public Athlete CV

### D. Cloudinary (Media Storage & CDN)
* **Cloud Name:** `ksh8nmnu`
* **Upload Preset:** `sportsync_highlights` (unsigned for dev/testing; signed via Cloud Functions for production)
* **Asset Folder:** `sportsync/highlights`
* **Enforced Restrictions:**
  * Images: `.jpg`, `.jpeg`, `.png` (default max `10 MB`)
  * Videos: `.mp4`, `.webm` (default max `50 MB`, max `30` seconds validated via HTML5 `<video>` metadata before upload and checked on Cloudinary response / Cloud Function)

---

## 3. Core Platform Workflows

### 1. Authentication & Admin Governance (`:3004` ↔ `:3003`)
* Students get immediate access to `:3000` unless suspended by Admin.
* Coaches and Organizers are gated by `/api/sync/check-status` (`pending` / `approved` / `rejected` / `suspended`).
* Suspending a user in Admin (`:3003`) immediately blocks login on `:3004`.

### 2. Tournaments, Search & Nearby Discovery (`:3001` → `:3003` → `:3000` & `:3002`)
* Organizers (`:3001`) submit events as `pending`; Admin (`:3003`) sanctions them to `published`.
* Athlete Dashboard (`:3000`) merges `/api/sync/events` with `data/competitions.json`.
* **Search & Sorting (`js/app.js`):**
  * **Linear Substring & Facet Filter:** Case-insensitive match on `title`, `city`, `venue`, `category` + Discipline & Circuit Tier pills.
  * **Haversine Formula (`calculateDistanceKm`):** Computes distance in km between the user's GPS/selected city and each venue/event `(latitude, longitude)`.
  * **Sorting:** Match Score (desc), Distance Nearest First (asc), or Available Slots (desc).
* **Nearby Map:** Displays venues within a 30 km radial range and supports live browser GPS detection.

### 3. Persistent Event Registrations & Interactive Calendar (`:3000` ↔ `:3001`)
* Registering for an event calls `POST /api/sync/register-event`, generating a `bibNumber` and `laneInfo`, saving to `sharedSyncDb.json`, and appearing in Organizer (`:3001`) **Registrations**.
* The **Calendar** tab renders a dynamic month/year grid with `<`, `Today`, and `>` navigation and plots `upcomingEvents` and registered tournaments onto matching dates.

### 4. Cloudinary Highlights & Real-Time Feed (`:3000`)
* **Post New Highlight** supports both photos (`.jpg`, `.jpeg`, `.png`) and videos (`.mp4`, `.webm`, max 30s) with live preview, progress bar (`0–100%`), duplicate upload prevention, and Firestore publishing.
* **Highlights & Reels** streams all `status == 'published'` highlights in real time via Firestore `onSnapshot`, rendering `<video controls>` for videos and `<img>` for photos.
* Reusable Cloudinary services are also prepared in `sportsphere-coach-platform/src/utils/cloudinary.ts` and `organizer2/src/utils/cloudinary.ts`.

### 5. Scholarships & Automated Notifications (`:3003` ↔ `:3000`, `:3001`, `:3002`)
* Admin creates grants and reviews candidate applications in **Scholarships & Grants** (`:3003`).
* Creating a grant broadcasts a high-priority notification to all portals; approving/rejecting an application sends a targeted notification to the applicant.

### 6. Persistent Public Athlete CV (`:3000/?cv=<handle>`)
* Editing profile/CV fields saves to `localStorage` and `sharedSyncDb.json` (`athleteCvs`).
* Clicking **Share Sports CV** copies `http://localhost:3000/?cv=<handle>`, which opens a read-only Public Athlete CV view for coaches, organizers, or scouts.

---

## 4. Environment Variables

Configure `.env` files locally (never commit `.env` or expose `CLOUDINARY_API_SECRET` in `VITE_*` variables):

### `miniproject-student-dashboard/.env`
```env
VITE_CLOUDINARY_CLOUD_NAME=ksh8nmnu
VITE_CLOUDINARY_UPLOAD_PRESET=sportsync_highlights
VITE_CLOUDINARY_ASSET_FOLDER=sportsync/highlights

VITE_CLOUDINARY_MAX_IMAGE_SIZE_MB=10
VITE_CLOUDINARY_MAX_VIDEO_SIZE_MB=50
VITE_CLOUDINARY_MAX_VIDEO_DURATION_SEC=30

VITE_FIREBASE_API_KEY=...
VITE_FIREBASE_AUTH_DOMAIN=...
VITE_FIREBASE_PROJECT_ID=...
VITE_FIREBASE_STORAGE_BUCKET=...
VITE_FIREBASE_MESSAGING_SENDER_ID=...
VITE_FIREBASE_APP_ID=...

# Leave blank for unsigned dev mode; set to Cloud Functions base URL after deploying
VITE_CLOUD_FUNCTIONS_BASE_URL=
```

`sportsphere-auth/.env` and `sportsphere-admin/.env` use the same `VITE_FIREBASE_*` keys.

---

## 5. Running & Building

### Start All 5 Dev Servers
Run each in its own terminal from `d:\yess`:
```powershell
npm run dev --prefix miniproject-student-dashboard   # Port 3000
npm run dev --prefix organizer2                      # Port 3001
npm run dev --prefix sportsphere-coach-platform      # Port 3002
npm run dev --prefix sportsphere-admin               # Port 3003
npm run dev --prefix sportsphere-auth                # Port 3004
```

### Production Builds
```powershell
npm run build --prefix miniproject-student-dashboard
npm run build --prefix organizer2
npm run build --prefix sportsphere-coach-platform
npm run build --prefix sportsphere-admin
npm run build --prefix sportsphere-auth
```

### Deploying Cloud Functions & Firestore Rules (Production)
```powershell
npm install --prefix functions
npm run build --prefix functions
firebase login
firebase use --add
firebase functions:secrets:set CLOUDINARY_API_KEY
firebase functions:secrets:set CLOUDINARY_API_SECRET
firebase deploy --only firestore:rules,functions
```
Then set `VITE_CLOUD_FUNCTIONS_BASE_URL=https://<region>-<project-id>.cloudfunctions.net` in `miniproject-student-dashboard/.env` and restart Vite.

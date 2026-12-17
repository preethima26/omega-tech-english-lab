# Omega Tech English Lab

**Knowledge · Skills · Excellence**

A unified, voice-powered 45-Day Spoken English platform with two portals:
1. **Student Portal** — Reuses all 5 age-tailored category apps (`Little Speakers`, `Word Explorers`, `Speak Up Arena`, `Campus Talk Lab`, `ProSpeak Executive Portal`) with their exact 225 days of curriculum, themes, mascots, Web Speech API (`en-IN`) scoring, Self-Check fallback, **Voice Lab**, **My Report**, **Notifications**, **Mic Check**, and **IndexedDB offline sync**.
2. **Admin / Teacher Portal** — Real-time learner ability tracking: Overview Dashboard with charts & "Needs Attention" alerts, 16-column colour-coded Batch View, Learner Profile with 6-skill radar & full speaking transcripts, Milestone Assessments (Days 1, 15, 22, 30, 39, 45), Certificate PDF issuance, Report Cards & CSV exports, and Branch / MOU / Batch / Student management.

---

## Folder Structure

```text
├── firebase.json                 # Firebase Hosting + Firestore config
├── firestore.rules               # Role-based security rules (HQ, Branch, Teacher, Student)
├── firestore.indexes.json        # Composite Firestore indexes
├── scripts/
│   ├── extract-content.js        # Verbatim extractor for the 5 source HTML apps
│   └── seed.js                   # Demo + Firestore seed script (5 batches, 3 branches)
├── tests/
│   └── acceptance.test.js        # Automated suite covering all 9 acceptance tests
└── public/
    ├── index.html                # Single-page app entry point (no build step)
    ├── css/
    │   ├── landing.css           # Omega Tech branded landing & auth styles
    │   ├── student.css           # Shared student portal styles
    │   ├── admin.css             # Admin/Teacher portal styles
    │   └── themes/               # 5 extracted category themes (grade1-3..pro.css)
    └── js/
        ├── config.js             # Firebase config & category registry
        ├── seed-data.js          # Generated demo dataset
        ├── scoring.js            # 6-skill & CEFR Ability Band formula
        ├── api.js                # Swappable data layer + IndexedDB offline queue
        ├── landing.js            # Landing, Student PIN/Picture-PIN, Batch Join, Sign-up, Staff Login
        ├── engine.js             # Shared Student Portal engine (all 9 activities + Voice Lab + Report)
        ├── app.js                # SPA hash router
        ├── content/              # 5 verbatim category content modules (225 days)
        │   ├── grade1-3.js
        │   ├── grade4-6.js
        │   ├── grade7-12.js
        │   ├── college.js
        │   └── pro.js
        └── admin/                # Admin / Teacher Portal modules
            ├── admin.js
            ├── overview.js
            ├── batches.js
            ├── learner.js
            ├── assessments.js
            ├── reports.js
            └── management.js
```

---

## Quick Start (Local / Demo Mode)

No build step is required. Serve `/public` with any static HTTP server:

```bash
npx serve public -l 5000
```

Open `http://localhost:5000`. In Demo Mode (`useDemoMode: true` in `public/js/config.js`), you can click any quick-login button on the Student Login or Staff Login screens, or test batch join codes:
- `LS2026` → Little Speakers (Grades 1–3)
- `WE2026` → Word Explorers (Grades 4–6)
- `SU2026` → Speak Up Arena (Grades 7–12)
- `CT2026` → Campus Talk Lab (College)
- `PS2026` → ProSpeak Executive Portal (Working Professionals)

---

## Deploying to Firebase (Production)

### 1. Create the Firebase Project
1. Go to [Firebase Console](https://console.firebase.google.com/) and create a project (e.g. `omega-tech-english-lab`).
2. Enable **Authentication → Email/Password**.
3. Enable **Cloud Firestore** in Production mode (choose `asia-south1` / Mumbai for lowest latency in India).
4. Register a **Web App** and copy its `firebaseConfig`.

### 2. Configure the Front End
1. Open `public/js/config.js`, paste your `firebase` credentials, and set `useDemoMode: false`.
2. In `public/index.html`, uncomment the three Firebase compat SDK `<script>` tags.

### 3. Deploy Hosting & Security Rules
```bash
npm install -g firebase-tools
firebase login
firebase use --add   # select your Firebase project
firebase deploy --only hosting,firestore:rules,firestore:indexes
```

To bind an Omega Tech custom domain (e.g. `lab.omegatechs.in`), go to **Firebase Hosting → Add custom domain** and add the DNS `A` / `TXT` records.

### 4. Create the First Super Admin (HQ)
1. In **Firebase Console → Authentication → Users**, click **Add user** and create your HQ account (e.g. `hq@omegatechs.in` with a strong password). Copy the generated **User UID**.
2. In **Cloud Firestore**, create a document at `staff/{UID}`:
   ```json
   {
     "name": "Omega Tech HQ Admin",
     "email": "hq@omegatechs.in",
     "role": "super_admin",
     "branchId": "br_pallikaranai",
     "active": true
   }
   ```
3. Optional: seed demo branches, batches, and sample learners into Firestore:
   ```bash
   export GOOGLE_APPLICATION_CREDENTIALS=/path/to/serviceAccountKey.json
   node scripts/seed.js --firestore
   ```

---

## Adding a New Category

1. Place the new category's `window.APP` content file at `public/js/content/<new-key>.js`, registering it on `window.OMEGA_CONTENT['<new-key>']`.
2. Place its theme CSS variables at `public/css/themes/<new-key>.css`.
3. Add a single entry to `window.OMEGA_CONFIG.categories` in `public/js/config.js`:
   ```js
   { key: 'ielts', name: 'IELTS Mastery Lab', grades: 'IELTS Aspirants', mascot: '🌍', color: '#0ea5e9', bg: '#f0f9ff', wpmTarget: 130, script: 'js/content/ielts.js', theme: 'css/themes/ielts.css' }
   ```
4. Add the WPM target for `<new-key>` in `public/js/scoring.js` (`WPM_TARGETS`).

---

## Ability Band & CEFR Formula

Each learner's 6 skills (0–100) are computed from their recorded attempts:
- **Pronunciation (25%)**: mean `accuracyPct` across `say`, `voice_read`, `voice_shadow`, and `role` attempts.
- **Fluency (20%)**: `0.70 × min(100, WPM / categoryTarget × 100) + 0.30 × max(0, 100 - max(0, fillersPerMin - 1) × 10)` across `talk` and `voice_jam` attempts.
- **Grammar (15%)**: mean score across `mcq` and `build` attempts.
- **Vocabulary (15%)**: mean score across `match` and `sort` attempts.
- **Listening (10%)**: mean score across `pairs` (minimal-pair listening) attempts.
- **Conversation (15%)**: mean score across `role` (voice role-play) attempts.

Combined score maps to CEFR-style bands:
| Score | Ability Band | CEFR |
| :--- | :--- | :--- |
| 0 – 39 | Beginner | A1 |
| 40 – 54 | Elementary | A2 |
| 55 – 69 | Intermediate | B1 |
| 70 – 84 | Upper-Intermediate | B2 |
| 85 – 100 | Advanced | C1 |

---

## Swapping the Backend Later (e.g. to Supabase)

Every database and authentication call in both portals goes through `public/js/api.js` (`window.OMEGA_API`). To migrate to Supabase or another backend, replace only the implementation inside `api.js` while keeping the same method signatures.

---

## Running Acceptance Tests

```bash
node tests/acceptance.test.js
```

---

**Omega Tech** · +91 87542 63141 · omegatechpvt@gmail.com · www.omegatechs.in

# ROUTINE | روتيني

A private, offline-first Progressive Web App for three daily habits:
**drinking enough water, eating enough vegetables, and getting enough dietary fiber.**

- No account, no server, no cloud database, no analytics, no ads, no tracking.
- All data is stored in your phone's local database (IndexedDB).
- Works fully offline once installed.
- Arabic (RTL) and English (LTR), switchable at any time.
- Free to run: static files only.

> ROUTINE gives general habit guidance, not medical advice. Targets are estimates.
> Ongoing constipation, pain, blood in stool or sudden changes in bowel habits need a doctor.

---

## 1. Run it locally (development)

Requirements: [Node.js](https://nodejs.org) 18+ (22 recommended).

```bash
npm install
npm run dev          # http://localhost:5173 — hot reload, no service worker
```

Production build and local preview:

```bash
npm run build        # type-check + build into dist/
npm run preview      # http://localhost:4173 — with service worker (offline works)
```

Tests:

```bash
npm test             # unit tests (targets, fiber math, reminders, dates, backup validation, DB)
npm run e2e          # end-to-end tests of the built app in Chromium (needs Playwright installed;
                     # run `npm run build` first)
```

> A `localhost` server or opening `index.html` from a file is **not** enough to install
> the app on your phone. Android needs the files served over **HTTPS** — see below.

## 2. Put the app on free HTTPS hosting

Static hosting only serves the app's files (HTML/JS/CSS/icons). **Your personal data is never
uploaded** — it is created and stored on the phone. Pick one option:

### Option A — GitHub Pages (free, recommended)

1. Create a free GitHub account and a new repository (it can be private only on paid plans;
   a public repository only exposes the app code, never your data).
2. Upload this project (`git push`). The included workflow
   `.github/workflows/deploy.yml` builds and publishes it automatically.
3. In the repository: **Settings › Pages › Build and deployment › Source: GitHub Actions**.
4. After the workflow finishes, your app is at `https://<your-username>.github.io/<repo-name>/`.

### Option B — Netlify Drop (no account setup needed beyond sign-in)

1. Run `npm run build` on your computer.
2. Go to <https://app.netlify.com/drop> and drag the **`dist`** folder onto the page.
3. You get a free `https://<random-name>.netlify.app` address.

### Option C — Cloudflare Pages

Create a Pages project, upload the `dist` folder (or connect the repo with build command
`npm run build` and output folder `dist`).

The build uses relative paths, so it works at a domain root or in a sub-folder. No paid domain is needed.

## 3. Install on the Samsung Galaxy S25

**With Chrome (recommended — best notification support):**
1. Open the HTTPS address from step 2 in **Chrome**.
2. Wait a few seconds for the page to load completely.
3. Tap the **⋮** menu › **Add to home screen** › **Install** (or tap the "Install app" banner if shown).
4. Open **ROUTINE** from the home screen / app drawer. It opens full-screen, without browser bars.

**With Samsung Internet:**
1. Open the address in Samsung Internet.
2. Tap the **install icon** in the address bar (a phone with a down arrow), or
   **≡ menu › Add page to › Home screen**.

**After installing:**
- Open the app once while online, then it works in airplane mode too.
- Allow notifications when you enable reminders.
- Recommended: **Settings › Apps › ROUTINE (or Chrome) › Battery › Unrestricted** so Android
  is less likely to suspend reminders.
- Do **not** use "Clear data" for Chrome/ROUTINE — that deletes your records. Export backups regularly.

## 4. Updating the app later

1. Change the code, bump `"version"` in `package.json`, then `npm test && npm run build`.
2. Publish again (push to GitHub, or drag the new `dist` folder to Netlify).
3. Next time you open ROUTINE online, a banner says **"A new version of ROUTINE is ready" › Update**.

Updates replace only the app files. Your data in IndexedDB is untouched. If a future version needs to change
the database structure, raise `DB_VERSION` in `src/database/db.ts` and add a migration in `onupgradeneeded`
(never delete existing stores). Keep `public/sw.js` in sync with any store names you change.

## 5. Features

| Area | What it does |
|---|---|
| Setup | Age, weight, sex, activity, climate, wake/sleep time, optional doctor's fluid limit / fiber restriction. Shows estimated targets that you can edit. |
| Water | Today's total, target, remaining, progress bar. Quick add 150 / 250 / 450 / 500 ml, custom amount, undo, delete entries. |
| Vegetables | 23 vegetables with serving sizes; add by servings or grams; daily total (g and 80 g portions); low-intake hint. |
| Fiber | ~50 foods (vegetables, fruit, grains, legumes, seeds) incl. oats, apple, pear, lentils, beans, broccoli, carrots, chia, whole grains, prunes, kiwi, dates; custom foods. Fiber calculated automatically. |
| No double counting | One shared food entry: a vegetable's grams count toward vegetables **and** its fiber toward fiber, stored once. Double taps add one entry. |
| Feedback | Short messages based on progress vs. time of day; encourages gradual fiber increases and water with fiber. |
| Reminders | Spread across waking hours, interval auto or custom, snooze 15/30/60 min, silent during sleep, stop at target. Optional calendar (.ics) export for reliable Android alarms. |
| History | Past days with totals vs. the targets that applied on that day. |
| Backup | Export all data as JSON; restore with strict validation and confirmation; atomic replace. |
| Languages | Arabic (RTL) / English (LTR), saved locally, switch instantly. |

### How targets are estimated
- **Water (drinks):** EFSA adequate total-water intake (2.0 L women, 2.5 L men) minus ~20 % from food
  → 1.6 / 2.0 L base, then a capped body-size adjustment (±15 ml/kg from a reference weight, max ±400 ml),
  +350/+700 ml for moderate/high activity, +250/+500 ml for warm/hot climate, rounded to 50 ml.
  A doctor-advised fluid limit always caps the target.
- **Fiber:** US National Academies adequate intake — women 25 g (21 g at 51+), men 38 g (30 g at 51+).
- **Vegetables:** WHO (≥400 g fruit + vegetables) and dietary-guideline cup amounts, in grams:
  women 300 g (250 g at 51+), men 375 g (300 g at 51+).
- Fiber values in the food list are approximate (USDA FoodData Central).

## 6. Honest limitations

- **Reminders on Android are best effort.** A web app cannot set exact alarms. ROUTINE checks for due
  reminders while it is open or recently in the background and shows a notification. When installed in
  Chrome it also registers Periodic Background Sync, but **Chrome decides how often that runs**
  (often only every several hours, sometimes never — e.g. battery saver, or Samsung Internet which doesn't
  support it). For dependable alarms use **Settings › Water reminders › Reliable alarms** to download an
  `.ics` file and open it with Samsung Calendar — those alarms come from Android itself, but they can't
  see your intake, so they don't stop when you reach your target.
- No push server is used, by design (privacy, zero cost).
- Data lives only on this phone and browser profile. Uninstalling the app, clearing site/Chrome data or
  losing the phone loses it — **export backups**. The app asks Android to protect its storage
  (Settings › About shows whether this was granted).
- Food fiber values and targets are estimates, not medical advice.
- Entries belong to the local calendar day on which they were logged; after travelling to another
  time zone, the new local date is used for new entries and earlier records stay on their days.

## 7. Project structure

```
public/
  manifest.webmanifest   PWA manifest (name, icons, standalone, colors)
  sw.js                  service worker (precache list injected at build)
  icons/                 app icons (any + maskable + monochrome badge)
src/
  components/            UI building blocks (cards, food sheet, dialogs, header…)
  pages/                 Setup, Dashboard, History, Settings
  hooks/                 app data store, reminders engine, day change, routing, SW updates
  services/              targets, nutrition math, reminders schedule, feedback,
                         repository (DB operations), backup + validation, notifications, calendar
  database/db.ts         IndexedDB wrapper (stores: kv, water, food, days)
  data/foods.ts          built-in food list
  i18n/                  Arabic + English strings, language context
  utils/date.ts          local-date helpers
  styles/app.css         styles (logical CSS properties for RTL/LTR)
scripts/make-icons.mjs   regenerates PNG icons from SVG (uses Playwright)
tests/e2e/run.mjs        end-to-end test of the production build
```

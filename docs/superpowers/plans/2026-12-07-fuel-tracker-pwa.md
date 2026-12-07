# Fuel Tracker PWA Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Minimal offline fuel-log PWA (odometer, litres, NPR/L) with per-vehicle dashboard + next-fill-up prediction, hosted on GitHub Pages, installed on iPhone via Safari "Add to Home Screen".

**Architecture:** Static site, zero build, zero runtime deps. Plain HTML + CSS + ES modules. Pure math in `calc.js` (unit-tested with `node --test`), DOM in `app.js`, hand-rolled SVG charts in `chart.js`. Data in `localStorage` on device; JSON export/import for backup. Network-first service worker for offline.

**Tech Stack:** HTML/CSS/vanilla JS (ES modules), Node 24 built-in test runner, Python PIL (one-off icon generation only), GitHub Pages (deploy from branch, no Actions).

**Spec (from user request, 2026-12-07):**
- PWA hosted on GitHub, installed on iOS iPhone.
- Minimal; simple entry: odometer, fuel loaded (L), price per litre.
- All prices NPR.
- Next possible fill-up prediction + other analysis + dedicated dashboard.
- Clarified: fills are sometimes partial → "Full tank" checkbox; multiple vehicles; public repo OK.

**Context:** Repo `/home/fm-pc-lt-314/All_Repo/fuel-tracker-pwa` is empty (git init'd, no commits, branch `main`). `gh` CLI not installed → GitHub repo created via web UI. At execution start, copy this plan to `docs/superpowers/plans/2026-12-07-fuel-tracker-pwa.md` and commit it with Task 1.

## Global Constraints

- No frameworks, no bundler, no npm runtime deps, no chart lib. `package.json` exists only for `"type":"module"` + `"test": "node --test"`.
- All asset/link paths **relative** (`./app.js`, not `/app.js`) — Pages serves at `https://<user>.github.io/fuel-tracker-pwa/`.
- Currency format: `new Intl.NumberFormat('en-IN', {style:'currency', currency:'NPR', maximumFractionDigits:0})` → `NPR 12,34,567` (lakh grouping). Price/L shown with 2 decimals (`maximumFractionDigits:2`).
- Units: km, litres, km/L, NPR/km.
- Dates stored as `YYYY-MM-DD` strings. "Today" = `new Date().toLocaleDateString('en-CA')` (local; NOT `toISOString()` — Nepal is UTC+5:45, would give yesterday before 05:45). Date math via `Date.parse(d + 'T00:00:00Z')`.
- localStorage key: `fuel-tracker`. Shape: `{ vehicles: [{id, name}], fills: [Fill], current: vehicleId }`.
- `Fill = { id: string, vehicleId: string, date: 'YYYY-MM-DD', odo: number, litres: number, price: number, full: boolean }`. ids via `crypto.randomUUID()`.
- iOS: `<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">`, `<link rel="apple-touch-icon" href="./icons/icon-180.png">`, CSS `env(safe-area-inset-*)` padding, inputs ≥16px font (prevents iOS zoom-on-focus), numeric inputs `inputmode="decimal"`.
- Light + dark via `prefers-color-scheme`.
- Commit messages: Conventional Commits. **No `Co-Authored-By: Claude` line** (user CLAUDE.md overrides).

## Review Focus

1. Odometer lower than previous fill (typo) → rejected with message naming previous odo. (Task 1 test `validate rejects odo <= previous`)
2. Back-dated fill inserted between existing entries → accepted if odo between date-neighbours, else rejected. (Task 1 tests `validate accepts back-dated between neighbours`, `validate rejects back-dated above next`)
3. Fresh vehicle with 0 or 1 fills → dashboard shows `—`, never `NaN`/`Infinity`. (Task 2 test `stats empty and single fill are null-safe`)
4. Partial fills before first full fill / between fulls → excluded before first full, rolled into next full's litres. (Task 1 test `economy rolls partial litres into next full`)
5. Corrupt/wrong file chosen in Import → alert, existing data untouched. (Task 2 test `parseBackup rejects bad input`; Task 3 step guards save)

---

### File Structure

```
index.html             shell: vehicle bar, 3 sections (dashboard/add/history), bottom tab nav
style.css              layout, cards, dark mode, safe-area
app.js                 storage, vehicle mgmt, form, history, dashboard render, backup UI, SW register
calc.js                pure functions (economy, validate, stats, nextFill, monthly, parseBackup, npr)
calc.test.js           node --test suite
chart.js               lineChart / barChart → SVG strings
sw.js                  network-first cache
manifest.webmanifest   PWA manifest
icons/icon-180.png, icon-192.png, icon-512.png
package.json           {"type":"module","scripts":{"test":"node --test"}}
README.md              deploy + iPhone install steps
```

Shared fixture used in Tasks 1–2 tests (one vehicle `v1`):

```js
const F = [
  { id:'a', vehicleId:'v1', date:'2026-01-01', odo:1000, litres:5, price:170, full:true  },
  { id:'b', vehicleId:'v1', date:'2026-01-08', odo:1150, litres:2, price:172, full:false },
  { id:'c', vehicleId:'v1', date:'2026-01-15', odo:1300, litres:4, price:175, full:true  },
  { id:'d', vehicleId:'v1', date:'2026-01-29', odo:1600, litres:5, price:175, full:true  },
];
```

---

### Task 1: Scaffold + economy + validation

**Files:**
- Create: `package.json`, `calc.js`, `calc.test.js`, `.gitignore` (`node_modules/`, `.DS_Store`), `docs/superpowers/plans/2026-12-07-fuel-tracker-pwa.md` (copy of this plan)

**Interfaces:**
- Produces (in `calc.js`):
  - `cost(f: Fill): number` → `f.litres * f.price`
  - `sortFills(fills: Fill[]): Fill[]` → new array sorted by `date` asc, then `odo` asc
  - `economy(fills: Fill[]): {date, odo, km, litres, kmpl, cost}[]` — one segment per full fill that has an earlier full fill. `km = odo − prevFull.odo`; `litres`/`cost` = sum over fills after prevFull up to and including this full (partials included). Fills before first full ignored.
  - `validateFill(fill: Fill, fills: Fill[]): string | null` — `fills` = same vehicle's other fills. `prev` = highest odo among fills with `date <= fill.date`; `next` = lowest odo among fills with `date > fill.date`.

- [ ] **Step 1: Write failing tests in `calc.test.js`** (`import { test } from 'node:test'; import assert from 'node:assert/strict';` + fixture `F`)

```js
test('economy rolls partial litres into next full', () => {
  assert.deepEqual(economy(F), [
    { date:'2026-01-15', odo:1300, km:300, litres:6, kmpl:50, cost:1044 },
    { date:'2026-01-29', odo:1600, km:300, litres:5, kmpl:60, cost:875 },
  ]);
});
test('economy ignores partials before first full', () => {
  const g = [{ ...F[1], date:'2025-12-30', odo:900 }, ...F];
  assert.equal(economy(g).length, 2);
  assert.equal(economy(g)[0].litres, 6);
});
test('economy empty / single full → []', () => {
  assert.deepEqual(economy([]), []);
  assert.deepEqual(economy([F[0]]), []);
});
const base = { id:'x', vehicleId:'v1', litres:3, price:175, full:true };
test('validate rejects odo <= previous', () => {
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:1600 }, F), 'Odometer must be greater than 1600');
});
test('validate accepts back-dated between neighbours', () => {
  assert.equal(validateFill({ ...base, date:'2026-01-10', odo:1200 }, F), null);
});
test('validate rejects back-dated above next', () => {
  assert.equal(validateFill({ ...base, date:'2026-01-10', odo:1350 }, F), 'Odometer must be less than 1300');
});
test('validate rejects bad numbers', () => {
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:NaN }, F), 'Enter odometer');
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:1700, litres:0 }, F), 'Litres must be greater than 0');
  assert.equal(validateFill({ ...base, date:'2026-02-01', odo:1700, price:0 }, F), 'Price must be greater than 0');
});
```

- [ ] **Step 2: Run** `npm test` → Expected: FAIL (`calc.js` exports missing).
- [ ] **Step 3: Implement** `package.json`, `cost`, `sortFills`, `economy`, `validateFill` in `calc.js`. Check order in `validateFill`: odo → litres → price → prev → next. Use `!(x > 0)` so `NaN` fails.
- [ ] **Step 4: Run** `npm test` → Expected: all pass.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat: add fuel economy and fill validation core"`

---

### Task 2: Stats, next fill-up, monthly, backup parse, NPR format

**Files:**
- Modify: `calc.js`, `calc.test.js`

**Interfaces:**
- Consumes: `cost`, `sortFills`, `economy` (Task 1).
- Produces:
  - `stats(fills: Fill[], today: string): Stats` where
    `Stats = { count, totalSpent, totalLitres, distance, avgKmpl, lastKmpl, costPerKm, avgDays, avgKm, thisMonth, avgMonthly, lastPrice, prevPrice }`.
    Nullable (null when not computable): `avgKmpl, lastKmpl, costPerKm` (need ≥1 economy segment), `avgDays, avgKm` (need ≥2 fills), `avgMonthly, lastPrice` (need ≥1 fill), `prevPrice` (≥2).
    `distance = lastOdo − firstOdo` (0 if <2). `avgKmpl = Σseg.km / Σseg.litres`. `costPerKm = Σseg.cost / Σseg.km`. `avgDays = daysBetween(first,last)/(n−1)`. `avgKm = distance/(n−1)`. `thisMonth` = spend where `date` starts with `today.slice(0,7)`. `avgMonthly` = mean of `monthly(fills)[].spent`.
  - `nextFill(fills: Fill[], today: string): {date, odo, litres, cost, daysLeft} | null` — null if <2 fills. `date = last.date + round(avgDays)` days; `odo = last.odo + round(avgKm)`; `litres = totalLitres / n`; `cost = litres × last.price`; `daysLeft = days(today → date)` (negative = overdue).
  - `monthly(fills: Fill[]): {month:'YYYY-MM', spent, litres}[]` sorted asc, only months with fills.
  - `parseBackup(text: string): {vehicles, fills, current}` — throws `Error('Invalid backup file')` unless JSON parses, `vehicles` and `fills` are arrays, every fill has finite numeric `odo/litres/price`. Sets `current` to `vehicles[0].id` if missing.
  - `npr(n: number, decimals = 0): string` — Intl format from Global Constraints.

- [ ] **Step 1: Write failing tests**

```js
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≉ ${b}`);
test('stats on fixture', () => {
  const s = stats(F, '2026-01-31');
  assert.equal(s.count, 4); assert.equal(s.totalSpent, 2769); assert.equal(s.totalLitres, 16);
  assert.equal(s.distance, 600); near(s.avgKmpl, 54.545); assert.equal(s.lastKmpl, 60);
  near(s.costPerKm, 3.198); near(s.avgDays, 9.333); assert.equal(s.avgKm, 200);
  assert.equal(s.thisMonth, 2769); assert.equal(s.avgMonthly, 2769);
  assert.equal(s.lastPrice, 175); assert.equal(s.prevPrice, 175);
});
test('stats empty and single fill are null-safe', () => {
  for (const s of [stats([], '2026-01-31'), stats([F[0]], '2026-01-31')]) {
    for (const k of ['avgKmpl','lastKmpl','costPerKm','avgDays','avgKm'])
      assert.equal(s[k], null, k);
    assert.ok(Object.values(s).every(v => v === null || Number.isFinite(v)));
  }
});
test('nextFill on fixture', () => {
  assert.deepEqual(nextFill(F, '2026-01-31'),
    { date:'2026-02-07', odo:1800, litres:4, cost:700, daysLeft:7 });
});
test('nextFill null under 2 fills; same-day fills no divide-by-zero', () => {
  assert.equal(nextFill([F[0]], '2026-01-31'), null);
  const same = [F[0], { ...F[2], date:'2026-01-01' }];
  assert.equal(nextFill(same, '2026-01-03').daysLeft, -2);
});
test('monthly groups by YYYY-MM', () => {
  const g = [...F, { ...F[3], id:'e', date:'2026-02-10', odo:1900, litres:4, price:180 }];
  assert.deepEqual(monthly(g), [
    { month:'2026-01', spent:2769, litres:16 }, { month:'2026-02', spent:720, litres:4 },
  ]);
});
test('parseBackup rejects bad input', () => {
  for (const t of ['not json', '{}', '{"vehicles":[],"fills":[{"odo":"x"}]}'])
    assert.throws(() => parseBackup(t), /Invalid backup file/);
  const ok = parseBackup(JSON.stringify({ vehicles:[{id:'v1',name:'Bike'}], fills:F }));
  assert.equal(ok.current, 'v1');
});
test('npr formats lakh grouping', () => {
  assert.equal(npr(1234567).replace(/\s/g, ' '), 'NPR 12,34,567'); // Intl may emit NBSP
});
```

- [ ] **Step 2: Run** `npm test` → Expected: FAIL on new tests.
- [ ] **Step 3: Implement** `stats`, `nextFill`, `monthly`, `parseBackup`, `npr` in `calc.js`. Private helper `days(a, b)` = `(Date.parse(b+'T00:00:00Z') − Date.parse(a+'T00:00:00Z')) / 864e5`; add-days via `new Date(ms).toISOString().slice(0,10)` (UTC-safe since input is UTC midnight).
- [ ] **Step 4: Run** `npm test` → Expected: all pass.
- [ ] **Step 5: Commit** — `git commit -am "feat: add stats, next fill prediction, monthly, backup parse"`

---

### Task 3: App shell — vehicles, add-fill form, history, backup

**Files:**
- Create: `index.html`, `style.css`, `app.js`

**Interfaces:**
- Consumes: all `calc.js` exports.
- Produces (in `app.js`, module-private): `load(): Data`, `save(data: Data): void`, `render(): void` (re-renders everything for `data.current`), `show(tab: 'dash'|'add'|'hist'): void`. Task 4 adds `renderDashboard(fills)` called from `render()`.

UI decisions:
- Top bar: `<select id="vehicle">` + buttons `+` (new vehicle) and `✎` (rename). Both use native `prompt()`. First launch seeds `{id, name:'My Vehicle'}`. No vehicle delete (data-loss risk) — skipped.
- Bottom nav 3 buttons → toggle `hidden` on `<section id="dash|add|hist">`. Default `dash`.
- Add form fields: date (`type=date`, default today), odometer, litres, price/L (prefilled with vehicle's last price), `Full tank` checkbox (default checked). Live line `Total: NPR …` updates on `input`. Submit → `validateFill` → error shown inline in `<p id="err">`, else push, `save`, `render`, `show('dash')`, reset form.
- History: newest first; each row `date · odo km · L · NPR/L · total · (partial)` + delete button with `confirm('Delete this fill?')`. No edit — delete + re-add.
- Backup (bottom of History): `Export` → download `fuel-backup-YYYY-MM-DD.json` via `Blob` + `<a download>`. `Import` → `<input type=file accept=".json,application/json">` → `parseBackup` in try/catch → on error `alert(e.message)` and return (no save); on success `confirm('Replace all data?')` then save + render.
- On load: `navigator.storage?.persist?.()`.

- [ ] **Step 1: Build `index.html` + `style.css` + `app.js`** per decisions above. Load `app.js` with `<script type="module" src="./app.js">`.
- [ ] **Step 2: Serve** `python3 -m http.server 8000` → open `http://localhost:8000` in Chrome with mobile emulation (iPhone 14).
- [ ] **Step 3: Verify manually** — enter fixture `F` values in order (uncheck Full for 1150 row): history shows 4 rows newest first; entering odo `1500` dated `2026-02-01` shows `Odometer must be greater than 1600`; Export downloads JSON; delete a row, Import that JSON → row back; Import a `.txt` with `hello` → alert `Invalid backup file`, data unchanged; add 2nd vehicle → empty history, switching back restores rows; reload page → data persists.
- [ ] **Step 4: Run** `npm test` → still pass.
- [ ] **Step 5: Commit** — `git add -A && git commit -m "feat: add app shell with vehicles, fill form, history and backup"`

---

### Task 4: Dashboard + SVG charts

**Files:**
- Create: `chart.js`
- Modify: `app.js` (add `renderDashboard`), `index.html` (`#dash` markup), `style.css` (cards grid)

**Interfaces:**
- Consumes: `stats`, `nextFill`, `economy`, `monthly`, `npr` (Tasks 1–2).
- Produces (`chart.js`): `lineChart(values: number[], fmt: (n)=>string): string` and `barChart(items: {label: string, value: number}[], fmt): string` — return `<svg viewBox="0 0 320 140">…</svg>` strings; empty string if <2 values (line) / 0 items (bar). Label min/max on y, first/last on x. Colors via CSS vars (`currentColor` / `var(--accent)`) so dark mode works.

Before writing charts: load `dataviz` skill (required by environment for any chart).

Dashboard layout (top → bottom), every nullable shows `—`:
1. **Next fill-up** hero card: `In 7 days · 7 Feb` (or `Overdue by N days` red when `daysLeft < 0`, `Today` when 0) · `~1,800 km` · `~4.0 L · NPR 700`. Under 2 fills: `Add 2 fills to predict`.
2. Cards grid (2 cols): Avg mileage `54.5 km/L` · Last mileage `60.0 km/L` · Cost per km `NPR 3.20` · This month `NPR 2,769` · Avg / month · Total spent · Distance `600 km` · Total fuel `16.0 L` · Avg gap `9 days / 200 km` · Last price `NPR 175.00/L` with `▲/▼ x.xx` vs `prevPrice`.
3. Charts: Mileage per full fill (`lineChart(economy.map(s=>s.kmpl))`), Monthly spend last 12 months (`barChart`), Price/L trend (`lineChart(fills.map(f=>f.price))`).

- [ ] **Step 1: Load dataviz skill; implement `chart.js`, `renderDashboard`.**
- [ ] **Step 2: Verify manually** with fixture data entered (today-independent values must match Task 2): avg `54.5 km/L`, last `60.0`, cost/km `NPR 3.20`, total `NPR 2,769`. New empty vehicle → all `—`, hero says `Add 2 fills to predict`, no `NaN` anywhere (`document.body.innerText.includes('NaN')` → `false` in console). Toggle OS dark mode → readable.
- [ ] **Step 3: Run** `npm test` → pass.
- [ ] **Step 4: Commit** — `git add -A && git commit -m "feat: add dashboard with next fill-up prediction and charts"`

---

### Task 5: PWA — manifest, service worker, icons

**Files:**
- Create: `manifest.webmanifest`, `sw.js`, `icons/icon-180.png`, `icons/icon-192.png`, `icons/icon-512.png`
- Modify: `index.html` (`<link rel="manifest">`, apple-touch-icon, `theme-color` meta), `app.js` (SW register)

**Interfaces:**
- Manifest: `name:"Fuel Tracker"`, `short_name:"Fuel"`, `start_url:"./"`, `scope:"./"`, `display:"standalone"`, `background_color` + `theme_color` = app bg, icons 192 + 512 (`purpose:"any maskable"`).
- `sw.js`: `CACHE = 'fuel-v1'`; `install` → precache `['./','./index.html','./style.css','./app.js','./calc.js','./chart.js','./manifest.webmanifest','./icons/icon-180.png']` + `skipWaiting()`; `activate` → `clients.claim()`; `fetch` (GET only) → network-first: fetch, put clone in cache, on failure `caches.match(req)`. ponytail: network-first means no version bumps per deploy; switch to cache-first only if startup feels slow on bad network.
- Register in `app.js`: `navigator.serviceWorker?.register('./sw.js')`.

- [ ] **Step 1: Generate icons** (one-off, not committed as script): Python PIL — 512px rounded-square accent background, white fuel-drop or "⛽"-like glyph drawn with polygon/ellipse; downscale to 192 and 180. iOS 180 icon must be opaque (no alpha) or iOS shows black.
- [ ] **Step 2: Add manifest, sw.js, meta tags, register.**
- [ ] **Step 3: Verify** — Chrome DevTools → Application: Manifest shows no errors + icons; Service Worker "activated"; tick Offline → reload → app loads with data. `npm test` pass.
- [ ] **Step 4: Commit** — `git add -A && git commit -m "feat: make app installable offline PWA"`

---

### Task 6: README, GitHub Pages deploy, iPhone install

**Files:**
- Create: `README.md` (what it is, `npm test`, local run, deploy steps, iPhone install steps, backup reminder)

- [ ] **Step 1: Write README.**
- [ ] **Step 2: Commit** — `git add README.md && git commit -m "docs: add deploy and iPhone install guide"`
- [ ] **Step 3: User creates public repo** `fuel-tracker-pwa` on github.com (no README/license, empty). Ask user for GitHub username. **Confirm with user before pushing** (outward-facing).
- [ ] **Step 4: Push** — `git remote add origin https://github.com/<user>/fuel-tracker-pwa.git && git push -u origin main`
- [ ] **Step 5: Enable Pages** — repo Settings → Pages → Source "Deploy from a branch" → `main` / `/ (root)` → Save. Wait ~1 min. Open `https://<user>.github.io/fuel-tracker-pwa/` → app loads, DevTools console clean.
- [ ] **Step 6: Install on iPhone** — Safari (must be Safari) → open URL → Share → **Add to Home Screen** → Add. Launch from icon: opens fullscreen (no Safari bar), add a fill, enable Airplane mode, relaunch → still works with data.

---

## Verification (end-to-end)

1. `npm test` → all calc tests pass (Node 24 built-in runner).
2. Local: `python3 -m http.server 8000` → Task 3/4 manual checklists pass; no `NaN` in page text.
3. DevTools Application tab: manifest valid, SW active, offline reload works.
4. Live Pages URL loads; iPhone home-screen install launches standalone and works offline.

## Skipped (add when needed)

- Edit fill (delete + re-add covers it). Vehicle delete (data-loss risk). Cloud sync (export/import JSON covers backup; iOS doesn't evict home-screen app storage, but export monthly anyway). Reminders/notifications for next fill. CSV export.

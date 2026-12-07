# Release 2: Fun Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add personal records, A–F grades for each fill, badges and streaks, fun comparisons, and a swipeable year in review (features 5–9).

**Architecture:**
- Pure logic lives in `fun.js`, unit-tested in `fun.test.js`.
- DOM lives in `fun-ui.js`. It renders into `#dash-fun` and the history `.slot-fun` spans through `onRender`, and stores badge unlocks in `data.badges`.
- Styles live in `fun.css`.
- **This release edits no other file** (the ownership rule from Release 1, Task 5). It runs in parallel with Release 3.

**Tech Stack:** Vanilla ES modules, `node --test`, the Terminal tokens from Release 1.

**Spec:** `docs/superpowers/specs/2026-12-07-futuristic-fun-redesign-design.md` (Release 2 section).

## Darkroom amendment (read first)

Release 1 shipped Hallmark **Darkroom, amber** instead of Terminal (the owner rejected green). Wherever this plan says Terminal, use Darkroom:
- **Tokens:** from `tokens.css`. `--color-rule-2`, `--color-accent-wash` and the `--stretch-*` tokens do **not** exist. Use `--color-rule`, `--color-paper-3` and `--color-accent-deep`.
- **Type:** `--font-display` (Sofia Sans Extra Condensed: uppercase, weight 200 for figures and heads, 400 for small titles and controls) and `--font-body` (Barlow). No monospace anywhere.
- **Classes to reuse from `style.css`:**
  - `.figure`: a hairline display number
  - `.sheet`: label and value rows under hairlines, in a `<dl>` with `<div><dt><dd>`
  - `.flag`: an amber block for overdue, over budget and "extra"
  - `.well` with `.grained`: a panel
  - `.tank`: 16 `<i>` cells, `.on` lit amber
  - `.cap`: condensed caps text
  - `.muted`
- **Copy:** no `[+]` or `[ ]` glyph text, no `#` comment prefixes, and no arrows (the fonts lack `→`). Write "Kathmandu to Pokhara". Badges: earned ones in ink with their date, locked ones muted, as `.sheet` rows. A gauge is `.tank` cells, not `tankBar()` text.
- **Theme rules:** radius 0, no shadows or glow. Amber appears only on a control, a lit cell, a needle or `.flag`, never on a section background or a heading.

**Contract corrections after Release 1 review (binding):**
- **Grade slot:** each history fill has two rows: `tr[data-id]` (date, odo, litres, NPR, `.del` button reading "Delete") and `tr.sub[data-id]`, which holds the price line and `<span class="slot-fun"></span>`. Select the slot as `tr.sub[data-id="<id>"] .slot-fun`.
- **`getData()`:** call it every time you need data. Never cache the object at module level, because Import replaces it.
- **Charts:**
  - `lineChart(values, fmt, labels, { title, unit })` and `barChart(items, fmt, { title })`. A title adds an `aria-label` summary.
  - `.chart .tip` shows the latest point at rest.
- **Day count:** `readout()` returns "day" or "days" correctly; don't re-pluralise.
- **Service worker:** `sw.js` deletes old caches on activate. It already lists your files in SHELL, so don't edit it.

## Global Constraints

- **Start point:** a git worktree off `main` after Release 1 has merged. Branch `feat/fun`.
- **Allowed files:** `fun.js`, `fun-ui.js`, `fun.css`, `fun.test.js` only. A needed change elsewhere is a ruling to escalate, never a silent edit.
- **Imports:**
  - From `app.js`: `getData`, `save`, `render`, `mine`, `today`, `show`, `onRender`, `countUp`, `celebrate`.
  - From `calc.js`: `economy`, `stats`, `monthly`, `sortFills`, `cost`, `npr`.
- **Data owned:** `data.badges[vehicleId] = [{ id, date }]`.
- **Data read:** `data.settings.momoPrice` (default 150). Release 3 writes it.
- **Hallmark Floor and Terminal do-nots:**
  - one hue
  - square corners
  - no emoji or pictogram icons: badges are glyph text such as `[+] 1,000 km club`
  - no middle-dot meta strings
  - motion uses `transform` and `opacity` with reduced-motion fallbacks
  - labels in sentence case
- **Calendar:** English AD.
- **Commits:** Conventional Commits with no `Co-Authored-By` line. Browser checks use the Release 1 driver and need the user's server on the worktree's path.

**Test fixture** (in `fun.test.js`): `F` exactly as in `calc.test.js`, plus

```js
const G = [...F, { id:'e', vehicleId:'v1', date:'2026-02-10', odo:1900, litres:4, price:180, full:true }];
// economy(G) kmpl: c=50, d=60, e=75 · avg 60
```

## Review Focus

1. **A vehicle with only partial fills, or one full fill.** Grades are empty, records show `--`, and no badge is earned except first fill. (Task 1 tests `records empty and single`, Task 2 test `grades need a baseline`.)
2. **Deleting a fill that earned a badge.** The stored unlock stays, because history is honoured, and nothing re-celebrates. (Task 4 check.)
3. **Switching vehicles.** Badges and records are per vehicle, and a second vehicle starts empty. (Task 4 check.)
4. **Year in review for a year with no fills.** It shows "no fills in 2026", not zeros. (Task 3 test `yearReview empty year`.)
5. **`momoPrice` missing or zero.** It falls back to 150, never a divide-by-zero. (Task 3 test `comparisons fallback`.)

---

### Task 1: Records

**Files:**
- Create or modify: `fun.js`
- Test: `fun.test.js`

**Interfaces:**
- Produces `records(fills: Fill[]): Records`, where every field is `null` when there is no data:

```
Records = { bestKmpl:{value,date}, worstKmpl:{value,date}, cheapest:{value,date}, priciest:{value,date},
            longestGap:{value,date}, biggestMonth:{value,month} }
```

Ties go to the earliest date.

- [ ] **Step 1: Write the failing tests**

```js
test('records on fixture', () => {
  assert.deepEqual(records(F), {
    bestKmpl:{value:60,date:'2026-01-29'}, worstKmpl:{value:50,date:'2026-01-15'},
    cheapest:{value:170,date:'2026-01-01'}, priciest:{value:175,date:'2026-01-15'},
    longestGap:{value:14,date:'2026-01-29'}, biggestMonth:{value:2769,month:'2026-01'} });
});
test('records empty and single', () => {
  assert.ok(Object.values(records([])).every(v => v === null));
  const one = records([F[0]]);
  assert.equal(one.bestKmpl, null); assert.equal(one.longestGap, null);
  assert.deepEqual(one.cheapest, { value:170, date:'2026-01-01' });
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, `records` not exported.
- [ ] **Step 3: Implement** `records` in `fun.js` on top of `economy`, `monthly` and `sortFills`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** with `git add fun.js fun.test.js && git commit -m "feat: add personal records"`.

---

### Task 2: Grades, badges and streak

**Files:**
- Modify: `fun.js`
- Test: `fun.test.js`

**Interfaces:**
- Produces:
  - `grades(fills): { [fillId]: 'A'|'B'|'C'|'D'|'F' }`
    - Only full fills that close an economy segment get a grade.
    - The ratio is the segment's km/L ÷ the vehicle's overall average km/L (`stats().avgKmpl`).
    - Bands: A ≥ 1.10, B ≥ 1.00, C ≥ 0.90, D ≥ 0.80, F below that.
  - `BADGES: { id, label }[]`, in this exact order:
    `first-fill` "First fill", `first-mileage` "First mileage", `km-1000` "1,000 km club", `km-5000` "5,000 km club", `km-10000` "10,000 km club", `best-mileage` "New best mileage", `fills-10` "10 fills", `fills-50` "50 fills", `streak-3` "Three full in a row".
  - `earnedBadges(fills): { id, date }[]`, in `BADGES` order. `date` is when the badge was earned. For `best-mileage` it is the latest segment that beat every earlier one, which needs 2 or more segments.
  - `streak(fills): number`, the count of consecutive full fills at the end, in date order.

- [ ] **Step 1: Write the failing tests**

```js
test('grades relative to own average', () => {
  assert.deepEqual(grades(G), { c:'D', d:'B', e:'A' });
});
test('grades need a baseline', () => {
  assert.deepEqual(grades([F[0], F[1]]), {});
});
test('badges earned on fixture', () => {
  assert.deepEqual(earnedBadges(G), [
    { id:'first-fill', date:'2026-01-01' }, { id:'first-mileage', date:'2026-01-15' },
    { id:'best-mileage', date:'2026-02-10' }, { id:'streak-3', date:'2026-02-10' } ]);
  assert.equal(streak(G), 3);
  assert.equal(streak([...G, { ...F[1], id:'f', date:'2026-02-20', odo:2000 }]), 0);
});
test('km club uses distance from first fill', () => {
  const far = [...G, { id:'g', vehicleId:'v1', date:'2026-03-01', odo:2050, litres:3, price:180, full:true }];
  assert.deepEqual(earnedBadges(far).find(b => b.id === 'km-1000'), { id:'km-1000', date:'2026-03-01' });
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `grades`, `BADGES`, `earnedBadges` and `streak`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** with `git commit -am "feat: add fill grades, badges and full-tank streak"`.

---

### Task 3: Comparisons and year in review data

**Files:**
- Modify: `fun.js`
- Test: `fun.test.js`

**Interfaces:**
- Produces:
  - `comparisons({ thisMonth, distance }, momoPrice?): { momo: number, trips: number }`
    - `momo = floor(thisMonth / price)`, where price is `momoPrice > 0 ? momoPrice : 150`.
    - `trips = round1(distance / 200)`, counted as Kathmandu → Pokhara at 200 km.
  - `yearReview(fills, year: string): null | { year, distance, spent, litres, count, bestMonth: {month, spent}, bestKmpl, badges: {id,date}[] }`
    - Returns `null` when no fill falls in that year.
    - `distance` is the last odo in the year minus the odo of the last fill before the year, or minus the first odo in the year when there is no earlier fill.

- [ ] **Step 1: Write the failing tests**

```js
test('comparisons', () => {
  assert.deepEqual(comparisons({ thisMonth:2769, distance:600 }), { momo:18, trips:3 });
  assert.equal(comparisons({ thisMonth:2769, distance:0 }, 200).momo, 13);
});
test('comparisons fallback', () => {
  assert.equal(comparisons({ thisMonth:300, distance:0 }, 0).momo, 2);
});
test('yearReview on fixture', () => {
  const y = yearReview(G, '2026');
  assert.deepEqual({ ...y, badges: y.badges.length }, { year:'2026', distance:900, spent:3489, litres:20, count:5,
    bestMonth:{ month:'2026-01', spent:2769 }, bestKmpl:75, badges:4 });
});
test('yearReview empty year', () => { assert.equal(yearReview(G, '2025'), null); });
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `comparisons` and `yearReview`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** with `git commit -am "feat: add fun comparisons and year in review data"`.

---

### Task 4: Fun UI on the dashboard and log

**Files:**
- Modify: `fun-ui.js`, `fun.css`

**Interfaces:**
- Consumes: `onRender`, `getData`, `save`, `mine`, `today`, `countUp`, `celebrate` (`app.js`), Tasks 1–3, and the history rows `tr[data-id]` with `.slot-fun` (Release 1).
- Produces: `openYearReview(year: string): void`, used by Task 5.

`onRender(fills => …)` does the following:
1. Renders `#dash-fun`, in this order:
   1. Comparisons as tool output: `18` with `# momo plates this month`, and `3.0` with `# Kathmandu → Pokhara trips`.
   2. A records table: label, value and date.
   3. Badges: every `BADGES` entry, earned ones in ink with their date as `[+] label`, locked ones muted as `[ ] label`, plus `# streak: N full in a row`.
   4. The year-in-review entry: a `.well` with a `year in review` button. It reads `your <year> in review is ready` in December, otherwise `open <year> in review`.
2. Writes each grade into its row's `.slot-fun` as text `grade A`.
3. Unlocks: compare `earnedBadges(fills)` against `data.badges[current]`. For each new id, push `{ id, date }` and `save()`.
   - If `data.badges[current]` was **undefined** (first run for this vehicle, including first install with existing fills), record everything silently.
   - Otherwise any new id triggers a `celebrate()` burst from the badges block and a `.flag` line `unlocked: <label>`.
   - **Stored unlocks are never removed**, even when fills are deleted.

Then `countUp(#dash-fun)`.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Verify** with the driver (a new `check-fun.js` beside `drive.mjs`):
  - Enter the `G` fills. `#dash-fun` shows `momo plates`, `trips` and 4 earned badges.
  - Grades appear in the log: `grade D`, `grade B`, `grade A`.
  - Delete fill `e`. Badges stored stay at 4 with no new burst.
  - Add a vehicle. `#dash-fun` shows 0 earned and records `--`.
  - `document.documentElement.scrollWidth <= innerWidth`.
  - No page errors.
- [ ] **Step 3: Run** `npm test` (pass). Run `node ~/.claude/skills/hallmark/scripts/sloplint.mjs index.html style.css fun.css --scope app --genre atmospheric --render --url <worktree url>`. Expected: 0 FAIL.
- [ ] **Step 4: Commit** with `git commit -am "feat: show records, badges, grades and comparisons"`.

---

### Task 5: Year in review slides

**Files:**
- Modify: `fun-ui.js`, `fun.css`

**Interfaces:**
- Consumes: `yearReview` (Task 3), `npr`.

`openYearReview(year)`:
- **Structure:** appends a full-screen `<div class="yir" role="dialog" aria-modal="true" aria-label="<year> in review">` to `body`.
- **Slides:** a horizontal **CSS scroll-snap** strip (native swipe, no JS gestures) with 6 slides:
  1. distance
  2. NPR spent
  3. litres
  4. best month
  5. best mileage
  6. badges that year
- **Typography:** each slide shows one huge wide figure and a `# comment`.
- **Navigation:** a `close` button with focus moved to it on open, `Esc` closes, and focus returns to the opener. A slide counter reads `1 / 6`.
- **No data:** a `null` review shows one slide reading `no fills in <year>`.
- **Motion:** the figure counts up as each slide enters (IntersectionObserver). Reduced motion shows final values.

- [ ] **Step 1: Implement** `openYearReview`.
- [ ] **Step 2: Verify** with the driver:
  - Open it with the `G` data. The dialog shows 6 slides, and the first figure is `900`.
  - Scrolling to slide 2 shows `NPR 3,489`.
  - `Esc` removes the dialog.
  - Opening `2025` shows `no fills in 2025`.
  - No horizontal page scroll after closing.
- [ ] **Step 3: Run** `npm test` and sloplint as in Task 4. Expected: 0 FAIL.
- [ ] **Step 4: Commit** with `git commit -am "feat: add swipeable year in review"`.

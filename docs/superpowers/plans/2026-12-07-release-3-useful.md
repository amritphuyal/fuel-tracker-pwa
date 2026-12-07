# Release 3: Useful Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a monthly budget per vehicle, service reminders by odometer, editing a fill, price impact, CSV export, and a note on each fill (features 10–15).

**Architecture:**
- Pure logic lives in `useful.js`, unit-tested in `useful.test.js`.
- Dashboard blocks are rendered into `#dash-useful` by `useful-ui.js` through `onRender`.
- A new `setup` tab holds the budget, reminders, momo price, backup and CSV.
- Edit and note need small changes to the `#add` form, `renderHistory`, `resetForm` and the submit handler. Release 1's ownership rule gives those to this release only. It runs in parallel with Release 2.

**Tech Stack:** Vanilla ES modules, `node --test`, the Terminal tokens from Release 1.

**Spec:** `docs/superpowers/specs/2026-12-07-futuristic-fun-redesign-design.md` (Release 3 section).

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

- **Start point:** a git worktree off `main` after Release 1 has merged. Branch `feat/useful`.
- **Allowed files:**
  - `useful.js`, `useful-ui.js`, `useful.css`, `useful.test.js`
  - in `index.html`: the `#add` form, the `#hist` section, a new `#setup` section and one new `.tabs` button
  - in `app.js`: `renderHistory`, `resetForm` and the form submit handler
  - Never touch `fun*` files, `#dash-fun` or the `.slot-fun` span.
- **Imports:**
  - From `app.js`: `getData`, `save`, `render`, `mine`, `today`, `show`, `onRender`, `countUp`.
  - From `calc.js`: `stats`, `sortFills`, `cost`, `npr`, `tankBar`, `validateFill`.
- **Data owned:**
  - `vehicle.budget?: number` (NPR per month)
  - `vehicle.reminders?: { id, name, everyKm, lastOdo }[]`
  - `fill.note?: string` (at most 80 chars)
  - `data.settings.momoPrice` (Release 2 reads it, default 150)
- **Hallmark Floor and Terminal do-nots:**
  - one hue, with `.flag` for over budget, overdue and "extra"
  - square corners
  - no emoji or pictogram icons
  - no middle-dot meta strings
  - every control in all eight states with a 44px hit area
  - a destructive action is confirmed
- **Calendar:** English AD.
- **Commits:** Conventional Commits with no `Co-Authored-By` line. Browser checks use the Release 1 driver.

**Test fixture** (in `useful.test.js`): `F` as in `calc.test.js`, plus `G = [...F, { id:'e', vehicleId:'v1', date:'2026-02-10', odo:1900, litres:4, price:180, full:true }]`.

## Review Focus

1. **Editing a fill's odometer into a value that breaks ordering.** It is rejected with the same messages as add, checked against the *other* fills only. Editing without changing the odo is accepted. (Task 4 check.)
2. **Budget empty or 0.** No budget block shows, never `NaN%`. (Task 1 test `budgetStatus no budget`.)
3. **A note or vehicle name containing a comma, quote or leading `=`.** The CSV stays valid and safe to open in Excel. (Task 2 test `toCSV escapes`.)
4. **A reminder created before any fill.** `lastOdo` is 0 and `due in N km` uses the latest odo once one exists. (Task 1 test `reminderStatus`.)
5. **Old data without `budget`, `reminders` or `note`.** Everything renders with those blocks hidden. (Task 3 check with fixture data only.)

---

### Task 1: Budget, reminders and price impact logic

**Files:**
- Create or modify: `useful.js`
- Test: `useful.test.js`

**Interfaces:**
- Produces:
  - `budgetStatus(spent: number, budget?: number): null | { spent, budget, left, fraction, over }`
    - Returns `null` unless `budget > 0`.
    - `fraction = min(spent / budget, 1)`, `left = budget − spent`, `over = spent > budget`.
  - `reminderStatus({ everyKm, lastOdo = 0 }, currentOdo: number): { dueAt, left, overdue }`
    - `dueAt = lastOdo + everyKm`, `left = dueAt − currentOdo`, `overdue = left < 0`.
  - `priceImpact(fills, today): null | number`
    - The amount is this month's litres × (this month's litre-weighted average NPR/L − last month's).
    - Returns `null` if either month has no fills.

- [ ] **Step 1: Write the failing tests**

```js
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≉ ${b}`);
test('budgetStatus under and over', () => {
  const u = budgetStatus(2769, 3000);
  assert.deepEqual({ ...u, fraction: +u.fraction.toFixed(3) }, { spent:2769, budget:3000, left:231, fraction:0.923, over:false });
  assert.deepEqual(budgetStatus(3489, 3000), { spent:3489, budget:3000, left:-489, fraction:1, over:true });
});
test('budgetStatus no budget', () => {
  assert.equal(budgetStatus(100, 0), null); assert.equal(budgetStatus(100), null);
});
test('reminderStatus', () => {
  assert.deepEqual(reminderStatus({ everyKm:2000, lastOdo:1000 }, 1600), { dueAt:3000, left:1400, overdue:false });
  assert.deepEqual(reminderStatus({ everyKm:2000, lastOdo:1000 }, 3100), { dueAt:3000, left:-100, overdue:true });
  assert.equal(reminderStatus({ everyKm:2000 }, 500).left, 1500);
});
test('priceImpact month over month', () => {
  near(priceImpact(G, '2026-02-15'), 27.75);
  assert.equal(priceImpact(G, '2026-01-31'), null);
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, missing exports.
- [ ] **Step 3: Implement** the three functions in `useful.js`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** with `git add useful.js useful.test.js && git commit -m "feat: add budget, reminder and price impact logic"`.

---

### Task 2: CSV export logic

**Files:**
- Modify: `useful.js`
- Test: `useful.test.js`

**Interfaces:**
- Produces `toCSV(data: Data): string`.
  - Header: `vehicle,date,odo,litres,price,total,full,note`.
  - Rows are sorted by vehicle name, then date and odo.
  - `total` is litres × price rounded to 2 decimals, printed without trailing zeros.
  - `full` is `yes` or `no`.
  - Fields containing `,`, `"`, CR or LF are quoted, with quotes doubled.
  - A field starting with `=`, `+`, `-` or `@` gets a leading `'` (Excel formula guard).
  - Lines are joined with `\n`, with a trailing `\n`.

- [ ] **Step 1: Write the failing tests**

```js
test('toCSV basic', () => {
  const csv = toCSV({ vehicles:[{ id:'v1', name:'Bike' }], fills:[F[1]] });
  assert.equal(csv, 'vehicle,date,odo,litres,price,total,full,note\nBike,2026-01-08,1150,2,172,344,no,\n');
});
test('toCSV escapes', () => {
  const csv = toCSV({ vehicles:[{ id:'v1', name:'Bike, red' }], fills:[{ ...F[0], note:'He said "hi"' }, { ...F[2], note:'=cmd' }] });
  const [, a, b] = csv.trim().split('\n');
  assert.equal(a, '"Bike, red",2026-01-01,1000,5,170,850,yes,"He said ""hi"""');
  assert.equal(b, `"Bike, red",2026-01-15,1300,4,175,700,yes,'=cmd`);
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL.
- [ ] **Step 3: Implement** `toCSV`.
- [ ] **Step 4: Run** `npm test`. Expected: PASS.
- [ ] **Step 5: Commit** with `git commit -am "feat: add CSV export with formula guard"`.

---

### Task 3: Setup tab and dashboard blocks

**Files:**
- Modify: `index.html` (the new `<section id="setup" hidden>` after `#hist`, plus a 4th `.tabs` button `data-tab="setup"` reading `setup`; move the Backup heading and controls from `#hist` into `#setup`, keeping the `#export` and `#import` ids), `useful-ui.js`, `useful.css`

**Interfaces:**
- Consumes: Tasks 1–2, `getData`, `save`, `render`, `onRender`, `mine`, `today`, `tankBar`, `stats`, `npr`.

**Setup** (rendered by `useful-ui.js` into `#setup`, for the current vehicle):
1. Monthly budget: a number input that saves on `change`. Empty means no budget.
2. Reminders:
   - A list with name, `every N km` and `rm`. Removing asks `confirm('Remove reminder?')`.
   - An add row with a name and `every km` field. `lastOdo` is the latest odo, or 0 when there are no fills.
   - On the first visit with no reminders, the add row is pre-filled with `Oil change` and `2000`.
3. Momo price: saves to `data.settings.momoPrice`, default shown 150.
4. Backup: the existing `#export` and `#import`, moved here, plus `export CSV`, which shares or downloads `fuel-<date>.csv` the same way JSON export does.

**`#dash-useful`** (via `onRender`), each block hidden when it has no data:
1. Budget: `NPR 2,769 of 3,000`, a `tankBar(fraction)` line and `# NPR 231 left`. When over, the figure sits in `.flag` and the line reads `# over by NPR 489`.
2. Reminders:
   - Each row shows the name and `due in 1,400 km`. Overdue rows read `overdue by 100 km` in `.flag`.
   - A `done` button stamps the latest odo into `lastOdo`, then calls `save()` and `render()`.
3. Price impact: `+NPR 28` in `.flag` with `# extra this month from price changes`, or `NPR 12` with `# saved this month`. Hidden when `null`.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Verify** with the driver (a new `check-useful.js`):
  - With only the `G` fills, `#dash-useful` is empty and there are no page errors.
  - Set a budget of 3000 on the setup tab. The dashboard shows `of 3,000` and `left`.
  - Add a reminder with `everyKm` 500. It shows `overdue` or `due in`, and `done` resets it to `due in 500 km`.
  - `export CSV` produces a file whose first line is the header. Test it via `toCSV` on `getData()` in the page.
  - Export and import JSON still work from the setup tab.
  - No horizontal scroll on any of the 4 tabs.
- [ ] **Step 3: Run** `npm test` and sloplint (`--scope app --render --url`). Expected: 0 FAIL.
- [ ] **Step 4: Commit** with `git commit -am "feat: add setup tab with budget, reminders, momo price and CSV"`.

---

### Task 4: Edit a fill and notes

**Files:**
- Modify: `index.html` (`#add` form: a heading `<h1 id="form-title">`, a `<label>note <input name="note" maxlength="80"></label>` before the Full-tank checkbox, and a `<button type="button" id="cancel-edit" hidden>cancel</button>`), `app.js` (`renderHistory`, `resetForm`, the submit handler)

**Interfaces:**
- Consumes: `validateFill` (`calc.js`).
- Produces:
  - A history row action cell with `<button class="edit" data-id>edit</button>` beside the `.del` Delete button.
  - The `tr.sub` line shows the note text, escaped.

Behaviour:
- **Starting an edit:** clicking `edit` runs `show('add')`, then fills the form from the fill, sets `editingId` and sets `#form-title` to `Edit fill`. `#cancel-edit` becomes visible.
- **Saving an edit:** submit validates against `mine().filter(f => f.id !== editingId)` and replaces the fill in place, keeping its `id` and `vehicleId`. It then saves, renders and shows `dash`, with no celebration on edit.
- **Cancel:** `cancel` calls `resetForm()`.
- **Reset:** `resetForm` clears `editingId`, sets the title back to `Add fill` and hides cancel.
- **Notes:** a note is trimmed, and empty means no `note` key.

- [ ] **Step 1: Implement** the above.
- [ ] **Step 2: Verify** with the driver:
  - Enter `F`, then edit fill `c` to odo 1700. The error reads `Odometer must be less than 1600`. 1350 would be valid, because it sits between 1150 and 1600.
  - Edit `c` to litres 4.5. It is saved, and the history still has 4 rows.
  - Edit with an unchanged odo. It is accepted.
  - A note of `Pump: Kalanki, "full"` shows escaped in the log and survives export then import.
  - `cancel` returns the form to `Add fill`.
- [ ] **Step 3: Run** `npm test` (pass) and sloplint `--kept` (no `FAIL kept`). Expected: 0 FAIL.
- [ ] **Step 4: Commit** with `git commit -am "feat: edit fills and add notes"`.

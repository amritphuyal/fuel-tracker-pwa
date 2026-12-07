# Release 1: Terminal Look Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Redesign the Fuel Tracker app screen with Hallmark's Terminal theme. Add gauges, motion and a save celebration (features 1–4). Plant the hooks that Releases 2 and 3 build on in parallel.

**Architecture:** Same zero-dependency static PWA. New pure helpers:
- `readout`, `tankBar` in `calc.js`
- `dial` in `chart.js`

These are unit-tested. Hallmark writes `tokens.css` and `base.css`, and `style.css` is rewritten on those tokens. `app.js` gains a small exported add-on API (`onRender`, `getData`, `save`, …) plus empty add-on files, so Releases 2 and 3 never edit the same lines.

**Tech Stack:** Vanilla HTML/CSS/ES modules, `node --test`, Hallmark scripts (`~/.claude/skills/hallmark/scripts/{theme,sloplint}.mjs`), self-hosted Martian Mono woff2.

**Spec:** `docs/superpowers/specs/2026-12-07-futuristic-fun-redesign-design.md`

## Global Constraints

- Hallmark SKILL.md (`~/.claude/skills/hallmark/SKILL.md`) binds:
  - The Floor (16 rules) is never waived.
  - App-screen rules apply (`references/flow.md` § App screens).
  - Redesign at full depth (`references/redesign.md`).
  - Stamp `shape: app screen`.
  - Theme Terminal, dealt `1/3, seed fuel-log-rider-opens-7419·3bd835c5·2026-12-07·r0`.
- **Kept wiring:** every id, field name and hook below survives. `sloplint --kept` checks this against `.hallmark/before.json`.
  - ids: `#vehicle #add-vehicle #rename-vehicle #dash #dash-body #add #form #total #err #hist #list #export #import`
  - form field names: `date odo litres price full`
  - selectors and attributes: `.tabs button[data-tab]`, `.del[data-id]`, `.chart`, `.tip`, `.hit[data-tip]`
- The Terminal do-nots: no second hue (no red or green states), no rounded corners, no shadows, no glow or scanlines, no proportional face.
- No emoji or Unicode pictograms as icons (`✎ ✕ ＋` go). Words in the command voice instead: `+ vehicle`, `rename`, `rm`. Tabs read `dash`, `add`, `log`.
- No middle-dot `·` joined meta strings anywhere in the UI.
- Motion uses `transform` and `opacity` only. Every animation has a `prefers-reduced-motion: reduce` path that shows the final state.
- The font is self-hosted at `fonts/martian-mono.woff2` and listed in the `sw.js` SHELL. No runtime request to Google.
- Calendar: English AD.
- Browser checks need a static server on `http://localhost:8765/` started by the user (`python3 -m http.server 8765`). Auto mode denies starting one in the background. Driver: `/tmp/claude-1000/-home-fm-pc-lt-314-All-Repo-fuel-tracker-pwa/35f90448-45e7-4779-bf43-0a1aa415e300/scratchpad/drive.mjs <check.js> [dark] [shot.png] [offline]`. The checks `check3.js` and `check4.js` sit beside it.
- Work on branch `feat/terminal-look` off `main`. Commit messages are Conventional Commits with **no `Co-Authored-By` line**.

## Review Focus

1. **First launch with 0 fills.** The signature shows `--`, an empty bar and `# add 2 fills to predict`. There is no NaN and no dial. (Task 1 test `readout under 2 fills`, Task 3 check.)
2. **Phone at 390px with Martian Mono, which is wide.** There is no horizontal scroll on any tab. The history table fits in 4 columns. (Task 3 check `scrollWidth <= innerWidth`.)
3. **Reduced motion on.** Every number, the bar and the needle show their final values at once, and there is no burst. (Task 4 check with emulated reduced motion.)
4. **An add-on throws during render** (Release 2 or 3 bug). The core dashboard and history still render. (Task 5 check `onRender` with a throwing listener.)
5. **Old backup without `settings` or `badges`.** It imports, and the defaults become `{}`. (Task 5 test `parseBackup passes settings and badges through`.)

---

### Task 1: Signature and dial helpers

**Files:**
- Modify: `calc.js`, `chart.js`
- Test: `calc.test.js`, `chart.test.js`

**Interfaces:**
- Consumes: `stats`, `nextFill`, `sortFills` (existing `calc.js`). The fixture `F` in `calc.test.js`.
- Produces:
  - `readout(fills: Fill[], today: string): { figure: string, note: string, fraction: number, overdue: boolean }`
    - `fraction` = clamp(days since the last fill ÷ `avgDays`, 0, 1). It is 1 when overdue and 0 under 2 fills.
  - `tankBar(fraction: number, width = 16): string`
    - Returns `'[' + '|'×round(f·w) + '.'×rest + ']'`, with f clamped to 0–1 and NaN treated as 0.
  - `dial(value: number|null, avg: number|null): string` (in `chart.js`)
    - Returns an SVG string with `data-angle` = clamp((value/avg − 1)/0.5, −1, 1) × 120, rounded to 1 decimal.
    - Returns `''` if either argument is null.

- [ ] **Step 1: Write the failing tests**

In `calc.test.js` (import `readout`, `tankBar`):

```js
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≉ ${b}`); // reuse the existing one
test('readout counts down to next fill', () => {
  const r = readout(F, '2026-01-31');
  assert.equal(r.figure, '7'); assert.equal(r.note, 'days to next fill'); assert.equal(r.overdue, false);
  near(r.fraction, 2 / 9.333);
});
test('readout on the day and overdue', () => {
  assert.equal(readout(F, '2026-02-07').figure, '0');
  assert.equal(readout(F, '2026-02-07').note, 'fill today');
  assert.deepEqual(readout(F, '2026-02-10'), { figure: '+3', note: 'days overdue', fraction: 1, overdue: true });
});
test('readout under 2 fills', () => {
  assert.deepEqual(readout([F[0]], '2026-01-31'), { figure: '--', note: 'add 2 fills to predict', fraction: 0, overdue: false });
});
test('tankBar draws and clamps', () => {
  assert.equal(tankBar(2 / 9.333), '[|||.............]');
  assert.equal(tankBar(1.5), '[' + '|'.repeat(16) + ']');
  assert.equal(tankBar(NaN), '[' + '.'.repeat(16) + ']');
});
```

In `chart.test.js` (import `dial`):

```js
const angle = svg => Number(svg.match(/data-angle="([^"]+)"/)[1]);
test('dial needle maps value against average', () => {
  assert.equal(angle(dial(60, 60)), 0);
  assert.equal(angle(dial(66, 60)), 24);
  assert.equal(angle(dial(90, 60)), 120);
  assert.equal(angle(dial(10, 60)), -120);
  assert.equal(dial(null, 60), '');
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL, missing exports `readout` and `dial`.
- [ ] **Step 3: Implement** `readout` and `tankBar` in `calc.js` (reuse the private `days`), and `dial` in `chart.js`.
  - The dial is a 240° hairline arc with ticks every 30°, centred at the bottom of a `viewBox="0 0 200 120"`.
  - The needle is a `<line class="needle">` rotated by `style="--angle:<n>deg"` around the arc centre.
  - The value text sits below in tabular figures.
- [ ] **Step 4: Run** `npm test`. Expected: all pass (20 old tests + 5 new).
- [ ] **Step 5: Commit** with `git commit -am "feat: add next-fill readout, tank bar and mileage dial helpers"`.

---

### Task 2: Terminal system: tokens, font, base, shell

**Files:**
- Create: `tokens.css` and `base.css` (written by the Hallmark scaffold), `fonts/martian-mono.woff2`
- Modify: `style.css` (full rewrite on tokens), `index.html` (head only), `manifest.webmanifest`, `sw.js` (SHELL list)

**Interfaces:**
- Consumes: the Hallmark scaffold.
- Produces: token names the other tasks and Releases 2 and 3 use:
  - colours: `--color-paper`, `--color-paper-2`, `--color-paper-3`, `--color-ink`, `--color-ink-2`, `--color-muted`, `--color-rule`, `--color-rule-2`, `--color-accent`, `--color-accent-ink`, `--color-accent-wash`, `--color-focus`
  - type and motion: `--font-display`, `--font-body`, `--dur-micro`, `--dur-short`
  - classes: `.flag`, an inverted accent block for overdue, price up and over budget, and `.well`, a `--color-paper-2` panel with a 1px `--color-rule` border

- [ ] **Step 1: Scaffold.** Run `node ~/.claude/skills/hallmark/scripts/theme.mjs scaffold terminal --dealt "1/3, seed fuel-log-rider-opens-7419·3bd835c5·2026-12-07·r0" --redesign full --scope app` from the repo root. Expected: it writes `tokens.css` and `base.css` and prints the stamp skeleton and imports.
- [ ] **Step 2: Self-host the font.**
  1. Fetch `https://fonts.googleapis.com/css2?family=Martian+Mono:wdth,wght@75..112.5,400..700&display=swap` with a desktop Chrome User-Agent.
  2. Download the **latin** subset's woff2 URL to `fonts/martian-mono.woff2`.
  3. Add an `@font-face` to `style.css` with `font-weight: 400 700; font-stretch: 75% 112.5%; font-display: swap`.

  Expected: the file is a valid woff2, under 150 KB.
- [ ] **Step 3: Rewrite `style.css`.**
  - Line 1 is the filled stamp, then the critique line (Hallmark `gates.md` § 3), then the imports for `tokens.css` and `base.css`.
  - Every colour and font goes through tokens.
  - `overflow-x: clip` on `html` and `body`.
  - `:focus-visible` rings in `--color-focus`, appearing instantly.
  - All eight control states.
  - The 4px spacing scale.
  - App type scale with ratio 1.2.
  - Controls 40px tall with a 44px hit area.
  - Square corners.
- [ ] **Step 4: Update the head and colours.**
  - `index.html`: add `<meta name="description" content="Offline fuel log: odometer, litres and NPR per litre, with mileage and next fill-up.">` and a single `theme-color` of `#0b120d` (the paper token in hex).
  - Manifest: `background_color` and `theme_color` to `#0b120d`.
  - `sw.js`: add `./tokens.css`, `./base.css` and `./fonts/martian-mono.woff2` to SHELL, and bump `CACHE` to `fuel-v2`.
- [ ] **Step 5: Verify.** Run `npm test` (all pass) and `node ~/.claude/skills/hallmark/scripts/sloplint.mjs index.html style.css --scope app --genre atmospheric`. Expected: 0 FAIL for gates 7a, 26a, 34 and 48.
- [ ] **Step 6: Commit** with `git add -A && git commit -m "feat: apply Hallmark Terminal system with self-hosted Martian Mono"`.

---

### Task 3: Recompose the screens

**Files:**
- Modify: `app.js` (`renderDashboard`, `renderHistory`, button labels), `index.html` (body), `style.css`

**Interfaces:**
- Consumes: `readout`, `tankBar` (Task 1), `dial` (Task 1), and the tokens and `.flag`/`.well` classes (Task 2).
- Produces:
  - DOM inside `#dash-body`, in order:
    1. `.signature` (`.figure` days, `.note`, `.tank` bar text)
    2. `.figures` (mileage, cost per km and this month, parted by vertical rules, each with a `# comment`)
    3. `.dial-card` (the `dial(s.lastKmpl, s.avgKmpl)` SVG)
    4. `.readout` (the remaining stats as label and value rows in two columns)
    5. the three `.chart` cards, unchanged in data
  - History is `<table id="list">`. Each row is `<tr data-id="<fill id>">` with cells for date `7 Feb`, odo, litres and total, and an action cell holding `<button class="del" data-id>rm</button>`. A second row `<tr class="sub">` carries `NPR/L`, `partial` and `<span class="slot-fun"></span>`. **Releases 2 and 3 read `tr[data-id]` and `.slot-fun`.**

- [ ] **Step 1: Rebuild the dashboard.**
  - Remove every `·` join.
  - Overdue: the `.figure` sits inside `.flag`.
  - Price change: up is shown as `.flag` `+5.00`, down as muted `-5.00`.
  - No dial card when `s.lastKmpl == null`.
- [ ] **Step 2: Rebuild history** as the table above. Delete still uses `confirm('Delete this fill?')`.
- [ ] **Step 3: Update the chrome.**
  - Buttons: `#add-vehicle` reads `+ vehicle`, `#rename-vehicle` reads `rename`, each with an `aria-label`.
  - Tabs read `dash`, `add`, `log`.
  - The add form sits in a `.well`, with a live `# total NPR …` line.
  - Chart strokes: line `--color-accent` 2px, grid `--color-rule`, no rounded bar ends (Terminal is square, so `chart.js` bars become plain rects).
- [ ] **Step 4: Verify in the browser** (the user's server on 8765).
  - `node drive.mjs check3.js` passes with the same values as before. Update `check3.js` row text expectations only where the layout changed, and keep every behaviour assertion.
  - `node drive.mjs check4.js` has no NaN, 3 charts and a tip.
  - New assertion: on each tab, `document.documentElement.scrollWidth <= innerWidth`.
  - Screenshots at 390×844 of each tab (the theme is always dark): read them and confirm there are no clipped labels.
- [ ] **Step 5: Run** `npm test` (pass) and `sloplint index.html style.css --scope app --genre atmospheric --render --url http://localhost:8765/ --kept`. Expected: 0 FAIL, and no `FAIL kept`.
- [ ] **Step 6: Commit** with `git commit -am "feat: recompose dashboard, log and form in Terminal style"`.

---

### Task 4: Motion and save celebration

**Files:**
- Modify: `app.js`, `style.css`

**Interfaces:**
- Consumes: the DOM from Task 3.
- Produces (exported from `app.js`):
  - `countUp(root: Element): void`
    - Animates every `[data-count]` element from 0 to its value over 500ms with `requestAnimationFrame`.
    - Text is formatted by `data-format`: `npr`, `int`, `1dp` or `2dp`.
    - Under reduced motion it writes the final value at once.
  - `celebrate(origin: Element): void`
    - Spawns 14 `+` glyphs in `--color-accent` from the origin's centre. Each rises and fades over 900ms (`transform` and `opacity` only), then removes itself.
    - `pointer-events: none`.
    - Under reduced motion it does nothing.
  - Release 2 reuses both.

- [ ] **Step 1: Implement the effects.**
  - `countUp`.
  - Needle sweep: CSS `.needle { transform: rotate(var(--angle)) }`, starting from −120deg, with a 600ms transition triggered on render.
  - Tank fill: the bar text types in left to right over 600ms in `steps(16)`, using a clip on a wrapper with `transform: scaleX` and `steps()`.
  - Dashboard blocks reveal once per app launch, with an 8px rise and a 40ms stagger. Content stays visible if script fails.
  - Charts: the `.line` draws with a `stroke-dashoffset`-free approach, a clip rect scaled with `transform: scaleX` in `steps(12)`.
- [ ] **Step 2: Implement `celebrate`** and call it from the form submit success path, before `show('dash')`, with origin `form.querySelector('.primary')`. Burst elements attach to `document.body`, so they survive the tab switch.
- [ ] **Step 3: Verify** with the driver.
  - Add a `drive.mjs` flag `reduced`, which sends `Emulation.setEmulatedMedia { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }`.
  - With `reduced`: immediately after render, `[data-count]` texts equal their final values, and saving creates 0 burst nodes.
  - Without `reduced`: saving creates 14 nodes, and after 1.2s there are 0.
- [ ] **Step 4: Run** `npm test` (pass) and `sloplint … --render --url … --kept`. Expected: 0 FAIL. Confirm gate 10a (no `transition: all`, no animated `width`, `height`, `top` or `left`).
- [ ] **Step 5: Commit** with `git commit -am "feat: add count-up, gauge sweep, reveal and save glyph burst"`.

---

### Task 5: Add-on hooks for Releases 2 and 3

**Files:**
- Create (stub modules, each a single comment naming its release plan):
  - `fun.js`, `fun-ui.js`, `fun.css`
  - `useful.js`, `useful-ui.js`, `useful.css`
- Modify: `app.js`, `calc.js` (`parseBackup`), `index.html`, `sw.js`
- Test: `calc.test.js`

**Interfaces:**
- Produces (the contract Releases 2 and 3 code against):
  - **From `app.js`:** `getData(): Data` (the live object), `save(): void`, `render(): void`, `mine(): Fill[]`, `today(): string`, `show(tab: string): void`, `countUp`, `celebrate`, and `onRender(fn: (fills: Fill[]) => void): void`.
    - `onRender` registers `fn` and calls it once immediately.
    - `render()` calls every listener after the core render. Each runs in its own `try/catch` that logs with `console.error`, so a throwing add-on never blanks the core.
  - **Data shape:** `Data` gains `settings: { momoPrice?: number }` and `badges: { [vehicleId]: { id: string, date: string }[] }`. `load()` defaults both to `{}`.
  - **`parseBackup`** returns `{ vehicles, fills, current, settings, badges }`. `settings` and `badges` pass through when they are plain objects, and are `{}` otherwise.
  - **`index.html`:**
    - `<div id="dash-fun"></div>` and `<div id="dash-useful"></div>` after `#dash-body`, in this order: `#dash-body`, `#dash-useful`, `#dash-fun`.
    - `<link rel="stylesheet" href="./fun.css">` and `./useful.css` after `style.css`.
    - `<script type="module" src="./fun-ui.js">` and `./useful-ui.js` after `app.js`.
  - **`sw.js`:** SHELL lists all six new files. `CACHE` becomes `fuel-v3`.
  - **Ownership rule:**
    - Release 2 edits only `fun.js`, `fun-ui.js`, `fun.css` and `fun.test.js`.
    - Release 3 edits `useful.js`, `useful-ui.js`, `useful.css` and `useful.test.js`, plus the `#add` form, the `#hist` section and a new `#setup` section in `index.html`, and `renderHistory`, `resetForm` and the submit handler in `app.js`.

- [ ] **Step 1: Write the failing test**

```js
test('parseBackup passes settings and badges through', () => {
  const v = [{ id: 'v1', name: 'Bike' }];
  const full = parseBackup(JSON.stringify({ vehicles: v, fills: F, settings: { momoPrice: 200 }, badges: { v1: [{ id: 'first-fill', date: '2026-01-01' }] } }));
  assert.deepEqual(full.settings, { momoPrice: 200 });
  assert.equal(full.badges.v1[0].id, 'first-fill');
  const old = parseBackup(JSON.stringify({ vehicles: v, fills: F }));
  assert.deepEqual([old.settings, old.badges], [{}, {}]);
  assert.deepEqual(parseBackup(JSON.stringify({ vehicles: v, fills: F, settings: [1] })).settings, {});
});
```

- [ ] **Step 2: Run** `npm test`. Expected: FAIL on `settings` being undefined.
- [ ] **Step 3: Implement** the `parseBackup` pass-through, then the `app.js` exports and `onRender`, the stubs, the `index.html` tags and containers, and the `sw.js` SHELL.
- [ ] **Step 4: Verify.**
  - `npm test` passes.
  - Driver check: in page, `const m = await import('./app.js'); m.onRender(() => { throw new Error('x') }); m.render();`, then `#list tr[data-id]` count is unchanged and `#dash-body` is non-empty.
  - No 404s in page errors.
- [ ] **Step 5: Commit** with `git add -A && git commit -m "feat: add add-on hooks and data contract for releases 2 and 3"`.

---

### Task 6: Sweep and ship

**Files:**
- Modify: whatever the sweep names. Log at `.hallmark/log.json`.

- [ ] **Step 1: Lint sweep.** Run `sloplint index.html style.css --scope app --genre atmospheric --render --url http://localhost:8765/ --kept` until it shows 0 FAIL. Fix or waive every REFLEX in the stamp with its reason.
- [ ] **Step 2: Gates.** Walk `gates.md` § 5 and run the finish review in fresh context (`gates.md` § 6, with the before screenshots), then act on its first word.
- [ ] **Step 3: Log the build** with `node ~/.claude/skills/hallmark/scripts/theme.mjs log --entry '<json>'`, including `mode: redesign`, `depth: full` and `scope: app`.
- [ ] **Step 4: Browser checks.** Re-run `check3.js`, `check4.js` and the offline run. All pass, and an offline reload shows the fills.
- [ ] **Step 5: Commit** with `git commit -am "chore: Hallmark sweep for terminal look"`. Then merge to `main` only after the user confirms (outward-facing deploy).

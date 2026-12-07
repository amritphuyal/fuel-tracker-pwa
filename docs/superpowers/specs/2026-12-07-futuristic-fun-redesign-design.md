# Fuel Tracker: futuristic and fun redesign

Date: 2026-12-07 · Status: approved by owner · Calendar: English AD (owner choice)

## Intent

The app works (release 0: entry, history, dashboard, backup, offline, live on GitHub Pages). The owner wants it to feel **futuristic and fun**, with 15 new features, and it must **not look generic or obviously AI-designed**. Hallmark (installed skill) is the design authority for every screen. The owner opens it on an iPhone, mostly at the petrol pump: fast entry, then a glance at what the numbers say.

## Goals, non-goals, anti-goals

- **Goals:** all 15 picked features, a distinctive look with a reason behind it, and no regressions in the 20 existing tests or in offline use.
- **Non-goals:** accounts, sync, servers, notifications, new runtime libraries, light theme.
- **Anti-goals** (count as failure even if it works):
  - a dark dashboard of glowing rounded cards
  - purple or blue gradients
  - emoji as icons
  - a CRT costume (scanlines, bezels, glow)
  - invented numbers
  - motion that slows down entry at the pump

## Approaches (chosen: A)

- **A. Three releases (chosen, amended by the owner):** Look first, then Fun and Useful **built in parallel**.
  - Release 1 ships first, because both later releases build on its look and tokens.
  - Releases 2 and 3 are then built at the same time by two agents, each in its own git worktree, and merged one after the other.
  - To keep conflicts small:
    - Release 2's logic lives in a new `fun.js`. Its UI is new blocks at the end of `#dash-body`.
    - Release 3's logic lives in a new `useful.js`. Its UI is a new `setup` tab plus small hooks in history (edit) and the form (note).
    - Shared files (`app.js`, `index.html`, `style.css`, `sw.js`, `calc.js` `parseBackup`) are touched only at named insertion points, which the plans list.
- B. One big release. Longest wait, and the hardest to review or roll back.
- C. Fun → Look → Useful. Fun features would be styled twice.

## Owner decisions and defaults

These are the owner's own choices:
- Rollout A.
- All 15 features.
- Hallmark governs the look.
- Nothing generic.

These are defaults the owner was told and did not change:
- The theme is always dark.
- Budget and service reminders are set per vehicle.
- Reminders are defined by the user, each a name plus "every N km" (oil change every 2,000 km pre-filled as an example).
- Comparison reference prices are editable (momo plate NPR 150).
- Distances are fixed (Kathmandu → Pokhara 200 km).
- The backup includes the new data, and old backups still import.
- Year in review appears in December and can be opened any time.

> **Amended 2026-12-07 (owner):** the green Terminal look was rejected after the first render. The look is now Hallmark **Darkroom, amber colourway** (deal 3/3, by request): warm print-black ground, fibre-white ink, Sofia Sans Extra Condensed hairline capitals for figures and heads over Barlow for text, radius 0, one amber safelight used only on the primary button, gauge cells, the needle, the current tab and `.flag`. Fonts self-hosted in `fonts/`. Wherever this document says Terminal, mono, glyph or `[|||...]`, read Darkroom: the tank gauge is 16 hairline cells lit amber, badges and records are a collector's sheet (`.sheet` rows), there is no monospace face, and words replace arrows (the font has no `→`).

## Look: Hallmark, theme Terminal (superseded, see note above) (dealt 1/3, seed `fuel-log-rider-opens-7419·3bd835c5·2026-12-07·r0`)

Why Terminal: the app is figures, and Terminal prints figures as an instrument's output. Darkroom needs photographs, which the app has none of. Ribbon is light-first.

- **Scope:** app screen (`shape: app screen`, `sloplint --scope app`). Hallmark redesign, full depth. Content and wiring are kept: every id, field, handler and `data-tab` that `app.js` reads.
- **System:**
  - Colour: the Terminal tokens exactly, a near-black ground with a green cast, phosphor ink, and one accent `oklch(87% 0.2 142)`.
  - Type: Martian Mono for every glyph, self-hosted as `fonts/martian-mono.woff2` so it works offline (no Google Fonts request at runtime). App type scale 1.2.
  - Shape: square corners, 1px rules, no shadows, tabular numerals.
- **Resolving theme rules against features:**
  - Only one hue, so there is no red. "Overdue" and "price up" use an inverted accent block plus words.
  - Emoji are banned by the Floor. Grades are letters A–F; badges are printed in glyphs.
  - Glyph-only icons go: `✎ ✕ ＋` become words or 16px stroke SVGs.
  - Middle-dot meta strings are banned. Meta is laid out as rows and columns.
- **Signature:** the next fill-up as tool output.
  - A huge, wide, light days figure, with `# days to next fill` beneath it.
  - Under it, a tank gauge printed in glyphs, `[||||||||||......]`. The filled share is days since the last fill divided by the average gap, and the bars fill on open.
- **Screens:**
  - **Dashboard:**
    1. The signature.
    2. "Figures as a tool's output": mileage, cost per km and this month, parted by vertical rules, each with a `# comment`.
    3. The mileage dial: a hairline SVG arc with tick marks and a square needle, showing this fill against the average.
    4. The remaining stats as a dense two-column readout.
    5. Charts restyled to hairlines with an accent line.
  - **Add:** a form in a `paper-2` well, with a 44px hit area on every control. A live `# total NPR …` line. The primary action is an accent block.
  - **History:** a table rather than cards, with date, odometer, litres, NPR/L, total and a partial marker. The delete control is a text button. Backup sits below it.
- **Motion** (`transform` and `opacity` only; every piece has a reduced-motion fallback that shows the final state):
  1. Gauges: needle sweep and tank-bar fill, about 600ms once on open.
  2. Count-up: numbers count up about 500ms on open, with tabular numerals so nothing shifts.
  3. Dashboard blocks reveal once, a staggered 8px rise. The owner asked for this, overriding Hallmark's app-screen "no reveal" default.
  4. Charts draw left to right, stepped.
  5. Save celebration: a burst of `+` glyphs in the accent rising from the save button, about 900ms. It never blocks the next tap.
- **Floor fixes from the before-lint** (4 FAIL, 7 REFLEX, 5 WARN):
  - focus-visible rings
  - `overflow-x: clip` on html and body
  - no colour literals outside tokens
  - all eight control states
  - the 4px spacing scale
  - contrast fixes
  - a meta description
  - the CSS stamp

## Release 1 scope and the parts only a builder needs

- Release 1 covers features 1 to 4:
  1. HUD theme, which is the Terminal theme.
  2. Gauges: the mileage dial plus the glyph tank bar, which stands in for the round countdown ring.
  3. Motion.
  4. Save celebration.
- There are three plans:
  - Release 1, run first.
  - Releases 2 and 3, written together so their insertion points don't collide, then run in parallel after Release 1 merges.
- **Edge states for the signature:**
  - With fewer than 2 fills, the figure shows `--`, the bar is empty `[................]`, and the line under it reads `# add 2 fills to predict`.
  - When overdue, the figure shows `+N` on an inverted accent block, the line reads `# days overdue`, and the bar is full.
  - Today shows `0` with `# fill today`.
- **History table at 390px:** 4 columns: date (short, `7 Feb`), odo km, litres, NPR total. A second muted line under each row shows NPR/L plus `partial` when it applies. The Release 3 note goes on that line too.
- **Builder gaps:**
  - Add the font file to the `sw.js` shell list.
  - Use a variable woff2 for Martian Mono with the wdth axis.
  - Set the dark colours for `theme-color` and the manifest.

## Navigation once all releases ship (my call)

There are four tabs: **dash**, **add**, **log** and **setup**.
- **Setup** (Release 3) holds the vehicles, budget, reminders, reference prices, backup and CSV export.
- Records and badges (Release 2) sit at the bottom of dash.
- Year in review opens from a dash banner in December, and from a link in setup at any time.
- Edit opens the add form already filled in.
- Stored data gains `data.settings` and `data.badges`.

## Release 2: Fun (features 5–9)

My calls, to confirm when planning Release 2:
- **Records** (current vehicle): best and worst km/L, cheapest and priciest NPR/L, longest gap in days, biggest month in NPR.
- **Grade** for each full fill, relative to the vehicle's own average km/L:
  - A at 110% or more
  - B from 100 to 110%
  - C from 90 to 100%
  - D from 80 to 90%
  - F below 80%
  - Partial fills get no grade.
- **Badges:** first fill, first full-tank mileage, 1,000 / 5,000 / 10,000 km clubs, a new best mileage, 10 / 50 fills, and three full tanks in a row.
  - A streak counts consecutive full-tank fills.
  - Unlocks are stored in `data.badges[vehicleId] = [{ id, date }]`, so each animation plays once.
- **Comparisons:**
  - This month's spend shown in momo plates (NPR 150 each, editable).
  - Total distance shown in Kathmandu → Pokhara trips (200 km).
  - Both appear on dash.
- **Year in review:** the current vehicle, with slides for distance, NPR spent, litres, best month, best mileage, and badges earned that year.

## Release 3: Useful (features 10–15)

My calls, to confirm when planning Release 3:
- **Budget** is monthly. Dash shows spent against budget as a glyph bar. When over, it shows an inverted block reading `over by NPR X`.
- **Reminders:** a "done" action stamps the latest odometer into `lastOdo`. Each reminder shows `due in N km` or, on an inverted block, `overdue by N km`.
- **Price impact:** this month's litres × (this month's average NPR/L − last month's average NPR/L), shown with a sign and the words "extra" or "saved".
- **Edit:** reuses the add form. Validation runs against the other fills, leaving out the one being edited.
- **CSV columns:** vehicle, date, odo, litres, price, total, full, note.

- Personal records
- Badges and streaks (glyph-printed, with an unlock animation)
- Fun comparisons (momo plates, Kathmandu → Pokhara trips)
- A–F grade for each fill
- Year in review as swipeable full-screen slides

All logic is pure functions in `calc.js` or a new `fun.js`, covered by unit tests.

Release 3 features:
- Budget per vehicle
- Service reminders by odometer
- Edit a fill
- Price impact
- CSV export
- A note on each fill

Data model additions:
- `vehicle.budget?: number`
- `vehicle.reminders?: [{ id, name, everyKm, lastOdo }]`
- `fill.note?: string`
- `settings.refPrices`

`parseBackup` accepts files without these keys.

## Left to the builder

Exact spacing and size steps within the scale, chart geometry, the stagger timing, the glyph burst particle count, and SVG icon drawing.

## Verification

- `npm test` stays green, with new tests for any pure function added.
- `sloplint --scope app --render --kept` ends with 0 FAIL and every REFLEX fixed or waived.
- Headless Chrome check scripts (scratchpad `drive.mjs`) re-run: entry, history, import and offline.
- Screenshots at 390×844.

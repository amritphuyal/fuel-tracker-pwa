// Release 2 (fun): DOM, built on app.js onRender. See docs/superpowers/plans/2026-12-07-release-2-fun.md
import { onRender, getData, save, today, countUp, celebrate } from './app.js';
import { stats, npr } from './calc.js';
import { records, grades, BADGES, earnedBadges, streak, comparisons, yearReview } from './fun.js';

const $ = s => document.querySelector(s);
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const NONE = '--';
const utc = (d, opts) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });
const dayMonth = d => utc(d, { day: 'numeric', month: 'short' });
const dayMonthYear = d => utc(d, { day: 'numeric', month: 'short', year: 'numeric' });
const monthYear = m => utc(m + '-01', { month: 'short', year: 'numeric' });
const km = n => Math.round(n).toLocaleString('en-IN');
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const labelOf = id => BADGES.find(b => b.id === id)?.label ?? id;
// the text is already the final value; countUp animates from zero when motion is allowed
const num = (value, format = 'int', prefix = '') =>
  `<span class="figure" data-count="${value}" data-format="${format}" data-prefix="${prefix}">${prefix}${format === '1dp' ? value.toFixed(1) : km(value)}</span>`;

const row = (label, value, sub = '', cls = '') =>
  `<div${cls ? ` class="${cls}"` : ''}><dt>${label}</dt><dd>${value}${sub && `<small>${sub}</small>`}</dd></div>`;
const rec = (label, r, fmt, when = r => dayMonth(r.date)) =>
  row(label, r ? fmt(r.value) : NONE, r ? when(r) : '');

// Records a badge unlock for the current vehicle. Stored unlocks are never removed.
// A vehicle seen for the first time records everything silently; later ones report what is new.
function unlock(fills) {
  const d = getData(), id = d.current;
  d.badges ??= {};
  const first = d.badges[id] === undefined, stored = (d.badges[id] ??= []);
  const fresh = earnedBadges(fills).filter(b => !stored.some(s => s.id === b.id));
  stored.push(...fresh);
  if (first || fresh.length) save();
  return first ? [] : fresh;
}

const yearEntry = year => {
  const december = today().slice(5, 7) === '12';
  return `<div class="well grained yir-entry">
    <p>${december ? `Your ${year} in review is ready` : `Open ${year} in review`}</p>
    <button type="button" class="open-yir" data-year="${year}">Year in review</button>
  </div>`;
};

function renderFun(fills) {
  const host = $('#dash-fun');
  if (!host) return;
  const d = getData(), t = today(), s = stats(fills, t);
  const fresh = unlock(fills);
  const stored = d.badges[d.current], when = Object.fromEntries(stored.map(b => [b.id, b.date]));
  const cmp = comparisons({ thisMonth: s.thisMonth, distance: s.distance }, d.settings?.momoPrice);
  const r = records(fills), run = streak(fills);
  const earned = BADGES.filter(b => when[b.id]).length;
  host.innerHTML = `
    <div class="fun-figs">
      <div>${num(cmp.momo)}<span class="c">momo plates this month</span></div>
      <div>${num(cmp.trips, '1dp')}<span class="c">Kathmandu to Pokhara trips</span></div>
    </div>
    <section aria-labelledby="fun-rec">
      <h2 id="fun-rec">Records</h2>
      <dl class="sheet">
        ${rec('Best mileage', r.bestKmpl, v => `${v.toFixed(1)} km/L`)}
        ${rec('Worst mileage', r.worstKmpl, v => `${v.toFixed(1)} km/L`)}
        ${rec('Cheapest fuel', r.cheapest, v => `${npr(v, 2)}/L`)}
        ${rec('Priciest fuel', r.priciest, v => `${npr(v, 2)}/L`)}
        ${rec('Longest gap', r.longestGap, v => plural(v, 'day'))}
        ${rec('Biggest month', r.biggestMonth, v => npr(v), r => monthYear(r.month))}
      </dl>
    </section>
    <section class="badges" aria-labelledby="fun-badges">
      <h2 id="fun-badges">Badges</h2>
      <p class="muted">${earned} of ${BADGES.length} earned. Streak: ${run} full in a row.</p>
      ${fresh.length ? `<p class="unlocked" role="status">${fresh.map(b => `<span class="flag">Unlocked: ${labelOf(b.id)}</span>`).join(' ')}</p>` : ''}
      <dl class="sheet">
        ${BADGES.map(b => when[b.id]
          ? row(b.label, dayMonthYear(when[b.id]), '', 'earned')
          : row(b.label, 'Locked', '', 'locked')).join('')}
      </dl>
    </section>
    ${yearEntry(t.slice(0, 4))}`;
  countUp(host);
  if (fresh.length) celebrate(host.querySelector('.badges'));
  const g = grades(fills);
  for (const [id, grade] of Object.entries(g)) {
    const slot = document.querySelector(`tr.sub[data-id="${CSS.escape(id)}"] .slot-fun`);
    if (slot) slot.textContent = `grade ${grade}`;
  }
}

onRender(renderFun);

// --- year in review ---
let opener = null;
$('#dash-fun')?.addEventListener('click', e => {
  const b = e.target.closest('.open-yir');
  if (b) { opener = b; openYearReview(b.dataset.year); }
});

const slide = (figure, comment) => `<section class="slide">${figure}<p class="comment">${comment}</p></section>`;
const text = (v, cls = '') => `<span class="figure${cls}">${v}</span>`;

export function openYearReview(year) {
  if (document.querySelector('.yir')) return;
  const y = yearReview(getData().fills.filter(f => f.vehicleId === getData().current), year);
  const slides = y ? [
    slide(num(y.distance), `km driven in ${year}`),
    slide(num(y.spent, 'int', 'NPR '), `spent on fuel across ${plural(y.count, 'fill')}`),
    slide(num(Math.round(y.litres * 10) / 10, '1dp'), 'litres in the tank'),
    slide(text(monthYear(y.bestMonth.month)), `your biggest month, ${npr(y.bestMonth.spent)} spent`),
    slide(y.bestKmpl == null ? text(NONE) : num(y.bestKmpl, '1dp'), y.bestKmpl == null ? 'needs two full tanks in a row' : 'km/L on your best tank'),
    slide(num(y.badges.length), y.badges.length ? `badges earned: ${y.badges.map(b => labelOf(b.id)).join(', ')}` : `no new badges in ${year}`),
  ] : [slide(text(`No fills in ${year}`, ' empty'), 'Add a fill and it will show up here')];
  const n = slides.length;
  const dlg = document.createElement('div');
  dlg.className = 'yir';
  dlg.setAttribute('role', 'dialog');
  dlg.setAttribute('aria-modal', 'true');
  dlg.setAttribute('aria-label', `${year} in review`);
  dlg.innerHTML = `
    <button type="button" class="yir-close">Close</button>
    <div class="track" tabindex="0" aria-label="Slides, swipe sideways">${slides.join('')}</div>
    <div class="yir-foot"><span class="yir-count" aria-live="polite">1 / ${n}</span>
      <span class="pips" aria-hidden="true">${slides.map(() => '<i></i>').join('')}</span></div>`;
  const track = dlg.querySelector('.track'), pips = [...dlg.querySelectorAll('.pips i')];
  const count = dlg.querySelector('.yir-count'), seen = new Set();
  const inerted = [...document.body.children].filter(el => !el.inert);
  inerted.forEach(el => { el.inert = true; });
  document.body.append(dlg);

  const at = i => {
    count.textContent = `${i + 1} / ${n}`;
    pips.forEach((p, k) => p.classList.toggle('on', k <= i));
  };
  at(0);
  const io = new IntersectionObserver(entries => {
    for (const en of entries) {
      if (!en.isIntersecting) continue;
      const el = en.target, i = [...track.children].indexOf(el);
      at(i);
      if (!seen.has(el)) { seen.add(el); countUp(el); }
    }
  }, { root: track, threshold: 0.6 });
  [...track.children].forEach(el => io.observe(el));

  const close = () => {
    io.disconnect();
    dlg.remove();
    document.removeEventListener('keydown', onKey);
    inerted.forEach(el => { el.inert = false; });
    (opener?.isConnected ? opener : $('#dash-fun .open-yir'))?.focus();
  };
  const onKey = e => {
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
      e.preventDefault();
      track.scrollBy({ left: (e.key === 'ArrowRight' ? 1 : -1) * track.clientWidth, behavior: reduced() ? 'auto' : 'smooth' });
    }
  };
  document.addEventListener('keydown', onKey);
  dlg.querySelector('.yir-close').addEventListener('click', close);
  dlg.querySelector('.yir-close').focus();
}

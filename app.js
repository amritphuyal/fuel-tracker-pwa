import { cost, sortFills, validateFill, parseBackup, npr, stats, nextFill, economy, monthly, isoDate, readout, tankBar } from './calc.js';
import { lineChart, barChart, dial } from './chart.js';

const KEY = 'fuel-tracker';
const $ = s => document.querySelector(s);
const today = () => isoDate();
const uid = () => crypto.randomUUID();
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const km = n => Math.round(n).toLocaleString('en-IN');

function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY));
    if (d?.vehicles?.length) return { settings: {}, badges: {}, ...d };
  } catch {}
  const id = uid();
  return { vehicles: [{ id, name: 'My Vehicle' }], fills: [], current: id, settings: {}, badges: {} };
}
let data = load();

// --- add-on API: Releases 2 (fun-ui.js) and 3 (useful-ui.js) build only on these ---
export const getData = () => data;
export const save = () => localStorage.setItem(KEY, JSON.stringify(data));
export const mine = () => sortFills(data.fills.filter(f => f.vehicleId === data.current));
export { today };
const listeners = [];
// Runs fn now and after every core render. A throwing add-on is logged, never blanks the core.
export function onRender(fn) {
  listeners.push(fn);
  try { fn(mine()); } catch (e) { console.error('add-on render failed', e); }
}

export function show(tab) {
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== tab;
  for (const b of document.querySelectorAll('.tabs button'))
    b.toggleAttribute('aria-current', b.dataset.tab === tab);
  if (tab === 'add') resetForm();
  scrollTo(0, 0);
}

export function render() {
  const sel = $('#vehicle');
  sel.replaceChildren(...data.vehicles.map(v => new Option(v.name, v.id, false, v.id === data.current)));
  const fills = mine();
  renderDashboard(fills);
  renderHistory(fills);
  for (const fn of listeners) {
    try { fn(fills); } catch (e) { console.error('add-on render failed', e); }
  }
}

// --- motion: transform and opacity only; reduced motion shows final states at once ---
const reduced = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const FORMATS = { int: n => km(n), '1dp': n => n.toFixed(1), '2dp': n => n.toFixed(2) };
// Text is already the final value, so no-script and reduced-motion readers see the truth.
const num = (value, format = 'int', prefix = '') =>
  `<span class="figure" data-count="${value}" data-format="${format}" data-prefix="${prefix}">${prefix}${FORMATS[format](value)}</span>`;
export function countUp(root) {
  if (reduced()) return;
  const t0 = performance.now(), D = 500;
  for (const el of root.querySelectorAll('[data-count]')) {
    const end = +el.dataset.count, fmt = FORMATS[el.dataset.format] ?? FORMATS.int, pre = el.dataset.prefix ?? '';
    const step = now => {
      const p = Math.min(1, (now - t0) / D);
      el.textContent = pre + fmt(end * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  }
}
export function celebrate(origin) {
  if (!origin || reduced()) return;
  const b = origin.getBoundingClientRect(), cx = b.left + b.width / 2, cy = b.top + b.height / 2;
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('i');
    const a = (i / 14) * Math.PI * 2 + Math.random() * 0.4, d = 40 + Math.random() * 60;
    s.className = 'spark';
    s.style.cssText = `left:${cx}px;top:${cy}px;--dx:${(Math.cos(a) * d).toFixed(1)}px;--dy:${(Math.sin(a) * d - 60).toFixed(1)}px;--r:${Math.round(Math.random() * 180)}deg`;
    document.body.append(s);
    const done = () => s.remove();
    s.addEventListener('animationend', done);
    setTimeout(done, 1100);
  }
}
let revealNext = true; // the dash rises in once per launch, and again after a save

// --- dashboard ---
const utc = (d, opts) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });
const dayMonth = d => utc(d, { day: 'numeric', month: 'short' });
const NONE = '--';
const or = (v, f) => (v == null ? NONE : f(v));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const row = (label, value, sub = '') => `<div><dt>${label}</dt><dd>${value}${sub && `<small>${sub}</small>`}</dd></div>`;
const lastTip = svg => [...svg.matchAll(/data-tip="([^"]*)"/g)].at(-1)?.[1] ?? '';
// at rest the tip line shows the latest point; tapping the chart swaps in another
const chartBlock = (title, svg, empty) =>
  `<section class="chart"><h3>${title}</h3>${svg || `<p class="muted">${empty}</p>`}${svg ? `<p class="tip muted">${lastTip(svg)}</p>` : ''}</section>`;

function renderDashboard(fills) {
  const t = today(), s = stats(fills, t), nf = nextFill(fills, t), seg = economy(fills), r = readout(fills, t);
  const cells = [...tankBar(r.fraction).slice(1, -1)].map((c, i) => `<i${c === '|' ? ` class="on" style="--i:${i}"` : ''}></i>`).join('');
  const when = nf ? `<p class="when">Around ${dayMonth(nf.date)} at ${km(nf.odo)} km, about ${nf.litres.toFixed(1)} L for ${npr(nf.cost)}</p>` : '';
  let change = '';
  if (s.prevPrice != null && s.lastPrice !== s.prevPrice) {
    const diff = s.lastPrice - s.prevPrice;
    change = diff > 0 ? `<span class="flag">+${diff.toFixed(2)}</span> since the last fill` : `-${(-diff).toFixed(2)} since the last fill`;
  }
  const months = monthly(fills).slice(-12);
  const crossYear = months.length > 1 && months[0].month.slice(0, 4) !== months.at(-1).month.slice(0, 4);
  const dialSvg = dial(s.lastKmpl, s.avgKmpl);
  $('#dash-body').innerHTML = `
    <h1 class="visually-hidden">Dashboard</h1>
    <section class="signature${r.overdue ? ' late' : ''}" aria-label="Next fill-up">
      ${/\d/.test(r.figure) ? num(Math.abs(+r.figure), 'int', r.overdue ? '+' : '') : `<span class="figure">${r.figure}</span>`}
      <p class="note">${r.note}</p>
      ${when}
      <div class="tank" role="img" aria-label="${Math.round(r.fraction * 100)}% of the usual gap between fills used">${cells}</div>
    </section>
    <div class="figures">
      <div>${s.avgKmpl == null ? `<span class="figure">${NONE}</span>` : num(s.avgKmpl, '1dp')}<span class="c">km/L on average</span></div>
      <div>${s.costPerKm == null ? `<span class="figure">${NONE}</span>` : num(s.costPerKm, '2dp')}<span class="c">NPR per km</span></div>
      <div>${num(s.thisMonth)}<span class="c">NPR this month</span></div>
    </div>
    ${dialSvg ? `<section class="dial-card" aria-label="Last mileage against average">${dialSvg}
      <div>${num(s.lastKmpl, '1dp')}<p class="c">km/L on the last full tank, against an average of ${s.avgKmpl.toFixed(1)}</p></div></section>` : ''}
    <dl class="sheet">
      ${row('Average per month', or(s.avgMonthly, v => npr(v)))}
      ${row('Total spent', npr(s.totalSpent), plural(s.count, 'fill'))}
      ${row('Distance', `${km(s.distance)} km`)}
      ${row('Total fuel', `${s.totalLitres.toFixed(1)} L`)}
      ${row('Average gap', or(s.avgDays, v => plural(Math.round(v), 'day')), or(s.avgKm, v => `${km(v)} km`))}
      ${row('Last price', or(s.lastPrice, v => `${npr(v, 2)}/L`), change)}
    </dl>
    ${chartBlock('Mileage', lineChart(seg.map(x => x.kmpl), v => v.toFixed(1), seg.map(x => dayMonth(x.date)), { title: 'Mileage', unit: 'km/L' }), 'Needs 2 full-tank fills')}
    ${chartBlock('Monthly spend', barChart(months.map(m => ({ label: utc(m.month + '-01', crossYear ? { month: 'short', year: 'numeric' } : { month: 'short' }), value: m.spent })), v => npr(v), { title: 'Monthly spend' }), 'No fills yet')}
    ${chartBlock('Price per litre', lineChart(fills.map(f => f.price), v => v.toFixed(2), fills.map(f => dayMonth(f.date)), { title: 'Price per litre', unit: 'NPR/L' }), 'Needs 2 fills')}`;
  const body = $('#dash-body');
  if (revealNext) {
    [...body.children].forEach((el, i) => el.style.setProperty('--i', i));
    body.classList.remove('reveal'); void body.offsetWidth; body.classList.add('reveal');
    revealNext = false;
  }
  countUp(body);
  // needle starts at the left stop, then sweeps to its reading on the next frame
  const dialEl = body.querySelector('.dial');
  if (dialEl) { dialEl.classList.add('rest'); requestAnimationFrame(() => requestAnimationFrame(() => dialEl.classList.remove('rest'))); }
}
const showTip = e => {
  const tip = e.target.closest('.hit')?.dataset.tip;
  if (tip) e.target.closest('.chart').querySelector('.tip').textContent = tip;
};
$('#dash-body').addEventListener('pointerover', showTip);
$('#dash-body').addEventListener('click', showTip);

function renderHistory(fills) {
  const head = '<thead><tr><th>Date</th><th class="num">Odo km</th><th class="num">Litres</th><th class="num">NPR</th><th><span class="visually-hidden">Actions</span></th></tr></thead>';
  const body = fills.length ? fills.slice().reverse().map(f => `
    <tr data-id="${esc(f.id)}">
      <td class="cap">${esc(dayMonth(f.date))}</td>
      <td class="num">${km(f.odo)}</td>
      <td class="num">${f.litres.toFixed(2)}</td>
      <td class="num">${km(cost(f))}</td>
      <td rowspan="2" class="acts"><button class="edit" data-id="${esc(f.id)}" aria-label="Edit fill on ${esc(dayMonth(f.date))}">Edit</button><button class="del" data-id="${esc(f.id)}" aria-label="Delete fill on ${esc(dayMonth(f.date))}">Delete</button></td>
    </tr>
    <tr class="sub" data-id="${esc(f.id)}">
      <td colspan="4">${npr(f.price, 2)} per litre${f.full ? '' : ', partial fill'}${f.note ? `, ${esc(f.note)}` : ''} <span class="slot-fun"></span></td>
    </tr>`).join('') : '<tr class="empty"><td colspan="5">No fills yet. Add one from the pump.</td></tr>';
  $('#list').innerHTML = head + `<tbody>${body}</tbody>`;
}

// --- form ---
const form = $('#form');
let editingId = null;
function setEditing(id) {
  editingId = id;
  $('#form-title').textContent = id ? 'Edit fill' : 'Add fill';
  $('#cancel-edit').hidden = !id;
}
function resetForm() {
  const last = mine().at(-1);
  setEditing(null);
  form.reset();
  form.date.value = today();
  form.price.value = last?.price ?? '';
  form.odo.placeholder = last ? `last: ${km(last.odo)}` : '';
  $('#err').textContent = '';
  updateTotal();
}
function updateTotal() {
  const t = +form.litres.value * +form.price.value;
  $('#total').innerHTML = t > 0 ? `<span>Total</span><span class="cap">${npr(t)}</span>` : '';
}
form.addEventListener('input', updateTotal);
form.addEventListener('submit', e => {
  e.preventDefault();
  const old = editingId && data.fills.find(f => f.id === editingId);
  const fill = {
    id: old ? old.id : uid(), vehicleId: old ? old.vehicleId : data.current, date: form.date.value || today(),
    odo: +form.odo.value, litres: +form.litres.value, price: +form.price.value, full: form.full.checked,
  };
  const note = form.note.value.trim();
  if (note) fill.note = note;
  const err = validateFill(fill, mine().filter(f => f.id !== editingId));
  if (err) { $('#err').textContent = err; return; }
  if (old) data.fills[data.fills.indexOf(old)] = fill;
  else { data.fills.push(fill); celebrate(form.querySelector('.primary')); }
  revealNext = true;
  save(); render(); show('dash');
});
$('#cancel-edit').addEventListener('click', resetForm);

// --- history delete ---
$('#list').addEventListener('click', e => {
  const editId = e.target.closest('.edit')?.dataset.id;
  const f = editId && data.fills.find(f => f.id === editId);
  if (f) {
    show('add'); // resets the form, so fill it afterwards
    form.date.value = f.date; form.odo.value = f.odo; form.litres.value = f.litres;
    form.price.value = f.price; form.full.checked = f.full !== false; form.note.value = f.note ?? '';
    setEditing(f.id); updateTotal();
    return;
  }
  const id = e.target.closest('.del')?.dataset.id;
  if (!id || !confirm('Delete this fill?')) return;
  data.fills = data.fills.filter(f => f.id !== id);
  save(); render();
});

// --- vehicles ---
$('#vehicle').addEventListener('change', e => { data.current = e.target.value; save(); render(); });
$('#add-vehicle').addEventListener('click', () => {
  const name = prompt('Vehicle name')?.trim();
  if (!name) return;
  const id = uid();
  data.vehicles.push({ id, name });
  data.current = id;
  save(); render();
});
$('#rename-vehicle').addEventListener('click', () => {
  const v = data.vehicles.find(v => v.id === data.current);
  const name = prompt('Rename vehicle', v.name)?.trim();
  if (!name) return;
  v.name = name;
  save(); render();
});

// --- backup ---
$('#export').addEventListener('click', async () => {
  const name = `fuel-backup-${today()}.json`;
  const file = new File([JSON.stringify(data, null, 2)], name, { type: 'application/json' });
  // iOS: share sheet lets you "Save to Files"; desktop falls back to a download.
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch {}
    return;
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});
$('#import').addEventListener('change', async e => {
  const file = e.target.files[0];
  e.target.value = '';
  if (!file) return;
  let next;
  try { next = parseBackup(await file.text()); } catch (err) { alert(err.message); return; }
  if (!confirm(`Replace all data with ${next.fills.length} fills from backup?`)) return;
  const old = data;
  data = next;
  try { render(); } catch { data = old; render(); alert('Invalid backup file'); return; } // never save what can't render
  save();
});

// --- nav ---
document.querySelector('.tabs').addEventListener('click', e => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) show(tab);
});

navigator.storage?.persist?.();
navigator.serviceWorker?.register('./sw.js');
render();

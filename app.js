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
    if (d?.vehicles?.length) return d;
  } catch {}
  const id = uid();
  return { vehicles: [{ id, name: 'My Vehicle' }], fills: [], current: id };
}
let data = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(data));
const mine = () => sortFills(data.fills.filter(f => f.vehicleId === data.current));

function show(tab) {
  for (const s of document.querySelectorAll('main > section')) s.hidden = s.id !== tab;
  for (const b of document.querySelectorAll('.tabs button'))
    b.toggleAttribute('aria-current', b.dataset.tab === tab);
  if (tab === 'add') resetForm();
  scrollTo(0, 0);
}

function render() {
  const sel = $('#vehicle');
  sel.replaceChildren(...data.vehicles.map(v => new Option(v.name, v.id, false, v.id === data.current)));
  const fills = mine();
  renderDashboard(fills);
  renderHistory(fills);
}

// --- dashboard ---
const utc = (d, opts) => new Date(d + 'T00:00:00Z').toLocaleDateString('en-GB', { timeZone: 'UTC', ...opts });
const dayMonth = d => utc(d, { day: 'numeric', month: 'short' });
const NONE = '--';
const or = (v, f) => (v == null ? NONE : f(v));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const row = (label, value, sub = '') => `<div><dt>${label}</dt><dd>${value}${sub && `<small>${sub}</small>`}</dd></div>`;
const chartBlock = (title, svg, empty) =>
  `<section class="chart"><h3>${title}</h3>${svg || `<p class="muted">${empty}</p>`}${svg ? '<p class="tip muted">Tap the chart for values</p>' : ''}</section>`;

function renderDashboard(fills) {
  const t = today(), s = stats(fills, t), nf = nextFill(fills, t), seg = economy(fills), r = readout(fills, t);
  const cells = [...tankBar(r.fraction).slice(1, -1)].map(c => `<i${c === '|' ? ' class="on"' : ''}></i>`).join('');
  const note = r.overdue ? `<span class="flag">${r.note}</span>` : r.note;
  const when = nf ? `<p class="when">Around ${dayMonth(nf.date)} at ${km(nf.odo)} km, about ${nf.litres.toFixed(1)} L for ${npr(nf.cost)}</p>` : '';
  let change = '';
  if (s.prevPrice != null && s.lastPrice !== s.prevPrice) {
    const diff = s.lastPrice - s.prevPrice;
    change = diff > 0 ? `<span class="flag">+${diff.toFixed(2)}</span> since the last fill` : `-${(-diff).toFixed(2)} since the last fill`;
  }
  const months = monthly(fills).slice(-12);
  const dialSvg = dial(s.lastKmpl, s.avgKmpl);
  $('#dash-body').innerHTML = `
    <h1 class="visually-hidden">Dashboard</h1>
    <section class="signature" aria-label="Next fill-up">
      <span class="figure">${r.figure}</span>
      <p class="note">${note}</p>
      ${when}
      <div class="tank" role="img" aria-label="${Math.round(r.fraction * 100)}% of the usual gap between fills used">${cells}</div>
    </section>
    <div class="figures">
      <div><span class="figure">${or(s.avgKmpl, v => v.toFixed(1))}</span><span class="c">km/L on average</span></div>
      <div><span class="figure">${or(s.costPerKm, v => v.toFixed(2))}</span><span class="c">NPR per km</span></div>
      <div><span class="figure">${km(s.thisMonth)}</span><span class="c">NPR this month</span></div>
    </div>
    ${dialSvg ? `<section class="dial-card" aria-label="Last mileage against average">${dialSvg}
      <div><span class="figure">${s.lastKmpl.toFixed(1)}</span><p class="c">km/L on the last full tank, against an average of ${s.avgKmpl.toFixed(1)}</p></div></section>` : ''}
    <dl class="sheet">
      ${row('Average per month', or(s.avgMonthly, v => npr(v)))}
      ${row('Total spent', npr(s.totalSpent), plural(s.count, 'fill'))}
      ${row('Distance', `${km(s.distance)} km`)}
      ${row('Total fuel', `${s.totalLitres.toFixed(1)} L`)}
      ${row('Average gap', or(s.avgDays, v => plural(Math.round(v), 'day')), or(s.avgKm, v => `${km(v)} km`))}
      ${row('Last price', or(s.lastPrice, v => `${npr(v, 2)}/L`), change)}
    </dl>
    ${chartBlock('Mileage, km/L', lineChart(seg.map(x => x.kmpl), v => v.toFixed(1), seg.map(x => dayMonth(x.date))), 'Needs 2 full-tank fills')}
    ${chartBlock('Monthly spend', barChart(months.map(m => ({ label: utc(m.month + '-01', { month: 'short', year: '2-digit' }), value: m.spent })), v => npr(v)), 'No fills yet')}
    ${chartBlock('Price per litre', lineChart(fills.map(f => f.price), v => v.toFixed(2), fills.map(f => dayMonth(f.date))), 'Needs 2 fills')}`;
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
      <td rowspan="2"><button class="del" data-id="${esc(f.id)}" aria-label="Delete fill on ${esc(dayMonth(f.date))}">Delete</button></td>
    </tr>
    <tr class="sub">
      <td colspan="4">${npr(f.price, 2)} per litre${f.full ? '' : ', partial fill'} <span class="slot-fun"></span></td>
    </tr>`).join('') : '<tr class="empty"><td colspan="5">No fills yet. Add one from the pump.</td></tr>';
  $('#list').innerHTML = head + `<tbody>${body}</tbody>`;
}

// --- form ---
const form = $('#form');
function resetForm() {
  const last = mine().at(-1);
  form.reset();
  form.date.value = today();
  form.price.value = last?.price ?? '';
  form.odo.placeholder = last ? `last: ${km(last.odo)}` : '';
  $('#err').textContent = '';
  updateTotal();
}
function updateTotal() {
  const t = +form.litres.value * +form.price.value;
  $('#total').textContent = t > 0 ? `Total ${npr(t)}` : '';
}
form.addEventListener('input', updateTotal);
form.addEventListener('submit', e => {
  e.preventDefault();
  const fill = {
    id: uid(), vehicleId: data.current, date: form.date.value || today(),
    odo: +form.odo.value, litres: +form.litres.value, price: +form.price.value, full: form.full.checked,
  };
  const err = validateFill(fill, mine());
  if (err) { $('#err').textContent = err; return; }
  data.fills.push(fill);
  save(); render(); show('dash');
});

// --- history delete ---
$('#list').addEventListener('click', e => {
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

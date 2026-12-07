import { cost, sortFills, validateFill, parseBackup, npr, stats, nextFill, economy, monthly, isoDate } from './calc.js';
import { lineChart, barChart } from './chart.js';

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
const or = (v, f) => (v == null ? '—' : f(v));
const card = (label, value, sub = '') =>
  `<div class="card"><small>${label}</small><div class="v">${value}</div>${sub && `<small>${sub}</small>`}</div>`;
const chartCard = (title, svg, empty) =>
  `<div class="card chart"><h3>${title}</h3>${svg || `<p class="muted">${empty}</p>`}${svg ? '<p class="tip muted">Tap the chart for values</p>' : ''}</div>`;

function renderDashboard(fills) {
  const t = today(), s = stats(fills, t), nf = nextFill(fills, t), seg = economy(fills);
  let hero = '<div class="v">Add 2 fills to predict</div>';
  if (nf) {
    const d = nf.daysLeft;
    const when = d < 0 ? `<span class="up">Overdue by ${-d} day${d === -1 ? '' : 's'}</span>`
      : d === 0 ? 'Today' : `In ${d} day${d === 1 ? '' : 's'}`;
    hero = `<div class="v">${when} · ${utc(nf.date, { day: 'numeric', month: 'short' })}</div>
      <small>at ~${km(nf.odo)} km · ~${nf.litres.toFixed(1)} L · ~${npr(nf.cost)}</small>`;
  }
  let change = '';
  if (s.prevPrice != null && s.lastPrice !== s.prevPrice) {
    const diff = s.lastPrice - s.prevPrice;
    change = `<span class="${diff > 0 ? 'up' : 'down'}">${diff > 0 ? '▲' : '▼'} ${Math.abs(diff).toFixed(2)}</span> vs previous`;
  }
  const kmpl = v => `${v.toFixed(1)} km/L`;
  const months = monthly(fills).slice(-12);
  $('#dash-body').innerHTML = `
    <div class="card hero"><small>Next fill-up</small>${hero}</div>
    <div class="grid2">
      ${card('Avg mileage', or(s.avgKmpl, kmpl))}
      ${card('Last mileage', or(s.lastKmpl, kmpl))}
      ${card('Cost per km', or(s.costPerKm, v => npr(v, 2)))}
      ${card('This month', npr(s.thisMonth))}
      ${card('Avg per month', or(s.avgMonthly, v => npr(v)))}
      ${card('Total spent', npr(s.totalSpent), `${s.count} fill${s.count === 1 ? '' : 's'}`)}
      ${card('Distance', `${km(s.distance)} km`)}
      ${card('Total fuel', `${s.totalLitres.toFixed(1)} L`)}
      ${card('Avg gap', or(s.avgDays, v => `${Math.round(v)} days`), or(s.avgKm, v => `${km(v)} km`))}
      ${card('Last price', or(s.lastPrice, v => `${npr(v, 2)}/L`), change)}
    </div>
    ${chartCard('Mileage (km/L)', lineChart(seg.map(x => x.kmpl), v => v.toFixed(1), seg.map(x => utc(x.date, { day: 'numeric', month: 'short' }))), 'Needs 2 full-tank fills')}
    ${chartCard('Monthly spend', barChart(months.map(m => ({ label: utc(m.month + '-01', { month: 'short', year: '2-digit' }), value: m.spent })), v => npr(v)), 'No fills yet')}
    ${chartCard('Price per litre', lineChart(fills.map(f => f.price), v => v.toFixed(2), fills.map(f => utc(f.date, { day: 'numeric', month: 'short' }))), 'Needs 2 fills')}`;
}
const showTip = e => {
  const tip = e.target.closest('.hit')?.dataset.tip;
  if (tip) e.target.closest('.chart').querySelector('.tip').textContent = tip;
};
$('#dash-body').addEventListener('pointerover', showTip);
$('#dash-body').addEventListener('click', showTip);

function renderHistory(fills) {
  $('#list').innerHTML = fills.length ? fills.slice().reverse().map(f => `
    <li>
      <div>
        <strong>${esc(f.date)}</strong> · ${km(f.odo)} km ${f.full ? '' : '<span class="tag">partial</span>'}<br>
        <small>${f.litres.toFixed(2)} L × ${npr(f.price, 2)} = ${npr(cost(f))}</small>
      </div>
      <button class="del" data-id="${esc(f.id)}" aria-label="Delete fill">✕</button>
    </li>`).join('') : '<li class="muted">No fills yet.</li>';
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
  $('#total').textContent = t > 0 ? `Total: ${npr(t)}` : '';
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

import { cost, sortFills, validateFill, parseBackup, npr } from './calc.js';

const KEY = 'fuel-tracker';
const $ = s => document.querySelector(s);
const today = () => new Date().toLocaleDateString('en-CA'); // local YYYY-MM-DD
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
  renderHistory(mine());
}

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
  data = next;
  save(); render();
});

// --- nav ---
document.querySelector('.tabs').addEventListener('click', e => {
  const tab = e.target.closest('button')?.dataset.tab;
  if (tab) show(tab);
});

navigator.storage?.persist?.();
render();

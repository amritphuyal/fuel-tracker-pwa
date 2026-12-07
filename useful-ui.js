// Release 3 (Useful): DOM, built on app.js onRender. Pure logic is in useful.js.
import { getData, save, render, mine, today, onRender } from './app.js';
import { stats, npr, tankBar } from './calc.js';
import { budgetStatus, reminderStatus, priceImpact, toCSV } from './useful.js';

const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const km = n => Math.round(n).toLocaleString('en-IN');
// Call getData() each time: Import replaces the whole object.
const vehicle = () => getData().vehicles.find(v => v.id === getData().current);
// Old or hand-edited backups may carry anything; keep only usable reminders.
const remindersOf = v => (Array.isArray(v?.reminders) ? v.reminders : [])
  .filter(r => r && typeof r.id === 'string' && typeof r.name === 'string' && r.everyKm > 0);
const latestOdo = fills => fills.at(-1)?.odo ?? 0;

// --- dashboard blocks ---
function budgetBlock(fills) {
  const b = budgetStatus(stats(fills, today()).thisMonth, vehicle()?.budget);
  if (!b) return '';
  const cells = [...tankBar(b.fraction).slice(1, -1)].map(c => `<i${c === '|' ? ' class="on"' : ''}></i>`).join('');
  const line = b.over ? `Over by ${npr(-b.left)}` : `${npr(b.left)} left`;
  return `<section class="useful budget" aria-label="Monthly budget">
    <h3>Budget this month</h3>
    <p class="amount"><span class="figure${b.over ? ' flag' : ''}">${npr(b.spent)}</span> <span class="of">of ${km(b.budget)}</span></p>
    <div class="tank" role="img" aria-label="${Math.round(b.fraction * 100)}% of the monthly budget used">${cells}</div>
    <p class="note">${line}</p>
  </section>`;
}

function reminderBlock(fills) {
  const list = remindersOf(vehicle());
  if (!list.length) return '';
  const odo = latestOdo(fills);
  const rows = list.map(r => {
    const s = reminderStatus(r, odo);
    const state = s.overdue ? `<span class="flag">Overdue by ${km(-s.left)} km</span>` : `Due in ${km(s.left)} km`;
    return `<div><dt>${esc(r.name)}</dt><dd>${state}</dd>
      <button class="done" type="button" data-id="${esc(r.id)}" aria-label="Mark ${esc(r.name)} done"${fills.length ? '' : ' disabled'}>Done</button></div>`;
  }).join('');
  return `<section class="useful reminders" aria-label="Service reminders"><h3>Service due</h3><dl class="sheet">${rows}</dl></section>`;
}

function impactBlock(fills) {
  const raw = priceImpact(fills, today());
  const n = raw == null ? 0 : Math.round(Math.abs(raw));
  if (!n) return ''; // null, or a change too small to show as whole rupees
  const extra = raw > 0;
  return `<section class="useful impact" aria-label="Price impact">
    <h3>Price impact</h3>
    <p class="amount"><span class="figure${extra ? ' flag' : ''}">${extra ? '+' : ''}${npr(n)}</span></p>
    <p class="note">${extra ? 'Extra this month from price changes' : 'Saved this month from price changes'}</p>
  </section>`;
}

$('#dash-useful').addEventListener('click', e => {
  const id = e.target.closest('.done')?.dataset.id;
  if (!id) return;
  const r = remindersOf(vehicle()).find(r => r.id === id);
  if (!r) return;
  r.lastOdo = latestOdo(mine());
  save(); render();
});

// --- setup ---
let prefillDone = false, formDirty = false;
const budgetIn = $('#budget'), momoIn = $('#momo'), remForm = $('#reminder-form');

function syncSetup() {
  const v = vehicle();
  $('#setup-for').textContent = `Budget and reminders are for ${v.name}.`;
  if (document.activeElement !== budgetIn) budgetIn.value = v.budget > 0 ? v.budget : '';
  if (document.activeElement !== momoIn) momoIn.value = getData().settings?.momoPrice > 0 ? getData().settings.momoPrice : 150;
  const list = remindersOf(v);
  $('#reminder-list').innerHTML = list.length
    ? `<dl class="sheet">${list.map(r => `<div><dt>${esc(r.name)}</dt><dd>Every ${km(r.everyKm)} km</dd>
        <button class="rm" type="button" data-id="${esc(r.id)}" aria-label="Remove ${esc(r.name)}">Remove</button></div>`).join('')}</dl>`
    : '<p class="muted">No reminders yet.</p>';
  if (!list.length && !formDirty && !prefillDone) { remForm.name.value = 'Oil change'; remForm.everyKm.value = 2000; prefillDone = true; }
}

budgetIn.addEventListener('change', () => {
  const v = vehicle(), n = +budgetIn.value;
  if (budgetIn.value !== '' && n > 0) v.budget = n; else delete v.budget;
  save(); render();
});
momoIn.addEventListener('change', () => {
  const d = getData(), n = +momoIn.value;
  d.settings ??= {};
  if (momoIn.value !== '' && n > 0) d.settings.momoPrice = n; else delete d.settings.momoPrice;
  save(); render();
});
remForm.addEventListener('input', () => { formDirty = true; });
remForm.addEventListener('submit', e => {
  e.preventDefault();
  const name = remForm.name.value.trim(), everyKm = +remForm.everyKm.value;
  const err = !name ? 'Enter a name' : !(everyKm > 0) ? 'Every km must be greater than 0' : '';
  $('#reminder-err').textContent = err;
  if (err) return;
  const v = vehicle();
  (v.reminders = remindersOf(v)).push({ id: crypto.randomUUID(), name, everyKm, lastOdo: latestOdo(mine()) });
  remForm.reset(); formDirty = false; prefillDone = true;
  save(); render();
});
$('#reminder-list').addEventListener('click', e => {
  const id = e.target.closest('.rm')?.dataset.id;
  if (!id || !confirm('Remove reminder?')) return;
  const v = vehicle();
  v.reminders = remindersOf(v).filter(r => r.id !== id);
  save(); render();
});

// export CSV: share sheet where files can be shared (iOS Save to Files), else a download
$('#export-csv').addEventListener('click', async () => {
  const name = `fuel-${today()}.csv`;
  const file = new File([toCSV(getData())], name, { type: 'text/csv' });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); } catch {}
    return;
  }
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(file), download: name });
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
});

onRender(fills => {
  $('#dash-useful').innerHTML = budgetBlock(fills) + reminderBlock(fills) + impactBlock(fills);
  syncSetup();
});

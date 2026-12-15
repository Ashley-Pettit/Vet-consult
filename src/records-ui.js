// Department records screen (Plans → Records) and the record editor. Loaded the first time it's needed.
import { store } from './storage.js';
import { stampNew, stampEdited, stampText, unbroken } from './stamps.js';
import {
  AGE, INJURY, CAUSE, FATE, SPECIES,
  speciesCode, ageCode, injuryCode, causeCode, fateCode, gaps, status, nextCareNumber, blankRecord, cleanRecord,
  recordFrom, rowsText, buildRecordsXlsx, readRecordsXlsx, buildPaperForm, showDate, todayIso,
} from './records.js';

let ctx = null; // { toast, deliver, copyText }
let filter = 'all';
const $ = (id) => document.getElementById(id);
function el(tag, props = {}, children = []) {
  const n = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (k === 'class') n.className = v;
    else if (k === 'text') n.textContent = v;
    else if (k.startsWith('on') && typeof v === 'function') n.addEventListener(k.slice(2), v);
    else if (v !== false && v !== null && v !== undefined) n.setAttribute(k, v);
  }
  for (const c of [].concat(children)) if (c !== null && c !== undefined && c !== false) n.append(c);
  return n;
}

const load = () => store.loadRecords().map(cleanRecord);
const save = (list) => {
  if (!store.saveRecords(list)) ctx.toast('Couldn’t save on this device. Check the browser isn’t in private mode.');
};
const year = (list) => {
  const ys = list.map((r) => +String(r.dateIn).slice(0, 4)).filter((y) => y > 2000);
  return ys.length ? Math.max(...ys) : new Date().getFullYear();
};
const stamp = () => {
  const d = new Date();
  return `${String(d.getDate()).padStart(2, '0')}-${String(d.getMonth() + 1).padStart(2, '0')}-${d.getFullYear()}`;
};

/* ---------------- the list ---------------- */

const FILTERS = [['all', 'All'], ['needs', 'Needs details'], ['care', 'In care'], ['done', 'Out of care']];
function shown(list) {
  const q = $('rec-find').value.trim().toLowerCase();
  return list.filter((r) => (filter === 'all' || status(r) === filter) && (!q || [r.care, r.common, r.notes, r.inVia, r.found, r.fosters].join(' ').toLowerCase().includes(q)));
}

export function renderRecords() {
  const list = load();
  const view = shown(list);
  const needs = list.filter((r) => status(r) === 'needs').length;
  const inCare = list.filter((r) => status(r) === 'care').length;
  $('rec-sum').textContent = list.length
    ? `${list.length} animal${list.length === 1 ? '' : 's'}: ${needs} need${needs === 1 ? 's' : ''} details, ${inCare} in care, ${list.length - needs - inCare} out of care and complete.`
    : '';
  $('rec-empty').hidden = list.length > 0;
  $('rec-none').hidden = !list.length || view.length > 0;
  for (const b of document.querySelectorAll('#rec-filter [data-f]')) b.setAttribute('aria-pressed', String(b.dataset.f === filter));
  $('rec-form-n').textContent = view.length ? ` (${view.length})` : '';
  $('rec-copy-n').textContent = view.length ? ` (${view.length})` : '';
  for (const id of ['rec-xlsx', 'rec-form', 'rec-copy']) $(id).disabled = !list.length || (id !== 'rec-xlsx' && !view.length);
  $('rec-list').replaceChildren(
    ...view.map((r) => {
      const g = gaps(r);
      const s = status(r);
      const sub = [r.dateIn ? `In ${showDate(r.dateIn)}` : '', r.dateOut ? `out ${showDate(r.dateOut)}` : '', r.notes].filter(Boolean).join(' · ');
      return el('li', {}, [
        el('button', { type: 'button', class: 'lib-plan rec-item', onclick: () => openRecord(r.id) }, [
          el('span', { class: 'rec-main' }, [el('span', { class: 'rec-care', text: r.care ? `#${r.care}` : '' }), el('span', { class: 'lib-stage', text: r.common || 'Name not set' })]),
          el('span', { class: `tag rec-${s}`, text: s === 'needs' ? `${g.length} to finish` : s === 'care' ? 'In care' : 'Done' }),
          sub ? el('span', { class: 'lib-weight rec-sub', text: sub }) : null,
          stampText(r.stamps) ? el('span', { class: 'lib-weight rec-sub', text: unbroken(stampText(r.stamps)) }) : null,
          g.length ? el('span', { class: 'rec-gaps', text: `Still needed: ${g.join(', ')}` }) : null,
        ]),
      ]);
    }),
  );
}

/* ---------------- the editor ---------------- */

let editing = null; // { record, isNew, guessed }
const SELECTS = { age: AGE, injury: INJURY, cause: CAUSE, fate: FATE };
const CODE_OF = { common: speciesCode, age: ageCode, injury: injuryCode, cause: causeCode, fate: fateCode };

function fillSelect(sel, list, value) {
  const opts = [el('option', { value: '', text: 'Not set' }), ...list.map(([n, c]) => el('option', { value: n, text: `${n} (${c})` }))];
  if (value && !list.some(([n]) => n === value)) opts.push(el('option', { value, text: `${value} (not on the Department list)` }));
  sel.replaceChildren(...opts);
  sel.value = value || '';
}

function speciesList() {
  const dl = $('rec-species');
  if (!dl.childElementCount) dl.replaceChildren(...SPECIES.map(([n]) => el('option', { value: n })));
}

function readForm() {
  const f = $('rec-dlg-form');
  const r = { ...editing.record };
  for (const k of ['rescue', 'care', 'common', 'dateIn', 'sex', 'age', 'injury', 'cause', 'found', 'dateOut', 'fate', 'notes', 'inVia', 'fosters', 'treatment']) r[k] = f.elements[`rec-${k}`].value.trim();
  return cleanRecord(r);
}

function refreshCodes() {
  const r = readForm();
  for (const k of Object.keys(CODE_OF)) {
    const c = CODE_OF[k](r[k]);
    $(`rec-code-${k}`).textContent = r[k] ? (c === '' ? 'Not on the Department list' : `Code ${c}`) : '';
  }
  const g = gaps(r);
  $('rec-dlg-gaps').textContent = g.length ? `Still needed: ${g.join(', ')}.` : 'Everything the Department needs is filled in.';
  $('rec-dlg-gaps').dataset.tone = g.length ? 'warn' : 'ok';
}

function openEditor(record, { isNew = false, guessed = [], note = '' } = {}) {
  editing = { record, isNew, guessed };
  speciesList();
  const f = $('rec-dlg-form');
  for (const k of ['rescue', 'care', 'common', 'found', 'notes', 'inVia', 'fosters', 'treatment']) f.elements[`rec-${k}`].value = record[k] || '';
  for (const k of ['dateIn', 'dateOut']) f.elements[`rec-${k}`].value = /^\d{4}-\d{2}-\d{2}$/.test(record[k]) ? record[k] : '';
  f.elements['rec-sex'].value = ['F', 'M'].includes(record.sex) ? record.sex : '';
  for (const [k, list] of Object.entries(SELECTS)) fillSelect(f.elements[`rec-${k}`], list, record[k]);
  $('rec-dlg-title').textContent = isNew ? 'New Department record' : `Record${record.care ? ` #${record.care}` : ''}: ${record.common || 'animal'}`;
  const tip = [note, guessed.length ? `Filled in from the words: ${guessed.join(', ')}. Check these before you save.` : ''].filter(Boolean).join(' ');
  $('rec-dlg-note').textContent = tip;
  $('rec-dlg-note').hidden = !tip;
  $('rec-dlg-stamps').textContent = isNew ? '' : stampText(record.stamps);
  $('rec-dlg-stamps').hidden = !$('rec-dlg-stamps').textContent;
  $('rec-delete').hidden = isNew;
  refreshCodes();
  $('rec-dlg').showModal();
  f.elements['rec-common'].focus({ preventScroll: true });
}

function openRecord(id) {
  const r = load().find((x) => x.id === id);
  if (r) openEditor(r);
}

function saveEditor(e) {
  e.preventDefault();
  const r = readForm();
  const list = load();
  const i = list.findIndex((x) => x.id === r.id);
  // Opening a record and saving it as it was isn't an edit.
  if (i >= 0) list[i] = JSON.stringify(cleanRecord(list[i])) === JSON.stringify(r) ? r : stampEdited(r);
  else list.push(stampNew(r));
  save(list);
  $('rec-dlg').close();
  renderRecords();
  const g = gaps(r);
  ctx.toast(g.length ? `Saved. Still needed: ${g.join(', ')}.` : 'Saved. This record has everything the Department needs.');
}

function deleteRecord() {
  if (!editing) return;
  const r = editing.record;
  const list = load();
  const i = list.findIndex((x) => x.id === r.id);
  if (i < 0) return $('rec-dlg').close();
  list.splice(i, 1);
  save(list);
  $('rec-dlg').close();
  renderRecords();
  ctx.toast('Record removed.', {
    label: 'Undo',
    run: () => {
      const now = load();
      now.splice(Math.min(i, now.length), 0, r);
      save(now);
      renderRecords();
    },
  });
}

/* ---------------- exports and import ---------------- */

async function busyButton(btn, label, job) {
  const text = btn.querySelector('.rec-lbl') || btn;
  const was = text.textContent;
  btn.disabled = true;
  text.textContent = label;
  try {
    await job();
  } catch (e) {
    ctx.toast(e && e.message && !/^[A-Z][a-z]+Error/.test(e.message) ? e.message : 'That didn’t work. Try again.');
  } finally {
    text.textContent = was;
    btn.disabled = false;
    renderRecords();
  }
}

async function downloadExcel(btn) {
  const list = load();
  await busyButton(btn, 'Making Excel…', async () => {
    const y = year(list);
    const blob = await buildRecordsXlsx(list, { year: y });
    await ctx.deliver(blob, `BWC ${y} Records ${stamp()}.xlsx`, 'Downloaded. The codes are filled in, and the To finish tab lists what’s still missing.');
  });
}

async function downloadForm(btn) {
  const view = shown(load());
  await busyButton(btn, 'Making form…', async () => {
    const blob = await buildPaperForm(view);
    await ctx.deliver(blob, `BWC Department record form ${stamp()}.docx`, 'Downloaded. Open it in Word to print or send.');
  });
}

async function copyRows() {
  const view = shown(load());
  const ok = await ctx.copyText(rowsText(view));
  ctx.toast(ok ? `Copied ${view.length} row${view.length === 1 ? '' : 's'}. In your Excel sheet, click column A of the first empty row and paste.` : 'Couldn’t copy here. Use Excel instead.');
}

function askImport(count, have) {
  return new Promise((resolve) => {
    const dlg = el('dialog', { class: 'confirm', 'aria-labelledby': 'rec-imp-title' });
    const done = (v) => {
      dlg.close();
      dlg.remove();
      resolve(v);
    };
    dlg.append(
      el('form', { method: 'dialog' }, [
        el('h2', { id: 'rec-imp-title', text: `Bring in ${count} record${count === 1 ? '' : 's'}?` }),
        el('p', { text: `There ${have === 1 ? 'is 1 record' : `are ${have} records`} on this device already. Replace them with the file, or add the file’s records to them?` }),
        el('div', { class: 'dlg-actions' }, [
          el('button', { type: 'button', class: 'btn ghost', onclick: () => done('') }, 'Cancel'),
          el('button', { type: 'button', class: 'btn ghost', onclick: () => done('add') }, 'Add to them'),
          el('button', { type: 'button', class: 'btn primary', onclick: () => done('replace') }, 'Replace'),
        ]),
      ]),
    );
    dlg.addEventListener('cancel', (e) => {
      e.preventDefault();
      done('');
    });
    document.body.append(dlg);
    dlg.showModal();
  });
}

async function importFile(file) {
  if (!file) return;
  const btn = $('rec-import');
  await busyButton(btn, 'Reading…', async () => {
    const { records, sheet } = await readRecordsXlsx(await file.arrayBuffer());
    if (!records.length) throw new Error(`No animals found on “${sheet}”.`);
    const have = load();
    const now = Date.now();
    const fresh = records.map((r) => stampNew(r, now));
    const how = have.length ? await askImport(records.length, have.length) : 'replace';
    if (!how) return;
    save(how === 'replace' ? fresh : [...have, ...fresh]);
    filter = 'all';
    renderRecords();
    const needs = records.filter((r) => status(r) === 'needs').length;
    ctx.toast(`Brought in ${records.length} animals from “${sheet}”. ${needs ? `${needs} need details: tap Needs details to work through them.` : 'All complete.'}`);
  });
  $('rec-file').value = '';
}

/* ---------------- from a care plan or intake record ---------------- */

/** Open the editor with a record filled from a care plan sheet or an intake record (doc). */
export function addFromPlan(source) {
  const list = load();
  const { record, guessed } = recordFrom(source);
  // One record per animal: the same case number opens the record that's already there.
  const caseNo = String((source.sheet && source.sheet.case_number) || '').trim() || (record.notes.match(/^[\w-]+/) || [''])[0];
  const same = caseNo.length >= 4 ? list.find((r) => r.notes && r.notes.includes(caseNo)) : null;
  if (same) return openEditor(same, { note: `Case ${caseNo} is already in your records, so this opens it to update.` });
  record.care = nextCareNumber(list);
  openEditor(record, { isNew: true, guessed });
}

/* ---------------- set up ---------------- */

let ready = false;
/** Wire up the screen once; ctx = { toast, deliver(blob, filename, doneMsg), copyText(text) }. */
export function setupRecords(c) {
  ctx = c;
  if (ready) return;
  ready = true;
  $('rec-filter').replaceChildren(
    ...FILTERS.map(([f, label]) => el('button', { type: 'button', class: 'rec-chip', 'data-f': f, 'aria-pressed': 'false', onclick: () => { filter = f; renderRecords(); } }, label)),
  );
  $('rec-find').addEventListener('input', renderRecords);
  $('rec-add').addEventListener('click', () => {
    const list = load();
    openEditor({ ...blankRecord(), care: nextCareNumber(list), dateIn: todayIso() }, { isNew: true });
  });
  $('rec-xlsx').addEventListener('click', (e) => downloadExcel(e.currentTarget));
  $('rec-form').addEventListener('click', (e) => downloadForm(e.currentTarget));
  $('rec-copy').addEventListener('click', copyRows);
  $('rec-import').addEventListener('click', () => $('rec-file').click());
  $('rec-file').addEventListener('change', (e) => importFile(e.target.files && e.target.files[0]));
  const f = $('rec-dlg-form');
  f.addEventListener('input', refreshCodes);
  f.addEventListener('change', refreshCodes);
  f.addEventListener('submit', saveEditor);
  $('rec-cancel').addEventListener('click', () => $('rec-dlg').close());
  $('rec-delete').addEventListener('click', deleteRecord);
}

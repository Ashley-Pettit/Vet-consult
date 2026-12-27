// Department records: one row per animal in care, in the layout of Bunurong Wildlife Care's record sheet
// (BWC_2026 Records), with the Victorian Department's codes (DEECA lookup tables) filled in.
// Kept on this device. Exports to Excel (same columns as the shelter's workbook), rows to paste into that workbook,
// and the Department's paper form (Word). Imports the shelter's own workbook.
import { AGE, INJURY, CAUSE, FATE, SEX, SPECIES } from './records-data.js';
import { animalWords } from './animal-title.js';

export { AGE, INJURY, CAUSE, FATE, SEX, SPECIES };

const lower = (s) => String(s || '').trim().toLowerCase();
const speciesMap = new Map(SPECIES.map(([n, c]) => [lower(n), [n, c]]));
const pairMap = (list) => new Map(list.map(([n, c]) => [lower(n), [n, c]]));
const AGE_MAP = pairMap(AGE);
const INJURY_MAP = pairMap(INJURY);
const CAUSE_MAP = pairMap(CAUSE);
const FATE_MAP = pairMap(FATE);

/** The record's fields, in the order of the shelter's sheet (code columns sit after the field they come from). */
export const FIELDS = [
  ['rescue', 'Rescue'],
  ['care', 'Care'],
  ['common', 'Common Name'],
  ['dateIn', 'Date IN'],
  ['sex', 'Sex'],
  ['age', 'Age'],
  ['injury', 'Injury'],
  ['cause', 'Cause'],
  ['found', 'Found'],
  ['dateOut', 'Date OUT'],
  ['fate', 'Status/Fate'],
  ['notes', 'Notes:  Number/Veterinary'],
  ['inVia', 'Notes: In via '],
  ['fosters', 'Foster Carers'],
  ['treatment', 'Treatment'],
];

/** Columns A to T of the shelter's sheet. A string is a record field; an array is [header, code function]. */
export const COLUMNS = [
  'rescue', 'care', 'common', ['Species Code', (r) => speciesCode(r.common)], 'dateIn', 'sex', 'age', ['Age Code', (r) => ageCode(r.age)],
  'injury', ['Injury Code', (r) => injuryCode(r.injury)], 'cause', ['Cause Code', (r) => causeCode(r.cause)], 'found', 'dateOut', 'fate',
  ['Status Code', (r) => fateCode(r.fate)], 'notes', 'inVia', 'fosters', 'treatment',
];
const HEAD = Object.fromEntries(FIELDS);
export const headerOf = (c) => (Array.isArray(c) ? c[0] : HEAD[c]);

const code = (map) => (v) => {
  const hit = map.get(lower(v));
  return hit ? hit[1] : '';
};
export const speciesCode = code(speciesMap);
export const ageCode = code(AGE_MAP);
export const injuryCode = code(INJURY_MAP);
export const causeCode = code(CAUSE_MAP);
export const fateCode = code(FATE_MAP);
/** The Department's spelling of a value (case fixed), or '' when it isn't on the list. */
const canon = (map) => (v) => {
  const hit = map.get(lower(v));
  return hit ? hit[0] : '';
};
export const speciesName = canon(speciesMap);

/** Bird, mammal, reptile or frog, from the Department's species code (Victorian Biodiversity Atlas numbering). */
export function speciesClass(name) {
  const c = speciesCode(name);
  if (c === '' || c < 0) return '';
  if (c < 1000) return 'bird';
  if (c < 2000) return 'mammal';
  if (c < 3000) return 'reptile';
  if (c < 4000) return 'frog';
  return '';
}

/* ---------------- dates ---------------- */

const pad = (n) => String(n).padStart(2, '0');
const iso = (y, m, d) => {
  const t = new Date(Date.UTC(y, m - 1, d));
  if (t.getUTCFullYear() !== y || t.getUTCMonth() !== m - 1 || t.getUTCDate() !== d) return '';
  return `${y}-${pad(m)}-${pad(d)}`;
};
/** 'YYYY-MM-DD' from 'dd/mm/yyyy', 'dd/mm/yy', 'd.m.yyyy', 'ddmmyyyy', '31/032026', 'YYYY-MM-DD' or an Excel day number. */
export function toIsoDate(v) {
  if (v === null || v === undefined || v === '') return '';
  if (typeof v === 'number') {
    if (v < 20000 || v > 80000) return '';
    const t = new Date(Date.UTC(1899, 11, 30) + Math.round(v) * 86400000);
    return iso(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
  }
  const s = String(v).trim();
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/);
  if (m) return iso(+m[1], +m[2], +m[3]);
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-]?(\d{2}|\d{4})$/);
  if (m) return iso(m[3].length === 2 ? 2000 + +m[3] : +m[3], +m[2], +m[1]);
  m = s.match(/^(\d{2})(\d{2})(\d{4})$/);
  if (m) return iso(+m[3], +m[2], +m[1]);
  return '';
}
export const showDate = (d) => (d && /^\d{4}-\d{2}-\d{2}$/.test(d) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : d || '');
export const todayIso = (now = new Date()) => iso(now.getFullYear(), now.getMonth() + 1, now.getDate());
const excelDay = (d) => (Date.UTC(+d.slice(0, 4), +d.slice(5, 7) - 1, +d.slice(8, 10)) - Date.UTC(1899, 11, 30)) / 86400000;

/* ---------------- checks ---------------- */

/** What the Department still needs for this animal, as short labels. Sex can stay blank when it isn't known. */
export function gaps(r) {
  const out = [];
  if (!r.common) out.push('Common name');
  else if (speciesCode(r.common) === '') out.push('Name not on the Department list');
  if (!r.dateIn) out.push('Date in');
  if (!r.age) out.push('Age');
  else if (!ageCode(r.age)) out.push('Age not on the list');
  if (!r.injury) out.push('Injury');
  else if (!injuryCode(r.injury)) out.push('Injury not on the list');
  if (!r.cause) out.push('Cause');
  else if (causeCode(r.cause) === '') out.push('Cause not on the list');
  if (!r.found) out.push('Found (postcode)');
  if (r.fate && fateCode(r.fate) === '') out.push('Fate not on the list');
  if (r.dateOut && !r.fate) out.push('Fate');
  if (r.fate && !r.dateOut) out.push('Date out');
  if (r.sex && !SEX.includes(r.sex)) out.push('Sex (F or M)');
  return out;
}
/** 'needs' (details missing), 'care' (still in care) or 'done' (out of care, complete). */
export const status = (r) => (gaps(r).length ? 'needs' : r.dateOut || r.fate ? 'done' : 'care');

/** The next care number: one more than the highest plain number so far. */
export function nextCareNumber(records) {
  const n = records.map((r) => (/^\d+$/.test(String(r.care || '').trim()) ? +r.care : 0));
  return String(Math.max(0, ...n) + 1);
}

export const blankRecord = () => ({ id: newId(), rescue: '', care: '', common: '', dateIn: '', sex: '', age: '', injury: '', cause: '', found: '', dateOut: '', fate: '', notes: '', inVia: '', fosters: '', treatment: '', extra: [] });
const newId = () => `r${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;

/** A record with every field as a trimmed string and the Department's spelling for coded values. */
export function cleanRecord(r) {
  const out = { ...blankRecord(), ...r };
  for (const [k] of FIELDS) out[k] = String(out[k] ?? '').trim();
  out.common = speciesName(out.common) || out.common;
  out.age = canon(AGE_MAP)(out.age) || out.age;
  out.injury = canon(INJURY_MAP)(out.injury) || out.injury;
  out.cause = canon(CAUSE_MAP)(out.cause) || out.cause;
  out.fate = canon(FATE_MAP)(out.fate) || out.fate;
  out.sex = /^[fm]$/i.test(out.sex) ? out.sex.toUpperCase() : out.sex;
  out.dateIn = toIsoDate(out.dateIn) || out.dateIn;
  out.dateOut = toIsoDate(out.dateOut) || out.dateOut;
  if (!Array.isArray(out.extra)) out.extra = [];
  return out;
}

/* ---------------- filling a record from a care plan or intake record ---------------- */

const ALIASES = [
  [/\bbare[- ]?nosed wombat|\bwombat/, 'Common Wombat'],
  [/\beastern grey|\bgrey kangaroo|\bkangaroo/, 'Eastern Grey Kangaroo'],
  [/\bswamp wallaby|\bwallaby/, 'Black Wallaby'],
  [/\bringtail/, 'Common Ringtail Possum'],
  [/\bbrush[- ]?tail/, 'Common Brushtail Possum'],
  [/\bechidna|\bpuggle/, 'Short-beaked Echidna'],
  [/\bflying[- ]?fox/, 'Grey-headed Flying-fox'],
  [/\bkoala/, 'Koala'],
  [/\bmagpie(?![- ]lark)/, 'Australian Magpie'],
  [/\bwood duck/, 'Australian Wood Duck'],
  [/\bblack duck/, 'Pacific Black Duck'],
  [/\bblue[- ]?tongue/, 'Common Blue-tongued Lizard'],
  [/\bfrogmouth/, 'Tawny Frogmouth'],
  [/\bsugar glider/, 'Sugar Glider'],
];
// Longest first, so "Common Ringtail Possum" wins over a shorter name inside it.
let byLength = null;
/** The Department's common name for the animal named in the text, or ''. */
export function matchSpecies(text) {
  const t = ` ${lower(text).replace(/[^a-z0-9'-]+/g, ' ')} `;
  if (!t.trim()) return '';
  byLength ||= SPECIES.map(([n]) => [n, ` ${lower(n).replace(/[^a-z0-9'-]+/g, ' ')} `]).sort((a, b) => b[1].length - a[1].length);
  for (const [name, key] of byLength) if (key.trim().length > 3 && t.includes(key)) return name;
  for (const [re, name] of ALIASES) if (re.test(t) && speciesCode(name) !== '') return name;
  return '';
}

/** Age class from the words, only where they say it plainly. */
export function matchAge(text, common = '') {
  const t = lower(text);
  const kind = speciesClass(common);
  if (/\bsub-?adult/.test(t)) return 'Subadult (Mammal)';
  if (kind === 'reptile' || kind === 'frog') return /\bhatchling|\btadpole/.test(t) ? 'Hatchlings (Reptiles and Frogs)' : /\badult|\bjuvenile/.test(t) ? 'All other age classes (Reptiles and Frogs)' : '';
  if (kind === 'bird' || (!kind && /\bchick|\bnestling|\bfledgling|\bduckling|\bhatchling/.test(t))) {
    if (/\bchick|\bnestling|\bduckling|\bhatchling|\bunfeathered|\bpin feathers/.test(t)) return 'Chick (Bird)';
    if (/\bfledgling|\bjuvenile|\bimmature/.test(t)) return 'Juvenile (Bird)';
    if (/\badult|\bmature/.test(t)) return 'Mature (Bird)';
    return '';
  }
  if (/\bpinkie|\bfurless|\bunfurred|\bin (?:the |mum'?s |its mother'?s )?pouch|\bpouch young|\bfrom (?:the |mum'?s |its mother'?s )?pouch|\bon the teat/.test(t)) return 'Pouch Young (Mammal)';
  if (/\bat foot|\bout of (?:the )?pouch|\bback young|\bdependa?e?nt young|\bfully furred|\bfurred joey|\bjoey\b.*\bfurred/.test(t)) return 'Dependant Young (Mammal)';
  if (/\badult/.test(t) && kind === 'mammal') return 'Adult (Mammal)';
  return '';
}

const INJURY_WORDS = [
  [/\borphan|\bmum (?:was )?(?:hit|killed|dead)|\bmother (?:was )?(?:hit|killed|dead)|\bfrom (?:the |a |its )?(?:dead |deceased )?(?:mum'?s |mother'?s )?pouch/, 'Orphaned'],
  [/\bburn|\belectrocut/, 'Burnt/electrocuted'],
  [/\bconcuss|\bhead (?:injury|trauma)|\bwindow strike/, 'Concussion'],
  [/\bparalys|\bnerve damage/, 'Paralysed/nerve damage'],
  [/\bfractur|\bbroken|\bgraze|\babrasion|\blacerat|\bwound/, 'Abrasions/broken limbs'],
  [/\bemaciat|\bstarv|\bmalnourish|\bunderweight/, 'Malnourished/starving'],
  [/\bpoison/, 'Poisoning'],
  [/\bwater ?logged|\bdrown/, 'Water logged/drowned'],
  [/\bmange|\bdisease|\bsick\b|\bchytrid|\binfection/, 'Sick/diseased'],
  [/\bin shock\b|\bshocked\b/, 'Shock'],
  [/\bnot injured|\bno (?:obvious )?injur|\buninjured/, 'Not injured'],
];
/** Injury from the words, or ''. */
export function matchInjury(text) {
  const t = lower(text);
  for (const [re, v] of INJURY_WORDS) if (re.test(t)) return v;
  return '';
}

const CAUSE_WORDS = [
  [/\bhit by (?:a )?(?:car|vehicle|truck|ute|motorbike)|\bcar strike|\bvehicle strike|\bstruck by|\bcollided with (?:a )?(?:car|vehicle)|\broad ?kill/, 'Collided with vehicle'],
  [/\bwindow/, 'Collided with window'],
  [/\bpower ?lines?|\bfence collision/, 'Other collision (eg. power lines)'],
  [/\bdogs?\b/, 'Attack by dog'],
  [/\bcats?\b/, 'Attack by cat'],
  [/\bfox(?:es)?\b/, 'Attack by fox'],
  [/\bfishing line|\bentangl|\bnetting|\bbarbed wire/, 'Entangled (eg. fishing line)'],
  [/\bchimney/, 'Caught accidentally (eg: chimney)'],
  [/\bbushfire|\bfire\b|\blightning/, 'Fire/Lightning'],
  [/\bshot\b/, 'Shot (firearms)'],
  [/\bpoisoned|\bbaits?\b/, 'Poisoned'],
  [/\bfound (?:on|by|beside|next to) (?:the )?road/, 'Found by road'],
  [/\btree (?:was )?(?:felled|fell|cleared)|\bland clearing|\bhabitat/, 'Loss of Habitat'],
];
/** Cause from the words, or ''. */
export function matchCause(text) {
  const t = lower(text);
  for (const [re, v] of CAUSE_WORDS) if (re.test(t)) return v;
  return '';
}

// Bass Coast and South Gippsland places the shelter takes animals from, with their postcodes.
const PLACES = {
  inverloch: '3996', 'pound creek': '3996', wonthaggi: '3995', 'cape paterson': '3995', kilcunda: '3995', 'harmers haven': '3995', 'archies creek': '3995', 'wattle bank': '3995',
  'venus bay': '3956', 'tarwin lower': '3956', 'middle tarwin': '3956', meeniyan: '3956', dumbalk: '3956', walkerville: '3956', leongatha: '3953', koonwarra: '3954',
  korumburra: '3950', kongwak: '3951', 'mirboo north': '3871', 'fish creek': '3959', 'sandy point': '3959', foster: '3960', toora: '3962', welshpool: '3966', yarram: '3971',
  'san remo': '3925', 'cape woolamai': '3925', 'new haven': '3925', cowes: '3922', rhyll: '3923', bass: '3991', dalyston: '3992', ryanston: '3992', 'glen alvie': '3979',
  kernot: '3979', loch: '3945', grantville: '3984', corinella: '3984', moe: '3825',
};
const placeKeys = Object.keys(PLACES).sort((a, b) => b.length - a.length);
/** { postcode, from } from a postcode or a known place in the words; from is the place it came from. */
export function matchPostcode(text) {
  const s = String(text || '');
  const m = s.match(/\b(3\d{3}|4\d{3})\b/);
  if (m) return { postcode: m[1], from: '' };
  const t = ` ${lower(s).replace(/[^a-z]+/g, ' ')} `;
  for (const k of placeKeys) if (t.includes(` ${k} `)) return { postcode: PLACES[k], from: k.replace(/\b\w/g, (c) => c.toUpperCase()) };
  return { postcode: '', from: '' };
}

// A case or job number in the words ("Wildlife Victoria case 26-04417"), as the app finds it for plans.
const caseIn = (text) => {
  const m = String(text || '').match(/\b(?:case|job|incident)\s*(?:number|no\.?|num|#)?\s*(?:is|:|#|-)?\s*([A-Z]{1,4}[-/ ]?\d{3,}|\d{2}[-/ ]\d{3,}|\d{4,})\b/i);
  return m ? m[1].replace(/(\d) (\d)/g, '$1-$2') : '';
};
const fieldFrom = (items, name) => {
  const re = new RegExp(`^\\s*${name}\\s*:\\s*(.*)$`, 'i');
  for (const it of items) {
    const m = String(it).match(re);
    if (m && !/^not recorded$/i.test(m[1].trim())) return m[1].trim();
  }
  return '';
};

/**
 * A record filled from what the app already knows: a care plan sheet or an intake record (doc).
 * Returns { record, guessed } where guessed lists the fields filled by reading the words, for the person to check.
 */
export function recordFrom({ sheet = null, doc = null } = {}, now = new Date()) {
  const r = blankRecord();
  const guessed = [];
  let text = '';
  let caseNo = '';
  if (sheet) {
    const animal = animalWords(sheet);
    text = [sheet.species, animal, sheet.history, sheet.summary].filter(Boolean).join('. ');
    caseNo = sheet.case_number || caseIn(text);
    r.common = matchSpecies([sheet.species, animal].join(' ')) || matchSpecies(text);
    // The sex picked for the plan's title (the Department takes F or M only).
    if (sheet.about && /^(Female|Male)$/.test(sheet.about.sex)) r.sex = sheet.about.sex[0];
    const meds = (sheet.medications || []).map((m) => m && m.name).filter(Boolean);
    if (meds.length) r.treatment = meds.join(', ');
    const clinics = [...new Set([sheet.vet_clinic, ...(sheet.medications || []).map((m) => m && m.clinic)].filter(Boolean))];
    const notes = [caseNo, ...clinics].filter(Boolean).join('. ');
    if (notes) r.notes = notes;
  }
  if (doc) {
    const items = (doc.sections || []).flatMap((s) => (/register entry/i.test(s.heading || '') ? s.items || [] : []));
    const all = (doc.sections || []).flatMap((s) => [s.heading, s.text, ...(s.items || [])]).filter(Boolean).join('. ');
    text = [doc.title, all].join('. ');
    caseNo ||= fieldFrom(items, 'Case number') || caseIn(text);
    r.common = matchSpecies(fieldFrom(items, 'Common name')) || matchSpecies(doc.title || '') || matchSpecies(text);
    if (r.common) guessed.push('Common name');
    const sex = fieldFrom(items, 'Sex(?: \\(M, F or U\\))?');
    if (/^[fm]\b/i.test(sex)) r.sex = sex[0].toUpperCase();
    const din = toIsoDate(fieldFrom(items, 'Date in'));
    if (din) r.dateIn = din;
    const where = fieldFrom(items, 'Where found');
    if (where) {
      const p = matchPostcode(where);
      if (p.postcode) {
        r.found = p.postcode;
        guessed.push(p.from ? `Found (postcode from ${p.from})` : 'Found');
      }
    }
    for (const [k, label, fn, tag] of [['age', 'Age class', matchAge, 'Age'], ['injury', 'Main injury', matchInjury, 'Injury'], ['cause', 'Cause', matchCause, 'Cause']]) {
      const v = fn(fieldFrom(items, label), r.common);
      if (v) {
        r[k] = v;
        guessed.push(tag);
      }
    }
    if (caseNo) r.notes = caseNo;
  }
  if (!r.dateIn) r.dateIn = todayIso(now);
  if (!r.age && (r.age = matchAge(text, r.common))) guessed.push('Age');
  if (!r.injury && (r.injury = matchInjury(text))) guessed.push('Injury');
  if (!r.cause && (r.cause = matchCause(text))) guessed.push('Cause');
  if (!r.found) {
    const p = matchPostcode(text);
    if (p.postcode) {
      r.found = p.postcode;
      guessed.push(p.from ? `Found (postcode from ${p.from})` : 'Found');
    }
  }
  if (r.common && sheet) guessed.unshift('Common name');
  if (!r.sex && sheet) {
    const t = ` ${lower(text)} `;
    if (/\b(female|she|her)\b/.test(t) && !/\b(male|he|his)\b/.test(t)) r.sex = 'F';
    else if (/\b(male|he|his)\b/.test(t) && !/\b(female|she|her)\b/.test(t)) r.sex = 'M';
    if (r.sex) guessed.push('Sex');
  }
  return { record: r, guessed };
}

/* ---------------- copy rows for the shelter's workbook ---------------- */

const cellValue = (r, c) => {
  if (Array.isArray(c)) return c[1](r);
  if (c === 'dateIn' || c === 'dateOut') return showDate(r[c]);
  return r[c] ?? '';
};
/** Tab-separated rows (columns A to T) to paste into the first empty row of the shelter's sheet. */
export function rowsText(records) {
  return records.map((r) => COLUMNS.map((c) => String(cellValue(r, c)).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');
}

/* ---------------- Excel (xlsx) ---------------- */

const xml = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
const colName = (i) => {
  let s = '';
  for (let n = i + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
};
const strCell = (ref, v, s = 0) => (v === '' || v === null || v === undefined ? '' : `<c r="${ref}" t="inlineStr"${s ? ` s="${s}"` : ''}><is><t xml:space="preserve">${xml(v)}</t></is></c>`);
const numCell = (ref, v, s = 0) => `<c r="${ref}"${s ? ` s="${s}"` : ''}><v>${v}</v></c>`;
// A code column: the formula looks the value up on the lookup sheet, and its result is stored too, so it shows
// straight away (even in viewers that don't calculate).
const LOOKUP = { 3: ['C', 'A', 'B'], 7: ['G', 'G', 'H'], 9: ['I', 'J', 'K'], 11: ['K', 'M', 'N'], 15: ['O', 'P', 'Q'] };
const codeCell = (ref, row, ci, v) => {
  const [src, a, b] = LOOKUP[ci];
  const f = `<f>IF(${src}${row}="","",IFERROR(VLOOKUP(${src}${row},DEECA_Lookup_tables!$${a}:$${b},2,FALSE),"?"))</f>`;
  if (v === '' || v === null || v === undefined) return `<c r="${ref}" s="4" t="str">${f}<v></v></c>`;
  return typeof v === 'number' ? `<c r="${ref}" s="4">${f}<v>${v}</v></c>` : `<c r="${ref}" s="4" t="str">${f}<v>${xml(v)}</v></c>`;
};
const WIDTHS = [7, 9, 26, 9, 11, 6, 24, 6, 22, 6, 26, 6, 8, 11, 28, 7, 34, 30, 24, 28];
const LISTS = [
  ['SpeciesList', 'A', SPECIES.length, 'C'],
  ['Age_Description', 'G', AGE.length, 'G'],
  ['INJURY', 'J', INJURY.length, 'I'],
  ['CAUSE', 'M', CAUSE.length, 'K'],
  ['FATE', 'P', FATE.length, 'O'],
  ['SEX', 'S', SEX.length, 'F'],
];

function recordsSheet(records, blankRows) {
  const rows = [];
  rows.push(`<row r="1" ht="30" customHeight="1">${COLUMNS.map((c, i) => strCell(`${colName(i)}1`, headerOf(c), 1)).join('')}</row>`);
  const total = records.length + blankRows;
  for (let n = 0; n < total; n++) {
    const r = records[n] || null;
    const row = n + 2;
    const cells = COLUMNS.map((c, ci) => {
      const ref = `${colName(ci)}${row}`;
      if (Array.isArray(c)) return codeCell(ref, row, ci, r ? c[1](r) : '');
      if (!r) return '';
      const v = r[c];
      if ((c === 'dateIn' || c === 'dateOut') && /^\d{4}-\d{2}-\d{2}$/.test(v)) return numCell(ref, excelDay(v), 2);
      if ((c === 'found' || c === 'care') && /^\d{1,6}$/.test(v)) return numCell(ref, +v, 3);
      return strCell(ref, v, 3);
    });
    const extra = r && r.extra ? r.extra.map((v, i) => strCell(`${colName(COLUMNS.length + i)}${row}`, v, 3)) : [];
    rows.push(`<row r="${row}">${cells.join('')}${extra.join('')}</row>`);
  }
  const last = total + 1;
  const dv = LISTS.map(([name, , , col]) => `<dataValidation type="list" errorStyle="warning" allowBlank="1" showInputMessage="1" showErrorMessage="1" errorTitle="Not on the Department list" error="This isn't on the Department's list. Pick one from the list if you can." sqref="${col}2:${col}${last}"><formula1>${name}</formula1></dataValidation>`);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetPr><pageSetUpPr fitToPage="1"/></sheetPr><dimension ref="A1:T${last}"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/><cols>${WIDTHS.map((w, i) => `<col min="${i + 1}" max="${i + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.join('')}</sheetData><autoFilter ref="A1:T${Math.max(2, records.length + 1)}"/><dataValidations count="${dv.length}">${dv.join('')}</dataValidations><pageMargins left="0.4" right="0.4" top="0.5" bottom="0.5" header="0.3" footer="0.3"/><pageSetup paperSize="9" orientation="landscape" fitToHeight="0"/></worksheet>`;
}

function lookupSheet() {
  const cols = [['A', 'B', 'taxacommonname', 'tcn_cavscode', SPECIES], ['G', 'H', 'Age Description', 'A Code', AGE], ['J', 'K', 'INJURY', 'I Code', INJURY], ['M', 'N', 'CAUSE', 'C Code', CAUSE], ['P', 'Q', 'FATE', 'F Code', FATE]];
  const n = Math.max(...cols.map((c) => c[4].length)) + 1;
  const rows = [];
  for (let row = 1; row <= n; row++) {
    const cells = [];
    for (const [a, b, ha, hb, list] of cols) {
      if (row === 1) cells.push(strCell(`${a}1`, ha, 1), strCell(`${b}1`, hb, 1));
      else if (list[row - 2]) {
        const [name, c] = list[row - 2];
        cells.push(strCell(`${a}${row}`, name), typeof c === 'number' ? numCell(`${b}${row}`, c) : strCell(`${b}${row}`, c));
      }
    }
    if (row === 1) cells.push(strCell('S1', 'SEX', 1));
    else if (SEX[row - 2]) cells.push(strCell(`S${row}`, SEX[row - 2]));
    // Cells must run left to right within a row.
    cells.sort((x, y) => refCol(x) - refCol(y));
    rows.push(`<row r="${row}">${cells.join('')}</row>`);
  }
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="34" customWidth="1"/><col min="7" max="7" width="36" customWidth="1"/><col min="10" max="10" width="24" customWidth="1"/><col min="13" max="13" width="32" customWidth="1"/><col min="16" max="16" width="40" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData></worksheet>`;
}
const refCol = (cellXml) => {
  const m = cellXml.match(/r="([A-Z]+)/);
  return m ? m[1].split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) : 0;
};

function finishSheet(records) {
  const head = ['Row', 'Care', 'Common Name', 'Date IN', 'Notes:  Number/Veterinary', 'Still needed'];
  const rows = [`<row r="1">${head.map((h, i) => strCell(`${colName(i)}1`, h, 1)).join('')}</row>`];
  let row = 2;
  records.forEach((r, i) => {
    const g = gaps(r);
    if (!g.length) return;
    rows.push(`<row r="${row}">${[numCell(`A${row}`, i + 2), strCell(`B${row}`, r.care), strCell(`C${row}`, r.common), r.dateIn ? numCell(`D${row}`, excelDay(r.dateIn), 2) : '', strCell(`E${row}`, r.notes, 3), strCell(`F${row}`, g.join(', '), 3)].join('')}</row>`);
    row++;
  });
  if (row === 2) rows.push(`<row r="2">${strCell('A2', 'Nothing missing: every record has what the Department needs.')}</row>`);
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="6" customWidth="1"/><col min="2" max="2" width="9" customWidth="1"/><col min="3" max="3" width="26" customWidth="1"/><col min="4" max="4" width="11" customWidth="1"/><col min="5" max="5" width="34" customWidth="1"/><col min="6" max="6" width="60" customWidth="1"/></cols><sheetData>${rows.join('')}</sheetData>${row > 2 ? `<autoFilter ref="A1:F${row - 1}"/>` : ''}</worksheet>`;
}

const STYLES = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="dd/mm/yyyy"/></numFmts><fonts count="3"><font><sz val="10"/><name val="Arial"/><family val="2"/></font><font><b/><sz val="10"/><name val="Arial"/><family val="2"/></font><font><sz val="10"/><color rgb="FF555555"/><name val="Arial"/><family val="2"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDEBD9"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border><border><left style="thin"><color rgb="FFBFBFBF"/></left><right style="thin"><color rgb="FFBFBFBF"/></right><top style="thin"><color rgb="FFBFBFBF"/></top><bottom style="thin"><color rgb="FFBFBFBF"/></bottom><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="5"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment vertical="center" wrapText="1"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="left" vertical="top"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="2" fillId="0" borderId="1" xfId="0" applyFont="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`;

const zipLib = () => import('jszip').then((m) => m.default || m);

/** The records as an Excel workbook in the shelter's layout: records, a "To finish" list and the lookup tables. */
export async function buildRecordsXlsx(records, { year = new Date().getFullYear(), blankRows = 100 } = {}) {
  const JSZip = await zipLib();
  const zip = new JSZip();
  const sheetName = `BWC_${year} Records`;
  const names = [sheetName, 'To finish', 'DEECA_Lookup_tables'];
  zip.file('[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>${names.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>`);
  zip.file('_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>`);
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  zip.file('docProps/core.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>${xml(sheetName)}</dc:title><dc:creator>Wildlife Welfare Companion</dc:creator><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`);
  zip.file('docProps/app.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>`);
  zip.file('xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>${names.map((n, i) => `<sheet name="${xml(n)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets><definedNames><definedName name="_xlnm._FilterDatabase" localSheetId="0" hidden="1">'${xml(sheetName)}'!$A$1:$T$${Math.max(2, records.length + 1)}</definedName>${LISTS.map(([name, col, len]) => `<definedName name="${name}">DEECA_Lookup_tables!$${col}$2:$${col}$${len + 1}</definedName>`).join('')}<definedName name="_xlnm.Print_Titles" localSheetId="0">'${xml(sheetName)}'!$1:$1</definedName></definedNames><calcPr calcId="191029" fullCalcOnLoad="1"/></workbook>`);
  zip.file('xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${names.map((_, i) => `<Relationship Id="rId${i + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${names.length + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`);
  zip.file('xl/styles.xml', STYLES);
  zip.file('xl/worksheets/sheet1.xml', recordsSheet(records, blankRows));
  zip.file('xl/worksheets/sheet2.xml', finishSheet(records));
  zip.file('xl/worksheets/sheet3.xml', lookupSheet());
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', compression: 'DEFLATE' });
}

/* ---------------- reading the shelter's workbook ---------------- */

const KEYS = {
  rescue: 'rescue', care: 'care', commonname: 'common', datein: 'dateIn', sex: 'sex', age: 'age', injury: 'injury', cause: 'cause', found: 'found',
  dateout: 'dateOut', statusfate: 'fate', fate: 'fate', status: 'fate', notesnumberveterinary: 'notes', notes: 'notes', notesinvia: 'inVia', invia: 'inVia',
  fostercarers: 'fosters', fostercarer: 'fosters', treatment: 'treatment',
};
const keyOf = (h) => KEYS[lower(h).replace(/[^a-z]/g, '')] || '';
const colIndex = (ref) => ref.replace(/\d+/g, '').split('').reduce((n, ch) => n * 26 + ch.charCodeAt(0) - 64, 0) - 1;
const textOf = (node) => [...node.getElementsByTagName('t')].map((t) => t.textContent).join('');

/**
 * Records from an Excel workbook laid out like the shelter's record sheet (a header row with "Common Name").
 * Codes are worked out again from the names, so broken links in the code columns don't matter.
 * Returns { records, sheet } or throws an Error with a message for the person.
 */
export async function readRecordsXlsx(data) {
  const JSZip = await zipLib();
  let zip;
  try {
    zip = await JSZip.loadAsync(data);
  } catch {
    throw new Error('That file isn’t an Excel workbook (.xlsx). In Excel, use File, Save As, Excel Workbook, then try again.');
  }
  const parse = async (path) => {
    const f = zip.file(path);
    return f ? new DOMParser().parseFromString(await f.async('string'), 'application/xml') : null;
  };
  const wb = await parse('xl/workbook.xml');
  const rels = await parse('xl/_rels/workbook.xml.rels');
  if (!wb || !rels) throw new Error('Couldn’t read that workbook. Save it again from Excel as .xlsx and try again.');
  const target = {};
  for (const r of rels.getElementsByTagName('Relationship')) target[r.getAttribute('Id')] = r.getAttribute('Target');
  const sst = await parse('xl/sharedStrings.xml');
  const strings = sst ? [...sst.getElementsByTagName('si')].map(textOf) : [];
  for (const s of wb.getElementsByTagName('sheet')) {
    const rid = s.getAttribute('r:id') || s.getAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships', 'id');
    const path = `xl/${String(target[rid] || '').replace(/^\/?xl\//, '').replace(/^\//, '')}`;
    const doc = await parse(path);
    if (!doc) continue;
    const rows = [];
    for (const row of doc.getElementsByTagName('row')) {
      const vals = [];
      for (const c of row.getElementsByTagName('c')) {
        const t = c.getAttribute('t');
        const v = c.getElementsByTagName('v')[0];
        let val = '';
        if (t === 's') val = v ? strings[+v.textContent] ?? '' : '';
        else if (t === 'inlineStr') val = textOf(c);
        else if (t === 'str' || t === 'e') val = v ? v.textContent : '';
        else if (t === 'b') val = v ? v.textContent === '1' : '';
        else val = v && v.textContent !== '' ? Number(v.textContent) : '';
        vals[colIndex(c.getAttribute('r'))] = val;
      }
      rows.push(vals);
    }
    const headAt = rows.findIndex((r) => r && r.some((v) => keyOf(v) === 'common'));
    if (headAt < 0) continue;
    const headRow = rows[headAt];
    // Columns after the last heading hold the shelter's own side notes: they come along as extra columns.
    const firstExtra = headRow.length;
    const records = [];
    for (const vals of rows.slice(headAt + 1)) {
      if (!vals) continue;
      const r = blankRecord();
      let any = false;
      vals.forEach((v, i) => {
        if (v === undefined || v === null || v === '') return;
        const k = keyOf(headRow[i]);
        if (k) {
          r[k] = k === 'dateIn' || k === 'dateOut' ? toIsoDate(v) || String(v) : String(v);
          if (k !== 'care') any = true;
        } else if (i >= firstExtra) {
          r.extra[i - firstExtra] = String(v);
          any = true;
        }
      });
      // Rows with only a care number or formulas are empty slots, not animals.
      if (!any) continue;
      r.extra = Array.from(r.extra, (x) => x || '');
      records.push(cleanRecord(r));
    }
    return { records, sheet: s.getAttribute('name') };
  }
  throw new Error('Couldn’t find the records sheet. The first row needs the headings, including “Common Name”.');
}

/* ---------------- the Department's paper form (Word) ---------------- */

const para = (lines) =>
  (lines.length ? lines : ['']).map((line) => `<w:p><w:pPr><w:spacing w:after="0"/><w:rPr><w:sz w:val="16"/></w:rPr></w:pPr>${line ? `<w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t xml:space="preserve">${xml(line)}</w:t></w:r>` : ''}</w:p>`).join('');
const short = (d) => (d ? showDate(d).replace(/\/20(\d\d)$/, '/$1') : '');
const withCode = (v, c) => (v ? (c === '' || c === undefined ? v : `${v} (${c})`) : '');

/** The paper form's nine cells for one animal. */
export function formCells(r) {
  const sp = speciesCode(r.common);
  return [
    [r.common ? `${r.common}${sp !== '' ? ` / ${sp}` : ''}` : '', r.notes ? r.notes : ''],
    [short(r.dateIn)],
    [r.sex],
    [withCode(r.age, ageCode(r.age))],
    [withCode(r.injury, injuryCode(r.injury))],
    [withCode(r.cause, causeCode(r.cause))],
    [r.found],
    [short(r.dateOut), r.fate ? `${r.fate}${fateCode(r.fate) !== '' ? ` (${fateCode(r.fate)})` : ''}` : ''],
    [r.inVia, r.fosters ? `Foster: ${r.fosters}` : '', r.treatment ? `Treatment: ${r.treatment}` : ''].filter(Boolean),
  ];
}

/** The Department's paper form (the shelter's own Word file) with a row for each animal, plus blank rows to write in. */
export async function buildPaperForm(records, { blankRows = 3 } = {}) {
  const JSZip = await zipLib();
  const { PAPER_FORM_DOCX } = await import('./records-form.js');
  const bin = Uint8Array.from(atob(PAPER_FORM_DOCX), (c) => c.charCodeAt(0));
  const zip = await JSZip.loadAsync(bin);
  const doc = await zip.file('word/document.xml').async('string');
  const rows = doc.match(/<w:tr[ >][\s\S]*?<\/w:tr>/g) || [];
  if (rows.length < 2) throw new Error('The paper form template is missing its table.');
  const tmpl = rows[1];
  const cells = tmpl.match(/<w:tc>[\s\S]*?<\/w:tc>/g) || [];
  const fill = (values) => {
    let i = 0;
    return tmpl.replace(/<w:tc>([\s\S]*?)<\/w:tc>/g, (whole, inner) => {
      const pr = (inner.match(/<w:tcPr>[\s\S]*?<\/w:tcPr>/) || [''])[0];
      const lines = (values[i++] || []).filter((x) => x !== undefined && x !== null && x !== '');
      return `<w:tc>${pr}${para(lines.map(String))}</w:tc>`;
    });
  };
  const blanks = Math.max(blankRows, 11 - records.length);
  const body = [...records.map((r) => fill(formCells(r))), ...Array.from({ length: blanks }, () => fill(cells.map(() => [])))].join('');
  // Swap the form's empty rows for the filled ones, keeping the heading row.
  const start = doc.indexOf(rows[1]);
  const end = doc.indexOf(rows[rows.length - 1]) + rows[rows.length - 1].length;
  const out = doc.slice(0, start) + body + doc.slice(end);
  zip.file('word/document.xml', out);
  return zip.generateAsync({ type: 'blob', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', compression: 'DEFLATE' });
}

// The Medications table (Linda, December 2026): what someone typed or picked, shown back exactly as it is, in the same
// columns in the editor, on the plan and on printouts. No tips, no "as dispensed" wording, nothing reworded.

/** The table's columns, in order: [key, heading]. */
export const MED_COLS = [
  ['name', 'Medication (mg, g etc)'],
  ['qty', 'Quantity each time'],
  ['how', 'Route (how it’s given)'],
  ['how_often', 'How often'],
  ['how_long', 'How many days'],
  ['vet', 'Vet (Y/N)'],
  ['clinic', 'Vet clinic'],
];

/** What each pick-list offers. "Write" (typed in) is always there too, for anything else. */
export const MED_CHOICES = {
  how: ['Oral', 'INJ SC', 'INJ IM', 'INJ SC OR IM', 'IV'],
  how_often: ['x1 a day', 'x2 a day', 'x3 a day'],
  how_long: ['1', '2', '3', '4', '5', '6', '7', '8', '9', '10'],
};

// The routes as a carer reads them. The short form is what's picked and kept; the plan and printouts spell it out.
const ROUTES = {
  Oral: 'By mouth (oral)',
  'INJ SC': 'Injection under the skin (subcut)',
  'INJ IM': 'Injection into the muscle (IM)',
  'INJ SC OR IM': 'Injection under the skin (subcut) or into the muscle (IM)',
  IV: 'Injection into a vein (IV)',
};
export const routeWords = (how) => ROUTES[how] || how || '';
/** A pick-list's words: the short form Linda asked for, with its plain meaning. */
export const CHOICE_LABELS = { Oral: 'Oral (by mouth)', 'INJ SC': 'INJ SC (subcut)', 'INJ IM': 'INJ IM (muscle)', 'INJ SC OR IM': 'INJ SC OR IM', IV: 'IV (vein)' };

const text = (v, max) => (v == null || typeof v === 'object' ? '' : String(v).trim().slice(0, max));

/** "Y" (a vet prescribed it), "N" (not from a vet) or "" (not said), from Y/N, yes/no or true/false. */
export function vetYN(v) {
  if (v === true) return 'Y';
  if (v === false) return 'N';
  const t = String(v == null ? '' : v).trim().toLowerCase();
  return /^(y|yes|true|vet)\b/.test(t) ? 'Y' : /^(n|no|false)\b/.test(t) ? 'N' : '';
}

// Other ways of writing one of the choices become that choice, so every medicine reads the same way. Only where the
// whole entry means exactly that: "Once a day, with food" or "daily" stays as it was written.
const plain = (v) => v.toLowerCase().replace(/[.,;]+$/, '').replace(/\s+/g, ' ').trim();
const INJ = '(?:inj(?:ection)?\\.? ?)?';
const SC = '(?:sc|s\\/c|sq|sub[- ]?cut|subcutaneous(?:ly)?|under the skin)';
const IM = '(?:im|i\\/m|intramuscular(?:ly)?|into (?:the )?muscle)';
const HOW = [
  ['Oral', /^(?:oral|orally|by mouth|po|p\.o|per os)$/],
  ['INJ SC OR IM', new RegExp(`^${INJ}${SC} ?(?:or|\\/) ?${IM}$`)],
  ['INJ SC', new RegExp(`^${INJ}${SC}(?: inj(?:ection)?)?$`)],
  ['INJ IM', new RegExp(`^${INJ}${IM}(?: inj(?:ection)?)?$`)],
  ['IV', new RegExp(`^${INJ}(?:iv|i\\/v|intravenous(?:ly)?|into (?:the |a )?vein)(?: inj(?:ection)?)?$`)],
];
function sameHow(v) {
  const spelt = Object.keys(ROUTES).find((k) => plain(ROUTES[k]) === plain(v));
  if (spelt) return spelt;
  const hit = HOW.find(([, re]) => re.test(plain(v)));
  return hit ? hit[0] : v;
}
const TIMES = { once: 1, twice: 2, one: 1, two: 2, three: 3, 1: 1, 2: 2, 3: 3 };
function sameOften(v) {
  const t = plain(v);
  if (/^(sid|s\.i\.d)$/.test(t)) return 'x1 a day';
  if (/^(bid|b\.i\.d|bd|b\.d)$/.test(t)) return 'x2 a day';
  if (/^(tid|t\.i\.d|tds|t\.d\.s)$/.test(t)) return 'x3 a day';
  const m = t.match(/^(?:(once|twice)|(one|two|three|[1-3]) ?(?:x|times?)|x ?([1-3])) ?(?:a |per |each |every |\/ ?)?(?:day|daily|pd)$/);
  return m ? `x${TIMES[m[1] || m[2] || m[3]]} a day` : v;
}
function sameDays(v) {
  const m = plain(v).match(/^(?:for )?(?:x ?)?(\d{1,3}) ?(?:x ?)?(?:days?|d)$/);
  return m && Number(m[1]) > 0 ? String(Number(m[1])) : v;
}

// How much to give each time has its own column. Written after the name ("Panadol 1 mL") or before the route ("0.4 mL
// by mouth"), as it was before 27 December 2026, it moves there word for word. A strength ("1.5 mg/mL") stays put.
const AMOUNT = '(?:(?:\\d+(?:\\.\\d+)?(?:\\s*(?:-|to)\\s*\\d+(?:\\.\\d+)?)?|\\d+/\\d+|[½¼¾]|half(?:\\s+an?)?|(?:a\\s+)?quarter(?:\\s+(?:of\\s+)?an?)?|one|two|three)\\s*(?:mls?|mils?|millilitres?|tab(?:let)?s?|cap(?:sule)?s?|drops?|sachets?|puffs?|scoops?))';
const AFTER_NAME = new RegExp(`^(.*?[a-z)\\d].*?)[\\s,]+(${AMOUNT})$`, 'i');
const BEFORE_HOW = new RegExp(`^(${AMOUNT})[\\s,]+(.+)$`, 'i');
function ownQty(m) {
  if (m.qty) return m;
  const n = m.name.match(AFTER_NAME);
  if (n && !/(?:\/|\bper|\bin)$/i.test(n[1])) return { ...m, name: n[1], qty: n[2] };
  const h = m.how.match(BEFORE_HOW);
  return h ? { ...m, qty: h[1], how: h[2] } : m;
}

// Millilitres read the same way on every line: "one mil", "1ml" and "1 mils" are all "1 mL".
const NUMBERS = { one: '1', two: '2', three: '3' };
const sameQty = (v) => v.replace(/^(one|two|three|\d+(?:\.\d+)?)\s*(?:mls?|mils?|millilitres?)$/i, (hit, n) => `${NUMBERS[n.toLowerCase()] || n} mL`);

/** One medicine in the table's shape. */
export function cleanMed(raw) {
  const r = raw && typeof raw === 'object' ? raw : {};
  const m = { ...r, ...ownQty({ name: text(r.name, 120), qty: text(r.qty, 80), how: text(r.how, 300) }) };
  return {
    name: m.name,
    qty: sameQty(m.qty),
    how: sameHow(m.how),
    how_often: sameOften(text(m.how_often, 160)),
    how_long: sameDays(text(m.how_long, 120)),
    vet: vetYN(m.vet),
    clinic: text(m.clinic, 120),
  };
}

// Wording the AI likes to add to a medicine, whatever it's told: "as dispensed by the clinic", "finish the whole
// course". In a new plan it comes off unless the person really said it. The name has its own rules, below.
const ADDED = [
  /,?\s*(?:\bin\s+)?(?:\bthe\s+)?\b(?:dispensed\s+)?(?:amount|dose)\s+(?:that\s+)?(?:the|your)\s+(?:clinic|vet)\s+(?:dispensed|gave\s+you|gave|supplied)\b/gi,
  /,?\s*\bas\s+(?:dispensed|directed|prescribed)(?:\s+by\s+(?:the|your)\s+(?:clinic|vet))?\b/gi,
  /[.,;]?\s*\b(?:finish(?:ing)?|complet(?:e|ing))\s+(?:the\s+)?(?:whole\s+|full\s+|entire\s+)?course\b[^.]*\.?/gi,
];
const firstWord = (name) => (String(name).toLowerCase().match(/[a-z][a-z-]{3,}/) || [''])[0];

// Which product it is. "The cat Metacam" has to stay "Metacam (cat)": the cat and dog strengths differ.
const PRODUCT = /^(?:cat|feline|dog|canine|horse|equine|child|children|infant|baby|kid|adult|paediatric|pediatric|strength|liquid|suspension|syrup|tablet|capsule|paste|powder|drop|ointment|cream|gel|spray|injection)$/;
// What it's for, which the table doesn't say.
const PURPOSE = /\b(?:for|after|against|pain|relief|painkiller|antibiotics?|anti-?\s?inflammator(?:y|ies)|infections?|sedati(?:on|ve)|worm(?:s|er|ing)?|mange|treat(?:s|ment)?|prevents?)\b/i;
const ATTACK = /\b(?:cat|dog)\s+(?:flu|attack|bite|scratch)\w*/gi;
/** The name the person used, without the AI's extras: its other name ("Panadol (paracetamol)") or what it's for. */
function nameAsSaid(name, words) {
  const one = (w) => w.replace(/s$/, '');
  const tokens = (words.match(/[a-z0-9]+/g) || []).map(one);
  const parts = (v) => (v.toLowerCase().match(/[a-z]{3,}/g) || []).map(one);
  const wasSaid = (v) => parts(v).length > 0 && parts(v).every((w) => tokens.includes(w));
  // Words said right beside the medicine. If its name isn't in the words (misheard, say), any of them count.
  const at = tokens.flatMap((w, i) => (w === one(firstWord(name)) ? [i] : []));
  const beside = at.length ? at.flatMap((i) => tokens.slice(Math.max(0, i - 4), i + 5)) : tokens;
  const product = (v) => parts(v.replace(ATTACK, ' ')).some((w) => PRODUCT.test(w) && beside.includes(w));
  const known = parts(name.replace(/\([^()]*\)/g, ' ')).some((w) => tokens.includes(w));
  let out = name.replace(/\s*\(([^()\d]*)\)/g, (hit, inner) => {
    if (words.includes(`(${inner.toLowerCase()})`) || product(inner)) return hit;
    return wasSaid(inner) && !(known && PURPOSE.test(inner)) ? hit : '';
  });
  // "Metacam" said, "Meloxicam (Metacam)" written: back to the name that was used.
  const swapped = known ? null : out.match(/^[^()\d]*\(([^()\d]+)\)(.*)$/);
  if (swapped && wasSaid(swapped[1]) && !PURPOSE.test(swapped[1])) out = swapped[1].charAt(0).toUpperCase() + swapped[1].slice(1) + swapped[2];
  out = out.replace(/\s+for\s+[^()\d]+$/i, (hit) => (wasSaid(hit) || product(hit) ? hit : ''));
  return out.replace(/\s+/g, ' ').trim();
}
/** A medicine from the AI, back to what was said. `said` is the person's own words. */
export function asSaid(med, said = '') {
  const words = String(said).toLowerCase().replace(/\s+/g, ' ');
  const strip = (v) => ADDED.reduce((t, re) => t.replace(re, (hit) => (words.includes(plain(hit).replace(/^[^a-z0-9]+/, '')) ? hit : '')), v || '').replace(/^[\s,;.]+|[\s,;]+$/g, '');
  return cleanMed({ ...med, name: nameAsSaid(med.name, words) || med.name, qty: strip(med.qty), how: strip(med.how), how_often: strip(med.how_often), how_long: strip(med.how_long) });
}

/**
 * A plan's medicines. Plans from before 27 December 2026 had one vet clinic for the whole plan and a tip for each
 * medicine. The clinic goes to the medicine it names ("TVS Warragul - Previcox"), or to every medicine not marked N;
 * `clinic` is what's left when there are no medicines yet. `tips` are the old tips, for the caller to keep elsewhere.
 */
export function planMeds(sheet) {
  const list = (Array.isArray(sheet && sheet.medications) ? sheet.medications : []).filter((m) => m && text(m.name, 120)).slice(0, 20);
  const meds = list.map(cleanMed);
  const clinic = text(sheet && sheet.vet_clinic, 120);
  if (clinic && !meds.some((m) => m.clinic)) {
    const named = meds.filter((m) => firstWord(m.name) && clinic.toLowerCase().includes(firstWord(m.name)));
    for (const m of named.length ? named : meds.filter((x) => x.vet !== 'N')) m.clinic = clinic;
  }
  return { meds, clinic: meds.length ? '' : clinic, tips: list.filter((m) => text(m.tip, 300)).map((m) => `${text(m.name, 120)}: ${text(m.tip, 300)}`) };
}

/** How much, the route, how often and how many days as words, for text messages and prescriptions: ["1 mL", "By mouth
 * (oral)", "x1 a day", "for 5 days"]. `short` keeps the route's short form, for vets. */
export function medWords(m, { short = false } = {}) {
  const days = /^\d+$/.test(m.how_long || '') ? `for ${m.how_long} ${m.how_long === '1' ? 'day' : 'days'}` : m.how_long;
  return [m.qty, short ? m.how : routeWords(m.how), m.how_often, days].filter(Boolean).map((x) => String(x).replace(/\.$/, ''));
}
/** One medicine on one line, the same way every time: "Previcox: 1 tablet, By mouth (oral), x1 a day, for 5 days (vet: Y, TVS Warragul)". */
export function medLine(m) {
  const from = [m.vet && `vet: ${m.vet}`, m.clinic].filter(Boolean).join(', ');
  const what = medWords(m).join(', ');
  return `${m.name}${what ? `: ${what}` : ''}${from ? ` (${from})` : ''}`;
}

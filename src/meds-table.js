// The Medications table (Linda, December 2026): what someone typed or picked, shown back exactly as it is, in the same
// columns in the editor, on the plan and on printouts. No tips, no "as dispensed" wording, nothing reworded.

/** The table's columns, in order: [key, heading]. */
export const MED_COLS = [
  ['name', 'Medication (mg, g etc)'],
  ['how', 'How'],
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

/** One medicine in the table's shape. */
export function cleanMed(raw) {
  const m = raw && typeof raw === 'object' ? raw : {};
  return {
    name: text(m.name, 120),
    how: sameHow(text(m.how, 300)),
    how_often: sameOften(text(m.how_often, 160)),
    how_long: sameDays(text(m.how_long, 120)),
    vet: vetYN(m.vet),
    clinic: text(m.clinic, 120),
  };
}

// Wording the AI likes to add to a medicine, whatever it's told: what it's for in brackets, "as dispensed by the
// clinic", "finish the whole course". In a new plan it comes off unless the person really said it.
const ADDED = [
  /,?\s*(?:\bin\s+)?(?:\bthe\s+)?\b(?:dispensed\s+)?(?:amount|dose)\s+(?:that\s+)?(?:the|your)\s+(?:clinic|vet)\s+(?:dispensed|gave\s+you|gave|supplied)\b/gi,
  /,?\s*\bas\s+(?:dispensed|directed|prescribed)(?:\s+by\s+(?:the|your)\s+(?:clinic|vet))?\b/gi,
  /[.,;]?\s*\b(?:finish(?:ing)?|complet(?:e|ing))\s+(?:the\s+)?(?:whole\s+|full\s+|entire\s+)?course\b[^.]*\.?/gi,
];
/** A medicine from the AI, back to what was said. `said` is the person's own words. */
export function asSaid(med, said = '') {
  const words = String(said).toLowerCase().replace(/\s+/g, ' ');
  const strip = (v) => ADDED.reduce((t, re) => t.replace(re, (hit) => (words.includes(plain(hit).replace(/^[^a-z0-9]+/, '')) ? hit : '')), v || '').replace(/^[\s,;.]+|[\s,;]+$/g, '');
  const name = med.name.replace(/\s*\(([^()\d]*)\)\s*$/, (hit, inner) => (words.includes(`(${inner.toLowerCase()})`) ? hit : '')).trim();
  return cleanMed({ ...med, name: name || med.name, how: strip(med.how), how_often: strip(med.how_often), how_long: strip(med.how_long) });
}

const firstWord = (name) => (String(name).toLowerCase().match(/[a-z][a-z-]{3,}/) || [''])[0];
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

/** How, how often and how many days as words, for text messages and prescriptions: ["Oral", "x1 a day", "for 5 days"]. */
export function medWords(m) {
  const days = /^\d+$/.test(m.how_long || '') ? `for ${m.how_long} ${m.how_long === '1' ? 'day' : 'days'}` : m.how_long;
  return [m.how, m.how_often, days].filter(Boolean).map((x) => String(x).replace(/\.$/, ''));
}
/** One medicine on one line, the same way every time: "Previcox: Oral, x1 a day, for 5 days (vet: Y, TVS Warragul)". */
export function medLine(m) {
  const from = [m.vet && `vet: ${m.vet}`, m.clinic].filter(Boolean).join(', ');
  const what = medWords(m).join(', ');
  return `${m.name}${what ? `: ${what}` : ''}${from ? ` (${from})` : ''}`;
}

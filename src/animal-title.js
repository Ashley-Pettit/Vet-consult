// A wildlife plan's title, built from five prompts (Linda, December 2026) so every plan captures the same details:
// "Care plan - Koala - Adult - Male - Bruce - 7 kg". Only what's filled in shows. Kept with the plan as `about`.

/** The prompts, in the order they read in the title: [key, label, example, longest]. */
export const ABOUT_FIELDS = [
  ['species', 'Species', 'e.g. Koala', 60],
  ['age', 'Age', 'e.g. Adult, or 8 months', 40],
  ['sex', 'Sex', '', 12],
  ['name', 'Name', 'e.g. Bruce', 40],
  ['weight', 'Weight', 'e.g. 7 kg', 24],
];
export const SEXES = ['Male', 'Female', 'Unknown'];

const text = (v, max) => (v == null || typeof v === 'object' ? '' : String(v).replace(/\s+/g, ' ').trim().slice(0, max));
const sexWord = (v) => (/^f(emale)?\b/i.test(v) ? 'Female' : /^m(ale)?\b/i.test(v) ? 'Male' : /^(u|unknown|unsure|not known)$/i.test(v) ? 'Unknown' : '');

/** The details, tidied; null when none are filled in. */
export function cleanAbout(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const a = Object.fromEntries(ABOUT_FIELDS.map(([k, , , max]) => [k, text(raw[k], max)]));
  a.sex = sexWord(a.sex);
  return Object.values(a).some(Boolean) ? a : null;
}

/** The details as the title reads, without "Care plan -". */
export const titleFrom = (a) => [a.species, a.age, a.sex === 'Unknown' ? 'Sex unknown' : a.sex, a.name, a.weight].filter(Boolean).join(' - ');

/** "Koala (Phascolarctos cinereus)" -> "Koala". */
export const plainSpecies = (s) => String(s || '').replace(/\s*\([A-Z][a-z]+ [a-z]+[^)]*\)\s*$/, '').trim();

/** The words that say what animal this is. Its own name stays out: a koala called Joey or Possum is still a koala. */
export const animalWords = (c) => (c && c.about ? [c.about.species, c.about.age, c.about.sex, c.about.weight].filter(Boolean).join(' ') : String((c && c.animal) || ''));

/** Text about this animal with its own name taken out, for the same reason ("Joey is an adult koala"). */
export function withoutName(c, words) {
  const name = c && c.about && c.about.name;
  return name ? String(words || '').replace(new RegExp(`(^|[^\\p{L}])${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?![\\p{L}])`, 'giu'), '$1') : String(words || '');
}

const STAGE = /\b(?:(?:unfurred|furred|velvet|pouch|back|weaning|weaned|young|sub-?|downy|feathering)[ -]?)*(?:joey|pinkie|puggle|pup|nestling|fledgling|chick|duckling|hatchling|juvenile|adult|young at foot)\b/i;
const AGE = /\b(?:about |around )?\d+(?:\.\d+)?\s*(?:days?|weeks?|months?|years?)(?:\s+old)?\b/i;
const WEIGHT = /\b(?:about |around )?\d+(?:\.\d+)?\s*(?:kg|g|kilos?|grams?)\b/i;
const first = (re, s) => { const m = s.match(re); return m ? m[0].charAt(0).toUpperCase() + m[0].slice(1) : ''; };
/** What the prompts start with: the plan's own details, or whatever its present title already says. */
export function aboutFor(c) {
  const blank = Object.fromEntries(ABOUT_FIELDS.map(([k]) => [k, '']));
  if (c.about) return { ...blank, ...c.about };
  const title = String(c.animal || '').trim();
  // Ready-made plans are titled "Species - Age".
  const parts = title.split(/\s+-\s+/);
  if (parts.length > 1) return { ...blank, species: parts[0], age: parts.slice(1).join(' - ') };
  return {
    ...blank,
    species: plainSpecies(c.species) || title,
    age: first(AGE, title) || first(STAGE, title),
    sex: /\bfemale\b/i.test(title) ? 'Female' : /\bmale\b/i.test(title) ? 'Male' : '',
    weight: first(WEIGHT, title),
  };
}

/** The labels still blank, for the reminder on the plan. */
export const aboutMissing = (c) => { const a = aboutFor(c); return ABOUT_FIELDS.filter(([k]) => !a[k]).map(([, label]) => label); };

/** The plan with these details in its title. Filling none in leaves the title as it was. */
export function withAbout(c, raw) {
  const about = cleanAbout(raw);
  if (!about) return c;
  // A different species typed in goes on the plan too (records and prescriptions read it from there).
  const species = about.species && about.species !== aboutFor(c).species ? about.species : c.species;
  return { ...c, about, animal: titleFrom(about), species };
}

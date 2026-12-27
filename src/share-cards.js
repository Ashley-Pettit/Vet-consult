// What a shared link looks like before it's opened. Messages, WhatsApp, Teams and email build a preview from the page's
// tags without running any scripts, so each kind of link goes through its own tiny page (made by scripts/build.mjs),
// which has its own title, words and picture and then opens the app. The page's name says the kind of animal and what
// it is ("koala-care-plan"). Which plan it is stays after the #, which isn't sent anywhere when the link is opened.

// The animal groups the app knows (src/species-ranges.js), as you'd say one of them.
const ANIMALS = {
  macropod: 'Kangaroo or wallaby',
  ringtail: 'Ringtail possum',
  brushtail: 'Brushtail possum',
  glider: 'Glider',
  wombat: 'Wombat',
  koala: 'Koala',
  echidna: 'Echidna',
  flyingfox: 'Flying-fox',
  bird: 'Bird',
  raptor: 'Bird of prey',
  waterbird: 'Waterbird',
  bluetongue: 'Lizard',
  dragon: 'Dragon lizard',
  python: 'Python',
  turtle: 'Turtle',
  microbat: 'Microbat',
  platypus: 'Platypus',
  bandicoot: 'Bandicoot',
  dasyurid: 'Small marsupial',
  magpie: 'Magpie',
  lorikeet: 'Lorikeet',
  pigeon: 'Pigeon or dove',
  'frogmouth-owl': 'Frogmouth or owl',
  kookaburra: 'Kookaburra',
  seabird: 'Seabird',
  penguin: 'Little penguin',
  'sea-turtle': 'Sea turtle',
  frog: 'Frog',
  goanna: 'Goanna',
  'venomous-snake': 'Snake',
};
const slug = (t) => t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');

// Documents: [page, title, words, picture].
const DOCS = {
  mop: ['found-animal-plan', 'What to do for the animal you found', 'First-aid steps from a wildlife carer, until it reaches a vet or shelter.', 'found'],
  tovet: ['summary-for-the-vet', 'Summary for the vet', 'From a wildlife carer: what’s been happening with this animal, and their questions.', 'vet'],
  cage: ['intake-chart', 'Intake chart', 'Read this animal’s chart and add to it. No sign-in needed.', 'chart'],
  intake: ['intake-record', 'Intake record', 'Where, when and how an animal came into care. No sign-in needed.', 'record'],
  log: ['care-log', 'Daily care log', 'Weight, feeds, medicines and notes for an animal in care. No sign-in needed.', 'record'],
  funding: ['funding-submission', 'Funding submission (draft)', 'A draft for you to read, from Bunurong Wildlife Care.', 'record'],
  media: ['media-statement', 'Media statement (draft for review)', 'Not public until it has been checked and approved.', 'record'],
  witness: ['witness-statement', 'Expert witness statement (draft)', 'A draft for you to check before it’s signed.', 'record'],
  opinion: ['expert-opinion', 'Expert opinion (draft)', 'A draft for you to check before it goes out.', 'record'],
};
const plan = (animal) => ({
  page: slug(`${animal} care plan`),
  title: animal ? `${animal} care plan` : 'Care plan',
  words: 'Shared with you: medications, feeding and what to do each day. No sign-in needed.',
  picture: 'plan',
});
const review = (animal) => ({
  page: slug(`${animal} care plan for vet review`),
  title: `Vet review: ${animal ? `${animal.toLowerCase()} care plan` : 'care plan'}`,
  words: 'A wildlife carer would like your advice. Read the plan, change what’s needed and send it back.',
  picture: 'review',
});
const animals = ['', ...new Set(Object.values(ANIMALS))];

/** Every page to make: { page, title, words, picture }. */
export const SHARE_CARDS = [
  ...animals.map(plan),
  ...animals.map(review),
  ...Object.values(DOCS).map(([page, title, words, picture]) => ({ page, title, words, picture })),
];

/** The page a link to this goes through, ready to add to the app's address ("koala-care-plan/"), or '' for none. */
export function sharePage({ type, sheet, kind } = {}, { forReview = false } = {}) {
  if (type === 'care' && sheet) return `${(forReview ? review : plan)(ANIMALS[sheet.species_group] || '').page}/`;
  return type === 'doc' && DOCS[kind] ? `${DOCS[kind][0]}/` : '';
}

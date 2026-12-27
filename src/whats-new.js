// Settings > Updates: what changed, newest first, in plain words for carers. Each line can name a place (`go`), which
// gets a Go to button that opens that screen and points at the change (GO_TO in app.js).
// The newest update has no `version`: the screen shows the version they're on. When you add the next one, put the last
// one's commit in first (git rev-parse --short=7).
export const UPDATES = [
  {
    when: '27 December 2026',
    items: [
      { what: 'Common medicines in one tap', how: 'Tap + Paracetamol to add it, then the strength and the dose from your vet. Add your own under Settings, Standard, Drugs and products you use.', go: 'meds' },
      { what: 'Same medicine twice', how: 'A plan with, say, Panadol and paracetamol on it now warns you, so nobody gives a double dose.', go: 'twice' },
    ],
  },
  {
    when: '27 December 2026',
    version: '2fe38bc',
    items: [
      { what: 'Quick check before a care plan', how: 'Create care plan now opens a short form, filled in from what you said. Answer what’s left, then the full plan is written.', go: 'check' },
      { what: 'Quantity and route on every medicine', how: 'How much to give each time has its own column, and the route is in plain words, such as “Injection under the skin (subcut)”.', go: 'qty' },
      { what: 'The animal’s name in shared links', how: 'The link ends with its name, so you can tell one plan’s link from another’s.', go: 'share' },
    ],
  },
  {
    when: '27 December 2026',
    version: 'df2ca85',
    items: [
      { what: 'Ready-made examples on the front page', how: 'Finished care plans to open and look through, under Create care plan.', go: 'examples' },
      { what: 'This list of updates', how: 'Tap Go to and you’ll be taken to the change.' },
    ],
  },
  {
    when: '27 December 2026',
    version: '984c6ad',
    items: [
      { what: 'Vet created or Carer created', how: 'Every new plan says who made it, on the plan and in Plans.', go: 'made' },
      { what: 'Autosave', how: 'The last thing you made is always at the top of Recent, even if you didn’t save it.', go: 'recent' },
      { what: 'Care plans and SOAP notes look different in Plans', how: 'Each has its own colour and label, so you can tell them apart.', go: 'saved' },
      { what: 'Nicer shared links', how: 'A shared link shows a picture, the animal and what it is.', go: 'share' },
      { what: 'What are SOAP notes?', how: 'Tap the ! on the SOAP notes button.', go: 'soap' },
      { what: 'Vet only area', how: 'Writing a prescription has its own marked area on a plan.', go: 'vet' },
      { what: 'Back works like a website', how: 'It goes to the last screen, then the front page. Leaving Edit plan keeps what you typed.' },
      { what: 'Privacy policy', how: 'Corrected so it matches what the app does now.', go: 'privacy' },
    ],
  },
  {
    when: '27 December 2026',
    version: 'd0610a6',
    items: [
      { what: 'New medications table', how: 'Pick lists for How, How often and How many days, and a vet clinic for each medicine.', go: 'meds' },
      { what: 'Animal details make the title', how: 'Species, age, sex, name and weight. Only what you fill in shows.', go: 'title' },
      { what: 'Simpler daily tick sheet', how: 'No vet help box, emergency number or initials. It’s the last page of the Word printout.', go: 'tick' },
      { what: 'One source on each plan', how: 'The Code of Practice for the state you picked.', go: 'source' },
    ],
  },
  {
    when: '15 December 2026',
    version: '9bfe3c1',
    items: [{ what: 'Dates on everything', how: 'When it was created, edited and shared, under the title and in Plans.', go: 'dates' }],
  },
  {
    when: '11 December 2026',
    version: 'de9a90b',
    items: [{ what: 'Department records', how: 'One row per animal with the Department’s codes, in and out of Excel.', go: 'records' }],
  },
  {
    when: '10 December 2026',
    version: '0e2e20a',
    items: [{ what: 'Progress calendar', how: 'Pick a day on a care plan and write a note.', go: 'progress' }],
  },
];

// The front page's ready-made examples: six of the plans in Plans > Ready-made. The whole library is large, so only these
// names come with the app and the plan itself loads when one is opened.
export const HOME_EXAMPLES = [
  { id: 'lib-ringtail-furred', name: 'Ringtail possum', about: 'Furred joey, 120 g' },
  { id: 'lib-koala-adult', name: 'Koala', about: 'Adult, 7 kg' },
  { id: 'lib-wombat-furred', name: 'Wombat', about: 'Furred joey, 2.5 kg' },
  { id: 'lib-roo-furred', name: 'Eastern grey kangaroo', about: 'Pouch joey, 3 kg' },
  { id: 'lib-duck-duckling', name: 'Pacific black duck', about: 'Duckling, 40 g' },
  { id: 'lib-magpie-fledgling', name: 'Magpie', about: 'Fledgling, 250 g' },
];

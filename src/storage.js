// Storage that never throws (private mode, blocked storage, sandboxed frames).
const safe = (getter) => {
  try {
    return getter();
  } catch {
    return null;
  }
};

const local = () => safe(() => window.localStorage);
const session = () => safe(() => window.sessionStorage);

function read(store, key, fallback) {
  const s = store();
  if (!s) return fallback;
  const raw = safe(() => s.getItem(key));
  if (raw === null || raw === undefined) return fallback;
  try {
    return JSON.parse(raw);
  } catch {
    return fallback;
  }
}
function write(store, key, value) {
  const s = store();
  if (!s) return false;
  return safe(() => {
    if (value === undefined || value === null) s.removeItem(key);
    else s.setItem(key, JSON.stringify(value));
    return true;
  }) === true;
}

const SETTINGS = 'css.settings';
const DRAFT = 'css.draft';
const LAST = 'css.last';
const RECENT = 'css.recent';
const RECENT_MAX = 12;
const SESSION_KEY = 'css.key';

const USAGE = 'css.usage';
const LIBRARY = 'css.library';
const SAVED = 'css.saved';
const SAVED_MAX = 60;
const monthKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

const createdAt = ({ type, data } = {}) => ((type === 'care' ? data.sheet : type === 'doc' ? data.d : type === 'notes' ? data[0] : data) || {}).stamps?.created || 0;

// The same thing made: created at the same moment. Without that it goes by title, as does another try from the same words.
// Two animals can share a title ("Koala - Adult - Male"), so the title alone doesn't make them the same.
function sameThing(a, b) {
  if (a.type !== b.type) return false;
  const [x, y] = [createdAt(a), createdAt(b)];
  if (x && x === y) return true;
  return Boolean(a.title && a.title === b.title) && (!x || !y || a.text === b.text);
}
const withoutPhotos = (x) => {
  const { sheet, d } = x.data;
  if (sheet && sheet.photos) {
    const { photos, ...rest } = sheet;
    return { ...x, data: { ...x.data, sheet: rest } };
  }
  return d && d.cage && d.cage.photo ? { ...x, data: { ...x.data, d: { ...d, cage: { ...d.cage, photo: null } } } } : x;
};
// What someone chose to save comes first: short of space, Recent gives up its photos, then its oldest things.
function writeSaved(list) {
  if (write(local, SAVED, list)) return true;
  const before = store.loadRecent();
  if (!before.length) return false;
  for (let recent = before.map(withoutPhotos); ; recent = recent.slice(0, -1)) {
    write(local, RECENT, recent.length ? recent : null);
    if (write(local, SAVED, list)) return true;
    if (!recent.length) break;
  }
  write(local, RECENT, before);
  return false;
}

export const store = {
  /** This device's AI use: { month: 'YYYY-MM', models: { id: {requests, input, output} }, last: {...previous month} }. */
  loadUsage(now = new Date()) {
    const u = read(local, USAGE, null);
    const month = monthKey(now);
    if (!u || typeof u !== 'object' || !u.models) return { month, models: {}, last: null };
    if (u.month !== month) return { month, models: {}, last: { month: u.month, models: u.models } };
    return u;
  },
  addUsage({ model, requests = 1, input = 0, output = 0 } = {}, now = new Date()) {
    if (!model) return null;
    const u = this.loadUsage(now);
    const m = u.models[model] || { requests: 0, input: 0, output: 0 };
    u.models[model] = { requests: m.requests + requests, input: m.input + input, output: m.output + output };
    write(local, USAGE, u);
    return u;
  },
  clearUsage() {
    write(local, USAGE, null);
  },

  // RSPCA handouts, unlocked with a code and remembered on this device (not a security measure).
  rspcaUnlocked() {
    return read(local, 'css.rspca', false) === true;
  },
  unlockRspca() {
    write(local, 'css.rspca', true);
  },

  /** Thumbs up and down, counted on this device by kind of document. */
  addFeedback(vote, kind) {
    const f = read(local, 'css.feedback', {}) || {};
    const k = `${kind || 'other'}.${vote === 'up' ? 'up' : 'down'}`;
    f[k] = (f[k] || 0) + 1;
    write(local, 'css.feedback', f);
  },

  loadSettings() {
    const s = read(local, SETTINGS, {}) || {};
    const sessionKey = read(session, SESSION_KEY, '');
    return {
      clinician: typeof s.clinician === 'string' ? s.clinician : '',
      careLogTemplate: typeof s.careLogTemplate === 'string' ? s.careLogTemplate : '',
      vetReg: typeof s.vetReg === 'string' ? s.vetReg : '',
      drugs: typeof s.drugs === 'string' ? s.drugs : '',
      photosOn: s.photosOn !== false,
      libraryAdmin: s.libraryAdmin === true,
      vetExtras: s.vetExtras === true,
      template: ['bunurong', 'plain', 'rspca'].includes(s.template) ? s.template : 'bunurong',
      model: typeof s.model === 'string' ? s.model : '',
      noteType: typeof s.noteType === 'string' ? s.noteType : 'consult',
      mode: ['vet', 'carer', 'cage', 'intake', 'log', 'tovet', 'mop', 'funding', 'polish', 'media', 'witness', 'opinion'].includes(s.mode) ? s.mode : 'carer',
      advMode: ['witness', 'opinion'].includes(s.advMode) ? s.advMode : 'media',
      role: s.role === 'vet' ? 'vet' : 'carer',
      region: s.region === 'qld' ? 'qld' : 'vic',
      rememberKey: Boolean(s.rememberKey),
      apiKey: (s.rememberKey && typeof s.apiKey === 'string' ? s.apiKey : sessionKey) || '',
    };
  },
  saveSettings(s) {
    write(local, SETTINGS, {
      clinician: s.clinician || '',
      careLogTemplate: s.careLogTemplate || '',
      vetReg: String(s.vetReg || '').slice(0, 40),
      drugs: String(s.drugs || '').slice(0, 3000),
      photosOn: s.photosOn !== false,
      libraryAdmin: s.libraryAdmin === true,
      vetExtras: s.vetExtras === true,
      template: s.template || 'bunurong',
      model: s.model || '',
      noteType: s.noteType || 'consult',
      mode: ['vet', 'carer', 'intake', 'log', 'tovet', 'mop', 'funding', 'polish', 'media', 'witness', 'opinion'].includes(s.mode) ? s.mode : 'carer',
      advMode: ['witness', 'opinion'].includes(s.advMode) ? s.advMode : 'media',
      role: s.role === 'vet' ? 'vet' : 'carer',
      region: s.region === 'qld' ? 'qld' : 'vic',
      rememberKey: Boolean(s.rememberKey),
      apiKey: s.rememberKey ? s.apiKey || '' : '',
    });
    write(session, SESSION_KEY, s.rememberKey ? null : s.apiKey || null);
  },
  /** What's on screen in this tab (a plan, notes or document, with any hand edits), so a refresh puts it back. Tab only. */
  loadOpen() {
    const v = read(session, 'css.open', null);
    return v && typeof v === 'object' && v.view ? v : null;
  },
  saveOpen(v) {
    write(session, 'css.open', v || null);
  },
  // Kept on the device (not just the tab), so answering a call or closing the app loses nothing.
  loadDraft() {
    return read(local, DRAFT, '') || read(session, DRAFT, '') || '';
  },
  saveDraft(text) {
    write(local, DRAFT, text ? text : null);
  },
  /** The last thing Wildlife Welfare Companion made, so it can be reopened after the app is closed. */
  loadLast() {
    const v = read(local, LAST, null);
    return v && typeof v === 'object' && v.type && v.data ? v : null;
  },
  /** Autosave: what was just made goes to the top of Recent. Short of space, older things give way, first their photos
   * and then the oldest of them. True once it's kept, "no-photos" if only its words fit, false if there's no room for it
   * at all, null if the browser lets the app keep nothing (private or embedded pages). */
  saveLast(v) {
    if (!local()) return null;
    const older = this.loadRecent().filter((x) => !sameThing(v, x)).slice(0, RECENT_MAX - 1);
    write(local, LAST, null); // the newest used to be kept twice, which filled phones up
    if (write(local, RECENT, [v, ...older])) return true;
    for (let list = older.map(withoutPhotos); ; list = list.slice(0, -1)) {
      if (write(local, RECENT, [v, ...list])) return true;
      if (!list.length) break;
    }
    return write(local, RECENT, [withoutPhotos(v)]) ? 'no-photos' : false;
  },
  /** Whether this is in Recent. */
  inRecent(v) {
    const made = createdAt(v);
    return Boolean(made) && this.loadRecent().some((x) => x.type === v.type && createdAt(x) === made);
  },
  /** The saved copy of a plan in Recent, or undefined. */
  savedCopy(v) {
    const made = v && v.type === 'care' ? createdAt(v) : 0;
    return made ? this.loadSaved().find((p) => p.sheet && createdAt({ type: 'care', data: p }) === made) : undefined;
  },
  loadRecent() {
    const v = read(local, RECENT, []);
    const list = Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && x.type && x.data) : [];
    // Saved before Recent existed: the last thing made still shows.
    const last = this.loadLast();
    return list.length || !last ? list : [last];
  },
  /** Puts Recent back after "Clear recent". */
  putRecent(list) {
    return write(local, RECENT, list);
  },
  clearRecent() {
    write(local, RECENT, null);
    write(local, LAST, null);
  },
  /** A library admin's edited ready-made plans on this device: { planId: plan }. */
  loadLibraryEdits() {
    const v = read(local, LIBRARY, {});
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  },
  saveLibraryEdit(id, plan) {
    return write(local, LIBRARY, { ...this.loadLibraryEdits(), [id]: plan });
  },
  clearLibraryEdit(id) {
    const all = this.loadLibraryEdits();
    delete all[id];
    write(local, LIBRARY, all);
  },
  /** Favourite plans the person saved, newest first: [{ id, name, sheet, savedAt }], or { doc: { kind, d } } for a
   * shared document such as a MOP plan; shared: true when it came from someone else's link. Kept until they remove them. */
  /** The carer's or shelter's details for prescriptions: entered once, sent to the vet with "Ask a vet". */
  loadShelter() {
    const v = read(local, 'css.shelter', null) || {};
    return { name: String(v.name || ''), address: String(v.address || ''), phone: String(v.phone || '') };
  },
  saveShelter(v) {
    write(local, 'css.shelter', { name: String(v.name || '').slice(0, 120), address: String(v.address || '').slice(0, 200), phone: String(v.phone || '').slice(0, 40) });
  },
  /** Department records (one per animal in care), kept on this device. */
  loadRecords() {
    const list = read(local, 'css.records', []);
    return Array.isArray(list) ? list.filter((r) => r && typeof r === 'object') : [];
  },
  saveRecords(list) {
    return write(local, 'css.records', list);
  },
  loadSaved() {
    const v = read(local, SAVED, []);
    return Array.isArray(v) ? v.filter((x) => x && typeof x === 'object' && x.id && (x.sheet || (x.doc && x.doc.d))) : [];
  },
  /** Add or update a saved plan. False if the phone is out of space. */
  savePlan(entry) {
    return writeSaved([entry, ...this.loadSaved().filter((x) => x.id !== entry.id)].slice(0, SAVED_MAX));
  },
  updateSaved(id, changes) {
    return writeSaved(this.loadSaved().map((x) => (x.id === id ? { ...x, ...changes } : x)));
  },
  removeSaved(id) {
    write(local, SAVED, this.loadSaved().filter((x) => x.id !== id));
  },
  clearAll() {
    write(local, SAVED, null);
    write(local, SETTINGS, null);
    write(session, SESSION_KEY, null);
    write(session, DRAFT, null);
    write(local, DRAFT, null);
    write(local, LAST, null);
    write(local, RECENT, null);
    write(local, 'css.shelter', null);
  },
};

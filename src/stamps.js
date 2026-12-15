// When something was made, last edited and last shared. Kept inside the plan, note or document itself as
// `stamps: { created, edited, shared }` (milliseconds), so it stays with it when it's saved, reopened or shared.
// Never sent to the AI (the prompts leave it out), and never guessed: things made before December 2026 have none.
const KEYS = ['created', 'edited', 'shared'];
const LABEL = { created: 'Created', edited: 'Edited', shared: 'Shared' };

/** Only the times that make sense, or null when there are none. */
export function cleanStamps(raw) {
  const out = {};
  for (const k of KEYS) {
    const n = Number(raw && typeof raw === 'object' ? raw[k] : 0);
    if (Number.isFinite(n) && n > 1e12 && n < 1e14) out[k] = Math.round(n);
  }
  return Object.keys(out).length ? out : null;
}
/** { stamps } to spread into a cleaned-up plan, or nothing. */
export const keepStamps = (raw) => {
  const s = cleanStamps(raw && raw.stamps);
  return s ? { stamps: s } : {};
};

/** Just made. */
export const stampNew = (x, at = Date.now()) => ({ ...x, stamps: { created: at } });
/** Just changed: keeps when it was made and shared, taken from the version before the change. */
export const stampEdited = (x, before = x, at = Date.now()) => ({ ...x, stamps: { ...(before && before.stamps), edited: at } });
/** Just shared. */
export const stampShared = (x, at = Date.now()) => ({ ...x, stamps: { ...x.stamps, shared: at } });

/** For JSON.stringify: leaves the times out of what the AI reads. */
export const dropStamps = (k, v) => (k === 'stamps' ? undefined : v);

/** "15 Dec 2026, 1:25 pm" */
export const dateTime = (at) =>
  new Date(at).toLocaleString('en-AU', { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit', hour12: true }).replace(/[  ]/g, ' ').replace(/\bSept\b/, 'Sep');

/** [['Created', '15 Dec 2026, 1:25 pm'], ['Edited', ...], ['Shared', ...]]. An edit in the same minute it was made isn't worth a line. */
export function stampRows(stamps, { created = 'Created' } = {}) {
  const s = cleanStamps(stamps);
  if (!s) return [];
  return KEYS.filter((k) => s[k] && !(k === 'edited' && s.created && dateTime(s.created) === dateTime(s.edited))).map((k) => [k === 'created' ? created : LABEL[k], dateTime(s[k])]);
}
/** "Created 15 Dec 2026, 1:25 pm · Edited 15 Dec 2026, 2:10 pm" */
export const stampText = (stamps, opts) => stampRows(stamps, opts).map(([k, v]) => `${k} ${v}`).join(' · ');
/** The same for a narrow list: lines break between the times, never inside one. */
export const unbroken = (text) => text.split(' · ').map((x) => x.replace(/ /g, '\u00a0')).join(' · ');
/** The date lines at the top of a Word or PDF: when it was made, edited and shared, or printed if it isn't being shared. */
export function stampMeta(model, date, plain) {
  const { shared, ...own } = cleanStamps(model.stamps) || {};
  const rows = stampRows(model.sharing ? { ...own, shared } : own);
  if (!rows.length) return [['Date', plain]];
  return model.sharing ? rows : [...rows, ['Printed', dateTime(date)]];
}

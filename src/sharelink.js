// Share a plan as a link, with no database: the plan itself is packed (compressed) into the link's #fragment.
// The part after # never leaves the phone when the link is opened, so the plan isn't sent to any server.
// Links go through a small page for what they are ("koala-care-plan/"), so they preview well: see share-cards.js.
import { sharePage } from './share-cards.js';

export const SITE_URL = 'https://companion.bunurongwildlifecare.au/care/';

const toB64url = (bytes) => {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const fromB64url = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  return Uint8Array.from(s, (c) => c.charCodeAt(0));
};
async function pipe(bytes, stream) {
  const out = new Response(new Blob([bytes]).stream().pipeThrough(stream));
  return new Uint8Array(await out.arrayBuffer());
}

/** The plan (any JSON) as a link fragment: "z" + deflated, or "j" + plain where the browser can't compress. */
// Photos stay on the device: a link or shared copy carries the plan's words only.
const lean = (obj) => {
  if (!obj || !obj.sheet || !obj.sheet.photos) return obj;
  const { photos, ...sheet } = obj.sheet;
  return { ...obj, sheet };
};
export async function packPlan(obj) {
  const bytes = new TextEncoder().encode(JSON.stringify(lean(obj)));
  if (typeof CompressionStream === 'function') {
    try {
      return 'z' + toB64url(await pipe(bytes, new CompressionStream('deflate-raw')));
    } catch {
      /* fall through */
    }
  }
  return 'j' + toB64url(bytes);
}

export async function unpackPlan(code) {
  const kind = code[0];
  const bytes = fromB64url(code.slice(1));
  const raw = kind === 'z' ? await pipe(bytes, new DecompressionStream('deflate-raw')) : bytes;
  return JSON.parse(new TextDecoder().decode(raw));
}

// Links point at the address the app is open on (GitHub Pages, the Bunurong Wildlife Care address, or a test server).
const linkBase = (here) => (here && /github\.io$|(^|\.)bunurongwildlifecare\.au$|localhost|127\.0\.0\.1/.test(here.hostname) ? here.origin + here.pathname.replace(/[^/]*$/, '') : SITE_URL);

// The animal's name goes in the address too, so a carer with several links can tell whose is whose:
// "koala-care-plan/?Bruce#s=...". The page drops it as it opens the app.
const nameTag = (sheet) => {
  const name = String((sheet && sheet.about && sheet.about.name) || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/['’]/g, '').replace(/[^a-z0-9]+/gi, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return name ? `?${name[0].toUpperCase()}${name.slice(1)}` : '';
};
const pageFor = (obj, how) => {
  const page = sharePage(obj, how);
  return page ? page + nameTag(obj && obj.sheet) : page;
};

/** The app's own address, for the Share button at the top: the live site, even when opened from beta. */
export const appLink = (here = typeof location !== 'undefined' ? location : null) => linkBase(here).replace('/care-beta/', '/care/');

/** A full link to the plan on the website (also from inside Claude, so it opens anywhere). */
export async function planLink(obj, here = typeof location !== 'undefined' ? location : null) {
  return `${linkBase(here)}${pageFor(obj)}#p=${await packPlan(obj)}`;
}

const api = (proxyUrl) => `${String(proxyUrl).replace(/\/+$/, '')}/share`;
const timeout = (ms) => (typeof AbortSignal !== 'undefined' && AbortSignal.timeout ? AbortSignal.timeout(ms) : undefined);
const ID = /^[a-zA-Z0-9]{10,16}$/;

/** Store a plan with the proxy. With edit: true the reply includes a secret key that lets whoever holds it change
 * the stored plan (vet review links). Returns { id, key?, updated } or null if the proxy can't be reached. */
export async function storePlan(obj, proxyUrl, { edit = false } = {}, fetchImpl = typeof fetch === 'function' ? fetch : null) {
  if (!proxyUrl || !fetchImpl) return null;
  try {
    const r = await fetchImpl(`${api(proxyUrl)}${edit ? '?edit=1' : ''}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(lean(obj)), signal: timeout(10000) });
    const j = r.ok ? await r.json() : null;
    return j && typeof j.id === 'string' && ID.test(j.id) && (!edit || typeof j.key === 'string') ? j : null;
  } catch {
    return null;
  }
}

/** A short link: the plan is kept by the proxy and the link carries only its id, so messaging apps can't cut it
 * short. Falls back to the long link (the plan packed inside it) when the proxy can't be reached. */
export async function shortPlanLink(obj, proxyUrl, here = typeof location !== 'undefined' ? location : null, fetchImpl) {
  const j = await storePlan(obj, proxyUrl, {}, fetchImpl);
  return j ? `${linkBase(here)}${pageFor(obj)}#s=${j.id}` : planLink(obj, here);
}

/** The review link for a stored, editable plan: whoever opens it can change that same plan. */
export const reviewLink = (id, key, sheet = null, here = typeof location !== 'undefined' ? location : null) => `${linkBase(here)}${pageFor({ type: 'care', sheet }, { forReview: true })}#r=${id}.${key}`;

/** Fetch a stored plan: { plan, updated }. Throws an Error with code 'expired' (not found) or 'offline'. */
export async function fetchSharedPlan(id, proxyUrl, fetchImpl = fetch) {
  let r;
  try {
    r = await fetchImpl(`${api(proxyUrl)}/${encodeURIComponent(id)}`, { signal: timeout(15000) });
  } catch {
    throw Object.assign(new Error('offline'), { code: 'offline' });
  }
  if (r.status === 404) throw Object.assign(new Error('expired'), { code: 'expired' });
  if (!r.ok) throw Object.assign(new Error('offline'), { code: 'offline' });
  const j = await r.json();
  if (!j || !j.plan) throw Object.assign(new Error('expired'), { code: 'expired' });
  return j;
}

/** Save changes to an editable stored plan. Returns the new updated time, or null if it couldn't be saved. */
export async function updateSharedPlan(id, key, obj, proxyUrl, fetchImpl = fetch) {
  try {
    const r = await fetchImpl(`${api(proxyUrl)}/${encodeURIComponent(id)}`, { method: 'PUT', headers: { 'content-type': 'application/json', 'x-edit-key': key }, body: JSON.stringify(lean(obj)), signal: timeout(10000) });
    return r.ok ? (await r.json()).updated : null;
  } catch {
    return null;
  }
}

/** A short link in a URL hash: "#s=<id>" (read only) or "#r=<id>.<key>" (vet review, can be changed). */
export function shortLink(hash = '') {
  let m = /^#s=([a-zA-Z0-9]{10,16})$/.exec(hash);
  if (m) return { id: m[1], key: null };
  m = /^#r=([a-zA-Z0-9]{10,16})\.([a-zA-Z0-9]{20,32})$/.exec(hash);
  return m ? { id: m[1], key: m[2] } : null;
}

/** A short id that is the same every time the same link is opened, so a shared plan is saved once. */
export function linkId(code) {
  let h = 0x811c9dc5;
  for (let i = 0; i < code.length; i++) h = Math.imul(h ^ code.charCodeAt(i), 0x01000193);
  return `s${(h >>> 0).toString(36)}`;
}

/** The packed plan in a URL hash ("#p=..."), or null. */
export const linkCode = (hash = '') => (hash.startsWith('#p=') ? hash.slice(3) : null);

/** The cage chart link in a QR code: "#c=<id>.<key>". Whoever scans it can read the chart and add to it. */
export const cageLink = (id, key, here = typeof location !== 'undefined' ? location : null) => `${linkBase(here)}#c=${id}.${key}`;
/** The same chart, for sending in a message. The QR code keeps the short one, as fewer dots scan more easily. */
export const cageShareLink = (id, key) => cageLink(id, key).replace('#', `${sharePage({ type: 'doc', kind: 'cage' })}#`);
export function cageHash(hash = '') {
  const m = /^#c=([a-zA-Z0-9]{10,16})\.([a-zA-Z0-9]{20,32})$/.exec(hash);
  return m ? { id: m[1], key: m[2] } : null;
}

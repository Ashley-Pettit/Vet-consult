import { CONFIG } from './config.js';
import { Dictation, speechErrorMessage } from './speech.js';
import { resolveProvider, friendly, AiError, onUsage } from './ai.js';
import { withBaked, loadBaked } from './baked.js';
import { UPDATES, HOME_EXAMPLES } from './whats-new.js';
import { NOT_KNOWN, FROM_PHOTO, USUAL_CARE, NO_NAME, NOT_WEIGHED, EXAMPLE_FORMS, buildCheckPrompt, checkGaps, checkedWords, cleanCheck, onlySaid, withChecked } from './plan-check.js';
import { withTemplate, withLiveRules, loadTemplates } from './templates.js';
import { readDocument, DocError, MAX_DOCS, DOC_ACCEPT } from './docs.js';
import { store } from './storage.js';
import { careLogUrl } from './care-log.js';
import { localChecks } from './clinical.js';
import { dropUnsaidBrands, quickMeds, sameMedicine } from './drugs.js';
import { lostNote } from './factcheck.js';
import { homeDevice, HOME_STEPS } from './homescreen.js';
import { preparePhoto, isPhoto, MAX_PHOTOS, thumbnailDataUrl } from './photos.js';
import { cageRecord, withEntry, normaliseLog, qrSvg, entryTime, ATE, WEE, POO, MOOD, STATUSES, grams, showWeight, cageModel, entryCells, medLabel } from './cage.js';
import { ABOUT_HTML } from './about.js';
import { lookupSource, sourcesForPrompt, SOURCE_IDS, animalTags } from './sources.js';
import { region, setRegion, planSources, BIRD_FLU_SIGNS, MAMMAL_FLU_SIGNS } from './region.js';
import { petBirdSourcesForPrompt } from './sources-petbirds-qld.js';
import { rangesFor, rangesForAnimal } from './species-ranges.js';
import { careVideoFor, watchUrl, videoHost, embedUrl, thumbUrl } from './videos.js';
import { groupsIn, factsFor, namedAnimal } from './species-vet.js';
import { SPECIES_CARE } from './species-care.js';
import { docModel, careModel, noteModel, wordFileName, THEMES, TICK_HINT } from './word.js';
// PDF printouts (same layout as Word): the website loads the PDF maker only when PDF is tapped. The version inside
// Claude is one file that loads all at once, so it leaves PDF out to stay quick to open.
const buildPdf = __NO_PDF__ ? null : async (...args) => (await import('./pdf.js')).buildPdf(...args);
const buildCagePdf = __NO_PDF__ ? null : async (...args) => (await import('./pdf.js')).buildCagePdf(...args);
// The Word library is big: it loads only the first time someone asks for a Word file.
let wordLib = null;
const buildWord = async (...args) => {
  wordLib ||= import('./word-docx.js').catch((e) => {
    wordLib = null;
    throw e;
  });
  return (await wordLib).buildWord(...args);
};
import {
  NOTE_TYPES,
  NOTE_TYPE_ORDER,
  NOT_RECORDED,
  EXAMPLE_DICTATION,
  EXAMPLE_NOTE,
  EXAMPLE_BATCH_DICTATION,
  EXAMPLE_BATCH_NOTES,
  EXAMPLE_CARE_SHEET,
  EXAMPLE_CARER_DICTATION,
  EXAMPLE_CARER_PLAN,
  EXAMPLE_FOSTER_DICTATION,
  EXAMPLE_FOSTER_PLAN,
  buildCarerPlanPrompt,
  DOC_KINDS,
  buildDocPrompt,
  normaliseDoc,
  normaliseDocFor,
  docText,
  mediaReleaseText,
  dueLabel,
  EXAMPLE_INTAKE_DICTATION,
  EXAMPLE_LOG_DICTATION,
  EXAMPLE_TOVET_DICTATION,
  EXAMPLE_MOP_DICTATION,
  EXAMPLE_JOEY_CARER_DICTATION,
  EXAMPLE_WOMBAT_VET_DICTATION,
  EXAMPLE_VET_PLAN_DICTATION,
  EXAMPLE_FUNDING_DICTATION,
  EXAMPLE_POLISH_DICTATION,
  EXAMPLE_MEDIA_DICTATION,
  EXAMPLE_WITNESS_DICTATION,
  EXAMPLE_OPINION_DICTATION,
  appendSegment,
  buildPrompt,
  buildPolishPrompt,
  buildRevisionPrompt,
  buildNotesAnswerPrompt,
  buildAmendPrompt,
  mergeAmend,
  mergeCareAmend,
  syncCareWeights,
  PLAN_TEXT_PARTS,
  planToText,
  textToPlan,
  rehydrationRows,
  protocolRows,
  setRehydrationRows,
  buildCareSheetPrompt,
  extractJson,
  normaliseNote,
  normaliseResult,
  normaliseCareSheet,
  progressNotes,
  progressDate,
  rehydrationTable,
  caseNumberIn,
  MAX_PLAN_PHOTOS,
  rehydrationNote,
  rehydrationIntro,
  mlCell,
  careForAmend,
  settleRehydration,
  careSheetText,
  pmsSections,
  toPlainText,
  careAiNote,
  aiNoteFor,
  feedAmounts,
} from './note.js';
import { chartByKey } from './feeding.js';
import { appLink, shortPlanLink, unpackPlan, linkCode, linkId, shortLink, fetchSharedPlan, storePlan, reviewLink, updateSharedPlan, cageLink, cageShareLink, cageHash } from './sharelink.js';
import { vetLabel, drName, medsKey, changedParts } from './plan-changes.js';
import { MED_COLS, MED_CHOICES, CHOICE_LABELS, asSaid, medWords, routeWords } from './meds-table.js';
import { ABOUT_FIELDS, SEXES, aboutFor, aboutMissing, animalWords, titleFrom, cleanAbout, withAbout, withoutName } from './animal-title.js';
import { stampNew, stampEdited, stampShared, stampRows, stampText, dateTime, cleanStamps, keepStamps, unbroken, madeLabel, fromSomeoneElse } from './stamps.js';
import { account, admin, accountError } from './account.js';
import { createTrail } from './trail.js';
import { rxFromPlan, rxModel, rxProblems, animalFacts } from './rx.js';
import { buildMedsDraftPrompt, normaliseMedsDraft, needsDose, buildRxPrompt, normaliseRx } from './note.js';

const $ = (id) => document.getElementById(id);
const els = {
  mic: $('mic'), micStatus: $('mic-status'), timer: $('timer'), coach: $('kb-coach'), coachText: $('kb-coach-text'),
  banner: $('banner'), transcript: $('transcript'), interim: $('interim'), examples: $('examples'),
  example: $('load-example'),
  photoInput: $('add-photo'), photoList: $('photo-list'), photoLabel: $('add-photo-label'),
  create: $('create'), stop: $('stop'), elapsed: $('working-elapsed'),
  workingTitle: $('working-title'), workingSub: $('working-sub'),
  back: $('back'), noteTitle: $('note-title'), animals: $('animals'), noteBanner: $('note-banner'),
  checks: $('checks'), checkList: $('check-list'), note: $('note'), pmsRows: $('pms-rows'),
  plain: $('plain'), copy: $('copy'), care: $('care'),
  careSheet: $('care-sheet'), careBanner: $('care-banner'), careTitle: $('care-title'), careCopy: $('care-copy'),
  about: $('view-about'), openAbout: $('open-about'),
  settings: $('settings'), openSettings: $('open-settings'), clinician: $('clinician'), model: $('model'),
  apiKey: $('api-key'), rememberKey: $('remember-key'), keyField: $('key-field'), conn: $('conn-status'),
  toast: $('toast'), toastText: $('toast-text'), toastAction: $('toast-action'),
  views: { record: $('view-record'), working: $('view-working'), note: $('view-note'), care: $('view-care'), doc: $('view-doc'), polish: $('view-polish'), about: $('view-about'), library: $('view-library'), edit: $('view-edit'), check: $('view-check') },
};

const inClaude = Boolean(globalThis.claude);
let settings = store.loadSettings();
let provider = null;
let notes = [];
let current = 0;
let isExample = false;
let careSheet = null;
let photos = [];
let documents = []; // attached to an expert witness statement or expert opinion
let plainAtRender = ''; // the clinical notes as Claude wrote them, to spot hand edits
let restoring = false; // putting the screen back after a refresh
let autosaved = false; // what's on screen is in Recent
let pendingMore = ''; // words typed in the update sheet before a refresh
let openTimer = null;
// Photos can be switched off in Settings to keep AI costs down.
const sendPhotos = () => (settings.photosOn === false ? [] : photos);
let aborter = null;
let busy = false;
let wakeLock = null;
let timerId = null;
let startedAt = 0;
let lastView = 'record';

const currentNote = () => notes[current] || null;

/* ---------------- helpers ---------------- */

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

// "Vet created" or "Carer created", once it's known who made it (kept from 27 December 2026).
const madePill = (stamps) => {
  const label = madeLabel(stamps);
  return label ? el('span', { class: `made-pill ${label === 'Vet created' ? 'by-vet' : 'by-carer'}`, text: label }) : null;
};
// On each row in Plans: what it is (a care plan, SOAP notes and other documents each have their own colour), then who made it.
const rowPills = (kind, label, stamps) => el('span', { class: 'row-pills' }, [el('span', { class: `kind-tag kind-${kind}`, text: label }), madePill(stamps)]);
// Whether what's on screen is only autosaved: it says so until it's saved for good.
const ONLY_RECENT = {
  'note-stamps': () => !isExample,
  'care-stamps': () => careFrom !== 'library' && careFrom !== 'saved' && !savedId,
  'doc-stamps': () => Boolean(currentDoc) && currentDoc.kind !== 'opinion' && !savedId,
  'polish-stamps': () => true,
};
/** The line under a title saying who created it, and when it was created, edited and shared. Hidden when that isn't known. */
function showStamps(id, stamps) {
  const rows = stampRows(stamps);
  $(id).replaceChildren(
    ...[
      madePill(stamps),
      ...rows.map(([k, v]) => el('span', { text: `${k} ${v}` })),
      autosaved && ONLY_RECENT[id]() ? el('span', { class: 'autosaved', text: 'Autosaved in Recent' }) : null,
    ].filter(Boolean),
  );
  $(id).hidden = !rows.length;
}

// The phone's Back button: each screen is a step (src/trail.js). Inside Claude the page isn't ours to move back.
const SCREEN_TITLES = { library: 'Plans', about: 'How it works', note: 'SOAP notes', polish: 'Rapid polish', edit: 'Edit plan', check: 'Quick check', working: 'Writing' };
const appTitle = document.title;
const trail = createTrail({
  on: !inClaude,
  describe: (view) => {
    if (view === 'library') return { tab: libTab };
    if (view === 'care' || view === 'edit') return { made: careSheet?.stamps?.created, saved: savedId || undefined, ready: careFrom === 'library' && libraryPlan ? libraryPlan.id : undefined };
    if (view === 'doc') return { made: currentDoc?.d.stamps?.created, saved: savedId || undefined };
    if (view === 'note') return { made: notes[0]?.stamps?.created };
    return view === 'polish' ? { made: polishStamps?.created } : {};
  },
  snapshot: (view) => snapshot(view),
  reopen: (step, left) => reopenScreen(step, left),
  busy: () => document.body.dataset.view === 'working',
  stop: () => els.stop.click(),
  keep: () => keepTyped(),
  onStep: (step) => {
    const name = step.view === 'care' ? els.careTitle.textContent : step.view === 'doc' ? $('doc-title').textContent : SCREEN_TITLES[step.view];
    const beta = $('beta-chip').hidden ? '' : 'Beta | ';
    document.title = beta + (name ? `${name.replace(/\u00a0/g, ' ').trim()} | Wildlife Welfare Companion` : appTitle);
    $('care-back-label').textContent = { note: 'Back to note', library: 'Back to plans' }[step.prev] || 'Back';
  },
});
// Going back to a screen: what's kept on the device first, as it has any later changes, then how it was when it was left.
async function reopenScreen({ view, made, saved, ready, tab }, left) {
  if (view === 'library') return openLibrary(tab || 'saved', true);
  if (view === 'about') return openAbout();
  if (view === 'care' || view === 'edit') {
    if (ready && (await loadLibrary()) && libraryEntry(ready)) return openLibraryPlan(ready);
    if (saved && store.loadSaved().some((p) => p.id === saved && p.sheet)) return openSavedPlan(saved);
  }
  const type = { care: 'care', edit: 'care', note: 'notes', doc: 'doc', polish: 'polish' }[view];
  const kept = type && made ? store.loadRecent().find((r) => r.type === type && recentStamps(r)?.created === made) : null;
  if (left && left.snap && !(kept && type === 'care')) return restoreOpen(left.snap);
  if (!kept) return showView('record');
  restoring = true; // only looking: it keeps its place in Recent
  try {
    openSaved(kept);
  } finally {
    restoring = false;
  }
}

let afterView = null; // a message for once the next screen is up, as changing screen clears them
function showView(name) {
  if (!['care', 'edit', 'working'].includes(name)) keepTyped();
  if (document.body.dataset.view === 'check' && checkForm) checkForm.answers = readCheck(); // as they left it
  trail.leaving(document.body.dataset.view);
  for (const [k, v] of Object.entries(els.views)) v.hidden = k !== name;
  keepOpen(name);
  if (name !== 'about') lastView = name;
  els.toast.hidden = true;
  document.body.dataset.view = name;
  if (name === 'record') renderResume();
  window.scrollTo({ top: 0 });
  trail.show(name);
  if (afterView) setTimeout(afterView, 0);
  afterView = null;
}

let toastTimer = null;
function toast(text, action) {
  els.toastText.textContent = text;
  els.toastAction.hidden = !action;
  if (action) {
    els.toastAction.textContent = action.label;
    els.toastAction.onclick = () => {
      action.run();
      els.toast.hidden = true;
    };
  }
  els.toast.hidden = false;
  clearTimeout(toastTimer);
  // Toasts with an Undo stay until the next action, so nobody is rushed (WCAG 2.2.1).
  if (!action) toastTimer = setTimeout(() => (els.toast.hidden = true), 1750);
}

function banner(text, tone = 'warn') {
  els.banner.textContent = text || '';
  els.banner.dataset.tone = tone;
  els.banner.hidden = !text;
}


function updateCreateState() {
  updateExampleNote();
  const has = els.transcript.value.trim().length > 0;
  els.create.disabled = !has || busy; // allowed while listening: it stops the mic first
  els.examples.hidden = has;
  if (dictation.state === 'idle' && document.body.dataset.mic !== 'keyboard') els.micStatus.textContent = idleStatus();
}

// The text's height, measured on a hidden twin of the box. Collapsing the box itself to measure it (height: auto)
// made the page jump on phones with every key.
let twin = null;
function textHeight(ta) {
  if (!twin) {
    twin = document.createElement('textarea');
    twin.className = 'grow-twin';
    twin.setAttribute('aria-hidden', 'true');
    twin.tabIndex = -1;
    document.body.append(twin);
  }
  const cs = getComputedStyle(ta);
  for (const k of ['fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'wordSpacing', 'paddingTop', 'paddingRight', 'paddingBottom', 'paddingLeft', 'boxSizing']) twin.style[k] = cs[k];
  twin.style.width = `${ta.offsetWidth}px`;
  twin.value = ta.value || ta.placeholder;
  return twin.scrollHeight;
}
// Space for the box above the keyboard, taken once as it opens and then kept, so the suggestion bar coming and going
// while typing doesn't resize the box.
let keyboardRoom = null;
function autoGrow(ta) {
  // Never taller than fits on screen (above the keyboard when it's up); longer notes scroll inside the box.
  const kb = document.body.dataset.kb === 'open';
  const room = kb && keyboardRoom ? keyboardRoom : window.innerHeight * 0.45;
  const want = Math.round(Math.max(120, Math.min(textHeight(ta) + 2, room)));
  if (Math.abs(ta.offsetHeight - want) > 1) ta.style.height = `${want}px`;
}

// Change a box's words without moving the cursor of someone editing in it (setting .value sends it to the end).
function setValueKeepCaret(box, text) {
  const keep = document.activeElement === box ? [box.selectionStart, box.selectionEnd] : null;
  box.value = text;
  if (!keep) return;
  try {
    box.setSelectionRange(Math.min(keep[0], text.length), Math.min(keep[1], text.length));
  } catch {
    /* ignore */
  }
}

function setTranscript(text) {
  setValueKeepCaret(els.transcript, text);
  store.saveDraft(text);
  autoGrow(els.transcript);
  updateCreateState();
  updateClearButton();
}

// Clear button, bottom right of the text box: only when there is something to clear, and it asks first.
function updateClearButton() {
  $('clear-text').hidden = !els.transcript.value.trim();
}

async function copyText(text, fallbackEl) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    if (fallbackEl) {
      const d = fallbackEl.closest('details');
      if (d) d.open = true;
      fallbackEl.focus();
      if (fallbackEl.select) fallbackEl.select();
    }
    try {
      return document.execCommand('copy');
    } catch {
      return false;
    }
  }
}

/* ---------------- voice: live mic or the keyboard's own voice typing ---------------- */

const dictation = new Dictation({ lang: CONFIG.speechLang });
// Inside Claude the page can't use the mic directly, so it hands over to the keyboard's voice typing.
const keyboardVoice = inClaude || !dictation.supported;
document.body.dataset.voice = keyboardVoice ? 'keyboard' : 'live';

// Android: one short line, with the Samsung tip tucked behind a link, so the help never pushes the text box
// down behind the keyboard. Keyboards put their mic on different sides, so the hint names the row, not a side.
const ANDROID_TIP = 'Tap the 🎤 in the row just above the letters, then talk.';
const ANDROID_NO_MIC = 'On a Samsung keyboard, tap ⋯ on the bar above the keys, then Voice input. On others, look for a 🎤 left or right of that bar.';
function showCoach() {
  const box = els.coachText;
  box.replaceChildren();
  if (/Android/i.test(navigator.userAgent)) {
    const more = el('details', { class: 'coach-more' }, [el('summary', { text: 'No 🎤?' }), el('p', { text: ANDROID_NO_MIC })]);
    // Opening the tip mustn't close the keyboard: keep the text box focused.
    more.addEventListener('pointerdown', (e) => e.preventDefault());
    more.addEventListener('toggle', () => els.transcript.focus({ preventScroll: true }));
    box.append(el('span', { text: ANDROID_TIP }), ' ', more);
  } else box.textContent = keyboardTip();
}
// Keep the help and the text box in view above the on-screen keyboard as it opens: one scroll, when the keyboard
// is up (or straight away if it already is, or there's no on-screen keyboard), not one before and another after.
function keepTypingInView() {
  const show = () => document.body.dataset.mic === 'keyboard' && els.coach.scrollIntoView({ block: 'start', behavior: 'smooth' });
  const vv = window.visualViewport;
  if (!vv || document.body.dataset.kb === 'open' || window.matchMedia('(pointer: fine)').matches) return show();
  let done = false;
  const once = () => {
    if (done) return;
    done = true;
    show();
  };
  vv.addEventListener('resize', once, { once: true });
  setTimeout(once, 700); // a keyboard that doesn't resize the page
}
function keyboardTip() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua)) return 'Tap the microphone on your keyboard (bottom right) and start talking.';
  if (/Android/i.test(ua)) return 'Tap the 🎤 on your keyboard (top right) and start talking.';
  if (/Mac/i.test(ua)) return 'Press the dictation key (or Fn twice) and start talking.';
  if (/Windows/i.test(ua)) return 'Press Windows + H and start talking.';
  return 'Use your keyboard’s voice typing and start talking.';
}

const fmt = (ms) => {
  const s = Math.floor(ms / 1000);
  return String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
};

let wantAwake = false;
let wakePending = null;
async function keepAwake(on) {
  wantAwake = on;
  if (!('wakeLock' in navigator)) return;
  if (wakePending) await wakePending.catch(() => {});
  try {
    if (wantAwake && !wakeLock) {
      wakePending = navigator.wakeLock.request('screen');
      const lock = await wakePending;
      lock.addEventListener('release', () => {
        if (wakeLock === lock) wakeLock = null;
      });
      wakeLock = lock;
    }
  } catch {
    /* not granted; the screen may sleep */
  } finally {
    wakePending = null;
  }
  if (!wantAwake && wakeLock) {
    const lock = wakeLock;
    wakeLock = null;
    lock.release().catch(() => {});
  }
}

// A short double beep and a buzz when dictation stops without being asked.
let audioCtx = null;
function unlockAudio() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC && !audioCtx) audioCtx = new AC();
    if (audioCtx && audioCtx.state === 'suspended') audioCtx.resume();
  } catch {
    audioCtx = null;
  }
}
function alertStopped() {
  try {
    if (navigator.vibrate) navigator.vibrate([120, 80, 120]);
  } catch {
    /* ignore */
  }
  if (!audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    for (const at of [0, 0.22]) {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.frequency.value = 660;
      gain.gain.setValueAtTime(0.0001, t + at);
      gain.gain.exponentialRampToValueAtTime(0.15, t + at + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t + at + 0.16);
      osc.connect(gain).connect(audioCtx.destination);
      osc.start(t + at);
      osc.stop(t + at + 0.18);
    }
  } catch {
    /* ignore */
  }
}

function idleStatus() {
  // Short and the same everywhere: the box below says what to put in it.
  return els.transcript.value.trim() ? 'Tap the mic to add more' : 'Tap the mic to talk, or type';
}

// A short soft tone and buzz the moment the mic is really listening, so people know to start talking.
function cueListening() {
  try {
    if (navigator.vibrate) navigator.vibrate(40);
  } catch {
    /* ignore */
  }
  if (!audioCtx) return;
  try {
    const t = audioCtx.currentTime;
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.frequency.value = 880;
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(0.08, t + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + 0.12);
    osc.connect(gain).connect(audioCtx.destination);
    osc.start(t);
    osc.stop(t + 0.14);
  } catch {
    /* ignore */
  }
}
let lastMicState = 'idle';
dictation.onstate = (state) => {
  if (state === 'listening' && lastMicState === 'starting') cueListening();
  lastMicState = state;
  const on = state !== 'idle';
  document.body.dataset.mic = state;
  els.mic.setAttribute('aria-pressed', String(on));
  els.micStatus.textContent = state === 'starting' ? 'One moment…' : state === 'listening' ? 'Listening. Tap the mic to stop' : idleStatus();
  clearInterval(timerId);
  if (on) {
    if (!startedAt) startedAt = Date.now();
    els.timer.hidden = false;
    timerId = setInterval(() => (els.timer.textContent = fmt(Date.now() - startedAt)), 500);
  } else {
    startedAt = 0;
    els.timer.hidden = true;
    els.timer.textContent = '00:00';
    els.interim.textContent = '';
  }
  keepAwake(on);
  updateCreateState();
};
dictation.oninterim = (t) => (els.interim.textContent = t);
dictation.onfinal = (t) => {
  setTranscript(appendSegment(els.transcript.value, t));
  // Show the newest words, unless someone is in the box editing.
  if (document.activeElement !== els.transcript) els.transcript.scrollTop = els.transcript.scrollHeight;
};
// If the mic never actually starts (no permission prompt, a blocked browser), don't sit on "One moment…" forever:
// stop after a few seconds and switch to the keyboard's own voice typing, which works everywhere.
let startWatch = null;
const prevOnState = dictation.onstate;
dictation.onstate = (st) => {
  prevOnState(st);
  clearTimeout(startWatch);
  if (st === 'starting') {
    startWatch = setTimeout(() => {
      if (dictation.state !== 'starting') return;
      dictation.cancel();
      banner('The mic didn’t start. Use the microphone on your keyboard instead, or check the browser lets this site use the mic.');
      startKeyboardVoice();
    }, 6000);
  }
};
dictation.onerror = (code) => {
  if (code === 'interrupted' || code === 'network' || code === 'audio-capture') alertStopped();
  banner(speechErrorMessage(code));
  if (code === 'unsupported' || code === 'not-allowed' || code === 'service-not-allowed') startKeyboardVoice();
};

function startKeyboardVoice() {
  showCoach();
  requestAnimationFrame(keepTypingInView);
  els.coach.hidden = false;
  document.body.dataset.mic = 'keyboard';
  els.mic.setAttribute('aria-pressed', 'true');
  els.micStatus.textContent = 'Voice typing on';
  const ta = els.transcript;
  ta.focus();
  const end = ta.value.length;
  try {
    ta.setSelectionRange(end, end);
  } catch {
    /* ignore */
  }
  if (end && !/\s$/.test(ta.value)) {
    ta.value += ta.value.endsWith('.') ? ' ' : '. ';
    ta.setSelectionRange(ta.value.length, ta.value.length);
  }
  ta.scrollTop = ta.scrollHeight; // show the end of what's been said, inside the box
}
function endKeyboardVoice() {
  els.coach.hidden = true;
  if (document.body.dataset.mic === 'keyboard') {
    document.body.dataset.mic = 'idle';
    els.mic.setAttribute('aria-pressed', 'false');
    els.micStatus.textContent = idleStatus();
  }
}

// Remember whether voice typing was on before the tap blurs the text box and switches it off.
let kbWasOn = false;
// Live mic: start on the press itself, not the release, so the first words aren't missed.
let startedOnPress = false;
els.mic.addEventListener('pointerdown', (e) => {
  kbWasOn = document.body.dataset.mic === 'keyboard';
  // Get the speech engine ready while the finger is still down, so the tap only has to start it.
  if (!keyboardVoice && dictation.state === 'idle') dictation.prepare();
  // Phones only allow the mic from a completed tap (pointerdown on a touch screen doesn't count, so the mic would
  // sit on "One moment…"). Start early only for a mouse; on touch the click below starts it.
  if (e.pointerType !== 'mouse') return;
  if (keyboardVoice || busy || e.button > 0 || dictation.state !== 'idle') return;
  startedOnPress = true;
  banner('');
  els.toast.hidden = true;
  if (isExampleText()) setTranscript('');
  dictation.start();
  unlockAudio();
});
els.mic.addEventListener('keydown', () => (kbWasOn = document.body.dataset.mic === 'keyboard'));
els.mic.addEventListener('click', () => {
  if (busy) return;
  banner('');
  els.toast.hidden = true;
  if (isExampleText()) setTranscript('');
  if (keyboardVoice) {
    const wasOn = kbWasOn || document.body.dataset.mic === 'keyboard';
    kbWasOn = false;
    if (wasOn) {
      els.transcript.blur();
      endKeyboardVoice();
    } else startKeyboardVoice();
    return;
  }
  if (startedOnPress) {
    startedOnPress = false; // already started on the press
    return;
  }
  if (dictation.state !== 'idle') {
    dictation.stop();
    return;
  }
  // The mic first: setting up sound for the "listening" beep switches the phone's audio over and slowed the start,
  // clipping the first words. The beep is set up straight after, still inside the same tap.
  dictation.start();
  unlockAudio();
});
// Track the on-screen keyboard (iPhones don't shrink the page for it): the box shrinks to fit above it, and grows
// back after. Only on a real change of size, never on every scroll, so nothing moves while the page is scrolled.
(() => {
  const vv = window.visualViewport;
  if (!vv) return;
  let lastOpen = null;
  vv.addEventListener('resize', () => {
    const open = window.innerHeight - vv.height - vv.offsetTop > 80;
    // Only opening or closing counts: the keyboard's suggestion bar changes its height while typing.
    if (open === lastOpen) return;
    lastOpen = open;
    keyboardRoom = open ? Math.max(160, vv.height - 110) : null;
    document.body.dataset.kb = open ? 'open' : '';
    autoGrow(els.transcript);
  });
})();
// Tapping the dictation box: as the keyboard comes up, show the whole box above the keyboard, instead of leaving
// the line being typed hidden under it.
function dictationIntoView() {
  // Only when the keyboard is up and the box runs under it: lift it just enough.
  if (document.activeElement !== els.transcript || document.body.dataset.kb !== 'open' || document.body.dataset.mic === 'keyboard') return;
  const vv = window.visualViewport;
  const limit = (vv ? vv.offsetTop + vv.height : window.innerHeight) - 8;
  const box = els.transcript.getBoundingClientRect();
  if (box.bottom > limit) window.scrollBy({ top: box.bottom - limit, behavior: 'smooth' });
}
// Tapping into the box to fix something stops the live mic, so the words stay put while you edit. The box is never
// locked while listening, so that one tap also puts the cursor where you tapped (a locked box needed a second tap).
// Words still being heard land in the box when the mic stops (if the browser doesn't finish them itself).
function landPending(voice, pending, box, after = () => {}) {
  if (!pending) return;
  const t0 = Date.now();
  const land = () => {
    if (voice.state !== 'idle' && Date.now() - t0 < 1800) return setTimeout(land, 60);
    if (!box.value.includes(pending)) setValueKeepCaret(box, appendSegment(box.value, pending));
    after();
  };
  land();
}
function stopMicToEdit() {
  if (keyboardVoice || dictation.state === 'idle') return;
  const pending = els.interim.textContent.trim();
  dictation.stop();
  landPending(dictation, pending, els.transcript, () => setTranscript(els.transcript.value));
}
// Any touch in the composer counts, except on its own buttons (the mic, photos, Clear). Phones differ in which of
// these they send for a tap on a read-only box, so all of them are listened for.
const editTap = (e) => {
  if (e.target && e.target.closest && e.target.closest('#mic, .tool-btn, .tx-clear')) return;
  stopMicToEdit();
};
for (const ev of ['pointerdown', 'touchstart', 'mousedown']) $('composer').addEventListener(ev, editTap, { capture: true, passive: true });
els.transcript.addEventListener('focus', () => {
  stopMicToEdit();
  // Lift the box once, as the keyboard opens. No delayed second scroll, and none if the person has already moved
  // the page themselves (that felt like the page jumping on its own).
  const vv = window.visualViewport;
  if (!vv) return;
  let moved = false;
  const touched = () => (moved = true);
  window.addEventListener('touchmove', touched, { once: true, passive: true });
  vv.addEventListener('resize', () => {
    window.removeEventListener('touchmove', touched);
    if (!moved) requestAnimationFrame(dictationIntoView);
  }, { once: true });
});
// Keep the coach mark only while the keyboard is up.
els.transcript.addEventListener('blur', () => setTimeout(() => document.activeElement !== els.transcript && endKeyboardVoice(), 150));

/* ---------------- transcript and examples ---------------- */

els.transcript.addEventListener('input', () => {
  els.toast.hidden = true;
  store.saveDraft(els.transcript.value);
  autoGrow(els.transcript);
  updateCreateState();
  updateClearButton();
});

// After Clear: the box with a mouse and keyboard, the mic on a phone (so the keyboard doesn't pop up uninvited).
const focusAfterClear = () => (window.matchMedia('(pointer: fine)').matches ? els.transcript : els.mic).focus({ preventScroll: true });
const confirmClear = $('confirm-clear');
$('clear-text').addEventListener('click', () => {
  if (busy) return;
  // An example isn't their own words: clear it straight away.
  if (isExampleText()) {
    setTranscript('');
    banner('');
    updateExampleNote();
    focusAfterClear();
    return;
  }
  confirmClear.showModal();
});
confirmClear.addEventListener('close', () => {
  const how = confirmClear.returnValue;
  confirmClear.returnValue = '';
  if (how !== 'clear') return;
  dictation.cancel();
  endKeyboardVoice();
  setTranscript('');
  banner('');
  focusAfterClear();
});

// Example words are shown as an example, not as the user's own: a note above the box and a tinted box,
// until they edit or replace them.
// Reference sources for a prompt: the general ones and those for the animals named, not the whole library (a koala
// plan doesn't need the bird or reptile sources). The built-in examples keep the full list so their stored replies
// still match; drop that exception at the next re-bake.
const sourcesFor = (text) => (isExampleText() ? sourcesForPrompt('', { examples: true }) : sourcesForPrompt(text));
function isExampleText() {
  return [EXAMPLE_DICTATION, EXAMPLE_BATCH_DICTATION, EXAMPLE_CARER_DICTATION, EXAMPLE_FOSTER_DICTATION, EXAMPLE_INTAKE_DICTATION, EXAMPLE_LOG_DICTATION, EXAMPLE_TOVET_DICTATION, EXAMPLE_MOP_DICTATION, EXAMPLE_JOEY_CARER_DICTATION, EXAMPLE_WOMBAT_VET_DICTATION, EXAMPLE_VET_PLAN_DICTATION, EXAMPLE_FUNDING_DICTATION, EXAMPLE_POLISH_DICTATION, EXAMPLE_MEDIA_DICTATION, EXAMPLE_WITNESS_DICTATION, EXAMPLE_OPINION_DICTATION].some((x) => x.trim() === els.transcript.value.trim());
}
function updateExampleNote() {
  const on = isExampleText();
  $('example-note').hidden = !on;
  els.transcript.classList.toggle('is-example', on);
}

function loadExample(text) {
  loadBaked().catch(() => {}); // fetch the stored replies now, so Create is quick
  dictation.cancel();
  setTranscript(text);
  banner('');
  els.create.focus();
}
els.example.addEventListener('click', () => loadExample(EXAMPLE_WOMBAT_VET_DICTATION));
$('load-intake-example').addEventListener('click', () => loadExample(EXAMPLE_INTAKE_DICTATION));
$('load-log-example').addEventListener('click', () => loadExample(EXAMPLE_LOG_DICTATION));
$('load-joey-example').addEventListener('click', () => loadExample(EXAMPLE_JOEY_CARER_DICTATION));
$('load-vet-plan-example').addEventListener('click', () => loadExample(EXAMPLE_VET_PLAN_DICTATION));
$('load-tovet-example').addEventListener('click', () => loadExample(EXAMPLE_TOVET_DICTATION));
$('load-mop-example').addEventListener('click', () => loadExample(EXAMPLE_MOP_DICTATION));
$('load-funding-example').addEventListener('click', () => loadExample(EXAMPLE_FUNDING_DICTATION));
$('load-polish-example').addEventListener('click', () => loadExample(EXAMPLE_POLISH_DICTATION));
$('load-media-example').addEventListener('click', () => loadExample(EXAMPLE_MEDIA_DICTATION));
$('load-witness-example').addEventListener('click', () => loadExample(EXAMPLE_WITNESS_DICTATION));
$('load-opinion-example').addEventListener('click', () => loadExample(EXAMPLE_OPINION_DICTATION));

// A clean start (asked first). Results no longer have a New button: Back does the same job and keeps the words.
const confirmNew = $('confirm-new');
confirmNew.addEventListener('close', () => {
  if (confirmNew.returnValue !== 'new') return;
  confirmNew.returnValue = '';
  // A shared link stays in the address bar until they start something new.
  if (linkCode(location.hash) || shortLink(location.hash)) history.replaceState(history.state, '', location.pathname + location.search);
  dictation.cancel();
  endKeyboardVoice();
  setTranscript('');
  photos.forEach((p) => URL.revokeObjectURL(p.url));
  photos = [];
  documents = [];
  renderPhotos();
  renderDocs();
  banner('');
  showView('record');
  els.mic.focus({ preventScroll: true });
});

/* ---------------- documents (expert witness statements and opinions) ---------------- */

$('add-doc').accept = DOC_ACCEPT;
const kb = (n) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
function renderDocs() {
  $('doc-list').replaceChildren(
    ...documents.map((d, i) =>
      el('li', { class: 'doc-item' }, [
        el('span', { class: 'doc-name', text: d.name }),
        el('span', { class: 'doc-meta', text: `${d.kind === 'pdf' ? 'PDF' : 'Text'} · ${kb(d.size)}${d.cut ? ' · long, first part used' : ''}` }),
        el('button', { type: 'button', class: 'thumb-x', 'aria-label': `Remove ${d.name}`, onclick: () => { documents.splice(i, 1); renderDocs(); } }, '×'),
      ]),
    ),
  );
  document.querySelector('.doc-tile').hidden = documents.length >= MAX_DOCS;
  updateCreateState();
}
$('add-doc').addEventListener('change', async (e) => {
  const input = e.target;
  const files = [...input.files].slice(0, MAX_DOCS - documents.length);
  input.value = '';
  for (const f of files) {
    const busyItem = el('li', { class: 'doc-item busy', role: 'status' }, [el('span', { class: 'photo-spin', 'aria-hidden': 'true' }), `Reading ${f.name}…`]);
    $('doc-list').append(busyItem);
    try {
      documents.push(await readDocument(f));
    } catch (err) {
      toast(err instanceof DocError ? err.message : `${f.name} couldn’t be read. Try PDF, Word (.docx) or text.`);
    }
    busyItem.remove();
    renderDocs();
  }
});

/* ---------------- photos ---------------- */

function renderPhotos() {
  els.photoList.replaceChildren(
    ...photos.map((p, i) =>
      el('figure', { class: 'thumb' }, [
        el('img', { src: p.url, alt: `Photo ${i + 1}` }),
        el('figcaption', { text: String(i + 1) }),
        el('button', {
          type: 'button', class: 'thumb-x', 'aria-label': `Remove photo ${i + 1}`,
          onclick: () => {
            URL.revokeObjectURL(p.url);
            photos.splice(i, 1);
            renderPhotos();
          },
        }, '×'),
      ]),
    ),
  );
  $('media-row').hidden = photos.length >= MAX_PHOTOS || settings.photosOn === false;
  els.photoList.hidden = settings.photosOn === false;
  updateCreateState();
}

// Take photo opens the camera straight away; Gallery picks existing photos.
function addPhotos(input) {
  const files = [...input.files];
  input.value = '';
  return addPhotoFiles(files);
}
let addingPhotos = false;
async function addPhotoFiles(list) {
  const files = list.slice(0, MAX_PHOTOS - photos.length);
  addingPhotos = true;
  try {
    await addEach(files);
  } finally {
    addingPhotos = false;
  }
}
async function addEach(files) {
  for (const [i, f] of files.entries()) {
    // Big phone photos can take a few seconds to shrink: show that something is happening.
    const busyTile = el('div', { class: 'photo-busy', role: 'status' }, [el('span', { class: 'photo-spin', 'aria-hidden': 'true' }), files.length > 1 ? `Processing photo ${i + 1} of ${files.length}…` : 'Processing photo…']);
    els.photoList.hidden = false;
    els.photoList.append(busyTile);
    let ready = null;
    try {
      ready = await Promise.race([preparePhoto(f), new Promise((_, no) => setTimeout(() => no(new Error('slow')), 30000))]);
    } catch (e) {
      toast(e && e.message === 'slow' ? 'That photo took too long to load. Try a smaller one, or take a screenshot of it.' : 'That file couldn’t be read as a photo. Try a JPEG or a screenshot of it.');
    }
    busyTile.remove();
    if (ready) {
      photos.push(await cropPhoto(ready));
      renderPhotos();
    }
  }
  renderPhotos();
}

// Crop step after each photo: drag the box or its corners. "Use whole photo" keeps it as it is.
function cropPhoto(photo) {
  return new Promise((resolve) => {
    const dlg = $('crop-dlg');
    const img = $('crop-img');
    const box = $('crop-box');
    const stage = $('crop-stage');
    let r = { x: 0, y: 0, w: 0, h: 0 };
    const place = () => Object.assign(box.style, { left: `${r.x}px`, top: `${r.y}px`, width: `${r.w}px`, height: `${r.h}px` });
    img.onload = () => {
      const W = img.clientWidth;
      const H = img.clientHeight;
      r = { x: W * 0.05, y: H * 0.05, w: W * 0.9, h: H * 0.9 };
      place();
    };
    img.src = photo.url;
    let drag = null;
    const down = (e) => {
      const h = e.target.dataset.h || 'move';
      drag = { h, sx: e.clientX, sy: e.clientY, r0: { ...r } };
      box.setPointerCapture(e.pointerId);
      e.preventDefault();
    };
    const move = (e) => {
      if (!drag) return;
      const W = img.clientWidth;
      const H = img.clientHeight;
      const dx = e.clientX - drag.sx;
      const dy = e.clientY - drag.sy;
      const o = drag.r0;
      const MIN = 40;
      let { x, y, w, h } = o;
      if (drag.h === 'move') {
        x = Math.min(Math.max(0, o.x + dx), W - o.w);
        y = Math.min(Math.max(0, o.y + dy), H - o.h);
      } else {
        if (drag.h.includes('w')) { x = Math.min(Math.max(0, o.x + dx), o.x + o.w - MIN); w = o.w + (o.x - x); }
        if (drag.h.includes('e')) w = Math.min(Math.max(MIN, o.w + dx), W - o.x);
        if (drag.h.includes('n')) { y = Math.min(Math.max(0, o.y + dy), o.y + o.h - MIN); h = o.h + (o.y - y); }
        if (drag.h.includes('s')) h = Math.min(Math.max(MIN, o.h + dy), H - o.y);
      }
      r = { x, y, w, h };
      place();
    };
    const up = () => (drag = null);
    box.onpointerdown = down;
    box.onpointermove = move;
    box.onpointerup = up;
    box.onpointercancel = up;
    stage.ontouchmove = (e) => drag && e.preventDefault();
    dlg.onclose = async () => {
      const how = dlg.returnValue;
      dlg.returnValue = '';
      if (how !== 'crop' || !img.clientWidth) return resolve(photo);
      try {
        const sx = img.naturalWidth / img.clientWidth;
        const sy = img.naturalHeight / img.clientHeight;
        const c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(r.w * sx));
        c.height = Math.max(1, Math.round(r.h * sy));
        c.getContext('2d').drawImage(img, r.x * sx, r.y * sy, r.w * sx, r.h * sy, 0, 0, c.width, c.height);
        const blob = await new Promise((res) => c.toBlob(res, 'image/jpeg', 0.85));
        if (!blob) return resolve(photo);
        URL.revokeObjectURL(photo.url);
        resolve(await preparePhoto(new File([blob], photo.name || 'Photo.jpg', { type: 'image/jpeg' })));
      } catch {
        resolve(photo);
      }
    };
    dlg.showModal();
  });
}
els.photoInput.addEventListener('change', () => addPhotos(els.photoInput));
$('add-gallery').addEventListener('change', () => addPhotos($('add-gallery')));

// Drag photos in from the computer (File Explorer, Finder or the desktop) onto the main screen.
// A dropped file never opens in the tab, so a stray drop can't lose what's been typed.
const draggingFiles = (e) => [...(e.dataTransfer?.types || [])].includes('Files');
const canDropPhotos = () => document.body.dataset.view === 'record' && settings.photosOn !== false && !busy && !addingPhotos && !document.querySelector('dialog[open]');
let dragDepth = 0;
function endDrag() {
  dragDepth = 0;
  delete document.body.dataset.drop;
}
window.addEventListener('dragenter', (e) => {
  if (!draggingFiles(e)) return;
  e.preventDefault();
  dragDepth += 1;
  if (dragDepth > 1 || !canDropPhotos()) return;
  const full = photos.length >= MAX_PHOTOS;
  $('composer').dataset.dropHint = full ? `Already ${MAX_PHOTOS} photos: remove one to add another` : 'Drop photos here to add them';
  document.body.dataset.drop = full ? 'full' : 'on';
});
window.addEventListener('dragover', (e) => {
  if (!draggingFiles(e)) return;
  e.preventDefault();
  e.dataTransfer.dropEffect = canDropPhotos() ? 'copy' : 'none';
});
window.addEventListener('dragleave', (e) => {
  if (!draggingFiles(e)) return;
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) endDrag();
});
window.addEventListener('drop', (e) => {
  if (!draggingFiles(e)) return;
  e.preventDefault();
  endDrag();
  if (!canDropPhotos()) return;
  const dropped = [...e.dataTransfer.files];
  const pics = dropped.filter(isPhoto);
  if (!pics.length) return toast('Only photos can be dropped here: JPEG, PNG, HEIC or WebP.');
  const room = MAX_PHOTOS - photos.length;
  if (room <= 0) return toast(`That’s the most photos (${MAX_PHOTOS}). Remove one to add another.`);
  if (pics.length > room || pics.length < dropped.length) toast(pics.length > room ? `Adding the first ${room}: up to ${MAX_PHOTOS} photos fit.` : 'Added the photos. Other files were left out.');
  addPhotoFiles(pics);
});
/* ---------------- talking to Claude ---------------- */

// Run one request on a particular model, whatever is chosen in Settings (Haiku for quick updates, Opus for retries).
async function withModel(model, job) {
  const saved = settings;
  settings = { ...settings, model };
  provider = null;
  overriding += 1;
  try {
    return await job();
  } finally {
    overriding -= 1;
    settings = saved;
    provider = null;
  }
}

// The app picks the model for some jobs: Rapid polish is always fast and media statements always the most thorough.
// Short "Add more info" updates are fast and a "try again" after a thumbs down is the most thorough.
let overriding = 0; // a one-off model (Fast for a quick update, Opus for a retry) is in use
const QUICK_MODEL = 'claude-haiku-5-5';
const BEST_MODEL = 'claude-opus-5-5';
// A short, simple update goes to the fast model; anything long or with drugs and doses keeps the chosen model.
const isQuickUpdate = (t) => t.length <= 180 && t.split(/\s+/).length <= 32 && !/\b(mg|ml|mL|dose|tablet|inject|antibiotic|meloxicam|metacam|\d+\s*(mg|ml|kg))\b/i.test(t);

// The built-in examples answer from ready-made replies (see baked.js), even with no Claude connection.
const bakedOff = () => { try { return localStorage.getItem('css.nobake') === '1'; } catch { return false; } };
const stopped = () => new AiError('cancelled', 'Stopped.');
function withExamples(p) {
  if (bakedOff()) return p;
  // Live drafts get Opus's house-style example for that kind of document (templates.js).
  const prepare = async (prompt) => {
    await loadTemplates();
    return withTemplate(withLiveRules(prompt), region().code);
  };
  return p || isExampleText() ? withBaked(p, stopped, prepare, isExampleText) : null;
}
async function ensureProvider() {
  provider = withExamples(await resolveProvider(settings));
  return provider;
}

const NO_CLAUDE = inClaude
  ? 'Claude isn’t available right now. Check you are signed in, then try again.'
  : 'This public demo can’t write notes from your own dictation. Open Wildlife Welfare Companion in the Claude app to use it with your Claude account. The examples work here.';

function waitForIdle(ms = 2500) {
  return new Promise((resolve) => {
    const t0 = Date.now();
    const check = () => (dictation.state === 'idle' || Date.now() - t0 > ms ? resolve() : setTimeout(check, 50));
    check();
  });
}

/** Show the working screen and run one Claude call, with Stop and an elapsed timer. */
// While Claude writes: a line about what it's doing, then checked facts about the animal named.
function startWorkingFeed(title) {
  if (/^Checking/.test(title)) {
    $('working-fact').hidden = true; // over in a few seconds: no time to read one
    return () => {};
  }
  const text = els.transcript.value;
  let facts = factsFor(text);
  if (!facts.length) facts = SPECIES_CARE.map((w) => ({ text: `${w.warning} ${w.why}`, source: w.source_title }));
  facts = facts.sort(() => Math.random() - 0.5).slice(0, 12);
  // Only the checked facts rotate; no running commentary on what the AI is doing.
  let i = 0;
  let fade = null;
  const card = $('working-fact');
  const show = () => {
    const f = facts.length ? facts[i % facts.length] : null;
    card.hidden = !f;
    if (f) $('working-fact-text').textContent = f.text;
    card.classList.remove('out');
    i += 1;
  };
  show();
  // Fade the old fact out, swap the words, fade the new one in.
  const t = setInterval(() => {
    card.classList.add('out');
    fade = setTimeout(show, 350);
  }, 15000); // slow enough to read each one properly
  return () => {
    clearInterval(t);
    clearTimeout(fade);
    card.classList.remove('out');
    card.hidden = true;
  };
}

async function runWorking(title, sub, job, usual = 'Usually 10 to 40 seconds') {
  // With photos attached, say so first: looking at the photos is the slow part.
  const looking = sendPhotos().length && !/^(Hmm|Checking)/.test(title);
  els.workingTitle.textContent = looking ? 'Analysing the image' : title;
  els.workingSub.textContent = looking ? 'Checking species, age and any injuries.' : sub;
  const swap = looking ? setTimeout(() => { els.workingTitle.textContent = title; els.workingSub.textContent = sub; }, 7000) : null;
  showView('working');
  els.stop.focus();
  const t0 = Date.now();
  // The bar is a gentle estimate, not a true reading: it eases towards the end and never reaches it until the reply lands.
  const fill = $('working-bar-fill');
  const tick = setInterval(() => {
    const s = (Date.now() - t0) / 1000;
    els.elapsed.textContent = s < 8 ? usual : `${Math.round(s)} seconds…`;
    fill.style.transform = `scaleX(${(0.92 * (1 - Math.exp(-s / 16))).toFixed(3)})`;
  }, 1000);
  els.elapsed.textContent = usual;
  fill.style.transition = 'none'; // start from empty, without sliding back from last time
  fill.style.transform = 'scaleX(0.03)';
  void fill.offsetWidth;
  fill.style.transition = '';
  const feed = startWorkingFeed(title);
  aborter = new AbortController();
  try {
    return await job(aborter.signal);
  } finally {
    feed();
    clearTimeout(swap);
    clearInterval(tick);
    aborter = null;
  }
}

// Ask Claude for JSON. If the reply can't be read (cut off, or stray text), ask once more for a tighter reply
// before showing an error, so a long answer doesn't cost the vet or carer a retry.
const RETRY_NOTE = '\n\nImportant: your last reply could not be read. Reply with ONLY the JSON object, no other text.';
// Extra instruction for a retry after a thumbs down; cleared when the retry ends.
let promptExtra = '';
async function askJson(prompt0, signal, opts = {}) {
  const prompt = promptExtra ? `${prompt0}\n\n${promptExtra}` : prompt0;
  const via = opts.via || provider; // a fixed provider (the fast one for Rapid polish) or the current one
  const first = await via.generate(prompt, signal, opts);
  try {
    return extractJson(first);
  } catch (e) {
    if (!e || e.code !== 'invalid_json' || (signal && signal.aborted)) throw e;
    return extractJson(await via.generate(prompt + RETRY_NOTE, signal, opts));
  }
}

const mode = () => document.querySelector('input[name="mode"]:checked')?.value || 'vet';
const MODES = ['cage', 'intake', 'log', 'carer', 'tovet', 'mop', 'funding', 'vet', 'polish', 'media', 'witness', 'opinion'];
const ROLE_MODES = { carer: ['carer', 'tovet', 'mop', 'funding'], vet: ['carer', 'cage', 'vet', 'polish', 'media', 'witness', 'opinion'] };
// Vets see clinical notes and care plans; Rapid polish and Advanced only with Extra vet tools (Settings > Admin).
const VET_EXTRAS = ['polish', 'media', 'witness', 'opinion'];
const roleModes = (role) => (role === 'vet' && settings.vetExtras !== true ? ROLE_MODES.vet.filter((m) => !VET_EXTRAS.includes(m)) : ROLE_MODES[role]);

// Every dictation box ends with the reassurance about typos (in the placeholder, so it adds nothing to the screen).
const TYPO_NOTE = ' Typos are fine.';
const MODE_TEXT = {
  witness: { button: 'Draft witness statement', placeholder: 'Your exam, findings and opinion, plus your name and qualifications.' },
  opinion: { button: 'Draft opinion', placeholder: 'The questions you were asked, what you know, and your view.' },
  media: { button: 'Draft statement', placeholder: 'The story, how the animal is doing, and what the public should do.' },
  polish: { button: 'Polish notes', placeholder: 'Jot your notes. Shorthand is fine.' },
  vet: { button: 'Create SOAP notes', placeholder: 'Talk or type the consult.' },
  carer: { button: 'Create care plan', placeholder: 'Species, age, sex, name and weight, then its condition, meds and care needs.' },
  cage: { button: 'Create intake chart', placeholder: 'Add a photo, then a few words: ID, species, why it’s here, findings and treatment.' },
  intake: { button: 'Create record', placeholder: 'Case number, the animal, where it was found and its condition.' },
  log: { button: 'Create log', placeholder: 'Weight, feeds, meds, toileting and behaviour.' },
  funding: { button: 'Create draft', placeholder: 'The funder, what you need and why, and the costs.' },
  mop: { button: 'Create MOP plan', placeholder: 'The animal, its condition, where it was found and where it’s going.' },
  tovet: { button: 'Create summary', placeholder: 'The animal, what you’ve noticed and your questions.' },
};

// Carer or vet, chosen with the switch at the top and remembered. Carers see their four tools; vets see care plan and notes.
function applyRole() {
  const role = settings.role === 'vet' ? 'vet' : 'carer';
  document.body.dataset.role = role;
  document.querySelector(`input[name="role"][value="${role}"]`).checked = true;
  document.querySelectorAll('#mode [data-roles]').forEach((l) => (l.hidden = !l.dataset.roles.split(' ').includes(role)));
  document.body.dataset.vetExtras = String(settings.vetExtras === true);
  if (settings.vetExtras !== true) {
    document.querySelector('#mode input[value="polish"]').closest('label').hidden = true;
    $('adv-tab').hidden = true;
  }
  if (!roleModes(role).includes(mode())) document.querySelector(`input[name="mode"][value="${roleModes(role)[0]}"]`).checked = true;
}
// A signed-in vet is treated as the vet on a plan (medicines, prescriptions, review notes), even with the switch on
// Carer: they never see "Ask a vet" on their own plans.
const actingVet = () => settings.role === 'vet' || (__MEDS__ && account.approved);
// A new plan, note or document: dated, with who made it (the switch, or a signed-in vet). Only a real vet account counts
// as signed in, which is what "Vet created" needs before anyone it's shared with sees it.
const newlyMade = (x) => stampNew(x, Date.now(), actingVet() ? { by: 'vet', signed: Boolean(__MEDS__ && account.approved && !account.fake) } : { by: 'carer' });
// Carer or Vet: the switch on the front screen (any vet can use vet mode), or signing in or out of a vet account.
function setRole(role) {
  if ((settings.role === 'vet' ? 'vet' : 'carer') === role) return;
  settings.role = role;
  if (mode() === 'funding') document.querySelector('input[name="mode"][value="carer"]').checked = true;
  applyRole();
  applyMode();
  settings.mode = mode();
  store.saveSettings(settings);
  if (careSheet && document.body.dataset.view === 'care') renderEndorse(careSheet);
}
document.querySelectorAll('input[name="role"]').forEach((r) => r.addEventListener('change', () => setRole(r.value)));

// The "!" on SOAP notes: what S, O, A and P stand for, in a pop-up pointing at its button.
{
  const btn = $('soap-help-btn');
  const pop = $('soap-help');
  const set = (open, back = false) => {
    pop.hidden = !open;
    btn.setAttribute('aria-expanded', String(open));
    if (open) {
      // Just under the buttons, as near to centred on its own button as the page allows, with the arrow pointing at it.
      const [row, tile] = [$('mode'), btn.parentElement].map((x) => x.getBoundingClientRect());
      const width = Math.min(row.width, 460);
      const middle = tile.left + tile.width / 2 - row.left;
      const left = Math.max(0, Math.min(middle - width / 2, row.width - width));
      Object.assign(pop.style, { width: `${width}px`, left: `${$('mode').offsetLeft + left}px`, top: `${$('mode').offsetTop + row.height + 10}px` });
      pop.style.setProperty('--at', `${Math.round(middle - left)}px`);
    } else if (back) btn.focus();
  };
  btn.addEventListener('click', () => set(pop.hidden));
  $('soap-help-close').addEventListener('click', () => set(false, true));
  document.addEventListener('keydown', (e) => e.key === 'Escape' && !pop.hidden && set(false, true));
  document.addEventListener('pointerdown', (e) => !pop.hidden && !pop.contains(e.target) && !btn.contains(e.target) && set(false));
}

// Which state's guidance: sources, emergency line and case numbers all follow it.
function applyRegion() {
  const r = setRegion(settings.region);
  document.querySelector(`input[name="region"][value="${r.code}"]`).checked = true;
  document.body.dataset.region = r.code;
  $('sos-sub').textContent = `${r.hotline} ${r.hotlineHours}`;
  $('sos-phone').textContent = r.phone;
  $('sos-phone').href = `tel:${r.tel}`;
  $('home-examples-note').hidden = r.code === 'vic'; // the ready-made plans are written from Victorian guidance
  MODE_TEXT.intake.placeholder = `${r.caseLabel}, the animal, exactly where it was found, its condition and what you did.`;
  if (mode() === 'intake') els.transcript.placeholder = MODE_TEXT.intake.placeholder + TYPO_NOTE;
}
document.querySelectorAll('input[name="region"]').forEach((r) =>
  r.addEventListener('change', () => {
    settings.region = r.value;
    applyRegion();
    store.saveSettings(settings);
    toast(`Using ${region().adj} guidance.`);
  }),
);


// Media tab: who the statement will be from (the template in Settings), with a quick way to change it.
function updateMediaFrom() {
  const org = mediaOrg();
  $('media-from-text').textContent = `Statement from: ${org ? org.split(',')[0] : 'your organisation (choose it in Settings, or say it)'}`;
}
const ADVANCED = ['media', 'witness', 'opinion'];
$('adv-tab').addEventListener('click', () => {
  if (ADVANCED.includes(mode())) return;
  const m = ADVANCED.includes(settings.advMode) ? settings.advMode : 'media';
  document.querySelector(`input[name="mode"][value="${m}"]`).checked = true;
  document.querySelector(`input[name="mode"][value="${m}"]`).dispatchEvent(new Event('change'));
});
// Documents attached for an expert opinion are used for that opinion only: they never carry into another tab.
let lastMode = null;
function applyMode() {
  updateMediaFrom();
  const m = mode();
  if (lastMode && lastMode !== m && (lastMode === 'opinion' || m === 'opinion') && documents.length) {
    documents = [];
    renderDocs();
  }
  // An example belongs to its own tab: switching tabs clears it. Words the person said or typed always stay.
  if (lastMode && lastMode !== m && els.transcript.value.trim() && isExampleText()) {
    dictation.cancel();
    setTranscript('');
  }
  lastMode = m;
  document.body.dataset.mode = m;
  els.create.textContent = MODE_TEXT[m].button;
  els.transcript.placeholder = MODE_TEXT[m].placeholder + TYPO_NOTE;
  document.querySelectorAll('[data-modes]').forEach((n) => (n.hidden = !n.dataset.modes.split(' ').includes(m)));
  const logConfigured = Boolean(careLogUrl(settings.careLogTemplate, 'CASE_ID'));
  $('record-log-update').hidden = !logConfigured || !['carer', 'log'].includes(m);
  $('plan-log-update').hidden = !logConfigured;
  // Media statements, expert witness statements and expert opinions sit together under Advanced, with a slider to pick one.
  const adv = ADVANCED.includes(m);
  $('adv-tab').setAttribute('aria-pressed', String(adv));
  $('adv-seg').hidden = !adv || settings.role !== 'vet';
  $('adv-seg').dataset.pick = adv ? m : '';
  if (adv) settings.advMode = m;
  if (dictation.state === 'idle' && document.body.dataset.mic !== 'keyboard') els.micStatus.textContent = idleStatus();
}
document.querySelectorAll('input[name="mode"]').forEach((r) =>
  r.addEventListener('change', () => {
    applyMode();
    settings.mode = mode();
    store.saveSettings(settings);
  }),
);

async function createNote() {
  if (busy) return;
  // Words still being heard count too: tapping while talking sends everything said, not just what has landed.
  const heard = dictation.state !== 'idle' ? els.interim.textContent.trim() : '';
  const text = els.transcript.value.trim() || heard;
  if (!text) return;
  busy = true;
  els.create.disabled = true;
  endKeyboardVoice();
  if (dictation.state !== 'idle') {
    const before = els.transcript.value;
    dictation.stop();
    await waitForIdle();
    // The phone didn't finish those last words in time: keep them as heard rather than drop them.
    if (heard && els.transcript.value === before) setTranscript(appendSegment(els.transcript.value, heard));
  }
  const finalText = els.transcript.value.trim() || text;
  try {
    if (mode() === 'polish') return await createPolish(finalText);
    if (mode() === 'carer') return await createCarePlan(finalText);
    // Media statements go out in public: always the most thorough model.
    if (mode() === 'media') return await withModel(BEST_MODEL, () => createDoc('media', finalText));
    // An expert opinion goes out under the vet's name, often to people who will act on it: the most thorough model too.
    if (mode() === 'opinion') return await withModel(BEST_MODEL, () => createDoc('opinion', finalText));
    if (DOC_KINDS[mode()]) return await createDoc(mode(), finalText);
    if (!(await ensureProvider())) {
      if (finalText === EXAMPLE_DICTATION.trim()) return showNotes([newlyMade(normaliseNote(EXAMPLE_NOTE))], true);
      if (finalText === EXAMPLE_BATCH_DICTATION.trim()) return showNotes(EXAMPLE_BATCH_NOTES.map((n) => newlyMade(normaliseNote(n))), true);
      banner(NO_CLAUDE, 'info');
      return;
    }
    if (sendPhotos().length && !provider.images) {
      banner('Photos can’t be sent from this version. Remove them to continue.', 'error');
      return;
    }
    banner('');
    const prompt = buildPrompt(finalText, { clinician: settings.clinician, photoCount: sendPhotos().length, drugs: settings.drugs });
    const result = await runWorking(
      'Writing the clinical notes',
      'Turning your words into SOAP notes.',
      (signal) => askJson(prompt, signal, { images: sendPhotos() }),
    );
    const list = normaliseResult(extractJson(result), finalText).map(newlyMade);
    if (!list.length) throw new AiError('empty', '');
    for (const n of list) if (!n.visit.type) n.visit.type = NOTE_TYPES.consult.title;
    madeFrom.vet = { text: els.transcript.value, notes: list };
    showNotes(list, false);
  } catch (e) {
    showView('record');
    els.create.focus();
    if (e && e.code === 'cancelled') toast('Stopped. Your dictation is still here.');
    else {
      banner(friendly(e), 'error');
      if (e && (e.code === 'bad_key' || e.code === 'forbidden') && provider && provider.id === 'key') openSettings(friendly(e));
    }
  } finally {
    busy = false;
    updateCreateState();
  }
}

els.create.addEventListener('click', createNote);
els.stop.addEventListener('click', () => aborter && aborter.abort());
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && !els.views.record.hidden && !els.create.disabled) {
    e.preventDefault();
    createNote();
  }
  if (e.key === 'Escape' && !els.views.working.hidden && aborter) aborter.abort();
});

/* ---------------- note view ---------------- */

function showNotes(list, example) {
  resetFeedback();
  if (!example) remember('notes', list, list[0] && (list[0].patient.name || list[0].patient.species));
  for (const n of list) if (settings.clinician && !n.visit.clinician) n.visit.clinician = settings.clinician;
  notes = list;
  current = 0;
  isExample = example;
  careSheet = null;
  renderNote();
  els.noteBanner.textContent = example
    ? inClaude
      ? 'This is the example note. Dictate your own consult to see Claude write one.'
      : 'This is the example note. In the Claude app, Wildlife Welfare Companion writes notes like this from your own dictation.'
    : '';
  els.noteBanner.hidden = !example;
  showView('note');
  els.noteTitle.focus();
}

const value = (v, suffix = '') => (v ? el('span', { class: 'v', text: v + suffix }) : el('span', { class: 'v nr', text: NOT_RECORDED }));
const kv = (k, v, suffix, flag) =>
  el('div', { class: 'kv' + (flag ? ' flag' : '') }, [
    el('span', { class: 'k' }, [k, flag ? el('span', { class: 'pill', text: flag === 'high' ? 'High' : 'Low' }) : null]),
    value(v, suffix),
  ]);
const list = (items, ordered = false) =>
  items.length ? el(ordered ? 'ol' : 'ul', {}, items.map((x) => el('li', { text: x }))) : el('p', { class: 'nr', text: NOT_RECORDED });

function soap(letter, title, body) {
  return el('section', { class: 'soap' }, [
    el('div', { class: 'letter', 'aria-hidden': 'true', text: letter }),
    el('div', { class: 'soap-body' }, [el('h2', { text: title }), ...[].concat(body)]),
  ]);
}

function renderAnimals() {
  els.animals.hidden = notes.length < 2;
  els.animals.replaceChildren(
    ...notes.map((n, i) =>
      el('button', {
        type: 'button',
        class: 'animal' + (i === current ? ' on' : ''),
        'aria-current': i === current ? 'true' : null,
        onclick: () => {
          current = i;
          careSheet = null;
          renderNote();
          els.noteTitle.focus();
        },
      }, [el('span', { class: 'n', text: String(i + 1) }), el('span', { text: n.patient.name || `Animal ${i + 1}` })]),
    ),
  );
}

let checkItems = []; // the questions on the clinical note now on screen
let gapItems = []; // what a full record would ideally also have (optional)
/** One review strip, as on Live: slim until tapped, then what to check and what would be nice to add, with Edit to update. */
function renderReview(box, prefix, checks, nice, titles, always = false) {
  const none = !checks.length && !nice.length;
  box.hidden = none && !always;
  box.dataset.tone = checks.length ? 'warn' : 'calm';
  $(`${prefix}-title`).textContent = none ? 'Add or change anything' : titles[0];
  const count = [checks.length && `${checks.length} to check`, nice.length && `${nice.length} idea${nice.length === 1 ? '' : 's'}`].filter(Boolean).join(' · ');
  $(`${prefix}-sub`).textContent = count;
  $(`${prefix}-label`).textContent = none ? 'Add or change' : titles[1] || 'Edit';
  const ideas = $('gap-wrap');
  if (prefix === 'review-open' && ideas) ideas.hidden = !nice.length;
}
function renderChecks(n, local) {
  const items = [...n.check.map((t) => ({ t, auto: false })), ...local.checks.map((t) => ({ t, auto: true }))];
  checkItems = items.map((x) => x.t);
  els.checkList.replaceChildren(
    ...items.map(({ t, auto }) => el('li', { class: 'check-item' }, [el('span', { class: 'check-text' }, [auto ? el('span', { class: 'tag', title: 'Worked out on this device', text: 'Auto' }) : null, t])])),
  );
}

// Answer all the questions at once: one tap opens them with the mic already listening, then one quick AI call fixes
// the notes. Notes the vet has edited by hand are fixed as text, so their edits stay.
const DOSE_WORDS = /\b(mg|ml|mL|dose|tablet|inject|antibiotic|meloxicam|metacam|\d+\s*(mg|ml|kg))\b/i;
async function fixNotes(questions, answers) {
  if (busy) return;
  if (!(await ensureProvider())) return toast(NO_CLAUDE);
  const idx = current;
  const edited = els.plain.value !== plainAtRender;
  const before = els.plain.value;
  busy = true;
  try {
    const job = (signal) =>
      edited ? provider.generate(buildNotesAnswerPrompt(before, questions, answers), signal) : askJson(buildRevisionPrompt(notes[idx], questions, answers), signal);
    const run = () => runWorking('Updating the notes', 'Putting what you said in the right places.', job, 'Usually under 15 seconds');
    // Quick, unless an answer mentions a drug or dose: those keep the chosen model.
    const reply = DOSE_WORDS.test(answers) ? await run() : await withModel(QUICK_MODEL, async () => (await ensureProvider(), run()));
    // The words it was made from now include the answers, so the carer plan and anything else made next has them too.
    setTranscript(appendSegment(els.transcript.value, `Answers: ${answers}`));
    if (edited) {
      const text = String(reply || '').replace(/^```[a-z]*\n?|```$/g, '').trim();
      if (!text) throw new AiError('empty', '');
      els.plain.value = text;
      noteEdited();
      els.checks.hidden = true;
      showView('note');
      fitPlain();
    } else {
      const [updated] = normaliseResult(extractJson(reply), els.transcript.value);
      if (!updated) throw new AiError('empty', '');
      notes[idx] = stampEdited(updated, notes[idx]);
      careSheet = null;
      current = idx;
      renderNote();
      showView('note');
    }
    toast(`Notes updated.${edited ? lostNote(before, els.plain.value) : ''}`, edited ? { label: 'Undo', run: () => { els.plain.value = before; fitPlain(); } } : undefined);
  } catch (e) {
    showView('note');
    toast(e && e.code === 'cancelled' ? 'Stopped. The notes haven’t changed.' : friendly(e));
  } finally {
    busy = false;
  }
}

// What a full record would ideally have, worked out on the device from the empty fields. Shown collapsed.
function noteGaps(n) {
  const p = n.patient;
  const vt = n.objective.vitals;
  const euth = /euthanasia/i.test(n.visit.type);
  return [
    [!p.name && !p.animal_id, 'Name or animal ID'],
    [!p.species, 'Species'],
    [!p.sex, 'Sex'],
    [!p.age, 'Age or life stage'],
    [!p.weight_kg, 'Weight'],
    [!euth && !vt.temp_c, 'Temperature'],
    [!euth && !vt.hr_bpm, 'Heart rate'],
    [!euth && !vt.rr_bpm, 'Respiratory rate'],
    [!vt.bcs, 'Body condition score'],
    [!euth && !vt.mm_crt, 'Mucous membranes and CRT'],
    [!euth && !vt.hydration, 'Hydration'],
    [!n.subjective, 'History or reason for visit'],
    [!n.assessment.problems.length, 'Assessment'],
    [!(n.plan.procedures.length || n.plan.diagnostics.length || n.plan.treatments.length || n.plan.hospital_plan.length || n.plan.home_care.length || n.plan.follow_up.length), 'Plan'],
    [!euth && !n.plan.follow_up.length, 'Follow-up or recheck'],
    [!n.visit.clinician, 'Vet name (set it once in Settings)'],
  ].filter(([missing]) => missing).map(([, label]) => label);
}
function renderGaps(n) {
  gapItems = withoutRepeats(checkItems, noteGaps(n)); // nothing a question already asks about
  // Tapping an idea opens Edit with it started in the box.
  $('gap-list').replaceChildren(...gapItems.map((g) => el('li', {}, [el('button', { type: 'button', class: 'chip-btn', onclick: () => { openAnswers({ type: 'notes' }, checkItems, gapItems); addToBox(starterFor(g)); } }, `+ ${g}`)])));
  renderReview(els.checks, 'review-open', checkItems, gapItems, ['Review before saving', 'Edit notes'], true);
}

function renderNote() {
  const n = currentNote();
  if (!n) return;
  const p = n.patient;
  const vt = n.objective.vitals;
  const local = localChecks(n);
  renderAnimals();
  renderChecks(n, local);
  renderGaps(n);
  // Pigeons get a kind word for the vet (shown on screen only, never in the clinical record).
  let factBox = $('note-fact');
  if (!factBox) {
    factBox = el('div', { id: 'note-fact' });
    $('note').after(factBox);
  }
  factBox.replaceChildren(...[pigeonFact(`${p.species} ${p.name} ${n.subjective}`)].filter(Boolean));
  els.noteTitle.textContent = n.visit.type || 'Clinical note';
  showStamps('note-stamps', n.stamps);
  els.care.hidden = /euthanasia/i.test(n.visit.type);

  const patient = el('div', { class: 'patient' }, [
    el('p', { class: 'pname' }, [
      el('strong', { text: p.name || p.species || 'Patient' }),
      el('span', { text: [p.name ? p.species : '', p.breed].filter(Boolean).join(' · ') }),
    ]),
    el('div', { class: 'grid' }, [
      p.sex && kv('Sex', p.sex), p.age && kv('Age', p.age), p.weight_kg && (Number(p.weight_kg) < 1 ? kv('Weight', Math.round(Number(p.weight_kg) * 1000), ' g') : kv('Weight', p.weight_kg, ' kg')), p.animal_id && kv('Animal ID', p.animal_id),
      p.microchip && kv('Microchip', p.microchip), p.intake_type && kv('Intake', p.intake_type), n.visit.clinician && kv('Clinician', n.visit.clinician),
    ].filter(Boolean)),
  ]);

  const vitals = el('div', { class: 'vitals' }, [
    kv('Temp', vt.temp_c, vt.temp_c && !/°/.test(vt.temp_c) ? ' °C' : '', local.flags.temp_c),
    kv('HR', vt.hr_bpm, vt.hr_bpm && /^\d+$/.test(vt.hr_bpm) ? ' bpm' : '', local.flags.hr_bpm),
    kv('RR', vt.rr_bpm, vt.rr_bpm && /^\d+$/.test(vt.rr_bpm) ? ' bpm' : '', local.flags.rr_bpm),
    kv('BCS', vt.bcs), kv('MM / CRT', vt.mm_crt), kv('Hydration', vt.hydration),
  ].filter((x) => !x.querySelector('.nr')));

  // A quick shorthand dictation should read as a finished note: only show what was said.
  const exam = [];
  if (vitals.children.length) exam.push(vitals);
  if (n.objective.findings.length) exam.push(list(n.objective.findings));
  if (n.objective.photo_findings.length || photosForNote().length) {
    exam.push(el('h3', { text: 'From photos' }));
    if (photosForNote().length) exam.push(el('div', { class: 'photo-list small' }, photosForNote().map((ph, i) => el('figure', { class: 'thumb' }, [el('img', { src: ph.url, alt: `Photo ${i + 1}` }), el('figcaption', { text: String(i + 1) })]))));
    if (n.objective.photo_findings.length) exam.push(list(n.objective.photo_findings));
  }

  // P in the order vets write it: given today, to continue, tests planned, home care, follow-up.
  const plan = [];
  const totals = new Map(local.doses.map((d) => [d.index, d]));
  // Said once: a dose already in the drug name ("per protocol") isn't repeated.
  const dose = (t) => (t.dose && t.drug.toLowerCase().includes(t.dose.toLowerCase()) ? '' : t.dose);
  const medItem = (t, i, given) =>
    el('li', {}, [
      el('strong', { text: t.drug || 'Unnamed drug' }),
      el('span', { class: 'regimen', text: (given ? [dose(t), t.route] : [dose(t), t.route, t.frequency, t.duration]).filter(Boolean).join(' · ') }),
      totals.has(i)
        ? el('span', { class: 'calc' }, [el('span', { class: 'tag', text: 'Calculated' }), `${totals.get(i).total} per dose (${totals.get(i).working}). Confirm.`])
        : null,
    ]);
  const meds = (given) => n.plan.treatments.map((t, i) => [t, i]).filter(([t]) => (t.when === 'given') === given);
  const givenMeds = meds(true);
  const contMeds = meds(false);
  // The order vets write P: diagnostics, treatment, take-home meds, carer instructions, follow-up.
  if (n.plan.diagnostics.length) plan.push(el('h3', { text: 'Diagnostics' }), list(n.plan.diagnostics));
  if (n.plan.procedures.length || givenMeds.length) {
    plan.push(el('h3', { text: 'Treatment given' }));
    if (n.plan.procedures.length) plan.push(list(n.plan.procedures));
    if (givenMeds.length) plan.push(el('ul', { class: 'meds' }, givenMeds.map(([t, i]) => medItem(t, i, true))));
  }
  if (contMeds.length) plan.push(el('h3', { text: 'Dispensed' }), el('ul', { class: 'meds' }, contMeds.map(([t, i]) => medItem(t, i, false))));
  if (n.plan.hospital_plan.length) plan.push(el('h3', { text: 'Hospitalisation plan' }), list(n.plan.hospital_plan));
  if (n.plan.follow_up.length) plan.push(el('h3', { text: 'Follow-up' }), list(n.plan.follow_up));

  const assess = n.assessment.problems.length ? [list(n.assessment.problems, true)] : [];
  if (n.assessment.differentials.length) assess.push(el('h3', { text: 'Differentials' }), list(n.assessment.differentials));
  if (n.assessment.prognosis) assess.push(el('h3', { text: 'Prognosis' }), el('p', { text: n.assessment.prognosis }));

  els.note.replaceChildren(
    patient,
    ...(n.subjective ? [soap('S', 'History', el('p', { text: n.subjective }))] : []),
    ...(exam.length ? [soap('O', 'Examination', exam)] : []),
    ...(assess.length ? [soap('A', 'Assessment', assess)] : []),
    ...(plan.length ? [soap('P', 'Plan', plan)] : []),
    ...(n.welfare_notes ? [soap('W', 'Welfare notes', el('p', { text: n.welfare_notes }))] : []),
  );
  // Discharge instructions stay out of the clinical record; they become the carer's plain-English plan.
  $('discharge-note').hidden = !n.plan.home_care.length || els.care.hidden;

  const sec = pmsSections(n);
  els.plain.value = sec.clinical;
  plainAtRender = sec.clinical;
  $('polish').hidden = true;
  requestAnimationFrame(() => fitPlain());
  renderPms(sec);
  els.copy.lastChild.textContent = 'Copy';
}

// The full text is always on show, sized to fit so nothing hides behind a scroll.
function fitPlain() {
  els.plain.style.height = 'auto';
  els.plain.style.height = els.plain.scrollHeight + 4 + 'px';
}
els.plain.addEventListener('input', fitPlain);
// Edited by hand: the note keeps when. Putting a page back after a refresh isn't an edit.
function noteEdited() {
  if (restoring || !notes[current]) return;
  notes[current] = stampEdited(notes[current]);
  showStamps('note-stamps', notes[current].stamps);
}
els.plain.addEventListener('input', noteEdited);

// Photos belong to the consult; only show them on single-animal notes to avoid implying which animal they show.
const photosForNote = () => (notes.length === 1 ? photos : []);

// Prescriptions and reminders each get their own box, shown in full, with Copy top right.
function renderPms(sec) {
  const rows = [
    ['Prescriptions', 'prescriptions'],
    ['Reminders', 'reminders'],
  ].filter(([, key]) => sec[key]);
  els.pmsRows.replaceChildren(
    ...rows.map(([label, key]) => {
      const btn = el('button', { type: 'button', class: 'btn small ghost copy-top', 'aria-label': `Copy ${label.toLowerCase()}` }, 'Copy');
      btn.addEventListener('click', async () => {
        const ok = await copyText(sec[key]);
        btn.textContent = ok ? 'Copied ✓' : 'Copy';
        if (ok) toast(`${label} copied. Paste into that field in your system.`);
        setTimeout(() => (btn.textContent = 'Copy'), 2500);
      });
      return el('section', { class: 'plain-sec pms-part' }, [
        el('div', { class: 'sec-head' }, [el('h2', { text: label }), btn]),
        el('pre', { class: 'pms-full', text: sec[key] }),
      ]);
    }),
  );
}

els.copy.addEventListener('click', async () => {
  const ok = await copyText(els.plain.value, els.plain);
  if (ok) {
    els.copy.lastChild.textContent = 'Copied ✓';
    toast('Copied. Paste it into the clinical notes in your PMS.');
    setTimeout(() => (els.copy.lastChild.textContent = 'Copy'), 2500);
  } else toast('Text selected. Press Ctrl+C, or long-press and choose Copy.');
});

// Add more info: back to the dictation with everything kept, ready to add what was missed.
// Add more info: a small sheet over the result. What they add joins the original dictation and the record is
// rewritten in place, so nobody has to go back, find the end of the text and press Create again.
const more = $('more');
const moreText = $('more-text');
const moreMic = $('more-mic');
const moreHelp = $('more-help');
let moreVoice = null;
const MORE_HELP = 'It’s added to what you already said and the record is rewritten.';
// "Change": a finished care plan or document is edited in place, by voice or typing; the rest stays as it was.
let amendTarget = null;
const MORE_TEXT = {
  answer: { title: 'Update', placeholder: 'What would you like to add or change?', go: 'Update' },
  add: { title: 'Review before saving', placeholder: 'What would you like to add or change?', go: 'Update notes' },
  amend: { title: 'Edit', placeholder: 'e.g. Feeds every 3 hours, not 4. She weighs 130 grams now.', go: 'Make change' },
};
const AMEND_HELP = 'Say or type what to change or add. Everything else stays as it is.';
const ANSWER_HELP = 'Answer them in order. Skip any you don’t know.';
// The review questions show at the top of the sheet in a collapsible list: open when the person came to answer
// them, closed when they came to change something (they can still open it and answer any).
let answerQs = null; // the questions on show
let answerNice = []; // optional things that would be nice to add (clinical notes)
let answerMode = false; // came from the review card to answer them
// What a suggestion is about, so "Clinician name?" and "Vet name" don't both show.
const SUGG_TOPICS = [
  ['vet', /clinician|vet name|veterinarian|\bvet\b.*name/i],
  ['weight', /\bweigh|\bweight|\bkg\b/i],
  ['temp', /\btemp/i],
  ['hr', /heart rate|\bhr\b|pulse/i],
  ['rr', /resp|breath|\brr\b/i],
  ['hydration', /hydrat/i],
  ['bcs', /body condition|\bbcs\b/i],
  ['mm', /mucous|\bcrt\b|capillary/i],
  ['sex', /\bsex\b/i],
  ['age', /\bage\b|life stage/i],
  ['species', /species/i],
  ['id', /animal id|\bname or\b/i],
  ['follow', /follow-up|recheck/i],
];
const topicsOf = (t) => SUGG_TOPICS.filter(([, re]) => re.test(t)).map(([k]) => k);
/** Optional extras with anything a question already covers taken out. */
function withoutRepeats(qs, nice) {
  const covered = new Set((qs || []).flatMap(topicsOf));
  return [...new Set(nice)].filter((g) => !topicsOf(g).some((k) => covered.has(k)));
}
// Tapping a suggestion puts a starter for it in the box, ready to finish by typing (or the person just says it).
function addToBox(starter) {
  stopMoreToEdit();
  const v = moreText.value.replace(/\s+$/, '');
  moreText.value = v ? `${v}\n${starter}` : starter;
  moreText.focus();
  moreText.setSelectionRange(moreText.value.length, moreText.value.length);
  $('more-go').disabled = false;
}
const starterFor = (label) => `${label.replace(/\s*\(.*?\)\s*/g, ' ').replace(/[?.]\s*$/, '').trim()}: `;
function showQuestions(qs, open = false, nice = []) {
  answerQs = qs && qs.length ? [...new Set(qs)] : null;
  answerNice = withoutRepeats(answerQs, nice || []);
  const any = Boolean(answerQs || answerNice.length);
  $('more-qs').hidden = !any;
  $('qs-check').hidden = !answerQs;
  $('qs-nice').hidden = !answerNice.length;
  $('more-questions').replaceChildren(
    ...(answerQs || []).map((q, i) =>
      el('li', {}, [
        el('button', { type: 'button', class: 'sugg', onclick: () => addToBox(`${i + 1}. `) }, [el('span', { class: 'sugg-num', text: String(i + 1) }), el('span', { class: 'sugg-text', text: q })]),
      ]),
    ),
  );
  $('more-nice').replaceChildren(...answerNice.map((g) => el('li', {}, [el('button', { type: 'button', class: 'chip-btn', onclick: () => addToBox(starterFor(g)) }, `+ ${g}`)])));
}
const numbered = (qs) => qs.map((q, i) => `${i + 1}. ${q}`).join('\n');
/** Answer every review question at once: the questions on show, the mic already listening, one tap to fix. */
function openAnswers(target, qs, nice = []) {
  if (busy || (!qs.length && !nice.length)) return;
  amendTarget = target;
  renderMopDirections(false);
  answerMode = true;
  showQuestions(qs, true, nice);
  const t = MORE_TEXT.answer;
  $('more-title').textContent = t.title;
  moreText.placeholder = qs.length ? t.placeholder : 'Say what you have, for example: weighs 6.2 kilos, temp 38.4.';
  $('more-title').textContent = updateTitle(target);
  $('more-go').textContent = target.type === 'notes' ? 'Update notes' : target.type === 'care' ? 'Update plan' : 'Update';
  addMoreInfo(true);
}
const updateTitle = (target) =>
  !target || target.type === 'notes'
    ? 'Review before saving'
    : target.type === 'care'
      ? 'Change the plan'
      : currentDoc && (currentDoc.kind === 'witness' || currentDoc.kind === 'opinion')
        ? 'Review before signing'
        : 'Review before sending';
function openMore(target) {
  answerMode = false;
  showQuestions(target && target.type === 'doc' && currentDoc ? currentDoc.d.check : null);
  amendTarget = target;
  renderMopDirections(Boolean(target && target.type === 'doc' && currentDoc && currentDoc.kind === 'mop'));
  const t = MORE_TEXT[target ? 'amend' : 'add'];
  $('more-title').textContent = updateTitle(target);
  moreText.placeholder = answerQs ? 'Say a change, or answer by number.' : t.placeholder;
  $('more-go').textContent = t.go;
  addMoreInfo(true);
}
function changePlan() {
  if (busy) return;
  openMore({ type: 'care' });
}
function changeDoc() {
  if (busy || !currentDoc) return;
  openMore({ type: 'doc' });
}
function addMoreInfo(keepTarget) {
  if (keepTarget !== true) {
    amendTarget = null;
    answerMode = false;
    // From the clinical note: its review questions, ready to answer if wanted.
    showQuestions(!$('view-note').hidden ? checkItems : null, false, !$('view-note').hidden ? gapItems : []);
    $('more-title').textContent = 'Review before saving';
    renderMopDirections(false);
    $('more-title').textContent = MORE_TEXT.add.title;
    moreText.placeholder = MORE_TEXT.add.placeholder;
    $('more-go').textContent = MORE_TEXT.add.go;
  }
  moreText.value = pendingMore; // words typed before a refresh come back
  pendingMore = '';
  $('more-go').disabled = !moreText.value.trim();
  const helpText = answerMode ? ANSWER_HELP : amendTarget ? AMEND_HELP : MORE_HELP;
  moreHelp.textContent = keyboardVoice ? `${keyboardTip()} ${helpText}` : 'Tap the mic, or type';
  more.showModal();
  if (keyboardVoice) moreText.focus(); // inside the tap, so the phone keyboard (and its mic key) opens straight away
  else startMoreVoice();
}
function startMoreVoice() {
  if (moreVoice && moreVoice.state !== 'idle') return moreVoice.stop();
  // Only one recogniser can hold the mic: let go of the front page's first.
  if (dictation.state !== 'idle') dictation.cancel();
  moreVoice = new Dictation({ lang: CONFIG.speechLang });
  moreVoice.onfinal = (t) => {
    setValueKeepCaret(moreText, appendSegment(moreText.value, t));
    $('more-interim').textContent = '';
    $('more-go').disabled = !moreText.value.trim();
  };
  // Show the words as they're heard, so it's clear the mic is picking them up.
  moreVoice.oninterim = (t) => {
    $('more-interim').textContent = t;
    if (t) $('more-go').disabled = false;
  };
  moreVoice.onstate = (st) => {
    moreMic.setAttribute('aria-pressed', String(st !== 'idle'));
    more.dataset.mic = st;
    moreHelp.textContent = st === 'starting' ? 'One moment…' : st === 'listening' ? 'Listening…' : 'Tap the mic, or type';
    if (st === 'listening') cueListening();
  };
  moreVoice.onerror = (c) => (moreHelp.textContent = speechErrorMessage(c));
  unlockAudio();
  moreVoice.start();
}
// The change box listens as soon as it opens; tapping into it to fix something stops the mic, keeping the words.
function stopMoreToEdit() {
  if (!moreVoice || moreVoice.state === 'idle') return;
  const pending = $('more-interim').textContent.trim();
  moreVoice.stop();
  landPending(moreVoice, pending, moreText, () => ($('more-go').disabled = !moreText.value.trim()));
}
for (const ev of ['pointerdown', 'touchstart', 'mousedown', 'focus']) moreText.addEventListener(ev, stopMoreToEdit, { passive: true });
moreMic.addEventListener('click', () => {
  if (keyboardVoice) {
    moreText.focus();
    moreHelp.textContent = `${keyboardTip()} ${amendTarget ? AMEND_HELP : MORE_HELP}`;
    return;
  }
  startMoreVoice();
});
// On a phone the keyboard covers the bottom of the screen without shrinking the page: size the sheet to what's left
// above it, so the suggestions and Update can always be scrolled to.
function fitMoreToKeyboard() {
  const vv = window.visualViewport;
  if (!vv || !more.open) return;
  const hidden = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
  more.style.marginBottom = hidden > 80 ? `${hidden}px` : '';
  more.style.maxHeight = hidden > 80 ? `${Math.round(vv.height - 8)}px` : '';
}
if (window.visualViewport) {
  window.visualViewport.addEventListener('resize', fitMoreToKeyboard);
  window.visualViewport.addEventListener('scroll', fitMoreToKeyboard);
}
more.addEventListener('close', () => {
  more.style.marginBottom = '';
  more.style.maxHeight = '';
  if (moreVoice) moreVoice.cancel();
  $('more-interim').textContent = '';
});
// Update while still listening: stop, wait for the last words to land, then update. Nothing said is lost.
$('more-go').addEventListener('click', async (e) => {
  if (!moreVoice || moreVoice.state === 'idle') return;
  e.preventDefault();
  const pending = $('more-interim').textContent.trim();
  const before = moreText.value;
  moreVoice.stop();
  const t0 = Date.now();
  while (moreVoice.state !== 'idle' && Date.now() - t0 < 2500) await new Promise((res) => setTimeout(res, 60));
  // Only if the phone never finished those last words: otherwise they'd go in twice.
  if (pending && moreText.value === before) moreText.value = appendSegment(moreText.value, pending);
  if (moreText.value.trim() || (amendTarget && mopDirectionText())) more.close('go');
});
$('more-cancel').addEventListener('click', () => more.close());
moreText.addEventListener('input', () => ($('more-go').disabled = !moreText.value.trim() && !(amendTarget && mopDirectionText())));
more.addEventListener('close', async () => {
  const typed = moreText.value.trim();
  const picked = amendTarget ? mopDirectionText() : '';
  const extra = [typed, picked].filter(Boolean).join('\n\n');
  const qs = answerQs;
  const nice = answerNice;
  const answering = answerMode;
  showQuestions(null);
  answerMode = false;
  if (more.returnValue !== 'go' || !extra) return;
  more.returnValue = '';
  if (amendTarget && amendTarget.type === 'check') return checkSaid(extra, qs);
  if (answering && amendTarget && amendTarget.type === 'notes') return fixNotes([...(qs || []), ...nice.map((g) => `(optional, if given) ${g}`)], typed);
  if (answering && qs && amendTarget) return amend(amendTarget, `Answers to the review questions. Put each answer where it belongs and remove that question from "check"; leave any question that wasn't answered.\n${numbered(qs)}\nAnswers: ${typed}`);
  // A change can also answer some of the questions on show ("1. adult"), so they go along for reference.
  const withQs = (t) => (qs ? `${t}\n\nThe review questions on show were (the person may have answered some of them by number):\n${numbered(qs)}` : t);
  if (amendTarget) {
    if (picked) keepMopPicks();
    return amend(amendTarget, withQs(extra));
  }
  setTranscript(appendSegment(els.transcript.value, qs ? `${extra} (answering the review questions: ${qs.join(' ')})` : extra));
  if (isQuickUpdate(extra) && settings.model !== QUICK_MODEL) await withModel(QUICK_MODEL, () => createNote());
  else await createNote();
});
more.addEventListener('click', (e) => e.target === more && more.close()); // tap outside to cancel
// Sending notes straight into the practice system is on the way.
$('push-soap').addEventListener('click', () => toast('Coming soon: send these notes straight into your practice management system (PMS).'));
// Back to the dictation, words kept. Adding more now happens from the review card.
els.back.addEventListener('click', () => (busy ? null : trail.back(() => showView('record'))));

/* MOP plans: quick directions the hotline operator (or a carer or vet) can set from dropdowns. The first option
   always leaves the plan as written, which by default means no food or water unless the notes said otherwise. */
const MOP_DIRECTIONS = [
  { id: 'food', label: 'Food and water', options: [
    ['', 'As in the plan (none unless you said so)'],
    ['No food or water at all until it reaches the rescuer, vet or shelter.', 'No food or water'],
    ['Put a shallow dish of water in the box, but never force water or drip it into its mouth. No food.', 'Water available, never forced'],
    ['Leave some of its natural food in the box (for example the leaves, grass or flowers it was found with) and a shallow dish of water. Never force food or water, and no milk, bread or pet food.', 'Natural food and water available'],
    ['Do not feed it: the rescuer will bring the right food. Water only if it is an adult and drinks on its own from a shallow dish.', 'Rescuer brings food'],
  ] },
  { id: 'warmth', label: 'Warmth', options: [
    ['', 'As in the plan'],
    ['Give gentle warmth: a hot water bottle filled with warm (not boiling) water, wrapped in a towel, under half the box so it can move away from the heat.', 'Gentle warmth (wrapped hot water bottle)'],
    ['Keep it cool: shade, airflow and no added heat, as it may be overheated.', 'Keep it cool'],
    ['Room temperature only, no added heat.', 'Room temperature'],
  ] },
  { id: 'handling', label: 'Handling', options: [
    ['', 'As in the plan'],
    ['Contain it in a covered box or carrier with air holes, lined with a towel, handling it as little as possible with a thick towel or gloves.', 'Contain in a covered box'],
    ['Do not touch or move it. Keep people and pets well back and watch from a distance so you know where it is.', 'Do not touch, watch from a distance'],
    ['Leave it where it is: its parents are likely nearby. Keep pets and people away and watch from a distance.', 'Leave it where it is'],
    ['Put it back where it was found, somewhere safe and off the ground (for example a low branch or shrub), then watch from a distance for its parents.', 'Put it back for its parents'],
  ] },
  { id: 'next', label: 'Where it goes next', options: [
    ['', 'As in the plan'],
    ['A rescuer will come and collect it.', 'A rescuer will collect it'],
    ['Take it to the nearest vet as soon as possible. Vets treat injured wildlife for free.', 'Take it to a vet'],
    ['Take it to the wildlife shelter or carer we arranged.', 'Take it to a shelter or carer'],
    ['Keep it as described and wait for us to call back with where it goes.', 'Wait for a call back'],
  ] },
  { id: 'checks', label: 'Checking on it', options: [
    ['', 'As in the plan'],
    ['Leave it covered and quiet. Check on it once an hour by listening, without opening the box.', 'Check hourly without opening'],
    ['Leave it covered and quiet, and don’t check on it until help arrives unless something changes.', 'Leave it alone until help arrives'],
  ] },
];
let mopPicks = {};
// In the Change dialog for a MOP plan: the directions sit under the mic and text box. Say it, type it, pick it, or all three.
function renderMopDirections(show) {
  $('mop-dir').hidden = !show;
  if (!show) return;
  $('mop-dir-grid').replaceChildren(...MOP_DIRECTIONS.map((d) => {
    const sel = el('select', { id: `mop-dir-${d.id}` }, d.options.map(([, text], i) => el('option', { value: String(i), text })));
    sel.value = String(mopPicks[d.id] || 0);
    sel.addEventListener('change', () => ($('more-go').disabled = !moreText.value.trim() && !mopDirectionText()));
    return el('div', { class: 'field' }, [el('label', { for: `mop-dir-${d.id}`, text: d.label }), sel]);
  }));
}
/** The directions picked that differ from last time, as one instruction (empty if none changed). */
function mopDirectionText() {
  if ($('mop-dir').hidden) return '';
  const lines = MOP_DIRECTIONS.map((d) => {
    const i = Number(($(`mop-dir-${d.id}`) || {}).value) || 0;
    return i && i !== (mopPicks[d.id] || 0) ? `${d.label}: ${d.options[i][0]}` : '';
  }).filter(Boolean);
  return lines.length ? `The operator's directions. Follow them exactly: they replace anything in the plan they contradict, including the text to send and the "Food and water" section, unless one is unsafe for this species, in which case keep the safe advice and add a check.\n${lines.join('\n')}` : '';
}
function keepMopPicks() {
  for (const d of MOP_DIRECTIONS) mopPicks[d.id] = Number(($(`mop-dir-${d.id}`) || {}).value) || 0;
}

/** Apply a spoken or typed change to the plan or document on screen. */
async function amend(target, change) {
  if (busy) return;
  const isCare = target.type === 'care';
  const current = isCare ? careSheet : currentDoc && currentDoc.d;
  if (!current) return;
  const what = isCare ? 'care plan' : DOC_KINDS[currentDoc.kind].label.toLowerCase();
  const view = isCare ? 'care' : 'doc';
  busy = true;
  try {
    const run = async () => {
      if (!(await ensureProvider())) throw new AiError('forbidden', NO_CLAUDE);
      return runWorking(isCare ? 'Updating the plan' : `Updating the ${what}`, 'Making your change and keeping the rest.', (signal) => askJson(buildAmendPrompt(what, isCare ? careForAmend(current) : withoutCage(current), change), signal));
    };
    // Always the chosen model (Detailed by default): a change has to reach every place it applies, which the fast model can miss.
    const reply = await run();
    const fromLibrary = isCare && careFrom === 'library';
    const fromSaved = isCare && careFrom === 'saved';
    // The words it was made from now include the change, so "Use the same notes for" picks it up too.
    // (A ready-made plan wasn't made from the dictation, so that stays as it is.)
    if (!fromLibrary && !fromSaved) setTranscript(appendSegment(els.transcript.value, `Change: ${change}`));
    // Only the changed parts come back: merge them into what's on screen.
    if (isCare) {
      const sheet = settleRehydration(current, syncCareWeights(current, normaliseCareSheet(mergeCareAmend(careForAmend(current), reply), fromLibrary ? null : SOURCE_IDS())));
      // Medicines already in the table stay as they were typed; one the change added or altered keeps to what was said.
      const typed = current.medications.map((m) => JSON.stringify(m));
      sheet.medications = sheet.medications.map((m) => (typed.includes(JSON.stringify(m)) ? m : asSaid(m, `${change} ${typed.join(' ')}`)));
      return await carePlanChanged(sheet, 'Updated.');
    } else {
      const d = keepCage(current, stampEdited(normaliseDocFor(currentDoc.kind, mergeAmend(current, reply)), current));
      if (!d.sections.length) throw new AiError('empty', '');
      const keep = savedId;
      showDoc(d, currentDoc.kind);
      if (d.cage) saveCageChart(d); // the chart on the cage shows the change too
      if (keep && store.updateSaved(keep, { doc: { kind: currentDoc.kind, d }, savedAt: Date.now() })) {
        savedId = keep;
        return toast('Updated your saved copy.');
      }
    }
    toast('Updated.');
  } catch (e) {
    showView(view);
    toast(e && e.code === 'cancelled' ? 'Stopped. Nothing was changed.' : friendly(e));
  } finally {
    busy = false;
  }
}
// The logo always goes home.
$('home').addEventListener('click', () => {
  if (busy) return;
  if (els.settings.open) els.settings.close();
  showView('record');
  els.mic.focus({ preventScroll: true });
});


/* ---------------- ready-made plans ---------------- */

// Standard care plans for common native animals by stage and weight (src/library-plans.js, loaded when first opened).
// They open instantly with no AI call. A library admin can change one with Change plan or edit it as text; the
// edited plan is kept on this device and shows instead of the original until it's reset.
let library = null;
let libraryPlan = null; // { id, text } of the ready-made plan on screen
const loadLibrary = async () => (library ||= (await import('./library-plans.js')).default);
const libraryAdmin = () => settings.libraryAdmin === true;
function libraryEntry(id) {
  for (const animal of library.animals) for (const plan of animal.plans) if (plan.id === id) return { animal, plan };
  return null;
}
/** Plans, on this tab or the one that suits. `again`: coming back to it, so the search stays as it was. */
async function openLibrary(tab = '', again = false) {
  if (busy) return;
  keepTyped(); // first, so the lists show it
  await loadLibrary();
  const edits = store.loadLibraryEdits();
  const note = $('library-note');
  note.hidden = region().code === 'vic';
  note.textContent = 'These plans follow Victorian guidance. Check Queensland rules and contacts before you use one.';
  // A to Z, each with the words it can be found by: its name, other names and stages.
  const animals = [...library.animals].sort((x, y) => x.name.localeCompare(y.name));
  $('library-list').replaceChildren(
    ...animals.map((a) =>
      el('section', { class: 'lib-animal', 'data-find': [a.name, ...a.plans.flatMap((p) => [p.stage, p.sheet.species, p.sheet.animal])].join(' ').toLowerCase() }, [
        el('h2', { text: a.name }),
        el('ul', { class: 'lib-plans' }, a.plans.map((p) =>
          el('li', {}, [
            el('button', { type: 'button', class: 'lib-plan', onclick: () => openLibraryPlan(p.id) }, [
              el('span', { class: 'lib-stage', text: p.stage }),
              el('span', { class: 'lib-weight', text: p.weight }),
              edits[p.id] ? el('span', { class: 'tag', text: 'Edited' }) : null,
            ]),
          ]),
        )),
      ]),
    ),
  );
  if (!again) $('lib-find').value = '';
  findLibrary();
  renderSaved();
  renderRecent();
  // Opens on Saved when there's something saved, otherwise Recent, otherwise the ready-made plans. If the last thing made
  // is from today and isn't saved, it opens on Recent, where it is.
  const newest = store.loadRecent()[0];
  const unsaved = Boolean(newest) && Date.now() - newest.at < 864e5 && !store.savedCopy(newest);
  showLibTab(LIB_TABS[tab] ? tab : store.loadSaved().length && !unsaved ? 'saved' : newest ? 'recent' : 'ready');
  showView('library');
  $('library-title').focus();
}
// Plans: Saved, Recent and Ready-made, one slider.
const LIB_TABS = { saved: 'saved-plans', recent: 'recent-plans', ready: 'ready-plans', records: 'records-pane' };
let libTab = 'ready';
function showLibTab(name) {
  libTab = name;
  for (const [k, pane] of Object.entries(LIB_TABS)) {
    const tab = $(`lib-tab-${k}`);
    tab.setAttribute('aria-selected', String(k === name));
    tab.tabIndex = k === name ? 0 : -1;
    $(pane).hidden = k !== name;
  }
  if (name === 'records') loadRecordsUi().then((m) => m.renderRecords(), () => toast('Couldn’t open the records. Check your connection and try again.'));
}

// Which build this is (the commit), in Settings > Admin, to check a phone has the latest version.
$('build-id').textContent = __BUILD__ ? `Version ${__BUILD__}` : '';

// The front page's ready-made examples, for care plans.
async function fromLibrary(open) {
  if (busy) return;
  try {
    await loadLibrary();
  } catch {
    return toast('Couldn’t open the ready-made plans. Check your connection and try again.');
  }
  open();
}
$('home-ex-list').replaceChildren(...HOME_EXAMPLES.map((x) =>
  el('li', {}, [
    el('button', { type: 'button', class: 'lib-plan', onclick: () => fromLibrary(() => openLibraryPlan(x.id)) }, [
      el('span', { class: 'lib-stage', text: x.name }),
      el('span', { class: 'lib-weight', text: x.about }),
    ]),
  ]),
));
$('home-ex-all').addEventListener('click', () => fromLibrary(() => openLibrary('ready')));

/* ---------------- Department records ---------------- */

// One row per animal with the Department's codes, kept on this device (src/records.js, src/records-ui.js).
// The screen and its species list load the first time Records is opened.
let recordsUi = null;
async function loadRecordsUi() {
  recordsUi ||= import('./records-ui.js').catch((e) => {
    recordsUi = null;
    throw e;
  });
  const m = await recordsUi;
  m.setupRecords({ toast, deliver: deliverWord, copyText });
  return m;
}
async function addToRecords(source) {
  try {
    (await loadRecordsUi()).addFromPlan(source);
  } catch {
    toast('Couldn’t open the records. Check your connection and try again.');
  }
}
$('rec-add-care').addEventListener('click', () => careSheet && addToRecords({ sheet: careSheet }));
$('rec-add-doc').addEventListener('click', () => currentDoc && addToRecords({ doc: currentDoc.d }));
for (const k of Object.keys(LIB_TABS)) {
  $(`lib-tab-${k}`).addEventListener('click', () => {
    showLibTab(k);
    trail.note({ tab: k });
  });
}
function openLibraryPlan(id) {
  const e = libraryEntry(id);
  if (!e) return;
  libraryPlan = { id, text: e.plan.text };
  const sheet = normaliseCareSheet(store.loadLibraryEdits()[id] || e.plan.sheet, null);
  showCare(sheet, 'library', `Ready-made plan: ${e.animal.name.toLowerCase()}, ${e.plan.stage.toLowerCase()}, ${e.plan.weight}. Check it suits your animal, then use Edit plan to fit it.`);
}
// After Change plan on a ready-made plan: an admin's change updates the library on this device; anyone else gets
// their own copy (kept in Recent) and the library plan stays as it was.
function libraryChanged(changed) {
  // Their own version starts now; the shelter's edit to the ready-made plan is an edit.
  const sheet = libraryAdmin() && libraryPlan ? changed : newlyMade(changed);
  if (libraryAdmin() && libraryPlan) {
    store.saveLibraryEdit(libraryPlan.id, sheet);
    $('care-reset').hidden = false;
    toast('Saved to the ready-made plan on this device.');
  } else {
    // Their own version, under Plans > Saved; the ready-made plan stays as it was.
    const name = `${planName()} (my version)`.slice(0, 80);
    const entry = { id: `p${Date.now().toString(36)}`, name, sheet, savedAt: Date.now(), fromLibrary: libraryPlan ? libraryPlan.id : null };
    if (!store.savePlan(entry)) {
      remember('care', { sheet, from: 'library' }, sheet.animal);
      return toast('This device is out of space, so it’s kept in Recent only. Remove a saved plan to save it.');
    }
    libraryPlan = null;
    savedId = entry.id;
    showCare(sheet, 'saved', '', true);
    toast('Saved as your own version under Plans. The ready-made plan is unchanged.');
  }
}
$('open-library').addEventListener('click', () => openLibrary());
// Find an animal among the ready-made plans: every word typed must match its name, other names or stages.
function findLibrary() {
  const words = $('lib-find').value.toLowerCase().split(/\s+/).filter(Boolean);
  let shown = 0;
  for (const s of $('library-list').querySelectorAll('.lib-animal')) {
    const hit = words.every((w) => s.dataset.find.includes(w));
    s.hidden = !hit;
    if (hit) shown += 1;
  }
  $('lib-none').hidden = shown > 0;
}
$('lib-find').addEventListener('input', findLibrary);

/* ---------------- saved plans (favourites) ---------------- */

// A plan worth keeping is one tap away: the star on any care plan saves it on this device, under Plans in the
// header. Saved plans open instantly with no AI call, and a change made to one updates the saved copy.
let savedId = null; // the saved plan on screen, if it is one
const STAR_ON = '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z" fill="currentColor"/>';
const STAR_OFF = '<path d="M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z"/>';
function refreshSaveBtn() {
  const on = Boolean(savedId && store.loadSaved().some((x) => x.id === savedId));
  if (!on) savedId = null;
  const btn = $('care-save');
  btn.setAttribute('aria-pressed', String(on));
  btn.querySelector('svg').innerHTML = on ? STAR_ON : STAR_OFF;
  btn.querySelector('span').textContent = on ? 'Saved' : 'Save';
  if (careSheet) showStamps('care-stamps', careSheet.stamps);
}
const planName = () => els.careTitle.textContent.replace(/\u00a0/g, ' ').replace(/^(Care plan|Care at home)\s*(?::|\s-)\s*/i, '').trim() || 'Care plan';
function updateSavedPlan(sheet) {
  if (!savedId) return false;
  // Its name in Plans follows the title, unless they've given it a name of their own.
  const entry = savedEntry();
  const was = entry && entry.sheet ? String(entry.sheet.animal || '') : '';
  const follows = was && sheet.animal !== was && entry.name.replace(/^care plan\s*[:-]\s*/i, '').replace(/ \(my version\)$/, '') === was.slice(0, 80);
  return store.updateSaved(savedId, { sheet, savedAt: Date.now(), ...(follows ? { name: String(sheet.animal).slice(0, 80) } : {}) });
}
$('care-save').addEventListener('click', () => {
  if (!careSheet) return;
  if (savedId) {
    const entry = store.loadSaved().find((x) => x.id === savedId);
    store.removeSaved(savedId);
    savedId = null;
    refreshSaveBtn();
    toast('Removed from your saved plans.', entry ? { label: 'Undo', run: () => { store.savePlan(entry); savedId = entry.id; refreshSaveBtn(); } } : undefined);
    return;
  }
  const entry = { id: `p${Date.now().toString(36)}`, name: planName().slice(0, 80), sheet: careSheet, savedAt: Date.now() };
  if (!store.savePlan(entry)) return toast('This device is out of space. Remove a saved plan and try again.');
  savedId = entry.id;
  refreshSaveBtn();
  toast('Saved. Find it under Plans, the book at the top.');
});
function openSavedPlan(id, info = '') {
  setTimeout(() => refreshRemote(id), 0);
  const entry = store.loadSaved().find((x) => x.id === id);
  if (!entry) return;
  libraryPlan = null;
  if (entry.doc) {
    showDoc(keepCage(entry.doc.d, normaliseDocFor(entry.doc.kind, entry.doc.d)), entry.doc.kind, info);
    savedId = id;
    return;
  }
  savedId = id;
  showCare(normaliseCareSheet(entry.sheet, null), 'saved', info);
}
// Under each saved plan: that it's waiting for a vet, and when it was created, edited and shared. A plan from before
// these were kept shows when it was saved.
function savedLabel(p) {
  const { shared, ...own } = cleanStamps((p.sheet || p.doc.d).stamps) || {};
  const mine = stampText(own);
  return [
    p.sheet && p.remote ? 'Waiting for a vet to review' : '',
    p.shared ? `Shared with you ${dateTime(shared || p.savedAt)}` : '',
    mine || (p.shared ? '' : `Saved ${dateTime(p.savedAt)}`),
    shared && !p.shared ? `Shared ${dateTime(shared)}` : '',
  ].filter(Boolean).join(' · ');
}
// The dates under a row in Plans: each stays whole and they wrap neatly on a phone.
const rowDates = (cls, text) => el('span', { class: `row-dates ${cls}` }, text.split(' · ').map((t) => el('span', { text: t })));
let refreshingSaved = false;
function renderSaved() {
  // Plans sent for review: pick up the vet's changes in the background (a few at a time, once per visit).
  if (!refreshingSaved) {
    refreshingSaved = true;
    Promise.all(store.loadSaved().filter((p) => p.remote).slice(0, 10).map((p) => refreshRemote(p.id, true))).then((changed) => {
      if (changed.some(Boolean) && document.body.dataset.view === 'library') renderSaved();
      setTimeout(() => (refreshingSaved = false), 30000);
    });
  }
  const list = store.loadSaved();
  $('saved-empty').hidden = list.length > 0;
  $('saved-list').replaceChildren(
    ...list.map((p) => {
      const li = el('li', { class: 'saved-item' });
      const open = el('button', { type: 'button', class: 'lib-plan saved-open', onclick: () => openSavedPlan(p.id) }, [
        el('span', { class: 'lib-stage', text: keepBrackets(p.name) }),
        p.sheet ? rowPills('care', 'Care plan', p.sheet.stamps) : rowPills('doc', DOC_KINDS[p.doc.kind] ? DOC_KINDS[p.doc.kind].label : 'Document', p.doc.d.stamps),
        rowDates('lib-weight', savedLabel(p)),
      ]);
      // Two clear choices: change what the plan says, or change its name.
      const edit = el('button', { type: 'button', class: 'link saved-act', 'aria-label': `Edit ${p.name}`, onclick: () => { openSavedPlan(p.id); openTextEdit(); } }, 'Edit plan');
      const rename = el('button', { type: 'button', class: 'link saved-act', 'aria-label': `Rename ${p.name}` }, 'Rename');
      rename.addEventListener('click', () => {
        const input = el('input', { type: 'text', class: 'saved-name', 'aria-label': 'Plan name', maxlength: '80' });
        input.value = p.name;
        const done = () => {
          const name = input.value.trim();
          if (name && name !== p.name) store.updateSaved(p.id, { name });
          renderSaved();
        };
        input.addEventListener('keydown', (e) => {
          if (e.key === 'Enter') { e.preventDefault(); done(); }
          if (e.key === 'Escape') renderSaved();
        });
        const save = el('button', { type: 'button', class: 'btn small primary', onclick: done }, 'Save name');
        const cancel = el('button', { type: 'button', class: 'link', onclick: () => renderSaved() }, 'Cancel');
        li.replaceChildren(el('label', { class: 'sr-only', for: `rename-${p.id}`, text: 'Plan name' }), input, el('div', { class: 'saved-acts rename-acts' }, [save, cancel]));
        input.id = `rename-${p.id}`;
        input.focus();
        input.select();
      });
      const remove = el('button', { type: 'button', class: 'link saved-act', 'aria-label': `Remove ${p.name}` }, 'Remove');
      remove.addEventListener('click', () => {
        store.removeSaved(p.id);
        renderSaved();
        toast(`Removed ${p.name}.`, { label: 'Undo', run: () => { store.savePlan(p); renderSaved(); } });
      });
      li.append(open, el('div', { class: 'saved-acts' }, [p.sheet ? edit : null, rename, remove].filter(Boolean)));
      return li;
    }),
  );
}
$('library-back').addEventListener('click', () => trail.back(() => showView('record')));
$('care-reset').addEventListener('click', () => {
  if (!libraryPlan) return;
  store.clearLibraryEdit(libraryPlan.id);
  openLibraryPlan(libraryPlan.id);
  toast('Back to the original ready-made plan.');
});

// Edit plan: the plan as it reads, to change directly. Text boxes, one item per line; medicines and rehydration amounts as tables.
// A pick-list with "Write" at the end, which opens a box to type anything that isn't on the list. What someone typed
// stays in the box if they pick something else, and only what's showing is saved.
const WRITE = 'write';
function pickOrWrite(name, value, label, max, more = []) {
  const choices = [...MED_CHOICES[name], ...more];
  const known = !value || choices.includes(value);
  const pick = el('select', { 'aria-label': label }, [['', '-'], ...choices.map((c) => [c, CHOICE_LABELS[c] || c]), [WRITE, 'Write']].map(([v, t]) => el('option', { value: v, text: t })));
  pick.value = known ? value || '' : WRITE;
  // Long entries wrap, so the whole of it can be read.
  const box = el('textarea', { rows: '1', maxlength: String(max), 'aria-label': `${label}: write it`, placeholder: 'Write it here', hidden: known ? '' : null });
  box.value = known ? '' : value;
  const kept = el('input', { type: 'hidden', name, value: value || '' });
  const keep = () => {
    kept.value = pick.value === WRITE ? box.value.replace(/\s+/g, ' ').trim() : pick.value;
    growBox(box);
  };
  pick.addEventListener('change', () => {
    box.hidden = pick.value !== WRITE;
    keep();
    if (!box.hidden) box.focus();
  });
  box.addEventListener('input', keep);
  if (!known) requestAnimationFrame(() => growBox(box));
  return [pick, box, kept];
}
const vetSelect = (value, label) => {
  const box = el('select', { name: 'vet', 'aria-label': label }, [['', '-'], ['Y', 'Y'], ['N', 'N']].map(([v, t]) => el('option', { value: v, text: t })));
  box.value = value === 'Y' || value === 'N' ? value : '';
  return box;
};
const REHY_COLS = [['total_ml', 'Total'], ['every_4h_ml', 'Every 4 hours'], ['every_6h_ml', 'Every 6 hours']];
const X_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
const gridInput = (name, value, label, extra = {}) => el('input', { type: 'text', name, value: value == null ? '' : String(value), 'aria-label': label, autocomplete: 'off', ...extra });

// A one-tap answer under a box that's still empty, such as "Not known". It shows only while the box needs an answer.
const quickAnswer = (box, words) => el('button', { type: 'button', class: 'ck-quick', onclick: () => {
  box.value = words;
  box.dispatchEvent(new Event('input', { bubbles: true }));
  box.focus({ preventScroll: true });
} }, words);
function medRow(m = {}, { more = [] } = {}) {
  const del = el('button', { type: 'button', class: 'eg-del', 'aria-label': `Remove ${m.name || 'this medicine'}`, title: 'Remove', onclick: (e) => e.currentTarget.closest('tr').remove() });
  del.innerHTML = X_ICON;
  // Names and clinics wrap too, rather than running out of sight in a one-line box.
  const words = (k, label) => {
    const box = el('textarea', { name: k, rows: '1', maxlength: k === 'qty' ? '80' : '120', 'aria-label': label, autocomplete: 'off', placeholder: k === 'qty' ? 'e.g. 0.4 mL' : null });
    box.value = m[k] || '';
    box.addEventListener('input', () => growBox(box));
    requestAnimationFrame(() => growBox(box));
    return k === 'qty' && more.length ? [box, quickAnswer(box, more[0])] : [box];
  };
  const cell = (k, label) => (k === 'vet' ? [vetSelect(m.vet, `${m.name || 'Medicine'}: prescribed by a vet, Y or N`)] : MED_CHOICES[k] ? pickOrWrite(k, m[k], label, k === 'how_long' ? 120 : 160, more) : words(k, label));
  return el('tr', {}, [...MED_COLS.map(([k, label]) => el('td', { 'data-label': label, class: `eg-${k}` }, cell(k, label))), el('td', { class: 'eg-x' }, [del])]);
}
function medGrid(c, opts) {
  const body = el('tbody', {}, (c.medications.length ? c.medications : [{}]).map((m) => medRow(m, opts)));
  // The same medicine under two names, said while there's still time to take one off.
  const twice = el('p', { class: 'med-twice', role: 'status' });
  const nameBoxes = () => [...body.querySelectorAll('[name="name"]')];
  const look = () => {
    twice.textContent = sameMedicine(nameBoxes().map((x) => x.value)).join(' ');
    twice.hidden = !twice.textContent;
  };
  body.addEventListener('input', look);
  new MutationObserver(look).observe(body, { childList: true });
  look();
  // One tap adds a common medicine's name. Never a dose: that's the vet's to give for each animal.
  const add = (name) => {
    let box = nameBoxes().find((x) => !x.value.trim());
    if (!box) {
      body.append(medRow({}, opts));
      box = nameBoxes().at(-1);
    }
    box.value = name;
    box.dispatchEvent(new Event('input', { bubbles: true }));
    box.focus();
    box.setSelectionRange(name.length, name.length); // ready for the strength
  };
  // "Add a medicine" and the common ones sit together as one row of buttons, with the dose warning under them.
  const common = el('div', { class: 'eg-common' }, [
    el('div', { class: 'eg-chips', role: 'group', 'aria-label': 'Add a medicine' }, [
      el('button', { type: 'button', class: 'ck-chip eg-add', onclick: () => { const tr = medRow({}, opts); body.append(tr); tr.querySelector('[name="name"]').focus(); } }, '+ Add a medicine'),
      ...quickMeds(settings.drugs).map((name) => el('button', { type: 'button', class: 'ck-chip', 'aria-label': `Add ${name}`, onclick: () => add(name) }, `+ ${name}`)),
    ]),
    el('p', { class: 'help', text: 'A common medicine adds its name only. Write the strength from the bottle, and get the dose for this animal from a vet.' }),
  ]);
  return [
    twice,
    el('div', { class: 'eg-wrap' }, [
      el('table', { class: 'edit-grid eg-meds' }, [el('thead', {}, [el('tr', {}, [...MED_COLS.map(([, h]) => el('th', { scope: 'col', text: h })), el('th', { class: 'eg-x' }, [el('span', { class: 'sr-only', text: 'Remove' })])])]), body]),
    ]),
    common,
  ];
}
function rehyGrid(c) {
  const r = c.rehydration;
  const rows = rehydrationRows(r) || [1, 2, 3].map((day) => ({ day }));
  const body = el('tbody', {}, rows.map((x) => el('tr', { 'data-day': String(x.day) }, [el('th', { scope: 'row', text: `Day ${x.day}` }), ...REHY_COLS.map(([k, label]) => el('td', {}, [gridInput(k, x[k], `Day ${x.day}, ${label.toLowerCase()} (mL)`, { inputmode: 'decimal' })]))])));
  const proto = r.table && protocolRows(r);
  const reset = proto
    ? el('button', { type: 'button', class: 'link eg-reset', onclick: () => proto.forEach((x) => { const tr = body.querySelector(`tr[data-day="${x.day}"]`); if (tr) REHY_COLS.forEach(([k]) => { tr.querySelector(`[name="${k}"]`).value = x[k] ?? ''; }); }) }, 'Use the protocol’s amounts')
    : null;
  return [
    el('div', { class: 'eg-wrap' }, [el('table', { class: 'edit-grid eg-rehy' }, [el('thead', {}, [el('tr', {}, [el('th', { scope: 'col', text: 'Day' }), ...REHY_COLS.map(([, h]) => el('th', { scope: 'col', text: h }))])]), body])]),
    reset,
  ];
}
// The title's prompts, so every plan captures the same details. Only what's filled in shows, in the title.
function aboutGrid(c) {
  const start = aboutFor(c);
  const preview = el('p', { class: 'about-preview', 'aria-live': 'polite' });
  const grid = el('div', { class: 'about-grid', 'data-start': JSON.stringify(start) });
  const read = () => Object.fromEntries(ABOUT_FIELDS.map(([k]) => [k, grid.querySelector(`[name="${k}"]`).value]));
  const show = () => {
    // Untouched, the plan keeps the title it has.
    const now = read();
    const same = ABOUT_FIELDS.every(([k]) => now[k].trim() === start[k]);
    const title = same ? c.animal : titleFrom(cleanAbout(now) || {}) || c.animal;
    preview.replaceChildren(el('strong', { text: 'Title: ' }), keepBrackets(`Care plan - ${title || 'wildlife in care'}`));
  };
  for (const [k, label, eg, max] of ABOUT_FIELDS) {
    const id = `edit-about-${k}`;
    const box = k === 'sex'
      ? el('select', { id, name: k }, [['', '-'], ...SEXES.map((x) => [x, x])].map(([v, t]) => el('option', { value: v, text: t })))
      : el('input', { id, name: k, type: 'text', maxlength: String(max), autocomplete: 'off', placeholder: eg });
    box.value = start[k];
    box.addEventListener(k === 'sex' ? 'change' : 'input', show);
    grid.append(el('div', { class: `about-cell about-${k}` }, [el('label', { for: id, text: label }), box]));
  }
  show();
  return [grid, preview];
}
let editBase = '';
let editOpen = false; // typing that hasn't been saved or cancelled
/** Open the editor; `at` names the part to start on ('medications', or 'animal' for the title's first blank). */
function openTextEdit(at = '') {
  if (!careSheet) return;
  const text = planToText(careSheet);
  const rehydrating = Boolean(careSheet.rehydration && careSheet.rehydration.needed);
  $('edit-form').replaceChildren(
    ...PLAN_TEXT_PARTS.filter(([key]) => rehydrating || !key.startsWith('rehydration.')).map(([key, label, hint]) => {
      const id = `edit-${key.replace('.', '-')}`;
      const hintEl = hint ? el('p', { class: 'help', id: `${id}-hint`, text: hint }) : null;
      const described = hint ? { 'aria-describedby': `${id}-hint` } : {};
      const prompts = key === 'animal' && careSheet.kind === 'wildlife';
      if (prompts) {
        return el('div', { class: 'field', role: 'group', 'aria-labelledby': `${id}-label` }, [
          el('p', { class: 'eg-label', id: `${id}-label`, text: 'Animal details' }),
          el('p', { class: 'help', text: 'These make the plan’s title. Only what you fill in shows.' }),
          ...aboutGrid(careSheet),
        ]);
      }
      if (key === 'medications' || key === 'rehydration.table') {
        const grid = key === 'medications' ? medGrid(careSheet) : rehyGrid(careSheet);
        return el('div', { class: 'field', role: 'group', 'aria-labelledby': `${id}-label`, ...described }, [el('p', { class: 'eg-label', id: `${id}-label`, text: label }), hintEl, ...grid].filter(Boolean));
      }
      let box;
      if (key === 'animal') box = el('input', { id, type: 'text', 'data-part': key, maxlength: '80', ...described });
      else {
        // Tall enough for the text as it wraps on a phone (about 40 characters a line), within reason.
        const rows = text[key].split('\n').reduce((n, l) => n + Math.max(1, Math.ceil(l.length / 40)), 1);
        box = el('textarea', { id, 'data-part': key, rows: String(Math.min(14, Math.max(3, rows))), ...described });
      }
      box.value = text[key];
      return el('div', { class: 'field' }, [el('label', { for: id, text: label }), hintEl, box].filter(Boolean));
    }),
  );
  editBase = JSON.stringify(editedSheet());
  editOpen = true;
  showView('edit');
  // Straight to the part that was tapped, otherwise the top.
  const blank = [...$('edit-form').querySelectorAll('.about-grid input, .about-grid select')].find((x) => !x.value);
  const start = at === 'medications' ? $('edit-form').querySelector('.eg-meds [name="name"]') : at === 'animal' ? blank : null;
  if (!start) return $('edit-title').focus();
  start.closest('.field').scrollIntoView({ block: 'start' });
  start.focus({ preventScroll: true });
}
/** The plan with what's in the editor. */
function editedSheet() {
  const form = $('edit-form');
  const text = Object.fromEntries([...form.querySelectorAll('[data-part]')].map((t) => [t.dataset.part, t.value]));
  let sheet = textToPlan(careSheet, text);
  // The title is rebuilt only when one of its details was changed.
  const about = form.querySelector('.about-grid');
  if (about) {
    const now = Object.fromEntries(ABOUT_FIELDS.map(([k]) => [k, about.querySelector(`[name="${k}"]`).value.trim()]));
    if (JSON.stringify(now) !== about.dataset.start) sheet = withAbout(sheet, now);
  }
  const meds = form.querySelector('.eg-meds');
  if (meds) {
    const rows = [...meds.tBodies[0].rows].map((tr) => Object.fromEntries(MED_COLS.map(([k]) => [k, tr.querySelector(`[name="${k}"]`).value.replace(/\s+/g, ' ').trim()])));
    sheet = { ...sheet, medications: rows.filter((m) => MED_COLS.some(([k]) => k !== 'vet' && m[k])) };
  }
  const rehy = form.querySelector('.eg-rehy');
  if (rehy) sheet = setRehydrationRows(sheet, [...rehy.tBodies[0].rows].map((tr) => ({ day: Number(tr.dataset.day), ...Object.fromEntries(REHY_COLS.map(([k]) => [k, tr.querySelector(`[name="${k}"]`).value])) })));
  return normaliseCareSheet(sheet, null);
}
$('care-edit').addEventListener('click', () => openTextEdit());
// Leaving the editor any other way than Save or Cancel (Back, Plans, the logo) keeps what was typed. True if there was
// something to keep, in which case the plan is showing with it in.
function keepTyped() {
  if (!editOpen || !careSheet || document.body.dataset.view !== 'edit') return false;
  editOpen = false;
  const sheet = editedSheet();
  if (JSON.stringify(sheet) === editBase) return false;
  const before = careSheet;
  carePlanChanged(sheet, 'Your edits are saved.', { label: 'Undo', run: () => carePlanChanged(before, 'Changed back.') });
  return true;
}
const leaveEdit = () => trail.back(() => keepTyped() || showView('care'));
$('edit-back').addEventListener('click', leaveEdit);
$('edit-cancel').addEventListener('click', () => {
  const sheet = editOpen && careSheet ? editedSheet() : null;
  editOpen = false;
  if (sheet && JSON.stringify(sheet) !== editBase) afterView = () => toast('Your edits weren’t kept.', { label: 'Undo', run: () => carePlanChanged(sheet, 'Your edits are back.') });
  leaveEdit();
});
$('edit-save').addEventListener('click', () => {
  if (!careSheet) return;
  const sheet = editedSheet();
  editOpen = false;
  // Nothing changed: back to the plan, without calling it an edit.
  if (JSON.stringify(sheet) === editBase) {
    showView('care');
    return toast('Nothing was changed.');
  }
  carePlanChanged(sheet, 'Saved.');
});
// The AI voice editor, from the bottom of the editor: edits made here are kept first, then say what else has changed.
$('edit-ai').addEventListener('click', () => {
  if (!careSheet || busy) return;
  const sheet = editedSheet();
  editOpen = false;
  if (JSON.stringify(sheet) !== editBase) carePlanChanged(sheet, 'Your edits are saved.');
  else showView('care');
  changePlan();
});

/* ---------------- care plan ---------------- */

let careFrom = 'note'; // where Back goes: the vet note, or the dictation screen

// A checked video for the species. Loads only when tapped (quick on mobile data); YouTube link as a fallback.
// One line that reads well in a text message: what the video is, who made it, and the link.
const videoLine = (v) => `Video: ${v.title} (${v.channel}) ${watchUrl(v)}`;

// A video from overseas says so in bold, so carers know to follow local advice.
const OVERSEAS = /(From (?:the USA|Canada|the UK|New Zealand|South Africa|[A-Z][a-z]+): follow local advice from your vet or wildlife expert\.)/;
const warningParts = (w) => String(w).split(OVERSEAS).filter(Boolean).map((x) => (OVERSEAS.test(x) ? el('strong', { text: x }) : x));
function videoSection(v) {
  if (!v) return null;
  const info = el('p', {}, [el('strong', { text: v.title }), ` (${v.channel}${v.date ? `, ${v.date}` : ''})`]);
  const warn = v.warning ? el('p', { class: 'help' }, warningParts(v.warning)) : null;
  const embed = embedUrl(v);
  // Inside Claude, or for a video that can't play here: one small row that opens it on its own site.
  if (inClaude || !embed) {
    return el('section', { class: 'care-sec video' }, [
      el('h2', { text: 'Watch' }),
      el('a', { class: 'video-link', href: watchUrl(v), target: '_blank', rel: 'noopener' }, [
        el('span', { class: 'video-play-icon', 'aria-hidden': 'true' }),
        el('span', { class: 'video-info' }, [el('strong', { text: v.title }), el('span', { class: 'help', text: `${v.channel}${v.date ? `, ${v.date}` : ''} · opens ${videoHost(v)}` })]),
      ]),
      warn,
    ]);
  }
  // A wide preview; one tap anywhere on it plays the video right here, in the same wide box (Ash's preferred way).
  // Nothing loads from YouTube until it's tapped.
  const box = el('div', { class: 'video-box' });
  const thumb = thumbUrl(v) ? el('img', { src: thumbUrl(v), alt: '', loading: 'lazy', class: 'video-thumb' }) : null;
  if (thumb) thumb.addEventListener('error', () => thumb.remove());
  const play = el('button', { type: 'button', class: 'video-play', 'aria-label': `Play video: ${v.title}` }, [el('span', { class: 'video-play-icon', 'aria-hidden': 'true' })]);
  play.addEventListener('click', () => {
    box.replaceChildren(el('iframe', { src: embed, title: v.title, allow: 'autoplay; encrypted-media; picture-in-picture; fullscreen', allowfullscreen: '', referrerpolicy: 'strict-origin-when-cross-origin' }));
  });
  box.append(...[thumb, play].filter(Boolean));
  return el('section', { class: 'care-sec video' }, [el('h2', { text: 'Watch' }), info, warn, box]);
}

// Normal ranges and pouch / enclosure temperatures for the species, shown from the checked table (never from Claude).
function rangesSection(id, context = '') {
  const g = id ? rangesForAnimal(id, region().code, context) : null;
  if (!g) return null;
  const rows = (pairs) => pairs.map(([k, v]) => el('div', { class: 'kv' }, [el('span', { class: 'k', text: k }), el('span', { class: 'v', text: v })]));
  return el('section', { class: 'care-sec ranges' }, [
    el('h2', { text: `Normal ranges: ${g.label}` }),
    g.vitals.length ? el('div', { class: 'grid' }, rows(g.vitals)) : null,
    g.warmth.length ? el('h3', { text: g.reptile ? 'Temperatures' : 'Pouch or enclosure temperature' }) : null,
    g.warmth.length ? el('div', { class: 'grid' }, rows(g.warmth)) : null,
    g.notes.length ? el('ul', {}, g.notes.map((x) => el('li', { text: x }))) : null,
  ]);
}

// Rehydration: steps from Claude, amounts worked out on the device from Anne Fowler's protocol.
function rehydrationSection(r) {
  if (!r || !r.needed) return null;
  const t = rehydrationTable(r);
  return el('section', { class: 'care-sec rehydrate' }, [
    el('h2', { text: 'Rehydration' }),
    t
      ? el('div', { class: 'tbl', role: 'region', tabindex: '0', 'aria-label': 'Rehydration amounts' }, [
          el('p', { class: 'help', text: rehydrationIntro(r, t) }),
          el('table', { class: 'rehydrate-table' }, [
            el('thead', {}, [el('tr', {}, ['Day', 'Total', 'Every 4 hours', 'Every 6 hours'].map((h) => el('th', { scope: 'col', text: h })))]),
            el('tbody', {}, t.days.map((d) => el('tr', {}, [el('th', { scope: 'row', text: String(d.day) }), el('td', { text: mlCell(d.total) }), el('td', { text: mlCell(d.every4h) }), el('td', { text: mlCell(d.every6h) })]))),
          ]),
        ])
      : el('p', { class: 'help', text: 'Add the animal’s weight to work out the amounts.' }),
    r.steps.length ? el('ul', {}, r.steps.map((x) => el('li', { text: x }))) : null,
    el('p', { class: 'rehydrate-note', text: rehydrationNote(t) }),
  ]);
}

// Sheets for the fridge: the daily tick sheet, and a feeding chart. Each is made only when its button is tapped.
// The website prints it straight from the page on a computer; phones get a PDF (printing a web page from a phone is
// unreliable, and a home-screen app often can't print at all); inside Claude, where there's no printing, it's a Word file.
function fridgeModel(c) {
  const days = Math.min(c.log_days || 7, 14);
  return { docType: 'Daily tick sheet', title: els.careTitle.textContent.replace(/\u00a0/g, ' '), blocks: [], fridgeOnly: true, tickSheet: { items: c.daily_checks, days } };
}
const NUM_WORDS = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
const shortLine = (x, n = 150) => (x.length <= n ? x : `${x.slice(0, n).replace(/[\s,;:]+\S*$/, '')}…`);
// The feeding chart: one row per feed (with its time when the plan gives them), the amount taken each day, the morning
// weight, and the plan's own feeding points beside it.
function feedChartModel(c) {
  const f = c.feed_calc && c.feed_calc.applies ? c.feed_calc : null;
  const text = c.feeding.join(' ');
  const weightIn = $('feed-weight');
  const w = weightIn && weightIn.value ? weightIn.value : f && f.weight_g;
  const a = f ? feedAmounts(f, w) : null;
  const said = text.match(/\b(\d{1,2}|one|two|three|four|five|six|seven|eight|nine|ten|twelve)\s+(?:small\s+|milk\s+|bottle\s+)?feeds?\b/i);
  const every = text.match(/\bevery\s+(\d{1,2}|two|three|four|five|six|eight|twelve)(?:\s*(?:to|-|–)\s*\d{1,2})?\s+hours?\b/i);
  const everyN = every ? Number(every[1]) || NUM_WORDS[every[1].toLowerCase()] : 0;
  const n = Math.min(8, (a && a.feeds) || (f && f.feeds) || (said ? Number(said[1]) || NUM_WORDS[said[1].toLowerCase()] : 0) || (everyN ? Math.round(24 / everyN) : 0) || 0);
  const times = [...text.matchAll(/\b(\d{1,2}(?::\d{2})?\s?(?:am|pm))\b|\bmidnight\b/gi)].map((m) => m[0].replace(/\s+/g, ' '));
  const milk = Boolean(f);
  const rows = [];
  if (milk) rows.push({ label: 'Weight', sub: 'Before the first feed', cell: 'g' });
  if (n) {
    for (let i = 0; i < n; i++) rows.push({ label: `Feed ${i + 1}`, sub: times.length === n ? `About ${times[i]}` : 'Time ________', cell: milk ? 'ml' : 'box' });
  } else {
    rows.push({ label: 'Fresh food in', sub: 'Time ________', cell: 'box' }, { label: 'How much was eaten', sub: 'None, some, most or all', cell: 'text' });
  }
  if (/toilet|stimulat/i.test(text)) rows.push({ label: 'Toileted after feeds', cell: 'box' });
  if (/\bwater\b/i.test(text) && !/\b(no|not|never give)\b[^.]{0,20}\bwater\b/i.test(text)) rows.push({ label: 'Fresh water', cell: 'box' });
  const help = [];
  if (a && a.perDay) help.push(`About ${a.perFeed} mL each feed, ${a.feeds} feeds a day (${a.perDay} mL a day at ${w} g). Re-work it as the weight goes up.`);
  help.push(...c.feeding.slice(0, help.length ? 3 : 4).map((x) => shortLine(x)));
  return {
    docType: 'Feeding chart',
    title: els.careTitle.textContent.replace(/\u00a0/g, ' ').replace(/^Care plan\s*(?::|\s-)\s*/i, 'Feeding: '),
    blocks: [],
    fridgeOnly: true,
    tickSheet: {
      kicker: 'Feeding chart',
      items: rows,
      days: 7,
      help: { title: f && (a?.product || f.what) ? `How to feed: ${a?.product || f.what}` : 'How to feed', items: help },
      hint: milk ? 'Write how much was taken at each feed. Weigh at the same time each morning, before the first feed.' : 'Tick each feed when it is done, and initial the day. Stick this on the fridge or the enclosure.',
    },
  };
}
function sheetHtml(m) {
  const t = THEMES[settings.template] && (settings.template !== 'rspca' || store.rspcaUnlocked()) ? THEMES[settings.template] : THEMES.bunurong;
  const ts = m.tickSheet;
  const days = ts.days;
  const rows = ts.items.map((x) => (typeof x === 'string' ? { label: x, cell: /\bweigh|weight\b/i.test(x) ? 'g' : 'box' } : x));
  const cellFor = (r) => (r.cell === 'g' ? el('span', { class: 'fp-g', text: '_____ g' }) : r.cell === 'ml' ? el('span', { class: 'fp-g', text: '_____ mL' }) : r.cell === 'text' ? '' : el('span', { class: 'fp-box' }));
  const logo = document.querySelector('.band .logo');
  const help = ts.help && ts.help.items.length ? ts.help : null;
  return el('div', { id: 'fridge-print', class: `fp-${t === THEMES.rspca ? 'rspca' : t === THEMES.plain ? 'plain' : 'bunurong'}` }, [
    el('header', { class: 'fp-band' }, [
      el('div', { class: 'fp-id' }, [
        t.logo && logo ? el('img', { src: logo.src, alt: '' }) : t.wordmark ? el('strong', { class: 'fp-word', text: t.wordmark }) : null,
        el('div', {}, [
          el('p', { class: 'fp-kicker', text: `${ts.kicker || 'Daily tick sheet'}${t.name ? ` · ${t.name}` : ''}` }),
          el('h1', { text: m.title }),
        ]),
      ]),
      el('div', { class: 'fp-blanks' }, [el('p', { text: 'Week starting ____ / ____ / ______' }), el('p', { text: 'Carer ______________________' })]),
    ]),
    el('table', { class: `fp-grid${rows.length > 7 ? ' fp-tighter' : rows.length > 5 ? ' fp-tight' : ''}` }, [
      el('thead', {}, [el('tr', {}, [
        el('th', { text: 'Each day' }),
        ...Array.from({ length: days }, (_, d) => el('th', {}, [`Day ${d + 1}`, el('span', { text: '__ / __' })])),
      ])]),
      el('tbody', {}, [
        ...rows.map((r) => el('tr', {}, [el('th', {}, [r.label, r.sub ? el('span', { class: 'fp-sub', text: r.sub }) : null]), ...Array.from({ length: days }, () => el('td', {}, cellFor(r)))])),
        help ? el('tr', { class: 'fp-blank' }, [el('th', { text: 'Initials' }), ...Array.from({ length: days }, () => el('td'))]) : null,
        el('tr', { class: 'fp-blank fp-notes' }, [el('th', { text: 'Notes' }), ...Array.from({ length: days }, () => el('td'))]),
      ]),
    ]),
    el('p', { class: 'fp-hint', text: ts.hint || TICK_HINT }),
    // The feeding chart ends with how to feed and the emergency line. The daily tick sheet is only the day's jobs.
    help && el('footer', { class: 'fp-foot' }, [
      el('div', { class: 'fp-help' }, [el('p', { class: 'fp-kicker', text: help.title }), el('ul', {}, help.items.map((x) => el('li', { text: x })))]),
      el('div', { class: 'fp-sos' }, [
        el('p', { class: 'fp-kicker', text: 'Wildlife emergencies' }),
        el('p', { text: region().hotline }),
        el('p', { class: 'fp-phone', text: `${region().phone} (${region().hotlineHours})` }),
      ]),
    ]),
  ]);
}
const onPhone = () => /iPhone|iPad|iPod|Android/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
const isApple = () => /iPhone|iPad|iPod/i.test(navigator.userAgent) || (navigator.maxTouchPoints > 1 && /Mac/.test(navigator.platform));
async function printSheet(m, btn) {
  // Inside Claude there's no printing: hand over the same sheet as a Word file instead.
  if (inClaude || !buildPdf) return saveWord(m, btn);
  if (onPhone()) return phoneSheet(m, btn);
  document.getElementById('fridge-print')?.remove();
  document.body.append(sheetHtml(m));
  document.body.dataset.print = 'fridge';
  // Paper is white: print in the light theme, then switch back.
  const theme = document.documentElement.dataset.theme;
  document.documentElement.dataset.theme = 'light';
  const done = () => {
    document.documentElement.dataset.theme = theme;
    delete document.body.dataset.print;
    document.getElementById('fridge-print')?.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  try {
    window.print();
  } catch {
    done();
    return phoneSheet(m, btn);
  }
}
// Phones: a PDF made on the spot (the button says so while it's being made), then the share sheet (iPhone and iPad
// have Print there) or a download that opens in the phone's PDF viewer, which can print.
async function phoneSheet(m, btn) {
  const label = btn ? btn.textContent : '';
  if (btn) {
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    btn.textContent = 'Making the sheet…';
  }
  try {
    const blob = await buildPdf(m, { preparedBy: settings.clinician, template: settings.template });
    const filename = wordFileName(m.title).replace(/\.docx$/i, '.pdf');
    const file = typeof File === 'function' ? new File([blob], filename, { type: 'application/pdf' }) : null;
    if (isApple() && file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: m.title });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    await deliverWord(blob, filename, 'Saved. Open the PDF and print it from there.');
  } catch {
    toast('Couldn’t make the sheet. Try again.');
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.removeAttribute('aria-busy');
      btn.textContent = label;
    }
  }
}
function printTickSheet(btn) {
  const c = careSheet;
  if (c && c.daily_checks.length) printSheet(fridgeModel(c), btn);
}
function feedsSomething(c) {
  if (c.feed_calc && c.feed_calc.applies) return true;
  const first = String(c.feeding[0] || '');
  return !(/\b(no|nothing|not)\b[^.]{0,30}\b(food|feed|feeding|by mouth)\b|\bno feeding\b|\bgive no food\b/i.test(first));
}
function printFeedChart(btn) {
  const c = careSheet;
  if (c && c.feeding.length) printSheet(feedChartModel(c), btn);
}

// Feed calculator: Claude gives the species' daily % of body weight and feeds a day; the sums are done here, and
// redone as the carer types today's weight.
function feedSection(c) {
  const f = c.feed_calc;
  if (!f || !f.applies) return null;
  const chart = f.chart ? chartByKey(f.chart) : null;
  const id = 'feed-weight';
  const out = el('div', { class: 'feed-out', 'aria-live': 'polite' });
  const milk = el('strong', { text: f.what || 'Milk' });
  const unsure = el('p', { class: 'unsure', text: 'Not sure of this figure for this species and age. Check it with your vet or the feeding guide first.' });
  const input = el('input', { id, type: 'number', inputmode: 'decimal', min: '1', step: '1', placeholder: 'grams', value: f.weight_g ? String(f.weight_g) : '' });
  // The vet's milk ("0.4") wins in the plan; if the chart puts this weight on another stage, say so instead of switching quietly.
  const stage = (s) => (String(s || '').match(/>\s*0\.\d|\b0\.\d\b/) || [''])[0].replace(/\s+/g, '');
  const differ = el('p', { class: 'unsure', hidden: true });
  const draw = () => {
    const a = feedAmounts(f, input.value);
    if (a && a.product) milk.textContent = a.product;
    const planned = stage(f.what);
    const charted = a && a.product ? stage(a.product) : '';
    differ.hidden = !(planned && charted && planned !== charted);
    if (!differ.hidden) differ.textContent = `The plan says ${planned} milk, but the Wombaroo chart puts ${input.value} g on ${charted}, and these amounts are for ${charted}. Check with your vet which milk to use.`;
    out.replaceChildren(
      ...(a && a.perDay
        ? [
            el('div', { class: 'kv' }, [el('span', { class: 'k', text: 'Each day' }), el('span', { class: 'v', text: `about ${a.perDay} mL` })]),
            el('div', { class: 'kv' }, [el('span', { class: 'k', text: 'Each feed' }), el('span', { class: 'v', text: `about ${a.perFeed} mL, ${a.feeds} times a day` })]),
          ]
        : a && a.outside
          ? [el('p', { class: 'help', text: `That weight is outside the ${a.chart} chart (${a.range[0]} g to ${a.range[1]} g). Ask your vet or an experienced carer for the amount.` })]
          : [el('p', { class: 'help', text: 'Enter today’s weight to work out the amounts.' })]),
    );
    // Chart figures are checked; a percentage from the plan may not be.
    unsure.hidden = chart ? Boolean(a && a.outside) === false : f.sure;
  };
  input.addEventListener('input', draw);
  draw();
  return el('section', { class: 'care-sec feedcalc' }, [
    el('h2', { text: 'Feed calculator' }),
    el('p', {}, [milk, !chart && f.stage ? ` · ${f.stage}` : '']),
    el('div', { class: 'feed-in' }, [el('label', { for: id, text: 'Weight today (g)' }), input]),
    out,
    differ,
    el('p', { class: 'help', text: chart
      ? `From the Wombaroo growth chart for the ${chart.label}, in ${f.feeds} feeds a day. Weigh daily: the amount and the milk change as the weight goes up.`
      : `${f.pct}% of body weight a day, in ${f.feeds} feeds. Weigh daily and re-work it as the weight changes.${f.basis ? ` Based on: ${f.basis}.` : ''}` }),
    unsure,
  ]);
}

// The photos sent with this plan, for the Word printout (JPEG bytes).
const b64Bytes = (b64) => Uint8Array.from(atob(b64), (ch) => ch.charCodeAt(0));
// Photos for a printout: the plan's own, then this recording's (only for a plan made from it just now).
const wordPhotos = () => [
  ...(document.body.dataset.view === 'care' && careSheet && careSheet.photos ? careSheet.photos : []),
  ...(document.body.dataset.view !== 'care' || careFrom === 'record' || careFrom === 'note' ? sendPhotos().map((p) => p.data) : []),
].map(b64Bytes);

// A kind word about pigeons, for vets only, as Bunurong Wildlife Care asked.
const PIGEON_FACT = 'Pigeons are sweet, kind and accepting of each other, and they cope really well in care (if you leave them alone). They often thrive once released, with a good chance of a happy life in the wild.';
function pigeonFact(text) {
  if (settings.role !== 'vet' || !groupsIn(String(text)).includes('pigeon')) return null;
  return el('p', { class: 'working-fact pigeon-fact' }, [el('span', { class: 'fact-label', text: 'Did you know?' }), PIGEON_FACT]);
}

// Bird plans, and mammals most at risk (seals, dolphins, foxes, quolls, devils): the signs of H5 bird flu and what
// to do in the chosen state, folded away until needed.
const FLU_MAMMAL = /\b(seals?|sea ?lions?|dolphins?|(?<!flying[- ])fox(es)?|quolls?|tasmanian devils?)\b/i;
function birdFluSection(c) {
  const who = `${animalWords(c)} ${c.species}`;
  const bird = animalTags(who).has('bird');
  if (!bird && !FLU_MAMMAL.test(who)) return null;
  const f = region().birdFlu;
  const signs = bird ? BIRD_FLU_SIGNS : MAMMAL_FLU_SIGNS;
  return el('details', { class: 'care-sec fold birdflu' }, [
    el('summary', {}, [el('h2', { text: 'Bird flu: signs to watch for' })]),
    el('p', { class: 'help' }, f.situation),
    el('ul', {}, signs.map((x) => el('li', { text: x }))),
    el('p', {}, [el('strong', { text: 'If you see these: ' }), `stop handling the ${bird ? 'bird' : 'animal'}, keep it away from other animals and people, and report it. Head injuries and poisoning can look the same, so report first.`]),
    el('p', {}, [el('strong', { text: 'Report to: ' }), f.report, '.']),
    el('p', {}, [el('strong', { text: 'Always report: ' }), f.when, '.']),
    el('h3', { text: `For carers in ${region().name}` }),
    el('ul', {}, f.rules.map((x) => el('li', { text: x }))),
    el('ul', { class: 'help birdflu-links' }, f.links.map((l) => el('li', {}, [el('a', { href: l.url, target: '_blank', rel: 'noopener', text: l.text })]))),
  ]);
}

// Ticks on the on-screen sheet are kept on this device, per plan, so the day's jobs can be ticked on the phone.
const tickKey = (c) => `css.ticks.${(c.animal || '').toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60)}`;
function loadTicks(c) {
  try {
    return new Set(JSON.parse(localStorage.getItem(tickKey(c)) || '[]'));
  } catch {
    return new Set();
  }
}
function moveTicks(from, to) {
  if (tickKey(from) === tickKey(to)) return;
  try {
    const ticks = localStorage.getItem(tickKey(from));
    if (ticks && !localStorage.getItem(tickKey(to))) localStorage.setItem(tickKey(to), ticks);
  } catch {
    /* the sheet just starts clear */
  }
}
function setTick(c, id, now) {
  const set = loadTicks(c);
  if (now) set.add(id);
  else set.delete(id);
  try {
    localStorage.setItem(tickKey(c), JSON.stringify([...set]));
  } catch {
    /* ticks still show for now */
  }
  document.querySelectorAll(`[data-tick="${id}"]`).forEach((b) => {
    b.classList.toggle('on', now);
    b.setAttribute('aria-pressed', String(now));
  });
}
function tickBox(c, r, d, job) {
  const id = `${r}-${d}`;
  const on = loadTicks(c).has(id);
  const b = el('button', { type: 'button', class: `box${on ? ' on' : ''}`, 'aria-pressed': String(on), 'aria-label': `${job}, day ${d + 1}`, 'data-tick': id });
  b.addEventListener('click', () => setTick(c, id, !loadTicks(c).has(id)));
  return b;
}
// On a phone: pick a day, then tick that day's jobs in a plain list (no sideways swiping). The table is for bigger
// screens and the fridge printout.
function tickDays(c, days) {
  const jobs = c.daily_checks;
  const count = (d) => jobs.filter((_, r) => loadTicks(c).has(`${r}-${d}`)).length;
  let cur = Array.from({ length: days }, (_, d) => d).find((d) => count(d) < jobs.length);
  if (cur === undefined) cur = days - 1;
  const pills = el('div', { class: 'day-pills', role: 'group', 'aria-label': 'Choose a day' });
  const title = el('p', { class: 'day-title' });
  const list = el('ul', { class: 'day-jobs' });
  const draw = () => {
    pills.replaceChildren(
      ...Array.from({ length: days }, (_, d) => {
        const n = count(d);
        const b = el('button', { type: 'button', class: `day-pill${d === cur ? ' on' : ''}${n === jobs.length ? ' done' : ''}`, 'aria-pressed': String(d === cur), 'aria-label': `Day ${d + 1}, ${n} of ${jobs.length} done` }, [
          el('span', { class: 'dp-day', text: String(d + 1) }),
          el('span', { class: 'dp-count', text: n === jobs.length ? '✓' : `${n}/${jobs.length}` }),
        ]);
        b.addEventListener('click', () => {
          cur = d;
          draw();
        });
        return b;
      }),
    );
    title.textContent = `Day ${cur + 1}: ${count(cur)} of ${jobs.length} done`;
    list.replaceChildren(
      ...jobs.map((job, r) => {
        const id = `${r}-${cur}`;
        const on = loadTicks(c).has(id);
        const b = el('button', { type: 'button', class: `tick-row${on ? ' on' : ''}`, 'aria-pressed': String(on), 'data-tick': id }, [el('span', { class: 'box', 'aria-hidden': 'true' }), el('span', { class: 'tick-job', text: job })]);
        b.addEventListener('click', () => {
          setTick(c, id, !loadTicks(c).has(id));
          draw();
        });
        return el('li', {}, b);
      }),
    );
  };
  draw();
  return el('div', { class: 'tick-mobile' }, [el('p', { class: 'day-label', text: 'Day' }), pills, title, list]);
}

// Headings wrap in balanced lines; keep a short bracketed part together so "(juvenile wombat)" never splits across
// lines, and a weight with its unit ("7 kg").
const keepBrackets = (t) => String(t).replace(/\([^()]{1,14}\)/g, (m) => m.replace(/ /g, '\u00a0')).replace(/(\d) (?=(?:kg|g|mL)\b)/g, '$1\u00a0');
// A plan to leave the animal where it is (a brush-turkey chick, a fledgling with its parents) needs no ranges or tick sheet.
const leaveIt = (c) => (Number(c.log_days) || 0) <= 1 && !c.medications.length && !c.plan.length && !(c.feed_calc && c.feed_calc.applies);
function renderCare(c) {
  const sec = (title, items, cls) => (items.length ? el('section', { class: 'care-sec ' + (cls || '') }, [el('h2', { text: title }), list(items)]) : null);
  const name = c.animal || currentNote()?.patient.name || '';
  els.careTitle.textContent = keepBrackets(c.kind === 'wildlife' ? `Care plan - ${name || 'wildlife in care'}` : `Caring for ${name || 'your animal'} at home`);
  // The case number box, for wildlife: filled from the words if it was said, otherwise typed in.
  $('care-case-box').hidden = c.kind !== 'wildlife';
  // What the title is still missing, for the person's own plan (a ready-made plan is for no animal in particular).
  const entry = savedEntry();
  const missing = c.kind === 'wildlife' && careFrom !== 'library' && !leaveIt(c) && !(entry && entry.shared) ? aboutMissing(c) : [];
  $('care-about').hidden = !missing.length;
  $('care-about-text').textContent = missing.length ? `Not in the title yet: ${missing.join(', ').toLowerCase()}.` : '';
  $('care-case-label').textContent = region().caseLabel;
  $('care-case').placeholder = region().casePlaceholder || '';
  $('care-case').value = c.case_number || '';
  renderCarePhotos(c);
  $('care-back-2').textContent = 'Edit plan';
  // Tick sheet: one row per daily job, one column per day, big boxes. Printable on its own for the fridge.
  const days = Math.min(c.log_days || 7, 14);
  const log = c.daily_checks.length && !leaveIt(c)
    ? // Closed until tapped, so the plan stays short; the heading says what's inside.
      el('details', { class: 'care-sec ticks fold' }, [
        el('summary', {}, [
          el('h2', { text: `Daily tick sheet (${days} ${days === 1 ? 'day' : 'days'})` }),
          el('span', { class: 'fold-hint', text: `${c.daily_checks.length} jobs a day` }),
        ]),
        el('div', { class: 'fold-actions' }, [el('button', { type: 'button', class: 'btn small ghost', onclick: (e) => printTickSheet(e.currentTarget) }, 'Print for the fridge')]),
        tickDays(c, days),
        el('div', { class: 'tbl tick-wrap', tabindex: '0', role: 'region', 'aria-label': 'Daily tick sheet' }, [
          el('table', { class: 'ticksheet' }, [
            el('thead', {}, [el('tr', {}, [
              el('th', { scope: 'col', text: 'Each day' }),
              ...Array.from({ length: days }, (_, d) => el('th', { scope: 'col' }, [el('span', { class: 'day-word', text: 'Day ' }), String(d + 1)])),
            ])]),
            el('tbody', {}, c.daily_checks.map((x, r) =>
              el('tr', {}, [el('th', { scope: 'row', text: x }), ...Array.from({ length: days }, (_, d) => el('td', {}, tickBox(c, r, d, x)))]),
            )),
          ]),
        ]),
      ])
    : null;
  const r = c.release;
  const before = r.before || [];
  const release = before.length || r.ready_when.length || r.how.length || r.where
    ? el('section', { class: 'care-sec release' }, [
        el('h2', { text: 'Release' }),
        r.target_weight ? el('p', { class: 'target-weight' }, [el('strong', { text: 'Target weight: ' }), r.target_weight]) : null,
        before.length ? el('div', {}, [el('h3', { text: 'Pre-release plan' }), list(before)]) : null,
        r.ready_when.length
          ? el('div', {}, [el('h3', { text: 'Release checklist' }), el('ul', { class: 'checklist' }, r.ready_when.map((x, i) => el('li', {}, [el('input', { type: 'checkbox', id: `rel-${i}` }), el('label', { for: `rel-${i}`, text: x })])))])
          : null,
        r.how.length ? el('div', {}, [el('h3', { text: 'How to release' }), list(r.how)]) : null,
        r.where ? el('div', {}, [el('h3', { text: 'Where' }), el('p', { text: r.where })]) : null,
      ])
    : null;
  // One list of sources, at the end: for wildlife, the chosen state's code of practice.
  const refs = planSources(c, lookupSource);
  els.careSheet.replaceChildren(
    ...[
      el('p', { class: 'ai-check top', text: careAiNote(c) }),
      // The order shelters file them, on screen and printed: history, normal ranges, care summary, medications, the plan, then progress.
      historySection(c),
      leaveIt(c) ? null : rangesSection(c.species_group, [animalWords(c), withoutName(c, c.summary), c.title, careFrom === 'note' || careFrom === 'saved' ? '' : careFrom === 'library' ? (libraryPlan ? libraryPlan.text : '') : withoutName(c, els.transcript.value)].filter(Boolean).join(' ')),
      c.summary ? el('section', { class: 'care-sec summary-sec' }, [el('h2', { text: 'Care summary' }), el('p', { class: 'care-summary', text: c.summary })]) : null,
      pigeonFact(`${animalWords(c)} ${c.species} ${withoutName(c, c.summary)}`),
      birdFluSection(c),
      medsSection(c),
      rehydrationSection(c.rehydration),
      c.plan.length
        ? el('section', { class: 'care-sec' }, [
            el('h2', { text: 'Day-by-day care plan' }),
            el('ol', { class: 'timeline' }, c.plan.map((p) => el('li', {}, [el('strong', { text: p.when }), list(p.tasks)]))),
          ])
        : null,
      progressSection(c),
      sec('Housing', c.housing),
      c.feeding.length
        ? el('section', { class: 'care-sec feeding' }, [
            el('div', { class: 'sec-head' }, [
              el('h2', { text: 'Feeding' }),
              // No chart when the plan is to give nothing (an animal its parents are still feeding, say).
              feedsSomething(c) ? el('button', { type: 'button', class: 'btn small ghost', onclick: (e) => printFeedChart(e.currentTarget) }, 'Print feeding chart') : null,
            ]),
            list(c.feeding),
          ])
        : null,
      feedSection(c),
      sec('Activity and handling', c.activity),
      sec('Other care', c.care),
      // What the photo shows sits well down the plan: the care comes first.
      (c.photo_findings && c.photo_findings.length) || sendPhotos().length
        ? el('section', { class: 'care-sec photo-look' }, [
            el('h2', {}, [svgIcon('<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>'), 'What the photo shows']),
            // The photos that were sent, so the notes can be read against them.
            sendPhotos().length ? el('div', { class: 'photo-look-pics' }, sendPhotos().map((p, i) => el('img', { src: p.url, alt: `Photo ${i + 1} that was sent with the notes`, loading: 'lazy' }))) : null,
            c.photo_findings && c.photo_findings.length ? list(c.photo_findings) : null,
          ])
        : null,
      log,
      release,
      sec('Contact the vet within a day if', c.escalate.vet, 'watch'),
      sec('Get vet help straight away (or an after-hours emergency vet) if', c.escalate.urgent, 'urgent'),
      c.next_visit ? el('section', { class: 'care-sec next' }, [el('h2', { text: 'Next visit' }), el('p', { text: c.next_visit })]) : null,
      videoSection(carePlanVideo(c)), // well down the plan: the care comes first
      refs.length
        ? el('section', { class: 'care-sec' }, [
            el('h2', { text: refs.length > 1 ? 'Sources' : 'Source' }),
            el(refs.length > 1 ? 'ol' : 'ul', { class: 'sources' }, refs.map((s) =>
              el('li', {}, [
                el('a', { href: s.url, target: '_blank', rel: 'noopener', text: s.title }),
                el('span', { class: 'src-meta' }, [el('span', { class: 'scope', text: String(s.scope || 'au').toUpperCase() }), s.publisher]),
              ]),
            )),
          ])
        : null,
    ].filter(Boolean),
  );
}

function showCare(sheet, from, info = '', keepSaved = false) {
  resetFeedback();
  // A case number said or typed in the words fills the box, if the plan didn't pick it up already.
  if ((from === 'record' || from === 'note') && sheet.kind === 'wildlife' && !sheet.case_number) {
    const found = caseNumberIn(els.transcript.value);
    if (found) sheet = { ...sheet, case_number: found };
  }
  // The Save star belongs to this plan: a new plan starts unsaved (a saved one opened from Plans sets it first).
  if (from !== 'saved' && !keepSaved) savedId = null;
  // Vets get a discharge pack; its clinical summary is written when the pack is asked for (examples: straight away).
  if (settings.role === 'vet') setTimeout(() => exampleExtra(() => startVetNotes()), 400);
  // Browsing ready-made plans doesn't fill Recent; a changed one is kept (see libraryChanged).
  // Nor does the example a Go to button opens, until it's changed.
  if (from === 'example') autosaved = false;
  else if (from !== 'library' && from !== 'saved') remember('care', { sheet, from }, sheet.animal);
  if (from !== 'library') libraryPlan = null;
  careSheet = sheet;
  careFrom = from;
  refreshSaveBtn();

  $('care-reset').hidden = !(libraryPlan && store.loadLibraryEdits()[libraryPlan.id]);
  renderMakeNext($('make-next-care'), from === 'record' ? 'carer' : null);
  // A wildlife plan for a real animal can start its Department record (ready-made plans are for no animal in particular).
  $('rec-from-care').hidden = sheet.kind !== 'wildlife' || from === 'library' || from === 'example';
  if (from === 'record') madeFrom.carer = { text: els.transcript.value, sheet, info };
  renderCare(sheet);
  showStamps('care-stamps', sheet.stamps);
  renderEndorse(sheet);
  els.careBanner.textContent = info;
  els.careBanner.hidden = !info;
  showView('care');
  els.careTitle.focus();
}

// A new care plan from Claude's reply: tidied, its medicines back to what was said, and dated.
function newPlan(reply, said) {
  const sheet = normaliseCareSheet(extractJson(reply), SOURCE_IDS());
  return newlyMade({ ...sheet, medications: sheet.medications.map((m) => asSaid(m, said)) });
}
async function openCare() {
  const n = currentNote();
  if (!n) return;
  if (careSheet && careFrom === 'note') return showCare(careSheet, 'note', els.careBanner.hidden ? '' : els.careBanner.textContent);
  // Already made from these same words (a vet often makes the plan first): show it, no second call.
  if (madeFrom.carer && madeFrom.carer.text === els.transcript.value) return showCare(madeFrom.carer.sheet, 'record', madeFrom.carer.info);
  if (!(await ensureProvider())) {
    if (isExample && n.patient.name === 'Rusty') showCare(newlyMade(normaliseCareSheet(EXAMPLE_CARE_SHEET, SOURCE_IDS())), 'note', 'This is the example care plan.');
    else toast(inClaude ? 'Claude isn’t available right now.' : 'Care plans for your own notes need the Claude app version.');
    return;
  }
  try {
    const reply = await runWorking('Writing the care plan', 'A plan the carer can follow on their own.', (signal) =>
      askJson(buildCareSheetPrompt(n, sourcesFor(`${els.transcript.value} ${n.patient.species}`)), signal),
    );
    showCare(newPlan(reply, els.transcript.value), 'note');
  } catch (e) {
    showView('note');
    toast(e && e.code === 'cancelled' ? 'Stopped.' : friendly(e));
  }
}

/** Carer plan mode: spoken comments go straight to a plan, no vet note in between. */
// A care plan starts with the quick check: the words fill a short form, and the plan is written once it's all answered.
let checkForm = null; // { text, answers, note }: the words it was filled from, and the form as it stands
async function createCarePlan(text) {
  // The same words again: the form as they left it, with no second call.
  if (checkForm && checkForm.text === text) return openCheck();
  const example = text === EXAMPLE_CARER_DICTATION.trim() ? EXAMPLE_FORMS.joey : text === EXAMPLE_VET_PLAN_DICTATION.trim() ? EXAMPLE_FORMS.wombat : null;
  if (example) {
    checkForm = { text, answers: cleanCheck(example), note: 'This is an example. Answer what’s left to see how it works.' };
    return openCheck();
  }
  if (!(await ensureProvider())) return writePlan(text); // says why it can't
  banner('');
  // Words added on to the last ones are for the same animal, so what's been checked stays. New words start again.
  await fillCheck(text, checkForm && text.startsWith(checkForm.text) ? checkForm.answers : null);
}
/** Fills the form from the words with a fast AI call. If that fails, the form still opens, so nobody is stuck. */
async function fillCheck(text, before = null, newest = '') {
  let answers = before || cleanCheck({});
  let note = '';
  try {
    const prompt = buildCheckPrompt(newest ? `${text}\n\n(${newest})` : text, { fromVet: settings.role === 'vet', drugs: settings.drugs, form: before });
    const reply = await runWorking('Checking what you said', 'So nothing is missed before the plan is written.', (signal) =>
      withModel(QUICK_MODEL, async () => {
        await ensureProvider();
        return askJson(prompt, signal);
      }), 'Usually 5 to 10 seconds');
    const raw = onlySaid(extractJson(reply), text, before);
    answers = cleanCheck({ ...raw, medications: raw.medications.map((m) => asSaid(m, text)) });
    // Anything already checked stays, even if the reply left it out.
    if (before) {
      for (const k of ['species', 'age', 'sex', 'name', 'weight', 'condition', 'care']) answers[k] ||= before[k];
      if (!answers.meds.length && !answers.noMeds) Object.assign(answers, { meds: before.meds, noMeds: before.noMeds });
    }
  } catch (e) {
    if (e && e.code === 'cancelled') throw e;
    note = 'Couldn’t fill this in for you just now, so please fill in the boxes. Your words are at the bottom.';
  }
  checkForm = { text, answers, note };
  openCheck();
}
/** The full plan, from the words and the checked form. */
async function writePlan(text, answers = null) {
  const ready = await ensureProvider();
  if (!ready || provider.examplesOnly) {
    const example = text === EXAMPLE_CARER_DICTATION.trim() ? EXAMPLE_CARER_PLAN : text === EXAMPLE_FOSTER_DICTATION.trim() ? EXAMPLE_FOSTER_PLAN : null;
    if (example) {
      const sheet = newlyMade(normaliseCareSheet(example, SOURCE_IDS()));
      return showCare(answers ? normaliseCareSheet(withChecked(sheet, answers), null) : sheet, 'record', 'This is the example care plan.');
    }
    if (!ready) {
      showView('record');
      return banner(NO_CLAUDE, 'info');
    }
  }
  banner('');
  const fromVet = settings.role === 'vet';
  const words = answers ? `${text.slice(0, 26000)}\n\n${checkedWords(answers, { fromVet })}` : text;
  const reply = await runWorking('Writing the care plan', 'A plan the carer can follow on their own.', (signal) =>
    askJson(buildCarerPlanPrompt(words, sourcesFor(words), { fromVet, drugs: settings.drugs, photoCount: sendPhotos().length }), signal, { images: sendPhotos() }),
  );
  notes = [];
  const sheet = newPlan(reply, words);
  showCare(answers ? normaliseCareSheet(withChecked(sheet, answers), null) : sheet, 'record');
  if (madeFrom.carer) madeFrom.carer.checked = answers;
}

const checkBox = (key) => $(`check-${key}`);
/** The form, from the answers so far. */
function openCheck() {
  const a = checkForm.answers;
  const field = (key, label, box, quick) => {
    box.id = `check-${key}`;
    box.value = a[key] || '';
    if (box.tagName === 'TEXTAREA') {
      box.addEventListener('input', () => growBox(box));
      requestAnimationFrame(() => growBox(box));
    }
    return el('div', { class: `ck-field ck-${key}`, 'data-ask': key }, [
      el('label', { for: box.id }, [el('span', { class: 'ck-mark', 'aria-hidden': 'true' }), label, el('span', { class: 'sr-only ck-todo', text: ', to answer' })]),
      box,
      quick ? quickAnswer(box, quick) : null,
    ].filter(Boolean));
  };
  const input = (key) => {
    const [, , eg, max] = ABOUT_FIELDS.find(([k]) => k === key);
    return el('input', { type: 'text', maxlength: String(max), autocomplete: 'off', placeholder: eg });
  };
  const area = (max, eg) => el('textarea', { rows: '2', maxlength: String(max), placeholder: eg });
  const sex = el('select', {}, [['', '-'], ['Male', 'Male'], ['Female', 'Female'], ['Unknown', NOT_KNOWN]].map(([v, t]) => el('option', { value: v, text: t })));
  const none = el('button', { type: 'button', class: 'ck-quick ck-none', onclick: () => setNoMeds(true) }, 'No medications');
  $('check-form').replaceChildren(
    el('div', { class: 'ck-animal' }, [
      field('species', 'Species', input('species'), sendPhotos().length ? FROM_PHOTO : ''),
      field('age', 'Age', input('age'), NOT_KNOWN),
      field('sex', 'Sex', sex),
      field('name', 'Name', input('name'), NO_NAME),
      field('weight', 'Weight', input('weight'), NOT_WEIGHED),
    ]),
    field('condition', 'Condition', area(300, 'What’s wrong, or why it’s in care. Healthy is fine too.')),
    el('div', { class: 'ck-field ck-meds', 'data-ask': 'meds', role: 'group', 'aria-labelledby': 'check-meds-label' }, [
      el('p', { class: 'eg-label', id: 'check-meds-label' }, [el('span', { class: 'ck-mark', 'aria-hidden': 'true' }), 'Medications', el('span', { class: 'sr-only ck-todo', text: ', to answer' })]),
      el('div', { class: 'ck-grid' }, medGrid({ medications: a.meds }, { more: [NOT_KNOWN] })),
      none,
      el('p', { class: 'ck-nomeds' }, [el('span', { text: 'No medications to give.' }), ' ', el('button', { type: 'button', class: 'link', onclick: () => setNoMeds(false) }, 'Add one')]),
    ]),
    field('care', 'Care needs', area(600, 'Housing, warmth, food, handling and checks.'), USUAL_CARE),
  );
  $('check-form').dataset.none = String(a.noMeds);
  $('check-words').textContent = checkForm.text;
  $('check-said').open = Boolean(checkForm.note) && !isExampleText();
  $('check-note').textContent = checkForm.note;
  $('check-note').hidden = !checkForm.note;
  $('check-msg').textContent = '';
  drawGaps();
  showView('check');
  $('check-title').focus({ preventScroll: true });
}
const checkRows = () => [...$('check-form').querySelectorAll('.eg-meds tbody tr')].map((tr) => ({ tr, m: Object.fromEntries(MED_COLS.map(([k]) => [k, tr.querySelector(`[name="${k}"]`).value.replace(/\s+/g, ' ').trim()])) })).filter(({ m }) => MED_COLS.some(([k]) => k !== 'vet' && m[k]));
function readCheck() {
  const about = Object.fromEntries(['species', 'age', 'sex', 'name', 'weight', 'condition', 'care'].map((k) => [k, checkBox(k).value]));
  const noMeds = $('check-form').dataset.none === 'true';
  return cleanCheck({ ...about, noMeds, meds: noMeds ? [] : checkRows().map(({ m }) => m) });
}
function setNoMeds(on) {
  $('check-form').dataset.none = String(on);
  if (!on) {
    const body = $('check-form').querySelector('.eg-meds tbody');
    if (!body.rows.length) body.append(medRow({}, { more: [NOT_KNOWN] }));
    body.querySelector('[name="name"]').focus();
  } else $('check-form').querySelector('.ck-nomeds .link').focus({ preventScroll: true });
  drawGaps();
  keepOpenSoon();
}
/** Marks what still needs an answer, and says how many. Returns the boxes, in order. */
function drawGaps() {
  const form = $('check-form');
  const rows = checkRows();
  const gaps = checkGaps(readCheck());
  form.querySelectorAll('.ck-gap').forEach((x) => x.classList.remove('ck-gap'));
  const boxes = gaps.map(({ key, row }) => {
    const cell = row === undefined ? form.querySelector(`[data-ask="${key}"]`) : rows[row].tr.querySelector(`.eg-${key}`);
    cell.classList.add('ck-gap');
    if (row !== undefined) form.querySelector('.ck-meds').classList.add('ck-gap');
    return cell;
  });
  // A medicine's card stays put with nothing in it, so there's always one to fill in.
  form.dataset.rows = String(rows.length);
  const n = gaps.length;
  $('check-count').textContent = n ? `${n} left to answer` : 'All answered. Check it’s right, then create the plan.';
  $('check-count').dataset.done = String(!n);
  $('check-say-label').textContent = n ? 'Say the rest' : 'Say more';
  return { gaps, boxes };
}
$('check-form').addEventListener('submit', (e) => e.preventDefault());
for (const ev of ['input', 'change']) $('check-form').addEventListener(ev, () => {
  $('check-msg').textContent = '';
  drawGaps();
  keepOpenSoon();
});
// "Panadol 1 mL" typed as the medicine: the 1 mL goes to its own box.
$('check-form').addEventListener('focusout', (e) => {
  const tr = e.target.name === 'name' && e.target.closest('tr');
  if (!tr) return;
  const qty = tr.querySelector('[name="qty"]');
  const m = asSaid({ name: e.target.value, qty: qty.value }, e.target.value);
  if (qty.value.trim() || !m.qty) return;
  e.target.value = m.name;
  qty.value = m.qty;
  drawGaps();
});
// A medicine added or taken off.
$('check-form').addEventListener('click', (e) => e.target.closest('.eg-del, .eg-add') && setTimeout(() => {
  const body = $('check-form').querySelector('.eg-meds tbody');
  if (!body.rows.length) body.append(medRow({}, { more: [NOT_KNOWN] }));
  drawGaps();
  keepOpenSoon();
}, 0));
$('check-back').addEventListener('click', () => trail.back(() => showView('record')));
$('check-say').addEventListener('click', () => {
  if (busy) return;
  const { gaps } = drawGaps();
  amendTarget = { type: 'check' };
  renderMopDirections(false);
  answerMode = true;
  showQuestions(gaps.map((g) => g.label), true);
  $('more-title').textContent = gaps.length ? 'Say what’s missing' : 'Say more';
  moreText.placeholder = 'For example: his name is Bruce, and it’s 1 mL by mouth.';
  $('more-go').textContent = 'Add to the form';
  addMoreInfo(true);
});
// What they said goes on the end of the dictation, so the plan has it too, and fills in the form.
async function checkSaid(extra, qs) {
  const before = readCheck();
  const text = appendSegment(checkForm.text, extra).trim();
  busy = true;
  try {
    setTranscript(text);
    await fillCheck(text, before, `The newest words are "${extra}".${qs && qs.length ? ` They answer these questions, by number if numbers are given: ${numbered(qs).replace(/\n/g, '; ')}` : ''}`);
  } catch {
    showView('check'); // stopped: the form as it was
  } finally {
    busy = false;
    updateCreateState();
  }
}
async function createChecked() {
  if (busy) return;
  const { gaps, boxes } = drawGaps();
  if (gaps.length) {
    $('check-msg').textContent = `Still to answer: ${gaps[0].label}${gaps.length > 1 ? `, and ${gaps.length - 1} more` : ''}.`;
    boxes[0].scrollIntoView({ block: 'center' });
    const box = boxes[0].querySelector('input:not([type="hidden"]), select, textarea');
    if (box) box.focus({ preventScroll: true });
    return;
  }
  checkForm.answers = readCheck();
  checkForm.note = '';
  busy = true;
  try {
    await writePlan(checkForm.text, checkForm.answers);
  } catch (e) {
    showView('check');
    $('check-note').hidden = true;
    $('check-msg').textContent = e && e.code === 'cancelled' ? 'Stopped. Your answers are still here.' : friendly(e);
  } finally {
    busy = false;
    updateCreateState();
  }
}
$('check-go').addEventListener('click', createChecked);
document.addEventListener('keydown', (e) => {
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter' && document.body.dataset.view === 'check' && !document.querySelector('dialog[open]')) {
    e.preventDefault();
    createChecked();
  }
});

els.care.addEventListener('click', openCare);
$('discharge-btn').addEventListener('click', openCare);
// Copy sits top right too, so a busy vet never has to scroll for it.
$('copy-top').addEventListener('click', () => els.copy.click());
$('care-back').addEventListener('click', () => trail.back(() => (careFrom === 'library' || careFrom === 'saved' ? openLibrary(careFrom === 'saved' ? 'saved' : 'ready') : showView(careFrom === 'note' ? 'note' : 'record'))));
// A plan made straight from the carer's words can take more info in place; one made from a vet note goes back to it.
$('care-back-2').addEventListener('click', () => openTextEdit());
$('care-about-add').addEventListener('click', () => openTextEdit('animal'));
// A typed case number stays with the plan: on the saved copy, in Recent, and on everything shared or printed from it.
$('care-case').addEventListener('change', () => {
  if (!careSheet) return;
  const v = $('care-case').value.trim().slice(0, 40);
  if (v === (careSheet.case_number || '')) return;
  const { case_number, ...rest } = careSheet;
  keepPlanChange(v ? { ...rest, case_number: v } : rest, 'Case number saved with your plan.');
});

// A small change made on the plan itself (case number, photos): kept with the plan wherever it lives.
function keepPlanChange(changed, done) {
  const sheet = stampEdited(changed, careSheet);
  careSheet = sheet;
  showStamps('care-stamps', sheet.stamps);
  if (careFrom === 'library') return libraryChanged(sheet);
  if (careFrom !== 'saved') remember('care', { sheet, from: careFrom }, sheet.animal);
  if (updateSavedPlan(sheet)) toast(done);
}

// Typed straight into the plan (history, progress notes): kept as they type, without redrawing the plan. A ready-made
// plan becomes their own version once they leave the box (that redraws, so it waits until then).
function keepQuietly(changed) {
  if (careFrom === 'library') return;
  const sheet = stampEdited(changed, careSheet);
  careSheet = sheet;
  showStamps('care-stamps', sheet.stamps);
  if (careFrom === 'saved') updateSavedPlan(sheet);
  else remember('care', { sheet, from: careFrom }, sheet.animal);
}
const growBox = (box) => {
  box.style.height = 'auto';
  box.style.height = `${box.scrollHeight + 2}px`;
};

// History: the rescue story, typed or filled from the words. A window on screen; printed first.
function historySection(c) {
  if (c.kind !== 'wildlife') return null;
  const box = el('textarea', { id: 'care-history', rows: '2', maxlength: '1500', 'aria-describedby': 'care-history-hint', placeholder: 'Where and how it was found, who brought it in, and why it came into care' });
  box.value = c.history || '';
  const withText = () => ({ ...careSheet, history: box.value.trim() });
  let timer = 0;
  box.addEventListener('input', () => {
    growBox(box);
    clearTimeout(timer);
    timer = setTimeout(() => keepQuietly(withText()), 700);
  });
  box.addEventListener('change', () => {
    clearTimeout(timer);
    keepPlanChange(withText(), 'History saved.');
  });
  requestAnimationFrame(() => growBox(box));
  return el('section', { class: 'care-sec history-sec' }, [
    el('h2', {}, [el('label', { for: 'care-history', text: 'History' })]),
    el('p', { class: 'help', id: 'care-history-hint', text: 'Rescue / reason for coming into care' }),
    box,
  ]);
}

// Day-by-day progress: a calendar to pick a day, with a note for that day. Days with a note are marked; the notes print
// as a dated table. The day and month picked stay put while the plan redraws.
let progressPick = null;
const isoDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
function progressSection(c) {
  if (c.kind !== 'wildlife' && !(c.progress && c.progress.length)) return null;
  const today = isoDay(new Date());
  if (!progressPick) progressPick = { date: today, month: today.slice(0, 7) };
  const sec = el('section', { class: 'care-sec progress-sec' });
  const notes = () => new Map((careSheet && careSheet.progress ? careSheet.progress : c.progress || []).map((p) => [p.date, p]));
  const withNote = (date, text) => {
    const was = notes().get(date);
    const list = [...notes().values()].filter((p) => p.date !== date);
    const note = text.trim();
    if (note) list.push(was && was.note === note ? was : was ? stampEdited({ date, note }, was) : stampNew({ date, note }));
    const progress = progressNotes(list);
    const { progress: _, ...rest } = careSheet;
    return progress.length ? { ...rest, progress } : rest;
  };
  // Every note, newest first; tap a date to open it.
  const allNotes = (open) => {
    const dated = [...notes()].reverse();
    if (!dated.length) return null;
    const box = el('details', { class: 'progress-all' }, [
      el('summary', { text: `All progress notes (${dated.length})` }),
      el('ul', {}, dated.map(([d, p]) => el('li', {}, [
        el('button', { type: 'button', class: 'link', onclick: () => { progressPick = { date: d, month: d.slice(0, 7) }; draw('day'); } }, progressDate(d)),
        el('span', { text: p.note }),
        stampText(p.stamps) ? el('span', { class: 'stamps', text: stampText(p.stamps) }) : null,
      ]))),
    ]);
    box.open = Boolean(open);
    return box;
  };
  const draw = (focus = '') => {
    const have = notes();
    const [y, m] = progressPick.month.split('-').map(Number);
    const first = new Date(y, m - 1, 1);
    const lead = (first.getDay() + 6) % 7; // weeks start on Monday
    const daysIn = new Date(y, m, 0).getDate();
    const monthName = first.toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });
    const move = (by) => {
      const d = new Date(y, m - 1 + by, 1);
      progressPick.month = isoDay(d).slice(0, 7);
      draw(by < 0 ? 'prev' : 'next');
    };
    const cells = [
      ...['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map((d) => el('span', { class: 'cal-dow', 'aria-hidden': 'true', text: d })),
      ...Array.from({ length: lead }, () => el('span', { class: 'cal-blank', 'aria-hidden': 'true' })),
      ...Array.from({ length: daysIn }, (_, i) => {
        const iso = isoDay(new Date(y, m - 1, i + 1));
        const id = `cal-${iso}`;
        const radio = el('input', { type: 'radio', name: 'progress-day', id, value: iso, class: 'cal-radio' });
        radio.checked = iso === progressPick.date;
        radio.addEventListener('change', () => {
          progressPick.date = iso;
          draw('day');
        });
        const label = el('label', {
          for: id,
          class: `cal-day${iso === today ? ' today' : ''}${have.has(iso) ? ' has-note' : ''}`,
          'aria-label': `${progressDate(iso)}${have.has(iso) ? ', has a note' : ''}${iso === today ? ', today' : ''}`,
        }, [el('span', { text: String(i + 1) })]);
        return el('span', { class: 'cal-cell' }, [radio, label]);
      }),
    ];
    const box = el('textarea', { id: 'progress-note', rows: '3', maxlength: '1000', placeholder: 'What happened today: weight, eating, droppings, behaviour, treatment, milestones' });
    box.value = (have.get(progressPick.date) || {}).note || '';
    const when = el('p', { class: 'stamps', text: stampText((have.get(progressPick.date) || {}).stamps) });
    const date = progressPick.date;
    let timer = 0;
    box.addEventListener('input', () => {
      growBox(box);
      clearTimeout(timer);
      timer = setTimeout(() => {
        keepQuietly(withNote(date, box.value));
        const dot = sec.querySelector(`label[for="cal-${date}"]`);
        if (dot) dot.classList.toggle('has-note', Boolean(box.value.trim()));
      }, 700);
    });
    box.addEventListener('change', () => {
      clearTimeout(timer);
      keepPlanChange(withNote(date, box.value), box.value.trim() ? 'Progress note saved.' : 'Progress note removed.');
      // Mark the day and refresh the list without redrawing the calendar, so a tap on another day still lands.
      const dot = sec.querySelector(`label[for="cal-${date}"]`);
      if (dot) dot.classList.toggle('has-note', Boolean(box.value.trim()));
      when.textContent = stampText((notes().get(date) || {}).stamps);
      const old = sec.querySelector('.progress-all');
      const fresh = allNotes(old && old.open);
      if (old) old.replaceWith(...(fresh ? [fresh] : []));
      else if (fresh) sec.append(fresh);
    });
    // replaceChildren would print a missing part as the word "null", so drop the empty ones first.
    sec.replaceChildren(...[
      el('h2', { text: 'Day-by-day progress' }),
      el('p', { class: 'help', text: 'Pick a day and note how the animal is going. Days with a note have a dot, and every note prints with the plan.' }),
      el('fieldset', { class: 'cal' }, [
        el('legend', { class: 'sr-only', text: `Pick a day in ${monthName}` }),
        el('div', { class: 'cal-head' }, [
          el('button', { type: 'button', class: 'cal-nav prev', 'aria-label': 'Previous month', onclick: () => move(-1) }, '‹'),
          el('p', { class: 'cal-month', 'aria-live': 'polite', text: monthName }),
          el('button', { type: 'button', class: 'cal-nav next', 'aria-label': 'Next month', onclick: () => move(1) }, '›'),
        ]),
        el('div', { class: 'cal-grid' }, cells),
        progressPick.date !== today ? el('button', { type: 'button', class: 'link cal-today', onclick: () => { progressPick = { date: today, month: today.slice(0, 7) }; draw('day'); } }, 'Go to today') : null,
      ]),
      el('div', { class: 'field progress-note' }, [el('label', { for: 'progress-note', text: `Notes for ${progressDate(date)}` }), box, when]),
      allNotes(false),
    ].filter(Boolean));
    requestAnimationFrame(() => growBox(box));
    if (focus === 'prev' || focus === 'next') sec.querySelector(`.cal-nav.${focus}`).focus();
    else if (focus === 'day') (sec.querySelector('.cal-radio:checked') || box).focus();
  };
  draw();
  return sec;
}

// Photos on the plan: kept with it (on this device) and printed in the Word printout. Not sent in links or to the AI.
function renderCarePhotos(c) {
  const list = $('care-photo-list');
  const pics = c.photos || [];
  list.replaceChildren(
    ...pics.map((b64, i) => {
      const del = el('button', { type: 'button', class: 'plan-photo-del', 'aria-label': `Remove photo ${i + 1}`, title: 'Remove photo', onclick: () => removeCarePhoto(i) });
      del.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>';
      return el('li', {}, [el('img', { src: `data:image/jpeg;base64,${b64}`, alt: `Photo ${i + 1} of the animal` }), del]);
    }),
  );
  list.hidden = !pics.length;
  $('care-photos').hidden = settings.photosOn === false && !pics.length;
  $('care-photo-label').hidden = pics.length >= MAX_PLAN_PHOTOS || settings.photosOn === false;
}
function removeCarePhoto(i) {
  if (!careSheet || !careSheet.photos) return;
  const photos = careSheet.photos.filter((_, j) => j !== i);
  const { photos: _, ...rest } = careSheet;
  keepPlanChange(photos.length ? { ...rest, photos } : rest, 'Photo removed.');
  renderCarePhotos(careSheet);
}
$('care-photo-add').addEventListener('change', async (e) => {
  const file = e.target.files && e.target.files[0];
  e.target.value = '';
  if (!file || !careSheet) return;
  if (!isPhoto(file)) return toast('That isn’t a photo: try a JPEG, PNG or HEIC.');
  try {
    const p = await preparePhoto(file);
    const small = (await thumbnailDataUrl(p.blob, 1000, 0.78)).split(',')[1];
    URL.revokeObjectURL(p.url);
    keepPlanChange({ ...careSheet, photos: [...(careSheet.photos || []), small].slice(0, MAX_PLAN_PHOTOS) }, 'Photo added. It prints in the Word printout.');
    renderCarePhotos(careSheet);
  } catch {
    toast('Couldn’t read that photo. Try another, or take a screenshot of it.');
  }
});
$('care-case').addEventListener('keydown', (e) => e.key === 'Enter' && e.currentTarget.blur());
// Copy offers Share (the phone's share sheet) or Copy as text. Without sharing (some computers), it just copies.
const canShare = () => typeof navigator.share === 'function';
let pendingSend = null;
// wordModel (optional): the same content as a Word document, offered first so it can be forwarded as a file.
function shareOrCopy(text, title, copiedMsg, wordModel = null, linkData = null, sharedAt = 0) {
  pendingSend = { text, title, copiedMsg, wordModel: wordModel && { ...wordModel, sharing: true }, linkData, sharedAt };
  if (!canShare() && !wordModel && !linkData) return finishSend('copy');
  $('share-word').hidden = !wordModel;
  $('share-pdf').hidden = !wordModel || !buildPdf;
  // A link leads (it opens the plan in the app and saves it there). Without one: PDF where it can be made, else Word.
  const lead = linkData ? 'share-link' : buildPdf && wordModel ? 'share-pdf' : 'share-word';
  for (const id of ['share-link', 'share-pdf', 'share-word']) {
    $(id).classList.toggle('primary', id === lead);
    $(id).classList.toggle('ghost', id !== lead);
  }
  // The lead option sits first, the rest in their usual order.
  const order = ['share-link', 'share-word', 'share-go', 'share-copy', 'share-pdf'].filter((id) => id !== lead);
  $(lead).parentElement.append(...[lead, ...order, 'share-cancel'].map((id) => $(id)));
  $('share-sub').textContent = linkData
    ? 'Send it by text, email or WhatsApp. A link opens the plan in the app; PDF and Word are files.'
    : buildPdf ? 'Send it by text, email or WhatsApp. A PDF looks right on any phone; Word can be edited.' : 'Send it by text, email or WhatsApp, as a Word document or as plain text.';
  $('share-link').hidden = !linkData;
  $('share-go').hidden = !canShare();
  $('share-sheet').showModal();
}

// Share a Word file through the phone's share sheet; where files can't be shared (most computers, inside Claude), save it instead.
async function shareWord(model, title) {
  try {
    const blob = await buildWord(model, { preparedBy: settings.clinician, template: settings.template });
    const filename = wordFileName([model.lead, model.title].filter(Boolean).join(' '));
    const file = typeof File === 'function' ? new File([blob], filename, { type: blob.type || 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title });
        return true;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    await deliverWord(blob, filename);
    return true;
  } catch {
    toast('Couldn’t make the Word document. Try again.');
  }
}
// The PDF is only made when PDF is tapped: nothing is built ahead of time.
async function sharePdf(model, title) {
  toast('Making the PDF…');
  try {
    const blob = await buildPdf(model, { preparedBy: settings.clinician, template: settings.template });
    const filename = wordFileName([model.lead, model.title].filter(Boolean).join(' ')).replace(/\.docx$/i, '.pdf');
    const file = typeof File === 'function' ? new File([blob], filename, { type: 'application/pdf' }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title });
        return true;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    await deliverWord(blob, filename, 'Downloaded. Open the PDF to print, email or forward.');
    return true;
  } catch {
    toast('Couldn’t make the PDF. Try again, or share it as Word.');
  }
}
// What was sent says when it was shared, and the copy here keeps that too. Closing the phone's share sheet isn't sharing.
async function finishSend(how) {
  const job = pendingSend;
  pendingSend = null;
  if (!job) return;
  if ((await sendAs(how, job)) && job.sharedAt) markShared(job.sharedAt);
}
function markShared(at) {
  const view = document.body.dataset.view;
  if (view === 'care' && careSheet && careFrom !== 'library') {
    careSheet = stampShared(careSheet, at);
    showStamps('care-stamps', careSheet.stamps);
    if (careFrom !== 'saved') remember('care', { sheet: careSheet, from: careFrom }, careSheet.animal);
    if (savedId) store.updateSaved(savedId, { sheet: careSheet });
  } else if (view === 'doc' && currentDoc) {
    const { d, kind } = currentDoc;
    d.stamps = { ...d.stamps, shared: at };
    showStamps('doc-stamps', d.stamps);
    if (kind !== 'opinion') remember('doc', { d, kind }, d.title);
    if (savedId) store.updateSaved(savedId, { doc: { kind, d } });
  }
  keepOpen(view);
}
/** True once it's sent, copied or downloaded. */
async function sendAs(how, job) {
  if (how === 'word' && job.wordModel) return shareWord(job.wordModel, job.title);
  if (how === 'pdf' && job.wordModel && buildPdf) return sharePdf(job.wordModel, job.title);
  if (how === 'link' && job.linkData) return shareLink(job.linkData, job.title, job.sharedAt);
  if (how === 'share') {
    try {
      await navigator.share({ title: job.title, text: job.text });
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return; // they closed the share sheet
      // Sharing not allowed here (for example inside some apps): copy instead.
    }
  }
  if (how === 'share' || how === 'copy') {
    const ok = await copyText(job.text);
    toast(ok ? job.copiedMsg : 'Couldn’t copy. Select the text and copy it instead.');
    return ok;
  }
  return false;
}
// The words that go with a link: what it is, who made it and when it was shared, then what the link does.
const linkWords = (title, stamps, at, does) =>
  [title, [madeLabel((fromSomeoneElse({ stamps }) || {}).stamps), `Shared ${dateTime(at)}`].filter(Boolean).join(' · '), does].join('\n');
// Copies a link along with its words. Pasted into an email, Teams or Word it's a named link; in a text it's the address.
const htmlText = (t) => String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;').replace(/\n/g, '<br>');
async function copyLink(words, url, name) {
  const plain = `${words}\n${url}`;
  try {
    const as = (type, text) => new Blob([text], { type });
    const html = `<p>${htmlText(words)}<br><a href="${htmlText(url)}">${htmlText(name)}</a></p>`;
    await navigator.clipboard.write([new ClipboardItem({ 'text/plain': as('text/plain', plain), 'text/html': as('text/html', html) })]);
    return true;
  } catch {
    return copyText(plain); // no rich copying here
  }
}
// A link that opens this plan in the app: the plan travels inside the link, so nothing is stored anywhere.
async function shareLink(data, title, sharedAt = Date.now()) {
  let url;
  try {
    url = await shortPlanLink({ v: 1, region: region().code, ...data }, CONFIG.proxyUrl);
  } catch {
    return toast('Couldn’t make a link. Share it as Word or text instead.');
  }
  const words = linkWords(title, (data.sheet || data.d || {}).stamps, sharedAt, 'Open it here, no sign-in needed:');
  if (canShare()) {
    try {
      await navigator.share({ title, text: words, url });
      return true;
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  const ok = await copyLink(words, url, data.type === 'care' ? 'Open the care plan' : 'Open it in the app');
  toast(ok ? 'Link copied, with a line on what it is. Paste it into a text, email or WhatsApp.' : 'Couldn’t copy the link.');
  return ok;
}
$('share-sheet').addEventListener('close', () => {
  const how = $('share-sheet').returnValue;
  $('share-sheet').returnValue = '';
  finishSend(how);
});
els.careCopy.addEventListener('click', () => {
  const at = Date.now();
  const sheet = stampShared(careSheet, at);
  shareOrCopy(careSheetText(sheet, lookupSource), $('care-title').textContent.replace(/\u00a0/g, ' '), 'Care plan copied. Paste it into an email, SMS or the discharge sheet.', careModel(sheet, lookupSource, wordPhotos(), carePlanVideo(careSheet)), { type: 'care', sheet }, at);
});

/* ---------------- intake record / care log / for the vet ---------------- */

let currentDoc = null;

// Documents that open with a ready-to-send text message, and the heading Claude gives it.
const TEXT_HEADING = { tovet: /^text to your vet$/i, mop: /^text to send$/i };

// A care plan's video is about caring for the animal: the species group Claude picked, refined by the animal named (a lorikeet, not just a bird).
function carePlanVideo(c) {
  // What was said counts too, so a condition the summary leaves out (mange, netting) still finds its video.
  const context = [c.title, withoutName(c, c.summary), animalWords(c), withoutName(c, els.transcript.value)].filter(Boolean).join(' ');
  // The species group Claude picked comes first; the animal's name only refines a general group like "bird".
  const tags = groupsIn(context);
  if (tags.includes('brush-turkey')) return null;
  return ['bird', 'waterbird', ''].includes(c.species_group) ? careVideoFor(c.species_group, context, tags) : careVideoFor(c.species_group, context) || careVideoFor('', context, tags);
}

// The MOP plan shows the same how-to-look-after video as the care plan, for the animal named; none if there isn't one.
function mopVideo(d) {
  // The animal and its age come from the title and what was said, not the plan's general advice ("call back if you
  // see a joey" is not a joey).
  const said = [d.title, d.subtitle, els.transcript.value].filter(Boolean).join(' ');
  const text = [d.title, d.subtitle, ...d.sections.map((x) => [x.heading, x.text, ...(x.items || [])].join(' '))].join(' ');
  const tags = groupsIn(said).length ? groupsIn(said) : groupsIn(text);
  return tags.length ? careVideoFor('', said, tags) : null;
}

// Numbered items (the opinions in an expert witness statement) show as a numbered list, not bullets with numbers.
const NUMBERED = /^\d+[.)]\s+/;
const docList = (items) => (items.length > 1 && items.every((x) => NUMBERED.test(x)) ? el('ol', { class: 'num-list' }, items.map((x) => el('li', { text: x.replace(NUMBERED, '') }))) : list(items));
function renderDoc(d, kind) {
  $('doc-title').textContent = keepBrackets(d.title || DOC_KINDS[kind].label);
  $('doc-subtitle').textContent = d.subtitle;
  $('doc-subtitle').hidden = !d.subtitle;
  showStamps('doc-stamps', d.stamps);
  renderReview($('doc-checks'), 'doc-review-open', d.check, [], [kind === 'witness' || kind === 'opinion' ? 'Review before signing' : 'Review before sending']);
  $('doc-check-list').replaceChildren(...d.check.map((c) => el('li', { text: c })));
  $('doc').replaceChildren(
    ...(kind === 'mop' ? [el('p', { class: 'ai-disclaimer', text: aiNoteFor(d.title) })] : []),
    ...d.sections.filter((s) => !(TEXT_HEADING[kind] && TEXT_HEADING[kind].test(s.heading))).map((s) =>
      // The parts that must not be missed stand out, as in the Word printout.
      el('section', { class: `doc-sec${/^(text to send)/i.test(s.heading) ? ' tone-key' : /^(not for publication|keep out of the story)|straight away/i.test(s.heading) ? ' tone-urgent' : /^quote$|^suggested quote|keep yourself safe/i.test(s.heading) ? ' tone-warn' : ''}` }, [el('h2', { text: s.heading }), ...(s.text ? s.text.split(/\n\s*\n|\n/).filter((x) => x.trim()).map((x) => el('p', { text: x.trim() })) : [docList(s.items)])]),
    ),
    ...(kind === 'mop' && mopVideo(d) ? [videoSection(mopVideo(d))] : []), // no video: nothing, not the word "null"
    ...(d.due.length
      ? [
          el('section', { class: 'doc-sec due' }, [
            el('h2', { text: 'What’s due next' }),
            el('ul', {}, d.due.map((x) => el('li', {}, [el('span', { text: x.what }), x.when ? el('span', { class: 'when', text: dueLabel(x.when) }) : null]))),
          ]),
        ]
      : []),
  );
  $('doc-copy').textContent = DOC_KINDS[kind].copy;
  $('doc-new').textContent = 'Edit';
}

function showDoc(d, kind, info = '') {
  resetFeedback();
  savedId = null; // set again straight after when it was opened from Plans
  // An expert opinion isn't kept in Recent: its documents and the vet's words stay with this one opinion.
  if (kind !== 'opinion') remember('doc', { d, kind }, d.title);
  // Changing an intake chart (same words, Edit) keeps its QR code and what staff have added; new words are a new animal.
  if (kind === 'cage' && !d.cage && currentDoc && currentDoc.kind === 'cage' && currentDoc.d.cage && madeFrom.cage && madeFrom.cage.text === els.transcript.value) {
    d.cage = currentDoc.d.cage;
    saveCageChart(d);
  }
  currentDoc = { d, kind };
  renderMakeNext($('make-next-doc'), kind);
  $('rec-from-doc').hidden = kind !== 'intake';
  renderCageBox(kind, d);
  // "For the vet" and the MOP plan lead with a ready-to-send text message.
  const textSec = TEXT_HEADING[kind] ? d.sections.find((x) => TEXT_HEADING[kind].test(x.heading)) : null;
  // For the vet, the box always shows, with one obvious button: Share with vet (the text, plus a link to the summary).
  const forVet = kind === 'tovet';
  $('text-vet').hidden = !textSec && !forVet;
  $('text-vet-title').textContent = kind === 'mop' ? 'Text to send the caller' : forVet && !textSec ? 'Send it to your vet' : 'Text to your vet';
  $('text-vet-body').textContent = textSec ? textSec.text || textSec.items.join(' ') : forVet ? 'One tap sends your vet a link that opens this summary.' : '';
  $('text-vet-send').textContent = forVet ? 'Share with vet' : 'Send or copy text';
  $('text-vet-copy').hidden = !forVet || !textSec;
  madeFrom[kind] = { text: els.transcript.value, d, info };
  renderDoc(d, kind);
  if (kind === 'media' && !info) info = 'Draft for review. Nothing here is public until it has been checked and approved.';
  if (kind === 'witness' && !info) info = 'Draft only. Check every fact and opinion against your records before you sign it.';
  if (kind === 'opinion' && !info) info = 'Draft only. Check every fact, opinion and reference before it goes out under your name.';
  $('doc-banner').textContent = info;
  $('doc-banner').hidden = !info;
  showView('doc');
  $('doc-title').focus();
}

async function createDoc(kind, text) {
  if (kind === 'mop') mopPicks = {};
  if (!(await ensureProvider())) {
    banner(NO_CLAUDE, 'info');
    return;
  }
  if (sendPhotos().length && !provider.images) {
    banner('Photos can’t be sent from this version. Remove them to continue.', 'error');
    return;
  }
  banner('');
  const opts = { clinician: settings.clinician, photoCount: sendPhotos().length, sourceList: sourcesFor(text) };
  // Pet birds in Queensland: the one non-wildlife topic, and only expert opinions get these sources.
  if (kind === 'opinion') opts.sourceList = [opts.sourceList, petBirdSourcesForPrompt(text, region().code)].filter(Boolean).join('\n');
  // A media statement is from the organisation chosen in Settings (an RSPCA template makes it an RSPCA statement).
  if (kind === 'media') opts.org = mediaOrg();
  // An expert witness statement or opinion can rely on attached documents: Word and text go in the prompt, PDFs as files.
  const docs = kind === 'witness' || kind === 'opinion' ? documents : [];
  if (docs.length) opts.documents = docs;
  const pdfs = docs.filter((x) => x.kind === 'pdf');
  const reply = await runWorking(`Writing the ${DOC_KINDS[kind].label.replace(/^[A-Z](?=[a-z])/, (x) => x.toLowerCase())}`, docs.length ? `Reading ${docs.length === 1 ? 'your document' : `${docs.length} documents`} with your notes.` : DOC_KINDS[kind].working, (signal) =>
    // An expert opinion looks up authoritative sources on the web as it writes (where the connection allows it).
    askJson(buildDocPrompt(kind, text, opts), signal, { images: sendPhotos(), documents: pdfs, webSearch: kind === 'opinion' }).catch((e) => {
      // A connection that doesn't take PDFs yet rejects the whole request: say that, not "check the model".
      throw pdfs.length && e && e.code === 'bad_request' ? new AiError('pdf_connection', '') : e;
    }),
    kind === 'opinion' ? 'Usually 1 to 2 minutes' : undefined,
  );
  const d = newlyMade(normaliseDocFor(kind, reply));
  if (!d.sections.length) throw new AiError('empty', '');
  showDoc(d, kind);
}

// The Word version of the current document. A MOP plan is for the member of the public, so it reads as plain
// care instructions, with the video link, and leaves out the operator's text message and due list.
function docWordModel(d = currentDoc.d) {
  const { kind } = currentDoc;
  if (kind === 'mop') {
    const v = mopVideo(d);
    return docModel(d, 'Care instructions until help arrives', aiNoteFor(d.title), { forPublic: true, video: v ? { ...v, url: watchUrl(v) } : null });
  }
  return docModel(d, kind === 'media' ? 'Draft media statement, for review' : kind === 'witness' ? 'Draft expert witness statement' : kind === 'opinion' ? 'Draft veterinary opinion' : DOC_KINDS[kind].label, '');
}
$('doc-back').addEventListener('click', () => trail.back(() => showView('record')));
$('doc-copy').addEventListener('click', () => {
  if (!currentDoc) return;
  if (currentDoc.kind === 'cage') return shareCageLink();
  const at = Date.now();
  const d = stampShared(currentDoc.d, at);
  // A media statement copies as it would go out once approved, without the vet's private notes.
  if (currentDoc.kind === 'media') {
    return shareOrCopy(mediaReleaseText(d), $('doc-title').textContent.replace(/\u00a0/g, ' '), 'Statement copied, without the private notes. Send it for review before it goes out.', docModel(d, 'Draft media statement, for review'), { type: 'doc', kind: 'media', d }, at);
  }
  shareOrCopy(docText(d) + (currentDoc.kind === 'mop' ? `${mopVideo(currentDoc.d) ? `\n\n${videoLine(mopVideo(currentDoc.d))}` : ''}\n\n${aiNoteFor(currentDoc.d.title)}` : ''), $('doc-title').textContent.replace(/\u00a0/g, ' '), 'Copied. Paste it wherever it needs to go.', docWordModel(d), { type: 'doc', kind: currentDoc.kind, d }, at);
});
$('doc-new').addEventListener('click', changeDoc);
// The review bar opens the questions ready to answer, rather than just listing them.
$('doc-review-open').addEventListener('click', () => currentDoc && openAnswers({ type: 'doc' }, currentDoc.d.check));

/* ---------------- Intake: the cage chart and its QR code ---------------- */

// The chart is kept by the connection with an edit key. The QR code on the cage carries both, so whoever scans it
// reads the same chart and can add to the daily record; this device keeps them in the document (d.cage) so it opens
// again later. Entries go on the end of the stored record, fetched fresh first, so two people adding at once both
// keep theirs. It holds what a wildlife hospital cage chart holds: who and what the animal is, alerts, the treatment
// sheet, feeding, housing, monitoring, rechecks and release, then the daily record and the status or outcome.
let cageLog = [];
/** A tidied-up chart keeps its link to the stored chart (normaliseDoc drops anything it doesn't know). */
const keepCage = (raw, d) => (raw && raw.cage && raw.cage.id ? Object.assign(d, { cage: raw.cage }) : d);
/** The chart without its link key and photo: what Claude sees when it's changed. */
const withoutCage = (d) => (d && d.cage ? (({ cage, ...rest }) => rest)(d) : d);
const chartBy = () => { try { return localStorage.getItem('css.chartBy') || ''; } catch { return ''; } };
const opts = (sel, list, blank) => sel.replaceChildren(el('option', { value: '', text: blank }), ...list.map((x) => el('option', { value: x, text: x })));
opts($('cage-ate'), ATE, '–');
opts($('cage-wee'), WEE, '–');
opts($('cage-poo'), POO, '–');
opts($('cage-mood'), MOOD, '–');
opts($('cage-status-pick'), STATUSES, 'No change');

function renderCageBox(kind, d) {
  const box = $('cage-box');
  box.hidden = kind !== 'cage';
  // The chart replaces the usual document layout: its own title, details and sections, laid out like the printout.
  $('view-doc').dataset.kind = kind;
  if (kind !== 'cage') return;
  $('cage-by').value = chartBy();
  const c = d.cage;
  $('cage-acts').hidden = !(c && c.id);
  $('cage-retry').hidden = true;
  $('cage-add').hidden = !(c && c.id);
  $('cage-status').textContent = c && c.id ? 'Print it for the cage. Scanning its QR code opens this chart, and whoever scans it can add to the daily record.' : 'Making the QR code for the cage…';
  const meds = (d.chart && d.chart.meds) || [];
  $('cage-meds').hidden = !meds.length;
  $('cage-meds-list').replaceChildren(...meds.map((m, i) => el('label', { class: 'check' }, [el('input', { type: 'checkbox', value: medLabel(m), id: `cage-med-${i}` }), ` ${medLabel(m)}`])));
  if (!(c && c.id)) cageLog = [];
  renderCageSheet(d);
  if (c && c.id) refreshCageLog(c);
  else makeCageChart(d);
}

// The chart on screen is laid out like the printed cage chart (same model, same order, same paper look), with the
// daily record filled in and, on the treatment sheet, when each medicine was last given and by whom.
function cagePaper(m, { print = false, photo = null, qr = null } = {}) {
  const cols = (parts) => {
    const kids = parts.filter(([, xs]) => xs.length).map(([h, xs]) => el('div', {}, [el('h3', { text: h }), el('ul', {}, xs.map((x) => el('li', { text: x })))]));
    return kids.length ? el('div', { class: 'cp-cols' }, kids) : null;
  };
  const table = (label, head, rows, cls = '') =>
    el('div', { class: 'cp-scroll', role: 'region', tabindex: '0', 'aria-label': label }, [
      el('table', { class: `cp-table ${cls}` }, [el('thead', {}, [el('tr', {}, head.map((h) => el('th', { scope: 'col', text: h })))]), el('tbody', {}, rows.map((r) => el('tr', {}, r.map((x, i) => el('td', { text: x, 'data-label': head[i] })))))]),
    ]);
  const done = ['Released', 'Transferred', 'Died', 'Euthanased'].includes(m.status);
  const recordHead = ['When', 'By', 'Weight', 'Ate', 'Urine', 'Faeces', 'Demeanour', 'Notes'];
  const recordRows = print
    ? Array.from({ length: 6 }, () => recordHead.map(() => ''))
    : m.log.map((e) => { const c = entryCells(e); return [c.when, c.by, c.weight, c.ate, c.wee, c.poo, c.mood, c.notes]; });
  return el('div', { class: `cage-paper${print ? ' is-print' : ''}` }, [
    // Title, details and reason sit beside the photo and QR code; on a phone the details go full width below them.
    el('div', { class: 'cp-head' }, [
      el('div', { class: 'cp-id' }, [
        el(print ? 'h1' : 'p', { class: 'cp-title', text: m.title }),
        el('p', { class: 'cp-sub' }, [
          [m.subtitle, m.cage && `Cage ${m.cage}`].filter(Boolean).join(' · '),
          el('span', { class: `cp-status${done ? ' done' : /intensive|quarantine|isolation/i.test(m.status) ? ' warn' : ''}`, text: m.status }),
        ]),
      ]),
      m.fields.length ? el('dl', { class: 'cp-fields' }, m.fields.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])) : null,
      m.why ? el('p', { class: 'cp-why', text: m.why }) : null,
      photo || qr ? el('div', { class: 'cp-pics' }, [photo ? el('img', { src: photo, alt: print ? '' : 'Photo of the animal' }) : null, qr, qr ? el('p', { text: 'Scan for the chart and to add to the record' }) : null]) : null,
    ]),
    stampText(m.stamps) ? el('p', { class: 'cp-stamps', text: stampText(m.stamps) }) : null,
    m.alerts.length ? el('div', { class: 'cp-alerts', role: 'note' }, [el('strong', { text: 'ALERTS: ' }), m.alerts.join(' · ')]) : null,
    cols([['Findings', m.findings], ['Problem list', m.problems], ['Plan', m.plan], ...m.other.map((o) => [o.heading, o.items])]),
    el('h3', { class: 'cp-h', text: print ? 'Treatment sheet (initial when given)' : 'Treatment sheet' }),
    m.meds.length
      ? print
        ? table('Treatment sheet', ['Medicine and dose', 'Route', 'How often', ...m.days], m.meds.map((x) => [x.name, x.route, [x.often, x.until && `until ${x.until}`].filter(Boolean).join(', '), ...m.days.map(() => '')]), 'cp-grid')
        : table('Treatment sheet', ['Medicine and dose', 'Route', 'How often', 'Until', 'Last given'], m.meds.map((x) => [x.name, x.route, x.often, x.until, x.last ? `${entryTime(x.last.at)}${x.last.by ? `, ${x.last.by}` : ''}` : 'Not yet']))
      : el('p', { class: 'cp-none', text: 'No medicines ordered.' }),
    m.feeds.length || m.water ? el('h3', { class: 'cp-h', text: 'Feeding' }) : null,
    m.feeds.length ? table('Feeding', ['What', 'Amount', 'How', 'How often'], m.feeds.map((f) => [f.what, f.amount, f.how, f.often])) : null,
    m.water ? el('p', { class: 'cp-line' }, [el('strong', { text: 'Water: ' }), m.water]) : null,
    cols([['Housing', m.housing], ['Monitoring', m.monitoring], ['Rechecks', m.rechecks], ['Release when', m.release]]),
    el('h3', { class: 'cp-h', text: 'Daily record' }),
    !print && m.trend && m.trend.count > 1 ? el('p', { class: 'cp-trend', id: 'cage-trend', text: `Weight: ${showWeight(m.trend.first)} at admission, ${showWeight(m.trend.last)} now (${m.trend.change > 0 ? '+' : ''}${m.trend.change}%).` }) : null,
    recordRows.length ? table('Daily record', recordHead, recordRows, `cp-record${print ? ' cp-grid' : ''}`) : el('p', { class: 'cp-none', text: 'Nothing recorded yet.' }),
  ]);
}

function renderCageSheet(d) {
  const c = d.cage;
  const qr = el('div', { class: 'cp-qr' });
  if (c && c.id) qrSvg(cageLink(c.id, c.key)).then((svg) => qr.replaceChildren(svg));
  $('cage-sheet').replaceChildren(cagePaper(cageModel(d, cageLog), { photo: c && c.photo, qr: c && c.id ? qr : null }));
}

async function makeCageChart(d) {
  const photo = sendPhotos()[0] ? await thumbnailDataUrl(sendPhotos()[0].blob).catch(() => null) : null;
  const j = await storePlan(cageRecord(d, photo, []), CONFIG.proxyUrl, { edit: true });
  if (!currentDoc || currentDoc.d !== d) return; // moved on to something else meanwhile
  if (!j) {
    $('cage-status').textContent = 'Couldn’t make the QR code. Check the internet connection, then try again.';
    $('cage-retry').hidden = false;
    return;
  }
  d.cage = { id: j.id, key: j.key, photo };
  remember('doc', { d, kind: 'cage' }, d.title);
  renderCageBox('cage', d);
}
$('cage-retry').addEventListener('click', () => currentDoc && currentDoc.kind === 'cage' && renderCageBox('cage', currentDoc.d));

async function refreshCageLog(c) {
  try {
    const { plan } = await fetchSharedPlan(c.id, CONFIG.proxyUrl);
    if (!currentDoc || currentDoc.d.cage !== c) return;
    cageLog = normaliseLog(plan.log);
  } catch (e) {
    if (e && e.code === 'expired') $('cage-status').textContent = 'This chart has expired (charts are kept 90 days after the last change).';
  }
  if (currentDoc && currentDoc.kind === 'cage') renderCageSheet(currentDoc.d);
}

/** Save a changed chart (Edit) over the stored one, keeping its photo and daily record. */
async function saveCageChart(d) {
  const c = d.cage;
  try {
    const { plan } = await fetchSharedPlan(c.id, CONFIG.proxyUrl);
    if (!(await updateSharedPlan(c.id, c.key, cageRecord(d, c.photo, plan.log), CONFIG.proxyUrl))) throw new Error('not saved');
  } catch {
    toast('The chart on the cage couldn’t be updated. Check the internet connection, then try again.');
  }
}

$('cage-add').addEventListener('submit', async (e) => {
  e.preventDefault();
  const c = currentDoc && currentDoc.d.cage;
  if (!c) return;
  const w = $('cage-weight').value.trim();
  const add = {
    weight_g: w ? grams(w) : null,
    ate: $('cage-ate').value,
    wee: $('cage-wee').value,
    poo: $('cage-poo').value,
    mood: $('cage-mood').value,
    status: $('cage-status-pick').value,
    meds: [...$('cage-meds-list').querySelectorAll('input:checked')].map((x) => x.value),
    text: $('cage-entry').value.trim(),
    by: $('cage-by').value.trim(),
  };
  if (w && add.weight_g == null) return toast('Enter the weight in grams, for example 410.');
  if (!normaliseLog([{ ...add, at: 1 }]).length) return toast('Add a weight, a tick or a note first.');
  try { localStorage.setItem('css.chartBy', add.by); } catch { /* fine */ }
  const btn = $('cage-add-btn');
  btn.disabled = true;
  try {
    const { plan } = await fetchSharedPlan(c.id, CONFIG.proxyUrl);
    const log = withEntry(plan.log, add);
    if (!(await updateSharedPlan(c.id, c.key, { ...plan, log }, CONFIG.proxyUrl))) throw new Error('not saved');
    cageLog = log;
    for (const id of ['cage-weight', 'cage-entry']) $(id).value = '';
    for (const id of ['cage-ate', 'cage-wee', 'cage-poo', 'cage-mood', 'cage-status-pick']) $(id).value = '';
    $('cage-meds-list').querySelectorAll('input').forEach((x) => (x.checked = false));
    renderCageSheet(currentDoc.d);
    toast('Added to the daily record.');
  } catch {
    toast('Not added: check the internet connection, then try again. What you entered is kept.');
  } finally {
    btn.disabled = false;
  }
});

// Sending the chart's link: what it is and what it lets people do. The QR code itself keeps the short link.
const chartLink = (c) => {
  const title = $('doc-title').textContent.replace(/\u00a0/g, ' ');
  return { title, url: cageShareLink(c.id, c.key), words: linkWords(`Intake chart: ${title}`, null, Date.now(), 'Anyone with this link can read the chart and add to it:') };
};
const copyChartLink = ({ words, url }) =>
  copyLink(words, url, 'Open the chart').then((ok) => toast(ok ? 'Chart link copied. Anyone with it can read the chart and add to it.' : 'Couldn’t copy the link.'));
function shareCageLink() {
  const c = currentDoc.d.cage;
  if (!c) return toast('The QR code isn’t ready yet.');
  const link = chartLink(c);
  if (canShare()) return navigator.share({ title: link.title, text: link.words, url: link.url }).catch(() => {});
  copyChartLink(link);
}
$('cage-link').addEventListener('click', () => {
  const c = currentDoc && currentDoc.d.cage;
  if (c) copyChartLink(chartLink(c));
});

// The printed chart for the cage door: the same layout as on screen, with a tick box for each medicine on each of
// the next 7 days and a blank daily record to fill in by hand when there's no phone to hand. Phones get it as a PDF
// (to print or share from there), as their print preview doesn't lay pages out reliably; computers print it straight.
$('cage-print').addEventListener('click', async (ev) => {
  const d = currentDoc && currentDoc.d;
  if (!d || !d.cage) return;
  const m = cageModel(d, cageLog);
  const link = cageLink(d.cage.id, d.cage.key);
  if (onPhone() && buildCagePdf && !inClaude) return cagePdf(m, d.cage.photo, link, ev.currentTarget);
  const qr = await qrSvg(link);
  document.getElementById('cage-print-card')?.remove();
  document.body.append(el('div', { id: 'cage-print-card' }, [cagePaper(m, { print: true, photo: d.cage.photo, qr })]));
  document.body.dataset.print = 'cage';
  const theme = document.documentElement.dataset.theme;
  document.documentElement.dataset.theme = 'light';
  const done = () => {
    document.documentElement.dataset.theme = theme;
    delete document.body.dataset.print;
    document.getElementById('cage-print-card')?.remove();
    window.removeEventListener('afterprint', done);
  };
  window.addEventListener('afterprint', done);
  try {
    window.print();
  } catch {
    done();
  }
});
async function cagePdf(m, photo, link, btn) {
  const label = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Making the chart…';
  try {
    const blob = await buildCagePdf(m, { photo, link });
    const filename = `${wordFileName(m.title).replace(/\.docx$/i, '')} cage chart.pdf`;
    const file = typeof File === 'function' ? new File([blob], filename, { type: 'application/pdf' }) : null;
    if (file && navigator.canShare && navigator.canShare({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: m.title });
        return;
      } catch (e) {
        if (e && e.name === 'AbortError') return;
      }
    }
    await deliverWord(blob, filename, 'Saved. Open the PDF and print it from there.');
  } catch {
    toast('Couldn’t make the cage chart. Try again.');
  } finally {
    btn.disabled = false;
    btn.textContent = label;
  }
}

// Scanned from a cage: open the chart, ready to add to. Not saved under Plans: the QR code is where it lives.
async function openCageLink({ id, key }) {
  try {
    const { plan } = await fetchSharedPlan(id, CONFIG.proxyUrl);
    if (!plan || plan.kind !== 'cage' || !plan.d) throw new Error('not a chart');
    const d = normaliseDocFor('cage', plan.d);
    d.cage = { id, key, photo: typeof plan.photo === 'string' ? plan.photo : null };
    cageLog = normaliseLog(plan.log);
    madeFrom.cage = null;
    showDoc(d, 'cage', '');
  } catch (e) {
    banner(e && e.code === 'expired' ? 'This chart has expired: charts are kept 90 days after the last change.' : e && e.code === 'offline' ? 'Couldn’t open the chart. Check the internet connection, then scan again.' : 'That QR code couldn’t be opened.');
  }
}

/* ---------------- make another from the same words ---------------- */

// After an intake record (say) the carer often wants the care plan or the vet summary too. These buttons reuse
// what was already said, so there's no going back and starting again.
// What each tool last made, and from which words, so flicking between them doesn't rewrite (or re-bill) anything.
const madeFrom = {};
const MAKE_NEXT = [
  ['carer', 'Care plan'],
  ['tovet', 'Summary for the vet'],
  ['mop', 'MOP plan'],
];
const MAKE_ICONS = {
  carer: '<path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z"/>',
  intake: '<rect x="4" y="4" width="16" height="16" rx="2"/><path d="M12 8v8M8 12h8"/>',
  log: '<rect x="4" y="5" width="16" height="15" rx="2"/><path d="M8 3v4M16 3v4M4 10h16"/>',
  tovet: '<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v3a4 4 0 0 0 8 0v-2"/><circle cx="18" cy="12" r="2"/>',
  vet: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/>',
  mop: '<path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2"/>',
  media: '<path d="M3 10v4h3l6 4V6L6 10z"/><path d="M16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12"/>',
  witness: '<path d="M12 3v18M8 21h8M5 7h14"/><path d="M5 7l-3 7a3 3 0 0 0 6 0zM19 7l-3 7a3 3 0 0 0 6 0z"/>',
  opinion: '<path d="M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z"/><path d="M8.5 12h7M8.5 9h7M8.5 15h4"/>',
};
const svgIcon = (inner) => {
  const t = document.createElement('template');
  t.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
  return t.content.firstChild;
};
function renderMakeNext(box, current) {
  // A vet flicks between the carer plan and clinical notes from the same words, to copy either into their system.
  // Vets: SOAP notes from a care plan (the notes screen has its own Carer plan button), plus the extra tools when on.
  const pool = settings.role === 'vet' ? [...(current === 'cage' ? [['carer', 'Care plan']] : []), ['vet', 'SOAP notes'], ['media', 'Media statement'], ['witness', 'Expert witness statement'], ['opinion', 'Expert opinion']].filter(([m]) => roleModes('vet').includes(m)) : MAKE_NEXT;
  // A statement for a prosecution and a media statement don't mix: neither offers the other.
  // Nothing is made from an expert opinion's words or documents except the opinion itself.
  const options = current && current !== 'funding' && current !== 'opinion' ? pool.filter(([m]) => m !== current && !(current === 'witness' && m === 'media') && !(current === 'media' && m === 'witness')) : [];
  box.hidden = !options.length;
  if (!options.length) return box.replaceChildren();
  // An example has nothing of the person's own to reuse: say so, rather than offering buttons that won't work.
  const example = isExampleText();
  box.classList.toggle('is-example', example);
  box.replaceChildren(...[
    el('h2', { text: 'Use the same notes for' }),
    example
      ? el('p', { class: 'make-next-note', text: 'This is an example, so these won’t work here. Try them with your own words: they reuse what you said, with no need to say it again.' })
      : null,
    el('div', { class: 'make-next-row' }, options.map(([m, label]) => {
      const b = el('button', { type: 'button', class: 'make-btn', disabled: example ? '' : null }, [svgIcon(MAKE_ICONS[m] || MAKE_ICONS.vet), el('span', { text: label }), el('span', { class: 'arrow', 'aria-hidden': 'true', text: '→' })]);
      b.addEventListener('click', () => makeNext(m));
      return b;
    })),
  ].filter(Boolean));
}

// Follow-on drafts (the care plan after an intake, a vet's clinical notes after a plan) are full AI calls, so they're
// made when asked for, with a loader, like Word and PDF. The built-in examples answer from stored replies at no cost,
// so theirs still start straight away.
function exampleExtra(start) {
  if (isExampleText()) start();
}

// Share with vet: the short message and a link that opens the whole summary in the app, in one go.
async function shareWithVet(btn) {
  const d = currentDoc && currentDoc.d;
  if (!d) return;
  const textSec = d.sections.find((x) => TEXT_HEADING.tovet.test(x.heading));
  const message = textSec ? textSec.text || textSec.items.join(' ') : /^summary/i.test(d.title) ? d.title : `Summary for the vet: ${d.title}`;
  btn.disabled = true;
  let url;
  const at = Date.now();
  try {
    url = await shortPlanLink({ v: 1, region: region().code, type: 'doc', kind: 'tovet', d: stampShared(d, at) }, CONFIG.proxyUrl);
  } catch {
    url = '';
  } finally {
    btn.disabled = false;
  }
  if (!url) return toast('Couldn’t make a link. Tap Share at the bottom to send it as PDF or text instead.');
  const text = `${message}\n\nShared ${dateTime(at)}. Full summary:`;
  if (canShare()) {
    try {
      await navigator.share({ title: d.title || 'Summary for the vet', text, url });
      markShared(at);
      return toast('Sent. The link opens the summary in the app, on any phone.');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  const ok = await copyLink(text, url, 'Open the full summary');
  if (ok) markShared(at);
  toast(ok ? 'Copied the message and link. Paste it into a text or email to your vet.' : 'Couldn’t copy. Tap Share at the bottom instead.');
}
$('text-vet-copy').addEventListener('click', async () => {
  const ok = await copyText($('text-vet-body').textContent);
  toast(ok ? 'Text copied.' : 'Couldn’t copy. Select the text and copy it instead.');
});
$('text-vet-send').addEventListener('click', async (e) => {
  if (currentDoc && currentDoc.kind === 'tovet') return shareWithVet(e.currentTarget);
  const mopVid = currentDoc && currentDoc.kind === 'mop' ? mopVideo(currentDoc.d) : null;
  const text = $('text-vet-body').textContent + (mopVid ? `\n\n${videoLine(mopVid)}` : '');
  if (!$('text-vet-body').textContent) return;
  try {
    if (navigator.share) {
      await navigator.share({ text });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  const ok = await copyText(text);
  const forVet = !currentDoc || currentDoc.kind === 'tovet';
  toast(ok ? (forVet ? 'Copied. Paste it into a text to your vet, and add a photo.' : 'Copied. Paste it into a text to the caller.') : 'Couldn’t copy. Select the text and copy it instead.');
});

// The vet's clinical notes, written in the background after the care plan appears, for the discharge pack and
// so "Clinical notes" opens straight away. One quiet call; nothing waits for it.
let pendingVetNotes = null; // { text, promise }
function startVetNotes(via = provider) {
  const text = els.transcript.value;
  if (settings.role !== 'vet' || !text.trim() || !via) return;
  if (madeFrom.vet && madeFrom.vet.text === text) return;
  if (pendingVetNotes && pendingVetNotes.text === text) return;
  const prompt = buildPrompt(text.trim(), { clinician: settings.clinician, photoCount: sendPhotos().length, drugs: settings.drugs });
  const promise = askJson(prompt, undefined, { images: sendPhotos(), via })
    .then((r) => {
      const list = normaliseResult(r, text).map(newlyMade);
      for (const n of list) if (!n.visit.type) n.visit.type = NOTE_TYPES.consult.title;
      if (list.length && els.transcript.value === text) madeFrom.vet = { text, notes: list };
      return list.length ? list : null;
    })
    .catch(() => null);
  pendingVetNotes = { text, promise };
}

function mediaOrg() {
  const t = settings.template === 'rspca' && store.rspcaUnlocked() ? 'rspca' : settings.template || 'bunurong';
  if (t === 'rspca') return region().code === 'qld' ? 'RSPCA Queensland' : 'RSPCA Victoria';
  if (t === 'bunurong') return 'Bunurong Wildlife Care, a registered wildlife shelter and charity in Inverloch, Victoria';
  return '';
}

/* ---------------- Rapid polish (vets): one fast call gives the tidy-up and the SOAP notes ---------------- */

// Rapid polish always uses the fast model, whatever is chosen in Settings.
async function quickProvider() {
  return withExamples(await resolveProvider({ ...settings, model: QUICK_MODEL }));
}
async function createPolish(text) {
  const via = await quickProvider();
  if (!via) {
    banner(NO_CLAUDE, 'info');
    return;
  }
  banner('');
  const source = els.transcript.value;
  const prompt = buildPolishPrompt(text, { clinician: settings.clinician, photoCount: sendPhotos().length, drugs: settings.drugs });
  const out = String((await runWorking('Polishing your notes', 'Clean notes to paste, with SOAP notes from the same words.', (signal) => via.generate(prompt, signal, { images: sendPhotos() }))) || '');
  // The polished notes come first as plain text, then the SOAP notes as JSON. A hiccup in the JSON only costs
  // the SOAP notes (made again in the background), never the polished notes.
  const tagged = out.match(/<polished>([\s\S]*?)<\/polished>/i);
  let polished = tagged ? tagged[1] : '';
  let r = null;
  try {
    r = extractJson(tagged ? out.slice(tagged.index + tagged[0].length) : out);
  } catch {
    r = null;
  }
  if (!polished && r && typeof r.polished === 'string') polished = r.polished;
  polished = dropUnsaidBrands(polished.replace(/^```[a-z]*\n?|```$/g, '').trim(), text);
  if (!polished) throw new AiError('empty', '');
  // The SOAP notes came back in the same reply: keep them so "SOAP notes" opens straight away.
  const list = r ? normaliseResult(r, text).map(newlyMade) : [];
  for (const n of list) if (!n.visit.type) n.visit.type = NOTE_TYPES.consult.title;
  if (list.length && els.transcript.value === source) madeFrom.vet = { text: source, notes: list };
  showPolish(polished);
  const lost = lostNote(text, polished);
  if (lost) toast(`Polished.${lost}`, { label: 'OK', run: () => {} });
  // Only if the SOAP part was missing: make it in the background as before.
  if (!list.length) startVetNotes(via);
  watchSoap();
}
let polishStamps = null;
function showPolish(text, stamps = newlyMade({}).stamps) {
  $('polish-out').value = text;
  polishStamps = cleanStamps(stamps);
  remember('polish', { text, ...keepStamps({ stamps }) }, firstLine(text));
  showStamps('polish-stamps', polishStamps);
  showView('polish');
  fitBox($('polish-out'));
  $('polish-soap-sec').hidden = true; // shown by watchSoap when these words have SOAP notes
  $('polish-title').focus();
}
const firstLine = (t) => String(t).split('\n').find((x) => x.trim())?.replace(/^[A-Za-z ]{2,20}:\s*/, '').slice(0, 70) || 'Polished notes';
// The SOAP notes sit right under the polished notes, as text ready to copy. They usually come back in the
// same reply; if not, they're written in the background and appear here when ready.
function fitBox(t) {
  t.style.height = 'auto';
  t.style.height = `${Math.min(t.scrollHeight + 4, window.innerHeight * 0.7)}px`;
}
function showPolishSoap(list) {
  const out = $('polish-soap-out');
  out.value = list.map((n) => toPlainText(n)).join('\n\n----------\n\n');
  out.hidden = false;
  $('polish-soap-actions').hidden = false;
  $('polish-soap-help').hidden = true;
  fitBox(out);
}
function watchSoap() {
  const text = els.transcript.value;
  $('polish-soap-sec').hidden = false;
  $('polish-soap-out').hidden = true;
  $('polish-soap-actions').hidden = true;
  $('polish-soap-help').hidden = false;
  $('polish-soap-help').lastChild.textContent = 'Writing the SOAP notes from the same words…';
  if (madeFrom.vet && madeFrom.vet.text === text) return showPolishSoap(madeFrom.vet.notes);
  if (pendingVetNotes && pendingVetNotes.text === text) {
    pendingVetNotes.promise.then((list) => {
      if (els.transcript.value !== text) return;
      if (list) showPolishSoap(list);
      else $('polish-soap-help').lastChild.textContent = 'The SOAP notes didn’t come through. Tap Polish notes again to retry.';
    });
  }
}
$('polish-out').addEventListener('input', () => {
  polishStamps = { ...polishStamps, edited: Date.now() };
  showStamps('polish-stamps', polishStamps);
});
$('polish-soap-copy').addEventListener('click', async () => {
  const ok = await copyText($('polish-soap-out').value);
  toast(ok ? 'SOAP notes copied. Paste them into your system.' : 'Couldn’t copy. Select the text and copy it instead.');
});
$('polish-copy').addEventListener('click', async () => {
  const ok = await copyText($('polish-out').value);
  toast(ok ? 'Copied. Paste it into your system.' : 'Couldn’t copy. Select the text and copy it instead.');
});
$('polish-soap').addEventListener('click', async () => {
  if (busy) return;
  const text = els.transcript.value;
  if (madeFrom.vet && madeFrom.vet.text === text) return showNotes(madeFrom.vet.notes, false);
  if (!pendingVetNotes || pendingVetNotes.text !== text) startVetNotes(await quickProvider());
  if (!pendingVetNotes) return;
  busy = true;
  try {
    const list = await runWorking('Writing the SOAP notes', 'Nearly done: started in the background.', () => pendingVetNotes.promise);
    if (list) showNotes(list, false);
    else {
      showView('polish');
      toast('The SOAP notes didn’t come through. Try again.');
      pendingVetNotes = null;
    }
  } finally {
    busy = false;
  }
});
$('polish-back').addEventListener('click', () => trail.back(() => showView('record')));
$('media-from-change').addEventListener('click', () => openSettings());


async function makeNext(m) {
  if (busy || !els.transcript.value.trim()) return;
  document.querySelector(`input[name="mode"][value="${m}"]`).checked = true;
  applyMode();
  settings.mode = m;
  store.saveSettings(settings);
  if (m === 'vet' && !(madeFrom.vet && madeFrom.vet.text === els.transcript.value) && pendingVetNotes && pendingVetNotes.text === els.transcript.value) {
    const list = await runWorking('Writing the clinical notes', 'Nearly done: started in the background.', () => pendingVetNotes.promise);
    if (list) return showNotes(list, false);
  }
  const prev = madeFrom[m];
  if (prev && prev.text === els.transcript.value) {
    if (m === 'vet') return showNotes(prev.notes, false);
    return m === 'carer' ? showCare(prev.sheet, 'record', prev.info) : showDoc(prev.d, m, prev.info);
  }
  await createNote();
}

/* ---------------- Word printouts ---------------- */

// Save a Word file: through Claude's downloads inside Claude, otherwise a normal download.
async function deliverWord(blob, filename, doneMsg = 'Downloaded. Open it in Word to print, email or forward.') {
  const downloads = inClaude && globalThis.claude.use ? await globalThis.claude.use('downloads') : null;
  if (downloads) {
    try {
      await downloads.save({ filename, data: blob });
      toast('Saved. Open it in Word to print, email or forward.');
    } catch (e) {
      if (e && e.code !== 'declined') toast('Couldn’t save the document here. Try again in a moment.');
    }
    return;
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: filename });
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
  toast(doneMsg);
}

async function saveWord(model, btn) {
  if (!model) return;
  const label = btn.lastChild.textContent;
  btn.disabled = true;
  btn.lastChild.textContent = 'Making printout…';
  try {
    const blob = await buildWord(model, { preparedBy: settings.clinician, template: settings.template });
    await deliverWord(blob, wordFileName([model.lead, model.title].filter(Boolean).join(' ')));
  } catch {
    toast('Couldn’t make the printout. Try again.');
  } finally {
    btn.disabled = false;
    btn.lastChild.textContent = label;
  }
}
$('word-doc').addEventListener('click', (e) => currentDoc && saveWord(docWordModel(), e.currentTarget));
$('word-care').addEventListener('click', (e) => careSheet && saveWord(careModel(careSheet, lookupSource, wordPhotos(), carePlanVideo(careSheet)), e.currentTarget));
$('word-note').addEventListener('click', (e) => currentNote() && saveWord(noteModel(currentNote()), e.currentTarget));

/* ---------------- how it works ---------------- */

// static, trusted content; the live site leaves out the prescription flows (see __MEDS__ in scripts/build.mjs)
els.about.innerHTML = __MEDS__ ? ABOUT_HTML : ABOUT_HTML.replace(/<section class="about-sec" data-meds>[\s\S]*?<\/section>/, '');
// A Back button at the top of How it works.
els.about.prepend(el('div', { class: 'head-row about-back' }, [el('button', { type: 'button', class: 'link back', onclick: () => closeAbout() }, [
  (() => { const t = document.createElement('template'); t.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 18l-6-6 6-6"/></svg>'; return t.content.firstChild; })(),
  'Back',
])]));
function openAbout() {
  showView('about');
  els.about.querySelector('h1')?.focus();
}
function closeAbout() {
  trail.back(() => showView(lastView === 'working' ? 'record' : lastView));
}
els.openAbout.addEventListener('click', () => (els.views.about.hidden ? openAbout() : closeAbout()));
// Share this app (top left): the phone's share sheet, or copy the link where there isn't one (most computers, inside Claude).
$('share-app').addEventListener('click', async () => {
  const url = appLink();
  const words = 'Wildlife Welfare Companion\nTalk it through and get a wildlife care plan, intake record or vet notes. No sign-in needed. By Bunurong Wildlife Care.';
  if (canShare()) {
    try {
      await navigator.share({ title: 'Wildlife Welfare Companion', text: words, url });
      return;
    } catch (e) {
      if (e && e.name === 'AbortError') return; // they closed the share sheet
    }
  }
  const ok = await copyLink(words, url, 'Open the app');
  toast(ok ? 'Link to the app copied. Paste it into a text, email or WhatsApp.' : 'Couldn’t copy the link.');
});
els.about.addEventListener('click', (e) => {
  const t = e.target.closest('[data-action]');
  if (!t) return;
  if (t.dataset.action === 'start') {
    showView('record');
    els.mic.focus({ preventScroll: true });
  }
  if (t.dataset.action === 'example') {
    showView('record');
    if (settings.role !== 'vet') document.querySelector('input[name="mode"][value="carer"]').checked = true;
    applyMode();
    loadExample(settings.role !== 'vet' ? EXAMPLE_JOEY_CARER_DICTATION : mode() === 'vet' ? EXAMPLE_WOMBAT_VET_DICTATION : EXAMPLE_VET_PLAN_DICTATION);
  }
});

/* ---------------- settings ---------------- */

for (const m of CONFIG.models) els.model.append(el('option', { value: m.id, text: m.label }));

/* ---------------- AI usage ---------------- */

onUsage((u) => store.addUsage(u));

const fmtInt = (n) => Math.round(n).toLocaleString('en-AU');
const MODEL_NAMES = { 'tier:quick': 'Fast tier', 'tier:default': 'Standard tier', 'tier:complex': 'Most capable tier' };
const modelName = (id) => (CONFIG.models.find((m) => m.id === id)?.label.split(',')[0]) || MODEL_NAMES[id] || id;
function usageCost(id, u) {
  const m = CONFIG.models.find((x) => x.id === id);
  return m && m.price ? (u.input * m.price[0] + u.output * m.price[1]) / 1e6 : null;
}

function renderUsage(p) {
  const u = store.loadUsage();
  const body = $('usage-body');
  body.replaceChildren();
  const rows = Object.entries(u.models);
  const viaAccount = p && p.id === 'claude';
  const monthName = new Date(`${u.month}-01T00:00:00`).toLocaleDateString('en-AU', { month: 'long', year: 'numeric' });
  if (!rows.length) {
    body.append(el('p', { class: 'help', text: `No AI requests from this device in ${monthName} yet.` }));
  } else {
    const table = el('table', { class: 'usage-table' });
    const head = el('tr');
    for (const h of viaAccount ? ['Model', 'Requests'] : ['Model', 'Requests', 'Tokens in', 'Tokens out', 'Cost (USD)']) head.append(el('th', { scope: 'col', text: h }));
    table.append(el('thead'), el('tbody'));
    table.tHead.append(head);
    let total = 0;
    let costKnown = true;
    for (const [id, m] of rows) {
      const tr = el('tr');
      const cost = usageCost(id, m);
      if (cost === null) costKnown = false;
      else total += cost;
      const cells = viaAccount ? [modelName(id), fmtInt(m.requests)] : [modelName(id), fmtInt(m.requests), fmtInt(m.input), fmtInt(m.output), cost === null ? '' : `$${cost.toFixed(2)}`];
      for (const c of cells) tr.append(el('td', { text: c }));
      table.tBodies[0].append(tr);
    }
    body.append(el('p', { class: 'help', text: `This device, ${monthName}:` }), table);
    if (!viaAccount && costKnown) body.append(el('p', { class: 'usage-total', text: `About $${total.toFixed(2)} USD this month (estimate from published prices).` }));
  }
  if (u.last) {
    const lastTotal = Object.entries(u.last.models).reduce((t, [id, m]) => t + (usageCost(id, m) || 0), 0);
    const lastReq = Object.values(u.last.models).reduce((t, m) => t + m.requests, 0);
    const lastName = new Date(`${u.last.month}-01T00:00:00`).toLocaleDateString('en-AU', { month: 'long' });
    body.append(el('p', { class: 'help', text: `${lastName}: ${fmtInt(lastReq)} requests${viaAccount ? '' : `, about $${lastTotal.toFixed(2)} USD`}.` }));
  }
  const bal = $('usage-balance');
  bal.replaceChildren();
  if (viaAccount) {
    bal.textContent = 'You’re using your own Claude account, so this counts toward your Claude plan’s usage limits. Claude doesn’t share token counts with apps.';
  }
}

$('usage-reset').addEventListener('click', () => {
  store.clearUsage();
  renderUsage(provider);
  toast('Usage count reset on this device.');
});

async function refreshConnection() {
  const p = await resolveProvider(settings);
  const keyless = Boolean(CONFIG.proxyUrl) || (p && p.id === 'claude');
  els.keyField.hidden = keyless;
  els.conn.dataset.ok = String(Boolean(p));
  els.conn.textContent = p
    ? ''
    : inClaude
      ? 'Claude isn’t available right now.'
      : 'Public demo. The examples work here. Open Wildlife Welfare Companion in the Claude app to write notes with your Claude account.';
  return p;
}

/* ---------------- Add to Home Screen: steps for this device ---------------- */

// Chrome, Edge and Samsung Internet offer their own install prompt: keep it for the button in Settings.
let installPrompt = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installPrompt = e;
  if (els.settings.open) renderHomeScreen();
});
window.addEventListener('appinstalled', () => {
  installPrompt = null;
  if (els.settings.open) renderHomeScreen();
});
const isInstalled = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
function renderHomeScreen() {
  const field = $('home-field');
  // Not offered inside the Claude app (it can't be added), or once it's already on the Home Screen.
  field.hidden = inClaude || isInstalled();
  if (field.hidden) return;
  const steps = $('home-steps');
  const btn = $('home-install');
  if (isInstalled()) {
    $('home-help').textContent = 'It’s already on your Home Screen. Open it from there for the full-screen app.';
    steps.replaceChildren();
    btn.hidden = true;
    return;
  }
  const [where, list] = HOME_STEPS[homeDevice()];
  // One tap where the browser can do it for us; the steps otherwise.
  btn.hidden = !installPrompt;
  $('home-help').textContent = installPrompt
    ? 'Opens full screen like an app, one tap from your Home Screen.'
    : `Opens full screen like an app, one tap from your Home Screen. On this ${where}:`;
  steps.hidden = Boolean(installPrompt);
  steps.innerHTML = list.map((t) => `<li>${t}</li>`).join('');
}
$('home-install').addEventListener('click', async () => {
  if (!installPrompt) return;
  installPrompt.prompt();
  const { outcome } = await installPrompt.userChoice.catch(() => ({}));
  installPrompt = null;
  if (outcome === 'accepted') toast('Added to your Home Screen.');
  renderHomeScreen();
});

/* ---------------- settings tabs: Standard, Vet, Admin ---------------- */

// The live site has no vet sign in yet (see __MEDS__), so no Vet tab.
const SET_TABS = __MEDS__ ? ['standard', 'vet', 'admin', 'updates'] : ['standard', 'admin', 'updates'];
if (!__MEDS__) document.querySelectorAll('[data-meds]').forEach((x) => (x.hidden = true));
let settingsTab = 'standard';
function showSettingsTab(name) {
  settingsTab = SET_TABS.includes(name) ? name : 'standard';
  for (const t of SET_TABS) {
    const on = t === settingsTab;
    $(`tab-${t}`).setAttribute('aria-selected', String(on));
    $(`tab-${t}`).tabIndex = on ? 0 : -1;
    $(`pane-${t}`).hidden = !on;
  }
}
SET_TABS.forEach((t, i) => {
  $(`tab-${t}`).addEventListener('click', () => showSettingsTab(t));
  // Arrow keys move between tabs, as screen reader users expect.
  $(`tab-${t}`).addEventListener('keydown', (e) => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const next = SET_TABS[(i + step + SET_TABS.length) % SET_TABS.length];
    showSettingsTab(next);
    $(`tab-${next}`).focus();
  });
});

async function openSettings(message, focus) {
  els.clinician.value = settings.clinician;
  $('care-log-template').value = settings.careLogTemplate;
  $('care-log-template').setCustomValidity('');
  renderAccount();
  $('drugs').value = settings.drugs || '';
  els.model.value = settings.model || CONFIG.defaultModel;
  els.apiKey.value = settings.apiKey;
  els.rememberKey.checked = settings.rememberKey;
  $('photos-on').checked = settings.photosOn !== false;
  $('library-admin-on').checked = settings.libraryAdmin === true;
  $('vet-extras-on').checked = settings.vetExtras === true;
  const sh = store.loadShelter();
  $('shelter-name').value = sh.name;
  $('shelter-address').value = sh.address;
  $('shelter-phone').value = sh.phone;
  $('template').querySelector('option[value="rspca"]').hidden = !store.rspcaUnlocked();
  $('template').value = settings.template === 'rspca' && !store.rspcaUnlocked() ? 'bunurong' : settings.template || 'bunurong';
  $('unlock').value = '';
  $('unlock-msg').textContent = store.rspcaUnlocked() ? 'RSPCA handouts are unlocked on this device.' : '';
  $('admin-key').value = admin.key;
  renderUsage(await refreshConnection());
  if (message) {
    els.conn.textContent = message;
    els.conn.dataset.ok = 'false';
    els.keyField.open = true;
    showSettingsTab('admin'); // the connection lives under Admin
  }
  renderHomeScreen();
  els.settings.returnValue = '';
  if (!els.settings.open) els.settings.showModal();
  // On a phone, focusing a box pops the keyboard over Settings: only jump to the first box with a mouse and keyboard.
  showSettingsTab(message ? 'admin' : focus === 'account' ? 'vet' : settingsTab);
  if (focus === 'account') {
    if (!account.signedIn) {
      acctOpen = true;
      renderAccount();
    }
    $('account-group').scrollIntoView({ block: 'start' });
    $(account.signedIn ? 'acct-out' : 'acct-email').focus({ preventScroll: true });
    return;
  }
  if (window.matchMedia('(pointer: fine)').matches) els.clinician.focus();
  else $('close-settings').focus({ preventScroll: true });
}

/* ---------------- vet account (Settings) ---------------- */

let acctNew = false; // showing "Create a vet account" rather than "Sign in"
let acctOpen = false; // the sign-in form is showing (otherwise just a "Vet sign in" button)
// A Vet badge beside the logo while an approved vet (or the pretend one) is signed in.
function renderVetBadge() {
  const b = $('vet-badge');
  b.hidden = !__MEDS__ || !account.approved;
  b.title = account.approved ? `Signed in as ${vetLabel({ by: account.user.name })}` : '';
}
function renderAccount() {
  renderVetBadge();
  const u = account.user;
  // The pretend vet is offered whenever nobody is signed in, including part way through signing in.
  $('acct-fake-box').hidden = !fakeAllowed || Boolean(u);
  $('acct-in').hidden = !u;
  $('acct-form').hidden = Boolean(u) || !acctOpen;
  $('acct-start').hidden = Boolean(u) || acctOpen;
  if (u) {
    $('acct-name').textContent = vetLabel({ by: u.name });
    $('acct-reg').textContent = u.reg ? ` · reg. ${u.reg} (${String(u.regState || '').toUpperCase()})` : '';
    $('acct-status').textContent = u.fake ? 'Pretend vet for testing while the app is built. Prescriptions are marked TEST.' : u.approved ? 'Approved: you can write prescriptions.' : 'Waiting for approval. The app admin checks the vet register, then turns on prescriptions.';
    $('acct-status').dataset.ok = String(Boolean(u.approved));
    $('acct-clinic').textContent = [u.clinic, u.address, u.phone].filter(Boolean).join(' · ') || u.email;
    return;
  }
  $('acct-new').hidden = !acctNew;
  $('acct-go').textContent = acctNew ? 'Create account' : 'Sign in';
  $('acct-switch').textContent = acctNew ? 'I already have an account' : 'Create a vet account';
  $('acct-pass').autocomplete = acctNew ? 'new-password' : 'current-password';
}
$('acct-cancel').addEventListener('click', () => {
  acctOpen = false;
  renderAccount();
});
// Clinic details print on prescriptions: editable in place (the pretend vet's stay on this device).
$('acct-clinic-btn').addEventListener('click', async () => {
  const box = $('acct-clinic-edit');
  const u = account.user;
  if (!u) return;
  if (box.hidden) {
    $('acct-ed-clinic').value = u.clinic || '';
    $('acct-ed-address').value = u.address || '';
    $('acct-ed-phone').value = u.phone || '';
    box.hidden = false;
    $('acct-clinic').hidden = true;
    $('acct-clinic-btn').textContent = 'Save clinic details';
    $('acct-ed-clinic').focus();
    return;
  }
  try {
    await account.update({ clinic: $('acct-ed-clinic').value.trim(), address: $('acct-ed-address').value.trim(), phone: $('acct-ed-phone').value.trim() });
    toast('Clinic details saved.');
  } catch (e) {
    return toast(accountError(e));
  }
  box.hidden = true;
  $('acct-clinic').hidden = false;
  $('acct-clinic-btn').textContent = 'Edit clinic details';
  renderAccount();
});
$('acct-open').addEventListener('click', () => {
  acctOpen = true;
  renderAccount();
  $('acct-email').focus();
});
$('acct-switch').addEventListener('click', () => {
  acctNew = !acctNew;
  $('acct-msg').textContent = '';
  renderAccount();
  (acctNew ? $('acct-new-name') : $('acct-email')).focus();
});
$('acct-go').addEventListener('click', async () => {
  const email = $('acct-email').value.trim();
  const password = $('acct-pass').value;
  const remember = $('acct-remember').checked;
  const msg = $('acct-msg');
  if (!email || !password) return (msg.textContent = 'Add your email and password.');
  const btn = $('acct-go');
  btn.disabled = true;
  msg.textContent = acctNew ? 'Creating your account…' : 'Signing in…';
  try {
    if (acctNew) {
      const d = { email, name: $('acct-new-name').value.trim(), reg: $('acct-new-reg').value.trim(), regState: $('acct-new-state').value, clinic: $('acct-new-clinic').value.trim(), address: $('acct-new-address').value.trim(), phone: $('acct-new-phone').value.trim() };
      if (!d.name || !d.reg) throw { code: 'missing_details' };
      if (password.length < 10) throw { code: 'weak_password' };
      await account.signUp(d, password, remember);
    } else await account.signIn(email, password, remember);
    $('acct-pass').value = '';
    msg.textContent = '';
    acctNew = false;
    // Their name goes on every record too.
    if (!els.clinician.value.trim()) els.clinician.value = account.user.name;
    acctOpen = false;
    setRole('vet');
    renderAccount();
    if (careSheet && document.body.dataset.view === 'care') renderEndorse(careSheet);
  } catch (e) {
    msg.textContent = accountError(e);
  } finally {
    btn.disabled = false;
  }
});
$('acct-out').addEventListener('click', async () => {
  await account.signOut();
  // Vet mode doesn't need an account, so signing out leaves the Carer / Vet switch as it is.
  renderAccount();
  if (careSheet) renderEndorse(careSheet);
  toast('Signed out. Prescriptions and endorsing need a vet sign in.');
});
// Approval can change while they're away: check once at start.
renderVetBadge();
account.refresh().then(() => {
  if (careSheet && document.body.dataset.view === 'care') renderEndorse(careSheet);
});

/* ---------------- admin: vet accounts ---------------- */

async function loadVets() {
  const msg = $('vets-msg');
  admin.key = $('admin-key').value.trim();
  if (!admin.key) return (msg.textContent = 'Enter the admin key first.');
  msg.textContent = 'Loading…';
  try {
    const vets = await admin.vets();
    msg.textContent = vets.length ? `${vets.filter((v) => !v.approved).length} waiting for approval.` : 'No vet accounts yet.';
    $('vets-list').replaceChildren(...vets.map((v) => {
      const approve = el('button', { type: 'button', class: v.approved ? 'link danger' : 'btn small primary' }, v.approved ? 'Remove approval' : 'Approve');
      approve.addEventListener('click', async () => {
        try {
          await admin.approve(v.email, !v.approved);
          loadVets();
        } catch (e) {
          msg.textContent = accountError(e);
        }
      });
      const reset = el('button', { type: 'button', class: 'link' }, 'Set a new password');
      reset.addEventListener('click', async () => {
        const pw = Array.from(crypto.getRandomValues(new Uint8Array(12)), (b) => 'abcdefghjkmnpqrstuvwxyz23456789'[b % 31]).join('');
        try {
          await admin.setPassword(v.email, pw);
          msg.textContent = `New password for ${v.email}: ${pw}  (tell them, then they can sign in with it)`;
        } catch (e) {
          msg.textContent = accountError(e);
        }
      });
      return el('li', { class: 'vet-row' }, [
        el('p', { class: 'vet-name' }, [el('strong', { text: vetLabel({ by: v.name }) }), ` · reg. ${v.reg} (${String(v.regState || '').toUpperCase()})`]),
        el('p', { class: 'help', text: [v.email, v.clinic, v.phone].filter(Boolean).join(' · ') }),
        el('p', { class: v.approved ? 'vet-ok' : 'vet-wait', text: v.approved ? 'Approved' : 'Waiting for approval' }),
        el('div', { class: 'vet-acts' }, [approve, reset]),
      ]);
    }));
  } catch (e) {
    msg.textContent = accountError(e);
  }
}
$('vets-load').addEventListener('click', loadVets);

/* ---------------- prescriptions ---------------- */

// An approved vet writes a prescription for one animal from the care plan's medicines. The server gives each one a
// number (and keeps a record), then the Word document is made here for the vet to print and sign by hand.
let rxLib = null;
const RX_LAST = 'css.rxOwner';
function rxItemRow(i, n) {
  const id = (k) => `rx-${k}-${n}`;
  // Medicine, quantity and directions up front; schedule (S4 unless changed) and repeats tucked away.
  const row = el('div', { class: 'rx-item', 'data-n': String(n) }, [
    n ? el('p', { class: 'rx-item-title', text: `Medicine ${n + 1}` }) : null,
    el('div', { class: 'field' }, [el('label', { for: id('med'), text: 'Medicine, strength and form' }), el('input', { id: id('med'), type: 'text', maxlength: '160', placeholder: 'e.g. Doxycycline 50 mg tablets' })]),
    el('div', { class: 'field' }, [el('label', { for: id('qty'), text: 'Quantity' }), el('input', { id: id('qty'), type: 'text', maxlength: '60', placeholder: 'e.g. 14 tablets' })]),
    el('div', { class: 'field' }, [el('label', { for: id('dir'), text: 'Directions' }), el('textarea', { id: id('dir'), rows: '2', maxlength: '400' })]),
    el('details', { class: 'rx-more' }, [
      el('summary', { text: 'Schedule and repeats' }),
      el('div', { class: 'rx-grid' }, [
        el('div', { class: 'field' }, [el('label', { for: id('sch'), text: 'Schedule' }), el('select', { id: id('sch') }, [el('option', { value: 'S4', text: 'S4' }), el('option', { value: 'S8', text: 'S8 (controlled)' })])]),
        el('div', { class: 'field' }, [el('label', { for: id('rep'), text: 'Repeats' }), el('input', { id: id('rep'), type: 'number', min: '0', max: '12', inputmode: 'numeric' })]),
        el('div', { class: 'field wide rx-interval', hidden: true }, [el('label', { for: id('int'), text: 'Repeat interval' }), el('input', { id: id('int'), type: 'text', maxlength: '60', placeholder: 'e.g. 7 days' })]),
      ]),
    ]),
  ]);
  row.querySelector(`#${id('med')}`).value = i.medicine;
  row.querySelector(`#${id('qty')}`).value = i.quantity;
  row.querySelector(`#${id('sch')}`).value = i.schedule;
  row.querySelector(`#${id('dir')}`).value = i.directions;
  row.querySelector(`#${id('rep')}`).value = i.repeats;
  row.querySelector(`#${id('int')}`).value = i.interval;
  const sch = row.querySelector(`#${id('sch')}`);
  const showInterval = () => (row.querySelector('.rx-interval').hidden = sch.value !== 'S8');
  sch.addEventListener('change', showInterval);
  showInterval();
  return row;
}
function rxForm() {
  return {
    animal: { species: $('rx-species').value, name: $('rx-name').value, age: $('rx-age').value, sex: $('rx-sex').value, breed: $('rx-breed').value },
    owner: { name: $('rx-owner').value, address: $('rx-owner-address').value },
    items: [...$('rx-items').querySelectorAll('.rx-item')].map((r) => {
      const v = (k) => r.querySelector(`[id^="rx-${k}-"]`).value;
      return { medicine: v('med'), quantity: v('qty'), schedule: v('sch'), directions: v('dir'), repeats: v('rep'), interval: v('int') };
    }),
  };
}
// The check-and-print sheet: who it's for on one line each (opened only to fill in or change), the medicines as
// script lines, anything to check first, then Copy for PMS or the numbered Word prescription.
function rxSummaries() {
  const a = [$('rx-name').value, $('rx-species').value, $('rx-sex').value, $('rx-age').value].map((x) => String(x || '').trim()).filter(Boolean);
  $('rx-animal-sum').textContent = a.join(' · ') || 'Add the animal’s details';
  const c = [$('rx-owner').value, $('rx-owner-address').value].map((x) => x.trim()).filter(Boolean);
  $('rx-carer-sum').textContent = c.join(' · ') || 'Add the carer’s name and address';
}
function rxOpenRow(row, open) {
  const fields = $(row.getAttribute('aria-controls'));
  fields.hidden = !open;
  row.setAttribute('aria-expanded', String(open));
  row.querySelector('.rx-row-edit').textContent = open ? 'Done' : 'Edit';
}
for (const id of ['rx-animal-row', 'rx-carer-row']) {
  $(id).addEventListener('click', () => {
    const row = $(id);
    rxOpenRow(row, row.getAttribute('aria-expanded') !== 'true');
    rxSummaries();
  });
}
$('rx-dlg').addEventListener('input', rxSummaries);
function openRx(sheet = careSheet, items = null, checks = []) {
  if (!sheet) return;
  let last = {};
  try {
    last = JSON.parse(localStorage.getItem(RX_LAST) || '{}') || {};
  } catch {
    last = {};
  }
  // The carer's details (sent with a review link) fill the prescription; otherwise last time's.
  const e = savedEntry();
  const f = rxFromPlan(sheet, last, careFrom === 'record' ? els.transcript.value : '', e && e.forVet);
  $('rx-species').value = f.animal.species;
  $('rx-name').value = f.animal.name;
  $('rx-age').value = f.animal.age;
  $('rx-sex').value = f.animal.sex;
  $('rx-breed').value = f.animal.breed;
  $('rx-breed-field').hidden = sheet.kind === 'wildlife'; // wildlife has no breed: it prints as a wild animal
  $('rx-owner').value = f.owner.name;
  $('rx-owner-address').value = f.owner.address;
  $('rx-items').replaceChildren(...(items && items.length ? items : f.items).map(rxItemRow));
  $('rx-checks').replaceChildren(...checks.map((x) => el('li', { text: x })));
  $('rx-checks').hidden = !checks.length;
  $('rx-msg').textContent = '';
  $('rx-dlg').querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  // A row opens by itself only when something in it is missing.
  rxOpenRow($('rx-animal-row'), !['rx-name', 'rx-species', 'rx-age', 'rx-sex'].every((id) => $(id).value.trim()));
  rxOpenRow($('rx-carer-row'), !['rx-owner', 'rx-owner-address'].every((id) => $(id).value.trim()));
  rxSummaries();
  // Signed in as an approved vet: the numbered Word prescription. Otherwise Copy for PMS still works.
  $('rx-go').textContent = account.approved ? 'Make prescription' : 'Sign in to print';
  $('rx-foot').textContent = account.approved ? 'Makes a numbered Word prescription to print and sign by hand.' : 'Copy for PMS works now. A numbered prescription to print needs a vet sign in.';
  $('rx-dlg').showModal();
  // No box is focused, so the keyboard stays down until they tap one.
  $('rx-title').tabIndex = -1;
  $('rx-title').focus({ preventScroll: true });
}
// The boxes a prescription can't go without: each empty one is marked where it sits, not in a list at the bottom.
function rxMarkMissing() {
  const need = ['rx-species', 'rx-name', 'rx-age', 'rx-sex', 'rx-owner', 'rx-owner-address'];
  $('rx-items').querySelectorAll('.rx-item').forEach((r) => {
    if (r.querySelector('[id^="rx-med-"]').value.trim()) need.push(r.querySelector('[id^="rx-qty-"]').id, r.querySelector('[id^="rx-dir-"]').id);
  });
  const empty = need.map((id) => $(id) || document.getElementById(id)).filter((x) => x && !x.value.trim());
  $('rx-dlg').querySelectorAll('[aria-invalid]').forEach((x) => x.removeAttribute('aria-invalid'));
  empty.forEach((x) => x.setAttribute('aria-invalid', 'true'));
  for (const row of ['rx-animal-row', 'rx-carer-row']) if (empty.some((x) => $($(row).getAttribute('aria-controls')).contains(x))) rxOpenRow($(row), true);
  if (empty[0]) empty[0].scrollIntoView({ block: 'center', behavior: 'smooth' });
  return empty.length;
}
$('rx-dlg').addEventListener('input', (e) => e.target.value && e.target.removeAttribute('aria-invalid'));
// The same prescription as text, to paste into the practice management system.
function rxText(f, vet) {
  const a = f.animal;
  const lines = [
    `Prescription ${new Date().toLocaleDateString('en-AU')}`,
    `Animal: ${[a.name, a.species, a.age, a.sex].filter((x) => String(x || '').trim()).join(', ')}`,
    `Carer: ${[f.owner.name, f.owner.address].filter((x) => String(x || '').trim()).join(', ')}`,
    ...f.items.filter((i) => i.medicine.trim()).map((i) => `Rx: ${i.medicine.trim()}${i.quantity.trim() ? `, quantity ${i.quantity.trim()}` : ''}. ${i.directions.trim()}${i.schedule === 'S8' ? ' (S8)' : ''}${Number(i.repeats) > 0 ? ` Repeats: ${i.repeats}${i.interval ? `, ${i.interval}` : ''}.` : ''}`),
    vet ? `Prescriber: ${vetLabel({ by: vet.name, reg: vet.reg })}${vet.clinic ? `, ${vet.clinic}` : ''}` : '',
  ];
  return lines.filter(Boolean).join('\n');
}
$('rx-copy').addEventListener('click', async () => {
  const ok = await copyText(rxText(rxForm(), account.user));
  toast(ok ? 'Copied. Paste it into the patient’s record in your PMS.' : 'Couldn’t copy. Try again.');
});
$('rx-add').addEventListener('click', () => {
  const n = $('rx-items').querySelectorAll('.rx-item').length;
  if (n >= 4) return toast('Up to 4 medicines on one prescription.');
  const row = rxItemRow({ medicine: '', quantity: '', directions: '', repeats: '0', schedule: 'S4', interval: '' }, n);
  $('rx-items').append(row);
  row.querySelector('input').focus();
});
$('rx-go').addEventListener('click', async () => {
  if (!account.approved) {
    $('rx-dlg').close('signin');
    return account.signedIn ? toast(accountError({ code: 'not_approved' })) : openSettings(undefined, 'account');
  }
  const f = rxForm();
  const missing = rxProblems(f);
  if (missing.length) {
    const n = rxMarkMissing();
    $('rx-msg').textContent = n ? `Fill in the ${n === 1 ? 'highlighted box' : `${n} highlighted boxes`}.` : `Add ${missing.join(', ')}.`;
    return;
  }
  const btn = $('rx-go');
  btn.disabled = true;
  $('rx-msg').textContent = 'Making the prescription…';
  try {
    const animal = `${f.animal.species}, ${f.animal.name}`;
    const { number, at } = await account.prescriptionNumber(animal, f.items.filter((i) => i.medicine.trim()).map((i) => ({ medicine: i.medicine, schedule: i.schedule, quantity: i.quantity })));
    const model = rxModel(f, account.user, number, at);
    rxLib ||= import('./rx-docx.js');
    const blob = await (await rxLib).buildPrescription(model);
    try {
      localStorage.setItem(RX_LAST, JSON.stringify({ ownerName: f.owner.name.trim(), ownerAddress: f.owner.address.trim() }));
    } catch {
      /* not remembered: fine */
    }
    $('rx-dlg').close('done');
    await deliverWord(blob, `Prescription ${f.animal.name.trim() || f.animal.species.trim()} ${number}.docx`.replace(/[\\/:*?"<>|]+/g, ' '), 'Prescription saved. Print it and sign it by hand before it goes to the pharmacy.');
  } catch (e) {
    $('rx-msg').textContent = e && e.code ? accountError(e) : 'Couldn’t make the prescription. Try again.';
  } finally {
    btn.disabled = false;
  }
});

// While the app is being built: a pretend approved vet, Dr Ashley Fake, kept on this device only (beta and local testing).
const fakeAllowed = __BETA__ || location.hostname === 'localhost';
$('acct-fake').addEventListener('click', () => {
  account.signInFake();
  setRole('vet');
  if (!els.clinician.value.trim()) els.clinician.value = account.user.name;
  renderAccount();
  // Done here: back to what they were doing, with one clear message (after Settings' own "saved" note).
  if (els.settings.open) els.settings.close('save');
  setTimeout(() => toast('Signed in as Dr Ashley Fake (pretend vet). The app is in Vet mode.'), 0);
});

els.openSettings.addEventListener('click', () => openSettings());
$('close-settings').addEventListener('click', () => els.settings.close('close'));

const logDialog = $('care-log');
const caseInput = $('care-case-id');
const logTemplate = $('care-log-template');
for (const button of [$('record-log-update'), $('plan-log-update')]) {
  button.addEventListener('click', () => {
    caseInput.value = '';
    logDialog.showModal();
    caseInput.focus();
  });
}
$('cancel-care-log').addEventListener('click', () => logDialog.close());
$('care-log-form').addEventListener('submit', (event) => {
  event.preventDefault();
  const url = careLogUrl(settings.careLogTemplate, caseInput.value);
  if (url) {
    window.open(url, '_blank', 'noopener,noreferrer');
    logDialog.close();
  }
});
logDialog.addEventListener('close', () => { caseInput.value = ''; });
logTemplate.addEventListener('input', () => logTemplate.setCustomValidity(''));
$('settings-form').addEventListener('submit', (event) => {
  if (!logTemplate.value.trim() || careLogUrl(logTemplate.value, 'CASE_ID')) return;
  event.preventDefault();
  showSettingsTab('standard');
  logTemplate.setCustomValidity('Use a full Google Forms responder link with CASE_ID prefilled in the admission ID question.');
  logTemplate.reportValidity();
});

els.settings.addEventListener('close', async () => {
  // Whatever way it's closed (Save, ✕, Escape, a tap outside), changes are kept: nothing typed is lost.
  const key = els.apiKey.value.trim();
  const next = { ...settings, photosOn: $('photos-on').checked, libraryAdmin: $('library-admin-on').checked, vetExtras: $('vet-extras-on').checked, template: $('template').value, drugs: $('drugs').value.slice(0, 3000), clinician: els.clinician.value.trim().slice(0, 80), model: els.model.value, apiKey: key, rememberKey: els.rememberKey.checked };
  // Shelter details live on their own (they travel with Ask a vet), but save with the rest.
  const logValue = logTemplate.value.trim();
  const logUrl = careLogUrl(logValue, 'CASE_ID');
  next.careLogTemplate = logValue && !logUrl ? settings.careLogTemplate : logUrl;
  const shelter = { name: $('shelter-name').value.trim(), address: $('shelter-address').value.trim(), phone: $('shelter-phone').value.trim() };
  const shelterChanged = JSON.stringify(shelter) !== JSON.stringify(store.loadShelter());
  if (shelterChanged) store.saveShelter(shelter);
  const changed = shelterChanged || JSON.stringify(next) !== JSON.stringify(settings);
  if (!changed && els.settings.returnValue !== 'save') return;
  settings = next;
  store.saveSettings(settings);
  provider = null;
  renderPhotos();
  updateMediaFrom();
  applyRole(); // Extra vet tools may have changed
  applyMode();
  if (key && !/^sk-ant-/.test(key)) toast('Saved, but that doesn’t look like an Anthropic key. Keys start with sk-ant-.');
  else toast('Settings saved.');
});

/* ---------------- pick up where you left off ---------------- */

const LAST_LABEL = { notes: 'SOAP notes', care: 'Care plan', doc: 'Record', polish: 'Polished notes' };
// Autosave: everything made goes to the top of Recent. If the device is full, it says so once.
let spaceSaid = 0;
function remember(type, data, title) {
  const made = { type, data, title: String(title || '').slice(0, 80), text: els.transcript.value, at: Date.now() };
  if (restoring) {
    autosaved = store.inRecent(made);
    return;
  }
  const kept = store.saveLast(made);
  autosaved = Boolean(kept);
  if (kept === true || kept === null || Date.now() - spaceSaid < 60000) return;
  spaceSaid = Date.now();
  // After the screen has changed, which clears any message.
  setTimeout(() => toast(kept ? 'Autosaved without its photos, as this device is nearly out of space. Remove a saved plan to make room.' : 'This device is out of space, so this isn’t autosaved. Remove a saved plan, then make a small change here to keep it.'), 0);
}
function ago(ms) {
  const m = Math.round(ms / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h} h ago` : `${Math.round(h / 24)} d ago`;
}
// The last thing made stays one tap away, even after the app was closed (for example to answer the phone).
const capFirst = (t) => (t ? t[0].toUpperCase() + t.slice(1) : t);
const lastLabel = (last) => (last.type === 'doc' && DOC_KINDS[last.data.kind] ? DOC_KINDS[last.data.kind].label : LAST_LABEL[last.type]);
const recentStamps = (r) => (r.type === 'care' ? r.data.sheet : r.type === 'doc' ? r.data.d : r.type === 'notes' ? r.data[0] : r.data)?.stamps;
// Recent lives in Plans now, beside Saved and Ready-made.
function renderResume() {
  if (!els.views.library.hidden) renderRecent();
}
function renderRecent() {
  const recent = store.loadRecent();
  $('recent-list').replaceChildren(...recent.map((r) => {
    const label = lastLabel(r);
    const title = capFirst(String(r.title || '').trim()) || label;
    return el('li', {}, [el('button', { type: 'button', class: 'recent-item', onclick: () => openSaved(r) }, [
      el('span', { class: 'recent-title', text: keepBrackets(title) }),
      rowPills(r.type, label, recentStamps(r)),
      rowDates('recent-meta', [ago(Date.now() - r.at), stampText(recentStamps(r)) || dateTime(r.at)].join(' · ')),
    ])]);
  }));
  $('recent-empty').hidden = recent.length > 0;
  $('recent-hint').hidden = !recent.length;
  $('recent-clear').hidden = !recent.length;
}
function openSaved(last) {
  if (!last) return;
  // Saved as well: open that copy, as later changes are kept there.
  const kept = store.savedCopy(last);
  if (kept) return openSavedPlan(kept.id);
  if (last.text && !els.transcript.value.trim()) setTranscript(last.text);
  if (last.type === 'care') showCare(normaliseCareSheet(last.data.sheet, null), last.data.from === 'note' ? 'record' : last.data.from);
  else if (last.type === 'doc') showDoc(keepCage(last.data.d, normaliseDocFor(last.data.kind, last.data.d)), last.data.kind);
  else if (last.type === 'notes') showNotes(last.data.map(normaliseNote), false);
  else if (last.type === 'polish') showPolish(String(last.data.text || ''), last.data.stamps || {});
}
$('recent-clear').addEventListener('click', () => {
  const had = store.loadRecent();
  store.clearRecent();
  renderRecent();
  toast('Recent cleared.', { label: 'Undo', run: () => { store.putRecent(had); renderRecent(); } });
});

/* ---------------- light and dark ---------------- */

// Dark unless they pick light; the choice is kept on this device.
// Dark or light: chosen in Settings > Standard and remembered on this device.
function applyTheme(t) {
  document.documentElement.dataset.theme = t;
  const r = document.querySelector(`input[name="theme"][value="${t}"]`);
  if (r) r.checked = true;
  const meta = document.getElementById('theme-color'); // not in the Claude version
  if (meta) meta.setAttribute('content', t === 'dark' ? '#2B3138' : '#647C50');
}
document.querySelectorAll('input[name="theme"]').forEach((r) =>
  r.addEventListener('change', () => {
    try {
      localStorage.setItem('css.theme', r.value);
    } catch {
      /* still switches for this visit */
    }
    applyTheme(r.value);
  }),
);
applyTheme(document.documentElement.dataset.theme === 'light' ? 'light' : 'dark');

/* ---------------- a refresh loses nothing ---------------- */

// What's on screen is kept for this tab, so an accidental refresh (or the phone reloading the page) puts it back,
// hand edits and half-typed changes included. Closing the tab clears it; Recent keeps the rest.
function snapshot(name) {
  const more = more_isOpen() ? moreText.value.trim() && moreText.value : pendingMore;
  if (name === 'note' && notes.length) return { view: 'note', notes, example: isExample, plain: els.plain.value, more };
  if ((name === 'care' || name === 'edit') && careSheet) return { view: 'care', care: { sheet: careSheet, from: careFrom }, savedId, notes: careFrom === 'note' ? notes : null, more };
  if (name === 'doc' && currentDoc) return { view: 'doc', doc: currentDoc, more };
  if (name === 'check' && checkForm) return { view: 'check', check: { ...checkForm, answers: readCheck() } };
  if (name === 'polish') return { view: 'polish', text: $('polish-out').value, stamps: polishStamps };
  return null;
}
const more_isOpen = () => $('more').open;
function keepOpen(name) {
  if (restoring) return;
  if (name === 'working' || name === 'about') return; // keep what was there until the new one is ready
  clearTimeout(openTimer);
  openTimer = null;
  store.saveOpen(snapshot(name));
}
// Typing is saved a moment after it stops, not on every key.
function keepOpenSoon() {
  clearTimeout(openTimer);
  openTimer = setTimeout(() => keepOpen(document.body.dataset.view), 400);
}
els.plain.addEventListener('input', keepOpenSoon);
$('polish-out').addEventListener('input', keepOpenSoon);
moreText.addEventListener('input', keepOpenSoon);
$('more').addEventListener('close', () => setTimeout(keepOpenSoon, 0));
window.addEventListener('pagehide', () => openTimer && keepOpen(document.body.dataset.view));
function restoreOpen(s) {
  if (!s) return;
  restoring = true;
  try {
    if (s.view === 'note') {
      showNotes(s.notes.map(normaliseNote), Boolean(s.example));
      if (s.plain && s.plain !== els.plain.value) {
        els.plain.value = s.plain;
        els.plain.dispatchEvent(new Event('input'));
      }
    } else if (s.view === 'care') {
      if (s.notes && s.notes.length) showNotes(s.notes.map(normaliseNote), false);
      savedId = s.savedId || null;
      showCare(normaliseCareSheet(s.care.sheet, null), s.care.from === 'note' && !(s.notes && s.notes.length) ? 'record' : s.care.from, '', true);
    } else if (s.view === 'doc') showDoc(keepCage(s.doc.d, normaliseDocFor(s.doc.kind, s.doc.d)), s.doc.kind);
    else if (s.view === 'check') {
      if (els.transcript.value.trim() !== s.check.text) setTranscript(s.check.text);
      checkForm = { text: String(s.check.text || ''), answers: cleanCheck(s.check.answers), note: String(s.check.note || '') };
      openCheck();
    } else if (s.view === 'polish') showPolish(String(s.text || ''), s.stamps || {});
    pendingMore = s.more || '';
  } catch (e) {
    console.error('Couldn’t put back what was on screen', e);
    showView('record');
  } finally {
    restoring = false;
  }
  keepOpen(document.body.dataset.view);
}

/* ---------------- start up ---------------- */

const startMode = MODES.includes(settings.mode) ? settings.mode : 'carer';
document.querySelector(`input[name="mode"][value="${startMode}"]`).checked = true;
applyRegion();
applyRole();
applyMode();
setTranscript(store.loadDraft());
// An example left in the box from last time isn't their work: start clean on reload.
if (isExampleText()) setTranscript('');
renderResume();
renderPhotos();
const wasOpen = store.loadOpen();
showView(location.hash === '#how-it-works' ? 'about' : 'record');
if (!linkCode(location.hash) && !shortLink(location.hash)) restoreOpen(wasOpen);
trail.start(document.body.dataset.view);
/* ---------------- medications: the carer asks a vet; the vet types, pastes or suggests, then prescribes ---------------- */

// The vet's prescribing box keeps its words while the plan redraws: { sheet, text, why, note, busy }.
let rxBox = null;
// Function declarations here, not consts: a refresh can draw a plan before this part of the file has run.
function medText(m) {
  return [m.name, ...medWords(m, { short: true })].join(', ');
}
// The medicines as the table they were typed into: the same columns for every one, long words wrapped, nothing reworded.
// On a phone each medicine is a small card with the same lines in the same order.
function medTable(meds) {
  return el('table', { class: 'med-table' }, [
    el('thead', {}, [el('tr', {}, MED_COLS.map(([k, h]) => el('th', { scope: 'col', class: `mt-${k}`, text: h })))]),
    el('tbody', {}, meds.map((m) => el('tr', {}, MED_COLS.map(([k, h]) => {
      // How much to give and how it goes in can't be guessed at, so a gap there says so.
      const missing = !m[k] && (k === 'qty' || k === 'how');
      const said = k === 'how' ? routeWords(m.how) : m[k];
      return el(k === 'name' ? 'th' : 'td', { ...(k === 'name' ? { scope: 'row' } : {}), class: `mt-${k}${missing ? ' mt-missing' : ''}`, 'data-label': h }, [el('span', { text: said || (missing ? 'Not recorded' : '-') })]);
    })))),
  ]);
}

function medsSection(c) {
  // Ready-made plans and "leave it where it is" plans have no medicines to sort out; the live site lists them only.
  if (!__MEDS__ || careFrom === 'library' || leaveIt(c)) {
    return c.medications.length ? el('section', { class: 'care-sec' }, [el('h2', { text: 'Medications' }), medTable(c.medications)]) : null;
  }
  const vet = actingVet();
  const remote = savedEntry() && savedEntry().remote;
  const parts = [el('h2', { text: 'Medications' })];
  if (c.prescribed && c.medications.length) parts.push(el('p', { class: 'meds-by', text: prescribedLine(c) }));
  const twice = sameMedicine(c.medications.map((m) => m.name));
  if (twice.length) parts.push(el('p', { class: 'med-twice', text: twice.join(' ') }));
  parts.push(c.medications.length ? medTable(c.medications) : el('p', { class: 'meds-none', text: `No medications in this plan.${vet ? '' : ' Only give medicines a vet has prescribed for this animal.'}` }));
  const edit = el('button', { type: 'button', class: 'btn small ghost', onclick: () => openTextEdit('medications') }, c.medications.length ? 'Edit medications' : 'Add medications');
  if (vet) parts.push(el('div', { class: 'meds-acts' }, [edit]), prescribeBox(c));
  else {
    parts.push(el('div', { class: 'meds-acts' }, [
      edit,
      el('button', { type: 'button', class: 'btn small ghost', onclick: (e) => openAskVet(e.currentTarget) }, remote && remote.mine ? 'Send to the vet again' : 'Ask a vet about medications'),
    ]));
    parts.push(el('p', { class: 'help', text: remote && remote.mine ? 'Sent for review. The vet’s medications show here when you next open the plan.' : 'Sends this plan to a vet to advise on medicines. They can add them and write a prescription.' }));
  }
  return el('section', { class: 'care-sec meds-sec' }, parts);
}
function prescribedLine(c) {
  const when = c.prescribed.at ? ` on ${new Date(c.prescribed.at).toLocaleDateString('en-AU', { day: 'numeric', month: 'short', year: 'numeric' })}` : '';
  return `Prescribed by ${c.prescribed.by}${when}. Give each one exactly as below.`;
}

// One box for the vet: type, paste or dictate what they're prescribing, or tap Suggest for options from Australian
// wildlife guidelines. Prescribe turns it into the script (and fills the plan's Medications table) in one go.
// Folded away unless a vet is signed in: shelter staff use Vet mode too, and they only need the table above.
function prescribeBox(c) {
  // Straight after Prescribe the plan comes back changed and dated: the box keeps the vet's own words for it.
  if (rxBox && rxBox.keep) Object.assign(rxBox, { sheet: c, keep: false });
  if (!rxBox || rxBox.sheet !== c) rxBox = { sheet: c, text: c.medications.map(medText).join('\n'), why: [], note: '', busy: '', open: account.approved || Boolean(rxBox && rxBox.open) };
  const box = el('textarea', { id: 'rx-text', rows: String(Math.min(8, Math.max(3, rxBox.text.split('\n').length + 1))), placeholder: 'Type or paste, one medicine a line, e.g.\nMeloxicam 1.5 mg/mL oral suspension, 0.1 mg/kg by mouth once a day for 5 days, 10 mL' });
  box.value = rxBox.text;
  box.addEventListener('input', () => (rxBox.text = box.value));
  const busy = rxBox.busy;
  // Its own marked-off area, so a carer can see at a glance it isn't for them.
  const lock = document.createElement('template');
  lock.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><rect x="5" y="11" width="14" height="9" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/></svg>';
  const fold = el('details', { class: 'rx-fold', open: rxBox.open ? '' : null }, [
    el('summary', {}, [
      el('span', { class: 'vet-area' }, [lock.content.firstElementChild, 'Vet only area']),
      el('span', { class: 'vet-area-does', text: 'Write a prescription' }),
    ]),
  ]);
  fold.addEventListener('toggle', () => (rxBox.open = fold.open));
  fold.append(el('div', { class: 'rxbox' }, [
    el('p', { class: 'help', text: 'For the treating vet. Prescribe puts these medicines on the plan and makes a prescription to sign. Not the vet? Use Edit medications instead.' }),
    el('label', { class: 'rxbox-label', for: 'rx-text', text: 'Medicines to prescribe, one a line' }),
    el('div', { class: 'rxbox-field' }, [
      box,
      el('div', { class: 'rxbox-bar' }, [
        el('span', { class: 'rxbox-hint', text: 'Name, strength, dose, how often, how long, quantity' }),
        c.kind === 'wildlife'
          ? el('button', { type: 'button', class: 'btn small ghost rx-suggest', disabled: busy ? '' : null, onclick: (e) => suggestMeds(c, e.currentTarget) }, busy === 'suggest' ? 'Suggesting…' : 'Suggest')
          : null,
      ]),
    ]),
    rxBox.why.length ? el('ul', { class: 'rx-why', 'aria-label': 'Why these were suggested' }, rxBox.why.map((w) => el('li', { text: w }))) : null,
    rxBox.note ? el('p', { class: 'help', text: rxBox.note }) : null,
    el('div', { class: 'meds-acts rxbox-acts' }, [
      el('button', { type: 'button', class: 'btn primary', id: 'rx-prescribe', disabled: busy ? '' : null, onclick: () => prescribe(c, true) }, busy === 'rx' ? 'Preparing…' : 'Prescribe'),
      el('button', { type: 'button', class: 'link', disabled: busy ? '' : null, onclick: () => prescribe(c, false) }, 'Update the plan only, no prescription'),
    ]),
  ]));
  return fold;
}
const redrawMeds = () => {
  if (careSheet && document.body.dataset.view === 'care') renderCare(careSheet);
};
// Suggest: options from the guidelines, added to the box as lines the vet can keep, change or delete.
async function suggestMeds(c) {
  if (isExampleText() && careFrom !== 'saved') return toast('Suggestions don’t work on an example. Try it with your own words.');
  if (!(await ensureProvider())) return toast(NO_CLAUDE);
  rxBox.busy = 'suggest';
  redrawMeds();
  try {
    const words = careFrom === 'saved' ? '' : els.transcript.value;
    const d = normaliseMedsDraft(extractJson(await askJson(buildMedsDraftPrompt(c, words, sourcesFor(`${animalWords(c)} ${c.species} ${c.summary} ${words}`), { drugs: settings.drugs }))));
    const have = rxBox.text.toLowerCase();
    const fresh = d.meds.filter((m) => m.suggested && !have.includes(m.name.toLowerCase().split(/[\s(]/)[0]));
    // One plain line each, the way a vet would write it: "Meloxicam (pain relief), 0.1 mg/kg by mouth, once a day, 5 days".
    const lower = (x) => x.replace(/^[A-Z](?=[a-z])/, (ch) => ch.toLowerCase());
    const lines = fresh.map((m) => [m.name, ...(needsDose(m) ? ['dose: vet to decide'] : [m.how, m.how_often, m.how_long].filter(Boolean).map(lower))].join(', '));
    rxBox.text = [rxBox.text.trim(), ...lines].filter(Boolean).join('\n');
    rxBox.why = fresh.map((m) => `${m.name.replace(/\s*\(.*\)$/, '')}: ${m.basis || 'from the guidelines'}${m.caution ? `. Caution: ${m.caution}` : ''}`);
    rxBox.note = fresh.length ? 'Suggestions from Australian wildlife guidelines, for your expert review. Change or delete any line.' : d.note || 'Nothing to suggest for this animal from the guidelines.';
  } catch (e) {
    toast(friendly(e));
  } finally {
    rxBox.busy = '';
    redrawMeds();
  }
  const box = document.getElementById('rx-text');
  if (box) box.focus({ preventScroll: true });
}
// Prescribe (or just update the plan): one call reads the box into the script lines and the carer's medicines.
async function prescribe(c, script) {
  const text = (rxBox.text || '').trim();
  const box = document.getElementById('rx-text');
  if (!text) {
    toast('Type or paste the medicines first, or tap Suggest.');
    if (box) box.focus();
    return;
  }
  if (/vet to decide/i.test(text)) {
    toast('Add the dose where it says “vet to decide”, or delete that line.');
    if (box) box.focus();
    return;
  }
  if (!(await ensureProvider())) return toast(NO_CLAUDE);
  rxBox.busy = 'rx';
  redrawMeds();
  let r;
  try {
    r = normaliseRx(extractJson(await askJson(buildRxPrompt(text, c, { drugs: settings.drugs }))));
  } catch (e) {
    rxBox.busy = '';
    redrawMeds();
    return toast(friendly(e));
  }
  rxBox.busy = '';
  if (!r.meds.length && !r.items.length) {
    redrawMeds();
    return toast('Couldn’t read those medicines. Try one per line: name, strength, dose, how often, how long.');
  }
  // The plan's table now has these medicines, in the vet's own words. "Prescribed by" is only ever a vet signed in to an
  // approved account, never the name in Settings: that could be a carer's. A clinic already in the table stays.
  const by = account.approved && account.user ? account.user : null;
  const same = (a, b) => a.name.toLowerCase().split(/[\s(]/)[0] === b.name.toLowerCase().split(/[\s(]/)[0];
  const medications = r.meds.map((x) => asSaid(x, text)).map((m) => {
    const was = c.medications.find((x) => same(x, m)) || {};
    return { ...m, vet: by ? 'Y' : was.vet || '', clinic: was.clinic || (by && by.clinic) || '' };
  });
  const { prescribed, ...rest } = c;
  const sheet = { ...rest, medications, ...(by ? { prescribed: { by: drName(by.name), at: Date.now(), signed: true } } : {}) };
  rxBox.keep = true;
  await carePlanChanged(sheet, script ? 'Medicines added to the plan.' : 'Plan updated.');
  if (script) openRx(sheet, r.items, r.check);
}

/* ---------------- asking a vet to review ---------------- */

const REVIEW_INFO = 'A carer asked you to review this plan. Check it, and use Edit plan or Edit text for anything that needs fixing. They see your changes when they next open it.';
// A function declaration, not a const: a refresh can put a plan back on screen before this part of the file has run.
function savedEntry() {
  return savedId ? store.loadSaved().find((x) => x.id === savedId) : null;
}

// A note on a care plan shared for review: what the other side changed, and a line for a vet opening the link.
function renderEndorse(c) {
  // Edit text: the library admin on ready-made plans, and vets on any other plan (reviewing one, or their own).
  $('library-admin').hidden = !((careFrom === 'library' && libraryPlan && libraryAdmin()) || (careFrom !== 'library' && settings.role === 'vet'));
  const box = $('care-endorse');
  const vet = actingVet();
  const remote = savedEntry() && savedEntry().remote;
  let title = '';
  let text = '';
  if (vet && remote && !remote.mine) {
    title = 'Reviewing a carer’s plan';
    text = 'Check it, and use Edit plan or Edit text for anything that needs fixing. The carer sees your changes when they next open it.';
  } else if (!vet && remote && !remote.mine) {
    title = 'Are you the vet reviewing this plan?';
    text = 'Switch to Vet at the top of the front screen to check and change it.';
  } else if (!vet && remote) {
    title = 'Sent to your vet to review';
    text = `${c.medications.length ? 'Until they’ve checked it, give medicines only as your vet directed. ' : ''}Their changes show here when you open the plan.`;
  }
  box.dataset.tone = 'quiet';
  $('endorse-title').textContent = title;
  $('endorse-title').hidden = !title;
  $('endorse-text').textContent = text;
  $('endorse-text').hidden = !text;
  // What the other side changed since this device last saw the plan, marked on the plan too.
  const ch = remote && remote.changes;
  $('endorse-changes').textContent = ch && ch.parts.length ? `${ch.who} changed: ${ch.parts.join(', ')}.` : '';
  $('endorse-changes').hidden = !$('endorse-changes').textContent;
  markChanged(ch ? ch.parts : []);
  // Ready-made plans are general guides, not a plan for one animal: nothing to review there.
  box.hidden = careFrom === 'library' || (!title && !$('endorse-changes').textContent);
}

// Highlight the sections named in a change ("Feeding", "Medications") so they're easy to find.
function markChanged(parts) {
  const want = new Set(parts);
  const match = (h) =>
    (want.has('Medications') && /^Medications/.test(h)) ||
    (want.has('When to call the vet') && /^(Contact the vet|Get vet help)/.test(h)) ||
    (want.has('Daily tick sheet') && /^Daily tick sheet/.test(h)) ||
    want.has(h);
  els.careSheet.querySelectorAll('.care-sec').forEach((sec) => {
    const h = (sec.querySelector('h2') || {}).textContent || '';
    sec.classList.toggle('changed', match(h.trim()));
  });
  const sum = els.careSheet.querySelector('.care-summary');
  if (sum) sum.classList.toggle('changed', want.has('Summary'));
}

/** Send a changed plan to its review link, if it has one. True if sent, false if it couldn't be, null if no link. */
async function pushRemote(sheet) {
  const entry = savedEntry();
  if (!entry || !entry.remote || !entry.remote.key) return null;
  const updated = await updateSharedPlan(entry.remote.id, entry.remote.key, { v: 1, region: region().code, type: 'care', sheet, ...(entry.forVet ? { forVet: entry.forVet } : {}) }, CONFIG.proxyUrl);
  if (!updated) return false;
  store.updateSaved(entry.id, { remote: { ...entry.remote, updated } });
  return true;
}

/** Every change to a care plan on screen (Change plan, editing the text, endorsing) ends here. */
async function carePlanChanged(changed0, done = 'Saved.', action = undefined) {
  // Medicines changed by hand or by voice are no longer the ones the vet prescribed, so their name comes off.
  const was = careSheet && careSheet.prescribed;
  const stale = was && changed0.prescribed && changed0.prescribed.at === was.at && medsKey(changed0.medications) !== medsKey(careSheet.medications);
  const changed = stale ? (({ prescribed, ...rest }) => rest)(changed0) : changed0;
  // The day's ticks are kept under the plan's title: a new title brings them along.
  if (careSheet) moveTicks(careSheet, changed);
  const sheet = stampEdited(changed, careSheet);
  // Their own change: the other side's "changed" marks have been seen.
  const entry = savedEntry();
  if (entry && entry.remote && entry.remote.changes) store.updateSaved(entry.id, { remote: { ...entry.remote, changes: null } });
  showCare(sheet, careFrom, els.careBanner.hidden ? '' : els.careBanner.textContent, true);
  if (careFrom === 'library') return libraryChanged(sheet);
  const saved = Boolean(savedId && updateSavedPlan(sheet));
  const pushed = await pushRemote(sheet);
  const who = actingVet() ? 'The carer sees it' : 'The vet sees it';
  if (pushed === true) toast(`${done} ${who} next time they open the plan.`, action);
  else if (pushed === false) toast(`${done} Couldn’t update the shared plan: check your internet connection, then try again.`, action);
  else toast(saved ? `${done} Your saved plan is updated.` : done, action);
}

/** A saved plan linked to a review: fetch the latest from the link and keep it. True if it changed. */
async function refreshRemote(id, quiet = false) {
  const entry = store.loadSaved().find((x) => x.id === id);
  if (!entry || !entry.remote || !entry.sheet) return false;
  let latest;
  try {
    latest = await fetchSharedPlan(entry.remote.id, CONFIG.proxyUrl);
  } catch {
    return false;
  }
  if (!latest || !(latest.updated > (entry.remote.updated || 0)) || !latest.plan || !latest.plan.sheet) return false;
  const sheet = normaliseCareSheet(latest.plan.sheet, null);
  const mine = normaliseCareSheet(entry.sheet, null); // an older copy, in today's shape, so only real changes are named
  const parts = [...(medsKey(mine.medications) !== medsKey(sheet.medications) ? ['Medications'] : []), ...changedParts(mine, sheet)];
  // Keep when it was made; their edit is dated by them, or by when the link was updated (an older copy of the app).
  const own = entry.sheet.stamps || {};
  const theirs = (entry.shared ? fromSomeoneElse(sheet) : sheet).stamps || {};
  sheet.stamps = cleanStamps({ ...own, ...theirs, edited: theirs.edited || (parts.length ? latest.updated : own.edited) });
  const who = actingVet() ? 'The carer' : 'The vet';
  store.updateSaved(id, { sheet, ...(latest.plan.forVet ? { forVet: latest.plan.forVet } : {}), remote: { ...entry.remote, updated: latest.updated, changes: parts.length ? { parts, who, at: latest.updated } : entry.remote.changes || null } });
  if (!quiet && savedId === id && document.body.dataset.view === 'care') {
    showCare(sheet, 'saved', els.careBanner.hidden ? '' : els.careBanner.textContent, true);
    toast('Updated with the latest changes.');
  }
  return true;
}



// Send the plan to a vet for review. focus 'meds' asks about medicines in particular.
// Before asking a vet: the shelter's details (kept on this device after the first time) and this animal's, so the
// vet can write a prescription without having to ask. Shown every time, filled in, in case one animal differs.
let askVetBtn = null;
function openAskVet(btn) {
  if (!careSheet) return;
  askVetBtn = btn;
  const sh = store.loadShelter();
  const entry = savedEntry();
  const sent = (entry && entry.forVet) || {};
  const a = { ...animalFacts(careSheet, careFrom === 'record' ? els.transcript.value : ''), ...(sent.animal || {}) };
  $('av-shelter').value = sh.name;
  $('av-address').value = sh.address;
  $('av-phone').value = sh.phone;
  $('av-animal').value = a.name || '';
  $('av-age').value = a.age || '';
  $('av-sex').value = a.sex || '';
  // The first time it explains why; after that the details are already there to check.
  $('askvet-note').hidden = Boolean(sh.name && sh.address);
  $('askvet-msg').textContent = '';
  $('askvet-dlg').showModal();
}
$('askvet-go').addEventListener('click', async () => {
  const carer = { name: $('av-shelter').value.trim(), address: $('av-address').value.trim(), phone: $('av-phone').value.trim() };
  const animal = { name: $('av-animal').value.trim(), age: $('av-age').value.trim(), sex: $('av-sex').value, species: careSheet ? careSheet.species || '' : '' };
  const missing = [!carer.name && 'the shelter or carer name', !carer.address && 'the address'].filter(Boolean);
  if (missing.length) {
    $('askvet-msg').textContent = `Add ${missing.join(' and ')}: a prescription needs them.`;
    return;
  }
  store.saveShelter(carer);
  $('askvet-dlg').close('sent');
  await askVetReview(askVetBtn || $('askvet-go'), { carer, animal });
});
const forVetLines = (f) => {
  if (!f) return '';
  const c = f.carer || {};
  const a = f.animal || {};
  const animal = [a.name, a.species, a.age, a.sex].filter(Boolean).join(', ');
  return `\n\nFor the prescription:\nCarer: ${[c.name, c.address, c.phone].filter(Boolean).join(', ')}${animal ? `\nAnimal: ${animal}` : ''}`;
};
async function askVetReview(btn, forVet = null) {
  if (!careSheet) return;
  let entry = savedEntry();
  let remote = entry && entry.remote;
  const at = Date.now();
  if (remote && forVet && remote.key) {
    // Sending again: the latest details go with the plan.
    await updateSharedPlan(remote.id, remote.key, { v: 1, region: region().code, type: 'care', sheet: stampShared(careSheet, at), forVet }, CONFIG.proxyUrl);
    store.updateSaved(entry.id, { forVet });
  }
  if (!remote) {
    btn.disabled = true;
    const j = await storePlan({ v: 1, region: region().code, type: 'care', sheet: stampShared(careSheet, at), ...(forVet ? { forVet } : {}) }, CONFIG.proxyUrl, { edit: true });
    btn.disabled = false;
    if (!j) return toast('Couldn’t make a review link. Check your internet connection, then try again.');
    remote = { id: j.id, key: j.key, updated: j.updated, mine: true };
    // The plan is kept under Plans, linked to the review, so the vet's changes come back to it.
    if (entry) store.updateSaved(entry.id, { remote, ...(forVet ? { forVet } : {}) });
    else {
      entry = { id: `s-${j.id}`, name: planName().slice(0, 80), sheet: careSheet, savedAt: Date.now(), remote, ...(forVet ? { forVet } : {}) };
      if (!store.savePlan(entry)) return toast('This device is out of space. Remove a saved plan and try again.');
      savedId = entry.id;
      refreshSaveBtn();
    }
    renderCare(careSheet);
    renderEndorse(careSheet);
  }
  const url = reviewLink(remote.id, remote.key, careSheet);
  // "for Bruce (Koala, Adult, Male, 7 kg)", or "for the Koala (Adult, 7 kg)" with no name; an older plan's title as it is.
  const a = careSheet.about;
  const details = a ? [a.name && a.species, a.age, a.sex !== 'Unknown' && a.sex, a.weight].filter(Boolean).join(', ') : '';
  const animal = a ? `${a.name || `the ${a.species || 'animal'}`}${details ? ` (${details})` : ''}` : String(careSheet.animal || '').trim().replace(/^(?:(?:a|an|the)\s+)?(?=.)/i, 'the ');
  const text = `Could you please review my care plan${animal ? ` for ${animal}` : ''}. If appropriate, please add medication to the plan and write a prescription for signing. Shared ${dateTime(at)}.${forVetLines(forVet || (savedEntry() && savedEntry().forVet))}`;
  if (canShare()) {
    try {
      await navigator.share({ title: `For vet review: ${planName()}`, text, url });
      markShared(at);
      return toast('Sent. You’ll see the vet’s changes here, under Plans.');
    } catch (e) {
      if (e && e.name === 'AbortError') return;
    }
  }
  const ok = await copyLink(text, url, 'Open the care plan to review it');
  if (ok) markShared(at);
  toast(ok ? 'Review link copied, with your message. Paste it into a text or email to the vet.' : 'Couldn’t copy the link.');
}

// Opened from a shared link: show the plan straight away and save it on this device, under Plans (the book at the
// top), so it's still there after the link is gone. Opening the same link again shows their saved copy, edits and all.
// A plan from an older copy of the app doesn't say when it was shared: the link knows when it was made.
const sharedWhen = (x, at) => ((x.stamps && x.stamps.shared) || !at ? x : stampShared(x, at));
const SHARED_INFO = 'Shared with you and saved under Plans (the book at the top). Check it with the person who sent it.';
async function openSharedLink() {
  if (cageHash(location.hash)) return openCageLink(cageHash(location.hash));
  const code = linkCode(location.hash);
  const short = shortLink(location.hash);
  if (!code && !short) return;
  const review = Boolean(short && short.key);
  const info = review && actingVet() ? REVIEW_INFO : SHARED_INFO;
  // A short link whose plan is already saved here opens straight away (and picks up any newer changes).
  if (short && store.loadSaved().some((x) => x.id === `s-${short.id}`)) {
    if (review) store.updateSaved(`s-${short.id}`, { remote: { updated: 0, ...(store.loadSaved().find((x) => x.id === `s-${short.id}`).remote || {}), id: short.id, key: short.key } });
    return openSavedPlan(`s-${short.id}`, info);
  }
  let p;
  let updated = 0;
  try {
    if (short) ({ plan: p, updated } = await fetchSharedPlan(short.id, CONFIG.proxyUrl));
    else p = await unpackPlan(code);
  } catch (e) {
    banner(
      e && e.code === 'expired'
        ? 'That shared plan has expired (links last 90 days) or was removed. Ask for it again.'
        : e && e.code === 'offline'
          ? 'Couldn’t load the shared plan. Check your internet connection, then tap the link again.'
          : 'That link couldn’t be opened. It may have been cut short: ask for it again, or for the Word document.',
    );
    return;
  }
  try {
    if (p.region && p.region !== region().code) setRegion(p.region);
    const id = short ? `s-${short.id}` : linkId(code);
    if (store.loadSaved().some((x) => x.id === id)) {
      openSavedPlan(id, info);
    } else if (p.type === 'care' && p.sheet) {
      const c = fromSomeoneElse(sharedWhen(normaliseCareSheet(p.sheet, null), review ? 0 : updated));
      showCare(c, 'record', info);
      const remote = review ? { id: short.id, key: short.key, updated } : undefined;
      if (store.savePlan({ id, name: planName().slice(0, 80), sheet: c, savedAt: Date.now(), shared: true, remote, ...(p.forVet ? { forVet: p.forVet } : {}) })) {
        savedId = id;
        refreshSaveBtn();
        renderEndorse(c); // now it knows about the review link
      } else showCare(c, 'record', 'Shared with you. This device is out of space, so it isn’t saved: tap Save after removing an old plan.');
    } else if (p.type === 'doc' && p.d && DOC_KINDS[p.kind]) {
      const d = fromSomeoneElse(sharedWhen(normaliseDocFor(p.kind, p.d), updated));
      const saved = p.kind !== 'opinion' && store.savePlan({ id, name: String(d.title || DOC_KINDS[p.kind].label).slice(0, 80), doc: { kind: p.kind, d }, savedAt: Date.now(), shared: true });
      showDoc(d, p.kind, saved ? SHARED_INFO : 'Shared with you. Check it with the person who sent it.');
      if (saved) savedId = id;
    }
    renderResume();
  } catch {
    banner('That plan couldn’t be shown. Ask the person who sent it for the PDF or Word document instead.');
  }
}
openSharedLink();
// A link opened while the app is already open here. Back and Forward change the address too, but they know their screen.
window.addEventListener('hashchange', () => {
  if (history.state) return;
  if (location.hash === '#how-it-works') openAbout();
  else openSharedLink();
});
dictation.onstate('idle');

window.addEventListener('beforeunload', (e) => {
  if (dictation.state !== 'idle' || aborter) {
    e.preventDefault();
    e.returnValue = '';
  }
});
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible' && dictation.state !== 'idle') keepAwake(true);
});

if ('serviceWorker' in navigator && location.protocol === 'https:' && !inClaude) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// Exposed for end-to-end tests only.
window.__scribe = {
  get note() { return currentNote(); },
  get notes() { return notes; },
  get provider() { return provider && provider.id; },
  get voice() { return keyboardVoice ? 'keyboard' : 'live'; },
};


/* ---------------- access code: RSPCA handouts ---------------- */

// Typing the code unlocks RSPCA-styled handouts on this device. Not a security measure, just a switch.
$('unlock').addEventListener('input', (e) => {
  if (e.target.value.trim().toLowerCase() !== 'rspca') return;
  store.unlockRspca();
  const opt = $('template').querySelector('option[value="rspca"]');
  opt.hidden = false;
  $('template').value = 'rspca';
  e.target.value = '';
  $('unlock-msg').textContent = 'RSPCA handouts unlocked on this device. Save to use them.';
});

/* ---------------- "Add more info" from inside the review lists ---------------- */

document.querySelectorAll('.add-more-inline').forEach((b) => b.addEventListener('click', () => addMoreInfo()));
$('review-open').addEventListener('click', () => (checkItems.length || gapItems.length ? openAnswers({ type: 'notes' }, checkItems, gapItems) : addMoreInfo()));

/* ---------------- feedback: thumbs up or down ---------------- */

function resetFeedback() {
  document.querySelectorAll('.feedback').forEach((f) => {
    f.dataset.voted = '';
    f.querySelectorAll('.fb-btn').forEach((b) => b.setAttribute('aria-pressed', 'false'));
  });
}
document.querySelectorAll('.feedback').forEach((f) =>
  f.addEventListener('click', (e) => {
    const b = e.target.closest('.fb-btn');
    if (!b || busy) return;
    f.querySelectorAll('.fb-btn').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    f.dataset.voted = b.dataset.vote;
    store.addFeedback && store.addFeedback(b.dataset.vote, f.dataset.for);
    if (b.dataset.vote === 'up') toast('Thanks, glad it helped.');
    else {
      $('retry-note').value = '';
      $('retry-dlg').showModal();
    }
  }),
);
$('retry-dlg').addEventListener('close', async () => {
  const how = $('retry-dlg').returnValue;
  $('retry-dlg').returnValue = '';
  if (how !== 'retry') return;
  const why = $('retry-note').value.trim();
  const view = document.body.dataset.view;
  const text = els.transcript.value.trim();
  // A ready-made or saved plan has no words behind it to write again from: Change is the way to adjust it.
  if (view === 'care' && (careFrom === 'library' || careFrom === 'saved')) return toast('Tap Change to adjust this plan: say what should be different.');
  // Claude sees the first version too, so it keeps what was right and fixes what wasn't.
  const first = view === 'doc' ? currentDoc && currentDoc.d : view === 'care' ? careSheet : notes[current];
  promptExtra = `This is a second attempt. The person was not happy with the first version${why ? `. Their feedback: "${why.slice(0, 600)}"` : ''}. Take extra care: follow every rule, include everything they said, keep it accurate, clear and complete, and fix what they mentioned.${first ? `\n<first_version>\n${JSON.stringify(first).slice(0, 30000)}\n</first_version>\nKeep what was right in it; fix what they mentioned.` : ''}`;
  const keep = { careSheet, carer: madeFrom.carer };
  try {
    await withModel(BEST_MODEL, async () => {
      if (view === 'doc' && currentDoc) await createDoc(currentDoc.kind, text);
      else if (view === 'care' && careFrom === 'note') {
        // Written from the vet's notes: write it again from them, not from the dictation.
        careSheet = null;
        madeFrom.carer = null;
        await openCare();
        if (!careSheet) {
          careSheet = keep.careSheet;
          madeFrom.carer = keep.carer;
        }
      } else if (view === 'care') await writePlan(madeFrom.carer?.text?.trim() || text, madeFrom.carer?.checked);
      else await createNote();
    });
  } catch (e) {
    showView(view);
    toast(friendly(e));
  } finally {
    promptExtra = '';
    resetFeedback();
  }
});

/* ---------------- AI polish for edited clinical notes ---------------- */

const polishBtn = $('polish');
els.plain.addEventListener('input', () => (polishBtn.hidden = els.plain.value === plainAtRender));
polishBtn.addEventListener('click', async () => {
  const before = els.plain.value;
  if (!before.trim() || busy) return;
  polishBtn.disabled = true;
  polishBtn.lastChild.textContent = 'Polishing…';
  try {
    const out = await withModel(QUICK_MODEL, async () => {
      if (!(await ensureProvider())) throw new AiError('forbidden', NO_CLAUDE);
      return provider.generate(`Tidy these veterinary clinical notes, which a vet has just edited by hand. Fix spelling, grammar, punctuation and layout so they read as finished notes ready to paste into a practice management system. Keep every fact, number, drug, dose, route and date exactly as written, and keep the existing headings and order. Do not add, remove or guess any clinical content. Australian English. Reply with the notes text only, nothing before or after.

<notes>
${before.slice(0, 20000)}
</notes>`);
    });
    const text = String(out || '').replace(/^```[a-z]*\n?|```$/g, '').trim();
    if (!text) throw new AiError('empty', '');
    els.plain.value = text;
    plainAtRender = text;
    fitPlain();
    polishBtn.hidden = true;
    toast(`Polished.${lostNote(before, text)}`, { label: 'Undo', run: () => { els.plain.value = before; fitPlain(); polishBtn.hidden = false; } });
  } catch (e) {
    toast(friendly(e));
  } finally {
    polishBtn.disabled = false;
    polishBtn.lastChild.textContent = 'AI polish';
  }
});

/* ---------------- printing: offer the Word printout ---------------- */

document.addEventListener('keydown', (e) => {
  if (!(e.ctrlKey || e.metaKey) || e.key.toLowerCase() !== 'p') return;
  const view = document.body.dataset.view;
  if (!['note', 'care', 'doc'].includes(view)) return;
  e.preventDefault();
  $('print-dlg').showModal();
});
$('print-dlg').addEventListener('close', () => {
  const how = $('print-dlg').returnValue;
  $('print-dlg').returnValue = '';
  const view = document.body.dataset.view;
  if (how === 'word') ({ note: $('word-note'), care: $('word-care'), doc: $('word-doc') })[view]?.click();
  if (how === 'page') {
    try {
      window.print();
    } catch {
      toast('Printing isn’t available here. Use the Word printout instead.');
    }
  }
});


/* ---------------- home screen hint (website only, rarely) ---------------- */

// Once someone has made a few things, now and then suggest adding the app to their home screen.
// Never inside Claude, never once it's installed, at most every three weeks, and never again after "Don't show again".
let installEvent = null;
window.addEventListener('beforeinstallprompt', (e) => {
  e.preventDefault();
  installEvent = e;
});
function homeScreenTip() {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'Tap the Share button (the square with an arrow), then Add to Home Screen.';
  if (/Android/i.test(ua)) return installEvent ? 'Tap Add below, or open the ⋮ menu and choose Add to Home screen.' : 'Open the ⋮ menu (top right), then choose Add to Home screen or Install app.';
  if (/Edg\//.test(ua)) return 'Open the … menu, then Apps, then Install this site as an app.';
  if (/Chrome\//.test(ua)) return 'Click the install icon at the right of the address bar, or open the ⋮ menu and choose Install.';
  return '';
}
function maybeShowHomeTip() {
  const installed = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (inClaude || installed) return;
  let st = {};
  try {
    st = JSON.parse(localStorage.getItem('css.hometip') || '{}');
  } catch {
    st = {};
  }
  const made = Number(localStorage.getItem('css.made') || 0);
  if (st.never || made < 3 || (st.last && Date.now() - st.last < 21 * 864e5)) return;
  const tip = homeScreenTip();
  if (!tip) return;
  const save = (x) => {
    try {
      localStorage.setItem('css.hometip', JSON.stringify({ ...st, ...x }));
    } catch {
      /* ignore */
    }
  };
  save({ last: Date.now() });
  const box = el('div', { class: 'home-tip', role: 'note' }, [
    el('p', {}, [el('strong', { text: 'Keep it handy. ' }), `Add Wildlife Welfare Companion to your home screen. ${tip}`]),
    el('div', { class: 'home-tip-actions' }, [
      installEvent && /Android|Chrome|Edg/.test(navigator.userAgent)
        ? el('button', { type: 'button', class: 'btn small primary', onclick: async () => { box.remove(); installEvent.prompt(); installEvent = null; } }, 'Add')
        : null,
      el('button', { type: 'button', class: 'link', onclick: () => box.remove() }, 'Not now'),
      el('button', { type: 'button', class: 'link', onclick: () => { save({ never: true }); box.remove(); } }, 'Don’t show again'),
    ]),
  ]);
  $('view-record').append(box);
}
// Count things made, then check on the home screen.
const countMade = () => {
  try {
    localStorage.setItem('css.made', String(Number(localStorage.getItem('css.made') || 0) + 1));
  } catch {
    /* ignore */
  }
};
['view-care', 'view-doc', 'view-note'].forEach((id) => new MutationObserver(() => { if (!$(id).hidden) countMade(); }).observe($(id), { attributes: true, attributeFilter: ['hidden'] }));
setTimeout(maybeShowHomeTip, 2500);

/* ---------------- live and beta ---------------- */
// The app is published twice: /care/ is live, /care-beta/ has the newest changes to try first.
// Both sit on the same site, so settings and drafts carry across when switching.
{
  const m = location.pathname.match(/\/(care|care-beta)\/[^/]*$/);
  const channel = m && !inClaude ? (m[1] === 'care-beta' ? 'beta' : 'live') : null;
  if (channel) {
    $('channel-field').hidden = false;
    $(`channel-${channel}`).setAttribute('aria-current', 'page');
    $('channel-help').textContent =
      channel === 'beta'
        ? 'You’re on beta: the newest changes, which may have rough edges. Your settings and drafts carry across.'
        : 'Beta has the newest changes to try before they go live. Your settings and drafts carry across.';
  }
  if (channel === 'beta') {
    $('beta-chip').hidden = false;
    document.title = `Beta | ${document.title}`;
  }
}

/* ---------------- Settings > Updates: what changed, and Go to ---------------- */

// Scrolls to what changed and rings it for a moment, so it's plain what to look at.
let ringed = null;
function pointAt(target) {
  if (!target) return;
  if (ringed) ringed.classList.remove('point-at');
  ringed = target;
  target.scrollIntoView({ block: 'center' });
  target.classList.add('point-at');
  setTimeout(() => target.classList.remove('point-at'), 4000);
}
// A made-up plan to show a change on, so nobody's own plan is opened or altered. Not kept in Recent unless it's changed.
function openExample(medications = null) {
  showCare(newlyMade(normaliseCareSheet({ ...EXAMPLE_CARER_PLAN, ...(medications ? { medications } : {}) }, SOURCE_IDS())), 'example', 'This is an example, to show you what’s new. It isn’t a real animal.');
  return $('care-sheet');
}
// Some changes only show for vets: switch, and offer the way back.
function asVet(show) {
  const was = settings.role === 'vet' ? 'vet' : 'carer';
  setRole('vet');
  if (was !== 'vet') {
    afterView = () => toast('Switched to Vet to show you this.', { label: 'Switch back', run: () => {
      setRole(was);
      redrawMeds();
    } });
  }
  show();
}
const frontPage = (m) => {
  document.querySelector(`input[name="mode"][value="${m}"]`).checked = true;
  applyMode();
  showView('record');
};
const GO_TO = {
  examples: () => {
    frontPage('carer');
    pointAt($('home-examples'));
  },
  made: () => {
    openExample();
    pointAt($('care-stamps'));
  },
  recent: async () => {
    await openLibrary('recent');
    pointAt($('recent-plans').querySelector('.saved-item, li') || $('recent-plans'));
  },
  saved: async () => {
    await openLibrary('saved');
    pointAt($('saved-plans').querySelector('.saved-item') || $('saved-plans'));
  },
  records: () => openLibrary('records'),
  share: () => {
    openExample();
    pointAt($('care-copy'));
  },
  tick: () => {
    openExample();
    pointAt($('word-care'));
  },
  dates: () => {
    openExample();
    pointAt($('care-stamps'));
  },
  source: () => pointAt(openExample().querySelector('.sources').closest('.care-sec')),
  progress: () => pointAt(openExample().querySelector('.progress-sec')),
  meds: () => {
    openExample();
    openTextEdit('medications');
  },
  title: () => {
    openExample();
    openTextEdit('animal');
  },
  soap: () => asVet(() => {
    frontPage('vet');
    if ($('soap-help').hidden) $('soap-help-btn').click();
  }),
  vet: () => asVet(() => {
    openExample();
    const area = $('care-sheet').querySelector('.rx-fold');
    if (area) area.open = true;
    pointAt(area);
  }),
  // The example in the quick check, unless they've words of their own in the box: those are never touched.
  check: () => {
    frontPage('carer');
    if (els.transcript.value.trim() && !isExampleText()) return pointAt(els.create);
    loadExample(settings.role === 'vet' ? EXAMPLE_VET_PLAN_DICTATION : EXAMPLE_JOEY_CARER_DICTATION);
    createNote();
  },
  qty: () => pointAt(openExample([{ name: 'Example medicine 5 mg/mL', qty: '0.3 mL', how: 'INJ SC', how_often: 'x1 a day', how_long: '5', vet: 'Y', clinic: 'Example Vet Clinic' }]).querySelector('.med-table')),
  twice: () => pointAt(openExample(['Panadol', 'Paracetamol'].map((name) => ({ name, qty: '', how: 'Oral', how_often: 'x2 a day', how_long: '3', vet: 'Y', clinic: '' }))).querySelector('.med-twice')),
  privacy: () => $('privacy-dlg').showModal(),
};
function goTo(item) {
  if (busy) return toast('Something is still being written. Wait for it, or tap Stop, then try again.');
  // After Settings has closed and kept any changes.
  els.settings.addEventListener('close', () => GO_TO[item.go](), { once: true });
  els.settings.close('close');
}
{
  const update = (u) => el('section', { class: 'update' }, [
    el('h3', { class: 'set-title' }, [u.when, el('span', { class: 'update-v', text: u.version || __BUILD__ ? ` Version ${u.version || __BUILD__}` : '' })]),
    el('ul', { class: 'update-list' }, u.items.map((x) =>
      el('li', {}, [
        el('div', {}, [el('strong', { text: x.what }), el('p', { class: 'help', text: x.how })]),
        x.go ? el('button', { type: 'button', class: 'btn small ghost', 'aria-label': `Go to: ${x.what}`, onclick: () => goTo(x) }, 'Go to') : null,
      ].filter(Boolean)),
    )),
  ]);
  const recent = UPDATES.filter((u) => u.when === UPDATES[0].when);
  const older = UPDATES.slice(recent.length);
  $('pane-updates').replaceChildren(...[
    __BUILD__ ? el('p', { class: 'update-now' }, [`You’re on version ${__BUILD__}${__BETA__ ? ' (Beta)' : ''}.`]) : null,
    ...recent.map(update),
    older.length ? el('details', { class: 'update-older' }, [el('summary', { text: 'Older updates' }), ...older.map(update)]) : null,
  ].filter(Boolean));
}

/* ---------------- privacy policy (linked from the disclaimer) ---------------- */
$('open-privacy').addEventListener('click', () => $('privacy-dlg').showModal());

/* ---------------- opening splash ---------------- */
// Everything above has set the page up; lift the splash on the next frame so the first thing seen is the finished layout.
requestAnimationFrame(() => {
  const boot = document.querySelector('.boot');
  document.documentElement.classList.remove('booting');
  if (!boot) return;
  boot.classList.add('gone');
  setTimeout(() => boot.remove(), 400);
});

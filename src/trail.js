// Back, Forward and refresh for a one-page app. Every screen gets its own step in the browser's history, so the phone's
// Back button goes to the screen before, then to the home screen, and only leaves the app from there.
//
// Two things browsers do shape this:
// - They skip steps a page adds by itself, so pages can't trap people. A screen opened straight from a link only gets a
//   home step behind it at the first tap or key press, which is when it counts.
// - Going back from code happens a moment later, so mixing it with new steps goes wrong. Finishing something (a new plan,
//   an edit, a closed box) never goes back: it takes over the step it finished, and Back passes over a step that would
//   only show the same screen again.

// Screens that give way to whatever comes next, so Back never returns to them.
const PASSING = new Set(['working', 'edit', 'check']);

/**
 * describe(view): what's on that screen, to find it again: { made, saved, ready, tab }.
 * snapshot(view): the screen itself, for things that aren't kept on the device.
 * reopen(step, left): puts a screen back; `left` is { snap, y } from when it was left on this visit.
 * keep(): leaving the editor: keeps what was typed and shows the plan. True if it did.
 * busy() and stop(): a plan is being written, and stopping it (which brings back the screen it was asked from).
 * onStep(step): after every change, for the page title and the Back buttons' words.
 */
export function createTrail({ on = true, home = 'record', describe, snapshot, reopen, keep, busy, stop, onStep }) {
  let at = null; // the step on screen: { i, view, key, prev, ... }
  let quiet = false; // a screen is being put back, not opened
  let needsHome = false; // opened straight on a plan: there's no home step behind it yet
  let touched = false; // they've tapped or typed, so new steps count
  const left = new Map(); // what each step looked like when it was left

  const keyOf = (s) => [s.view, s.ready || s.made || s.saved || ''].join(':');
  const look = (view) => {
    const s = { view, ...describe(view) };
    return { ...s, key: keyOf(s) };
  };
  const write = (how, step, url) => {
    at = step;
    history[how]({ ...step, wwc: true }, '', url);
    onStep(at);
  };
  const base = () => location.pathname + location.search;

  function giveHome() {
    if (!needsHome) return;
    needsHome = false;
    const url = location.href;
    const step = at;
    history.replaceState({ ...look(home), i: step.i, prev: '', wwc: true }, '', base());
    write('pushState', { ...step, i: step.i + 1, prev: home }, url);
  }
  const touch = () => {
    if (navigator.userActivation && !navigator.userActivation.isActive) return; // a scroll, say
    touched = true;
    giveHome();
  };

  /** Before the screen changes: how this one looks now. */
  function leaving(view) {
    if (on && at && !quiet) left.set(at.i, { snap: snapshot(view), y: window.scrollY });
  }
  /** After the screen has changed to this one. */
  function show(view) {
    if (!on || !at || quiet) return;
    const next = look(view);
    // A shared link opened in this tab: the browser has added its step already.
    if (!history.state) return write('replaceState', { ...next, i: at.i + 1, prev: at.view }, location.href);
    if (next.key !== at.key && !PASSING.has(at.view) && (touched || (navigator.userActivation && navigator.userActivation.hasBeenActive))) {
      for (const i of [...left.keys()]) if (i > at.i) left.delete(i);
      steps[at.i] = at;
      return write('pushState', { ...next, i: at.i + 1, prev: at.view }, base());
    }
    if (at.i === 0 && next.view !== home) needsHome = true;
    const before = steps[at.i - 1];
    write('replaceState', { ...next, i: at.i, prev: before && before.key === next.key ? before.prev : at.prev }, undefined);
  }
  const steps = [];

  async function put(step) {
    quiet = true;
    const was = left.get(step.i);
    try {
      await reopen(step, was);
    } finally {
      quiet = false;
    }
    if (at !== step) return; // moved on again meanwhile
    // What's really there (a removed plan shows the home screen instead).
    write('replaceState', { ...look(document.body.dataset.view), i: step.i, prev: step.prev }, undefined);
    const y = was ? was.y : step.y || 0;
    if (y) requestAnimationFrame(() => window.scrollTo(0, y));
  }

  function moved(e) {
    const to = e.state && e.state.wwc ? e.state : null;
    if (!to || !at) return; // a new link: openSharedLink picks it up
    const from = at;
    if (!quiet) left.set(from.i, { snap: snapshot(from.view), y: window.scrollY });
    at = to;
    if (busy()) return stop();
    if (from.view === 'edit' && keep()) return;
    const box = [...document.querySelectorAll('dialog[open]')].pop();
    if (box) box.close();
    if (to.key !== from.key) return put(to);
    onStep(at);
    if (!box) history.go(to.i < from.i ? -1 : 1); // the same screen again: keep going
  }

  /** Once the first screen is up. A refresh carries on from the same step. */
  function start(view) {
    if (!on) return;
    history.scrollRestoration = 'manual';
    const was = history.state && history.state.wwc ? history.state : null;
    window.addEventListener('popstate', moved);
    for (const e of ['pointerup', 'touchend', 'click', 'keydown']) window.addEventListener(e, touch, { capture: true, passive: true });
    window.addEventListener('pagehide', () => at && history.state && history.replaceState({ ...at, y: Math.round(window.scrollY), wwc: true }, ''));
    // Every box that opens gets a step too, so Back closes it.
    const open = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function showModal() {
      open.call(this);
      if (!at || quiet) return;
      steps[at.i] = at;
      write('pushState', { ...at, i: at.i + 1 }, undefined);
    };
    if (!was) {
      write('replaceState', { ...look(view), i: 0, prev: '' }, undefined);
      needsHome = view !== home;
      return;
    }
    at = was;
    needsHome = was.i === 0 && (view !== home || was.view !== home); // refreshed before they'd tapped anything
    if (view === home && was.view !== home && !PASSING.has(was.view)) return put(was);
    write('replaceState', { ...look(view), i: was.i, prev: was.prev }, undefined);
    if (was.y) requestAnimationFrame(() => window.scrollTo(0, was.y));
  }

  return {
    start,
    show,
    leaving,
    /** More about the step on screen (the tab that's open). */
    note(more) {
      if (on && at && !quiet) write('replaceState', { ...at, ...more }, undefined);
    },
    /** The app's own Back buttons do what the phone's does. `otherwise` is for where there's no history (inside Claude). */
    back(otherwise) {
      if (!on || !at) return otherwise();
      giveHome();
      if (at.i > 0) history.back();
      else otherwise();
    },
  };
}

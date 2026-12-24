/** When the opening animation plays (see due() below). */
import { playBoardOpening, playLoginOpening, playLoginShipOpening, reducedMotion } from './opening';

/** Which opening the sign-in screen shows: 'ship' (storm, then the ship; Eldar's mockup ask) or 'emblem' (the design's original). */
export const LOGIN_OPENING: 'ship' | 'emblem' = 'ship';
export const playSignInOpening = (kind: 'ship' | 'emblem' = LOGIN_OPENING) =>
  kind === 'ship' ? playLoginShipOpening() : playLoginOpening();

/**
 * Eldar's rule: the opening plays each time the app is opened fresh (it was closed),
 * not when coming back to an app that stayed open in the background.
 * Opening the app from a phone notification (straight to a task) skips it.
 */
let played = false;
const openedOnCard = typeof location !== 'undefined' && /\/c\//.test(location.hash);

function due() {
  if (played || openedOnCard || reducedMotion() || document.hidden) return false;
  try {
    if (localStorage.getItem('hanit-no-opening') === '1') return false; // automatic tests only
  } catch {
    /* private mode */
  }
  return true;
}
function mark() {
  played = true;
}

/** Take away the dark cover put up by index.html (once the opening shows, or when none will). */
export function dropCover() {
  const c = document.getElementById('opening-cover');
  if (!c) return;
  // let the opening paint its first frame underneath, then fade the cover out
  requestAnimationFrame(() =>
    requestAnimationFrame(() => {
      c.style.opacity = '0';
      setTimeout(() => c.remove(), 260);
    }),
  );
}

/** Storm, then the ship sails into the board banner. */
export function maybePlayBoardOpening() {
  if (!due() || document.querySelector('dialog[open],.dragging,.sliding')) {
    // nothing to play (or something is being edited or dragged): just show the app
    dropCover();
    return false;
  }
  mark();
  playBoardOpening();
  dropCover();
  return true;
}

/** The emblem rising on the sign-in screen (counts as this launch's opening). */
export function maybePlayLoginOpening() {
  if (!due()) {
    dropCover();
    return false;
  }
  mark();
  playSignInOpening();
  dropCover();
  return true;
}

/** Preview only: act like a signed-in person opening the app for the first time today. */
export function demoRegularEntry() {
  played = false;
  try {
    localStorage.removeItem('hanit-welcome-day');
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('hanit-demo-entry'));
}

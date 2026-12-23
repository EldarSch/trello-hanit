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

/** Storm, then the ship sails into the board banner. */
export function maybePlayBoardOpening() {
  if (!due()) return false;
  // wait until nothing is being edited or dragged
  if (document.querySelector('dialog[open],.dragging,.sliding')) return false;
  mark();
  playBoardOpening();
  return true;
}

/** The emblem rising on the sign-in screen (counts as this launch's opening). */
export function maybePlayLoginOpening() {
  if (!due()) return false;
  mark();
  playSignInOpening();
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

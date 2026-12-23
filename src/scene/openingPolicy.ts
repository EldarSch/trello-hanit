/**
 * When the opening animation plays. Eldar's choice: once a day, on the first entry of the day
 * (the design replayed it every hour). Change ONCE_PER here to adjust.
 */
import { playBoardOpening, playLoginOpening, playLoginShipOpening, reducedMotion } from './opening';

/** Which opening the sign-in screen shows: 'ship' (storm, then the ship; Eldar's mockup ask) or 'emblem' (the design's original). */
export const LOGIN_OPENING: 'ship' | 'emblem' = 'ship';
export const playSignInOpening = (kind: 'ship' | 'emblem' = LOGIN_OPENING) =>
  kind === 'ship' ? playLoginShipOpening() : playLoginOpening();

/** How often the opening may play, in hours (24 = once a day). */
export const ONCE_PER_HOURS = 24;

const KEY = 'hanit-opening-last';
const today = () => new Date().toDateString();

function due() {
  if (reducedMotion() || document.hidden) return false;
  try {
    const last = localStorage.getItem(KEY);
    if (!last) return true;
    if (ONCE_PER_HOURS >= 24) return !last.startsWith(today() + '|');
    return Date.now() - Number(last.split('|')[1]) >= ONCE_PER_HOURS * 3600e3;
  } catch {
    return false;
  }
}
function mark() {
  try {
    localStorage.setItem(KEY, today() + '|' + Date.now());
  } catch {
    /* private mode */
  }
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

/** The emblem rising on the sign-in screen (counts as today's opening). */
export function maybePlayLoginOpening() {
  if (!due()) return false;
  mark();
  playSignInOpening();
  return true;
}

/** Preview only: act like a signed-in person opening the app for the first time today. */
export function demoRegularEntry() {
  try {
    localStorage.removeItem(KEY);
    localStorage.removeItem('hanit-welcome-day');
  } catch {
    /* ignore */
  }
  window.dispatchEvent(new Event('hanit-demo-entry'));
}

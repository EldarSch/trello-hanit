/** A tiny bus so any part of the board can show the bottom "Undo" bar. */
export interface UndoOffer {
  text: string;
  run: () => void;
}
const EVT = 'hanit:undo';
export const offerUndo = (text: string, run: () => void) =>
  window.dispatchEvent(new CustomEvent<UndoOffer>(EVT, { detail: { text, run } }));
export const onUndoOffer = (fn: (o: UndoOffer) => void) => {
  const h = (e: Event) => fn((e as CustomEvent<UndoOffer>).detail);
  window.addEventListener(EVT, h);
  return () => window.removeEventListener(EVT, h);
};

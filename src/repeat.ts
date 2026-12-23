/**
 * Recurring tasks (from the "Hanit-19" design): a card can repeat every day, week or month.
 * When its next date comes, a fresh copy is made (same people, labels and description, the
 * checklist unticked) and the copy carries the repeat on. Archiving the newest copy stops it.
 * There is no server code (free Firebase plan), so whichever teammate's app is open first
 * makes the copy; a transaction plus a fixed id for each copy makes sure it happens once.
 */
import type { Card, CardRepeat } from './types';
import type { Lang } from './i18n';

export type RepeatRate = CardRepeat['rate'];

const pad = (n: number) => String(n).padStart(2, '0');
export const dayKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const localDay = (s: string) => new Date(s + 'T12:00:00');
export const today = () => dayKey(new Date());

function stepDay(s: string, delta: number) {
  const d = localDay(s);
  d.setDate(d.getDate() + delta);
  return dayKey(d);
}
function stepMonth(s: string, delta: number, anchor?: number) {
  const d = localDay(s);
  const preferred = anchor || d.getDate();
  d.setDate(1);
  d.setMonth(d.getMonth() + delta + 1);
  d.setDate(0);
  d.setDate(Math.min(preferred, d.getDate()));
  return dayKey(d);
}
export const advance = (s: string, rule: CardRepeat) => (rule.rate === 'monthly' ? stepMonth(s, 1, rule.anchor) : stepDay(s, rule.rate === 'daily' ? 1 : 7));

/** A new repeat rule for a card due at `due` (ms). `next` is the date of the next copy. */
export function makeRule(due: number, rate: RepeatRate): CardRepeat {
  const date = dayKey(new Date(due));
  const now = today();
  const rule: CardRepeat = { rate, anchor: localDay(date).getDate(), next: '' };
  const start = date < now ? now : date;
  if (rate === 'monthly') {
    rule.next = stepMonth(start, 0, rule.anchor);
    if (rule.next <= start) rule.next = stepMonth(start, 1, rule.anchor);
  } else if (rate === 'weekly') {
    rule.next = stepDay(start, (localDay(date).getDay() - localDay(start).getDay() + 7) % 7 || 7);
  } else rule.next = stepDay(start, 1);
  return rule;
}

/** The due time for a copy: the next date, at the original card's time of day. */
export function dueOn(day: string, original: number | null) {
  const d = localDay(day);
  const t = original ? new Date(original) : null;
  d.setHours(t ? t.getHours() : 12, t ? t.getMinutes() : 0, 0, 0);
  return d.getTime();
}

/** The fields of the copy made for `day` (the id is fixed so two phones can't both make it). */
export function copyFor(card: Card, day: string, rule: CardRepeat) {
  return {
    id: `${card.id.split('~')[0]}~${day}`,
    data: {
      listId: card.listId,
      title: card.title,
      description: card.description ?? '',
      pos: card.pos - 0.001,
      labelIds: [...(card.labelIds ?? [])],
      memberIds: [...(card.memberIds ?? [])],
      dueDate: dueOn(day, card.dueDate),
      dueComplete: false,
      checklists: (card.checklists ?? []).map((c) => ({ ...c, items: c.items.map((i) => ({ ...i, done: false })) })),
      attachments: [],
      commentCount: 0,
      coverColor: card.coverColor ?? null,
      departmentId: card.departmentId ?? null,
      archived: false,
      completed: false,
      repeat: { ...rule, next: advance(day, rule) },
      createdBy: card.createdBy ?? '',
    },
  };
}

/** Cards whose next copy is due today or earlier. */
export const dueRepeats = <T extends Card>(cards: T[]): T[] => {
  const now = today();
  return cards.filter((c) => c.repeat?.next && c.repeat.next <= now && !c.archived);
};

export function repeatNote(next: string, lang: Lang, t: { nextRepeat: string }) {
  const when = localDay(next).toLocaleDateString(lang === 'he' ? 'he-IL' : 'en-GB', { day: 'numeric', month: 'long' });
  return t.nextRepeat.replace('{date}', when);
}

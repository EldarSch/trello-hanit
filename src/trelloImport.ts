/**
 * Reads a Trello board export (Board menu → Print, export and share → Export as JSON)
 * and turns it into this app's shapes. Used by the real app (Firestore) and the demo.
 */
import type { Checklist, Label } from './types';

const TRELLO_COLORS: Record<string, string> = {
  green: '#1f845a', green_light: '#4bce97', green_dark: '#164b35',
  yellow: '#e2b203', yellow_light: '#f5cd47', yellow_dark: '#946f00',
  orange: '#f97316', orange_light: '#fea362', orange_dark: '#c25100',
  red: '#e5484d', red_light: '#f87168', red_dark: '#ae2e24',
  purple: '#8e4ec6', purple_light: '#9f8fef', purple_dark: '#5e4db2',
  blue: '#1f6feb', blue_light: '#579dff', blue_dark: '#0c66e4',
  sky: '#06b6d4', sky_light: '#6cc3e0', sky_dark: '#227d9b',
  lime: '#65a30d', lime_light: '#94c748', lime_dark: '#4c6b1f',
  pink: '#db2777', pink_light: '#e774bb', pink_dark: '#943d73',
  black: '#626f86', black_light: '#8590a2', black_dark: '#44546f',
};
export const trelloColor = (c?: string | null) => (c ? TRELLO_COLORS[c] ?? '#64748b' : '#64748b');

/* Minimal Trello export types (only the fields we read) */
interface TList { id: string; name: string; pos: number; closed?: boolean }
interface TCard {
  id: string; idList: string; name: string; desc?: string; pos: number; due?: string | null; dueComplete?: boolean;
  idLabels?: string[]; idMembers?: string[]; idChecklists?: string[]; closed?: boolean; cover?: { color?: string | null };
}
interface TChecklist { id: string; idCard: string; name: string; pos: number; checkItems: { name: string; state: string; pos: number }[] }
interface TMember { id: string; fullName: string; username: string }
interface TAction { type: string; date: string; data: { text?: string; card?: { id: string } }; memberCreator?: { fullName?: string } }
export interface TrelloExport {
  name: string; prefs?: { backgroundColor?: string }; labels: { id: string; name: string; color?: string | null }[];
  lists: TList[]; cards: TCard[]; checklists?: TChecklist[]; members?: TMember[]; actions?: TAction[];
}

export interface ImportedCard {
  trelloId: string; listId: string; title: string; description: string; pos: number; labelIds: string[];
  trelloMemberIds: string[]; dueDate: number | null; dueComplete: boolean; checklists: Checklist[]; coverColor: string | null;
}
export interface ImportedBoard {
  title: string; color: string; labels: Label[];
  lists: { id: string; title: string; pos: number }[];
  cards: ImportedCard[];
  members: TMember[];
  comments: { cardTrelloId: string; text: string; authorName: string; createdAt: number }[];
}

export function isTrelloExport(x: unknown): x is TrelloExport {
  const o = x as TrelloExport;
  return !!o && typeof o.name === 'string' && Array.isArray(o.lists) && Array.isArray(o.cards) && Array.isArray(o.labels);
}

export function parseTrello(t: TrelloExport): ImportedBoard {
  const lists = t.lists.filter((l) => !l.closed).sort((a, b) => a.pos - b.pos);
  const listIds = new Set(lists.map((l) => l.id));
  const checklists = Object.fromEntries((t.checklists ?? []).map((c) => [c.id, c]));
  const cards = t.cards
    .filter((c) => !c.closed && listIds.has(c.idList))
    .sort((a, b) => a.pos - b.pos)
    .map<ImportedCard>((c, i) => ({
      trelloId: c.id,
      listId: c.idList,
      title: c.name,
      description: (c.desc ?? '').trim(),
      pos: (i + 1) * 1024,
      labelIds: c.idLabels ?? [],
      trelloMemberIds: c.idMembers ?? [],
      dueDate: c.due ? Date.parse(c.due) : null,
      dueComplete: !!c.dueComplete,
      coverColor: c.cover?.color ? trelloColor(c.cover.color) : null,
      checklists: (c.idChecklists ?? [])
        .map((id) => checklists[id])
        .filter(Boolean)
        .sort((a, b) => a.pos - b.pos)
        .map((cl) => ({
          id: cl.id,
          title: cl.name === 'Checklist' ? 'צ׳קליסט' : cl.name,
          items: [...cl.checkItems]
            .sort((a, b) => a.pos - b.pos)
            .map((it, j) => ({ id: `${cl.id}-${j}`, text: it.name, done: it.state === 'complete' })),
        })),
    }));
  const cardIds = new Set(cards.map((c) => c.trelloId));
  return {
    title: t.name,
    color: t.prefs?.backgroundColor || '#0079bf',
    labels: t.labels.map((l) => ({ id: l.id, name: l.name, color: trelloColor(l.color) })),
    lists: lists.map((l, i) => ({ id: l.id, title: l.name, pos: (i + 1) * 65536 })),
    cards,
    members: t.members ?? [],
    comments: (t.actions ?? [])
      .filter((a) => a.type === 'commentCard' && a.data.card && cardIds.has(a.data.card.id) && a.data.text)
      .map((a) => ({
        cardTrelloId: a.data.card!.id,
        text: a.data.text!,
        authorName: a.memberCreator?.fullName || 'Trello',
        createdAt: Date.parse(a.date),
      })),
  };
}

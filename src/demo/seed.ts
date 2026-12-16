import type { DB } from './store';

const day = 24 * 3600 * 1000;
const now = Date.now();
// Timestamps are stored as {ms} so they survive JSON; store.revive() rebuilds them.
const at = (ms: number) => ({ ms }) as never;

export const ME = 'me';

export function seed(): DB {
  const users = {
    me: { uid: 'me', displayName: 'אלדר', email: 'eldar@example.com', photoURL: null },
    hanit: { uid: 'hanit', displayName: 'חנית', email: 'hanit@example.com', photoURL: null },
    noa: { uid: 'noa', displayName: 'נועה לוי', email: 'noa@example.com', photoURL: null },
    yossi: { uid: 'yossi', displayName: 'יוסי כהן', email: 'yossi@example.com', photoURL: null },
    dana: { uid: 'dana', displayName: 'דנה מזרחי', email: 'dana@example.com', photoURL: null },
    avi: { uid: 'avi', displayName: 'אבי פרץ', email: 'avi@example.com', photoURL: null },
  };
  const labels = [
    { id: 'l1', name: 'דחוף', color: '#e5484d' },
    { id: 'l2', name: 'עיצוב', color: '#8e4ec6' },
    { id: 'l3', name: 'פיתוח', color: '#1f6feb' },
    { id: 'l4', name: 'שיווק', color: '#f97316' },
    { id: 'l5', name: 'לקוח', color: '#22a06b' },
    { id: 'l6', name: '', color: '#e2b203' },
  ];
  const boards = {
    b1: { id: 'b1', title: 'השקת אחי חנית', color: '#1f6feb', ownerId: 'me', memberIds: ['me', 'hanit', 'noa', 'yossi', 'dana', 'avi'], labels, createdAt: at(now - 2 * day) },
    b2: { id: 'b2', title: 'שיווק ורשתות', color: '#db2777', ownerId: 'hanit', memberIds: ['hanit', 'me', 'noa'], labels, createdAt: at(now - 5 * day) },
    b3: { id: 'b3', title: 'משימות אישיות', color: '#0f9d58', ownerId: 'me', memberIds: ['me'], labels, createdAt: at(now - 1 * day) },
  };
  const L = (id: string, boardId: string, title: string, pos: number) => ({ id, boardId, title, pos, archived: false });
  const lists = Object.fromEntries(
    [
      L('t1', 'b1', 'לעשות', 1),
      L('t2', 'b1', 'בתהליך', 2),
      L('t3', 'b1', 'בבדיקה', 3),
      L('t4', 'b1', 'בוצע', 4),
      L('m1', 'b2', 'רעיונות', 1),
      L('m2', 'b2', 'בהכנה', 2),
      L('m3', 'b2', 'פורסם', 3),
      L('p1', 'b3', 'השבוע', 1),
      L('p2', 'b3', 'אחר כך', 2),
    ].map((l) => [l.id, l]),
  );
  let n = 0;
  const C = (boardId: string, listId: string, title: string, extra: Record<string, unknown> = {}) => {
    n++;
    return {
      id: 'c' + n, boardId, listId, title, description: '', pos: n, labelIds: [], memberIds: [], dueDate: null,
      dueComplete: false, checklists: [], attachments: [], commentCount: 0, coverColor: null, archived: false,
      createdBy: 'me', createdAt: at(now - day), ...extra,
    };
  };
  const cardList = [
    C('b1', 't1', 'לבחור פלטת צבעים ללוגו', { labelIds: ['l2'], memberIds: ['hanit'], dueDate: now + 3 * day }),
    C('b1', 't1', 'לכתוב טקסטים לעמוד הבית', { labelIds: ['l4'], memberIds: ['noa'], description: 'כותרת, תת כותרת ו־3 יתרונות.\nלשלוח לחנית לאישור.' }),
    C('b1', 't1', 'להזמין צילומי מוצר', { labelIds: ['l5', 'l1'], dueDate: now - day, memberIds: ['dana'] }),
    C('b1', 't2', 'להקים את פרויקט Firebase', {
      labelIds: ['l3'], memberIds: ['me'], dueDate: now + 6 * 3600e3, coverColor: '#1f6feb',
      checklists: [{ id: 'k1', title: 'צ׳קליסט', items: [
        { id: 'i1', text: 'ליצור פרויקט', done: true },
        { id: 'i2', text: 'להפעיל התחברות עם Google', done: true },
        { id: 'i3', text: 'ליצור Firestore ו־Storage', done: false },
        { id: 'i4', text: 'להעלות לאוויר', done: false },
      ] }],
      commentCount: 2,
    }),
    C('b1', 't2', 'מסך כניסה בטלפון', { labelIds: ['l2', 'l3'], memberIds: ['yossi', 'hanit'] }),
    C('b1', 't3', 'בדיקת גרירה בטלפונים', { labelIds: ['l3'], memberIds: ['avi'], dueDate: now + day,
      checklists: [{ id: 'k2', title: 'מכשירים', items: [
        { id: 'i5', text: 'אייפון', done: true }, { id: 'i6', text: 'אנדרואיד', done: false } ] }] }),
    C('b1', 't4', 'לפתוח ריפו בגיטהאב', { labelIds: ['l3'], memberIds: ['me'], dueDate: now - 2 * day, dueComplete: true }),
    C('b1', 't4', 'לאסוף דרישות מהצוות', { memberIds: ['hanit', 'noa'], dueComplete: true }),
    C('b2', 'm1', 'סדרת סרטונים קצרים לאינסטגרם', { labelIds: ['l4'] }),
    C('b2', 'm1', 'שיתוף פעולה עם משפיענים', { labelIds: ['l4', 'l5'], memberIds: ['noa'] }),
    C('b2', 'm2', 'פוסט השקה', { labelIds: ['l1', 'l4'], memberIds: ['hanit'], dueDate: now + 2 * day }),
    C('b2', 'm3', 'עדכון ביו בכל הרשתות', { memberIds: ['me'] }),
    C('b3', 'p1', 'לשלוח לחנית את הקישור לאפליקציה', { labelIds: ['l1'], dueDate: now + 4 * 3600e3 }),
    C('b3', 'p2', 'לחשוב על שם לגרסה הבאה'),
  ];
  const cards = Object.fromEntries(cardList.map((c) => [c.id, c]));
  const comments = {
    cm1: { id: 'cm1', cardId: 'c4', text: 'יצרתי את הפרויקט, נשאר רק Storage', authorId: 'me', authorName: 'אלדר', authorPhoto: null, createdAt: at(now - 3 * 3600e3) },
    cm2: { id: 'cm2', cardId: 'c4', text: 'מעולה! תעדכן כשזה באוויר 🙌', authorId: 'hanit', authorName: 'חנית', authorPhoto: null, createdAt: at(now - 2 * 3600e3) },
  };
  return { users, boards, lists, cards, comments } as unknown as DB;
}

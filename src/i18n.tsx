import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

export type Lang = 'he' | 'en';

const he = {
  signInGoogle: 'התחברות עם Google',
  signOut: 'התנתקות',
  myBoards: 'הלוחות שלי',
  newBoard: 'לוח חדש',
  boardTitle: 'שם הלוח',
  create: 'יצירה',
  cancel: 'ביטול',
  save: 'שמירה',
  delete: 'מחיקה',
  addList: 'הוספת רשימה',
  listTitle: 'שם הרשימה',
  addCard: 'הוספת כרטיס',
  cardTitle: 'כותרת הכרטיס',
  description: 'תיאור',
  descriptionPlaceholder: 'הוסיפו תיאור מפורט יותר…',
  labels: 'תגיות',
  members: 'חברים',
  dueDate: 'תאריך יעד',
  checklist: 'צ׳קליסט',
  newChecklist: 'צ׳קליסט חדש',
  addItem: 'הוספת פריט',
  attachments: 'קבצים מצורפים',
  attach: 'צירוף קובץ',
  uploading: 'מעלה…',
  comments: 'תגובות',
  writeComment: 'כתבו תגובה…',
  send: 'שליחה',
  archive: 'העברה לארכיון',
  deleteCard: 'מחיקת כרטיס',
  confirmDeleteCard: 'למחוק את הכרטיס לצמיתות?',
  confirmDeleteList: 'למחוק את הרשימה וכל הכרטיסים שבה?',
  confirmDeleteBoard: 'למחוק את הלוח וכל התוכן שלו? אי אפשר לבטל.',
  deleteList: 'מחיקת רשימה',
  deleteBoard: 'מחיקת לוח',
  boardSettings: 'הגדרות לוח',
  boardMembers: 'חברי הלוח',
  addMember: 'הוספת חבר',
  noOtherUsers: 'עוד אין משתמשים נוספים. כל מי שיתחבר לאפליקציה פעם אחת יופיע כאן.',
  remove: 'הסרה',
  owner: 'בעלים',
  newLabel: 'תגית חדשה',
  labelName: 'שם התגית',
  noBoards: 'עוד אין לוחות. צרו את הראשון!',
  loading: 'טוען…',
  back: 'חזרה',
  done: 'בוצע',
  overdue: 'באיחור',
  dueSoon: 'בקרוב',
  clear: 'ניקוי',
  color: 'צבע',
  cover: 'צבע כיסוי',
  none: 'ללא',
  filterMine: 'רק שלי',
  search: 'חיפוש כרטיסים…',
  notConfigured: 'האפליקציה עוד לא מחוברת ל-Firebase. מלאו את הקובץ .env.local לפי ההוראות ב-README.',
  notAllowed: 'אין לחשבון הזה הרשאה. בקשו ממנהל הצוות להוסיף אתכם.',
  open: 'פתיחה',
  added: 'נוסף',
  justNow: 'עכשיו',
  language: 'English',
  sharedWithMe: 'לוחות משותפים',
  inList: 'ברשימה',
  moveTo: 'העברה לרשימה',
  editTitle: 'עריכת כותרת',
  notFound: 'הלוח לא נמצא, או שאין לך גישה אליו.',
  importTrello: 'ייבוא לוח מטרלו',
  importStep1: 'בטרלו, פתחו את הלוח ולחצו על ⋯ (תפריט הלוח) למעלה.',
  importStep2: 'בחרו "הדפסה, ייצוא ושיתוף" ואז "ייצוא כ־JSON". יישמר קובץ.',
  importStep3: 'בחרו כאן את הקובץ. הרשימות, הכרטיסים, התגיות, הצ׳קליסטים והתגובות יועתקו ללוח חדש.',
  importBadFile: 'זה לא נראה כמו קובץ ייצוא של טרלו (JSON).',
  importLists: 'רשימות',
  importCards: 'כרטיסים',
  importNow: 'ייבוא',
};

const en: typeof he = {
  signInGoogle: 'Sign in with Google',
  signOut: 'Sign out',
  myBoards: 'My boards',
  newBoard: 'New board',
  boardTitle: 'Board title',
  create: 'Create',
  cancel: 'Cancel',
  save: 'Save',
  delete: 'Delete',
  addList: 'Add a list',
  listTitle: 'List title',
  addCard: 'Add a card',
  cardTitle: 'Card title',
  description: 'Description',
  descriptionPlaceholder: 'Add a more detailed description…',
  labels: 'Labels',
  members: 'Members',
  dueDate: 'Due date',
  checklist: 'Checklist',
  newChecklist: 'New checklist',
  addItem: 'Add an item',
  attachments: 'Attachments',
  attach: 'Attach file',
  uploading: 'Uploading…',
  comments: 'Comments',
  writeComment: 'Write a comment…',
  send: 'Send',
  archive: 'Archive',
  deleteCard: 'Delete card',
  confirmDeleteCard: 'Delete this card permanently?',
  confirmDeleteList: 'Delete this list and all its cards?',
  confirmDeleteBoard: 'Delete this board and everything in it? This cannot be undone.',
  deleteList: 'Delete list',
  deleteBoard: 'Delete board',
  boardSettings: 'Board settings',
  boardMembers: 'Board members',
  addMember: 'Add member',
  noOtherUsers: 'No other users yet. Anyone who signs in once will show up here.',
  remove: 'Remove',
  owner: 'Owner',
  newLabel: 'New label',
  labelName: 'Label name',
  noBoards: 'No boards yet. Create the first one!',
  loading: 'Loading…',
  back: 'Back',
  done: 'Done',
  overdue: 'Overdue',
  dueSoon: 'Due soon',
  clear: 'Clear',
  color: 'Color',
  cover: 'Cover color',
  none: 'None',
  filterMine: 'Only mine',
  search: 'Search cards…',
  notConfigured: 'The app is not connected to Firebase yet. Fill in .env.local as described in the README.',
  notAllowed: 'This account is not allowed. Ask your team admin to add you.',
  open: 'Open',
  added: 'Added',
  justNow: 'just now',
  language: 'עברית',
  sharedWithMe: 'Shared boards',
  inList: 'in list',
  moveTo: 'Move to list',
  editTitle: 'Edit title',
  notFound: "Board not found, or you don't have access.",
  importTrello: 'Import a board from Trello',
  importStep1: 'In Trello, open the board and click ⋯ (board menu) at the top.',
  importStep2: 'Choose "Print, export and share", then "Export as JSON". A file is saved.',
  importStep3: 'Pick that file here. Lists, cards, labels, checklists and comments are copied into a new board.',
  importBadFile: "This doesn't look like a Trello export (JSON) file.",
  importLists: 'lists',
  importCards: 'cards',
  importNow: 'Import',
};

export type Strings = typeof he;
const dict: Record<Lang, Strings> = { he, en };

interface I18nCtx {
  lang: Lang;
  t: Strings;
  toggle: () => void;
}

const Ctx = createContext<I18nCtx>({ lang: 'he', t: he, toggle: () => {} });

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLang] = useState<Lang>(() => (localStorage.getItem('lang') as Lang) || 'he');
  useEffect(() => {
    localStorage.setItem('lang', lang);
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
  }, [lang]);
  return (
    <Ctx.Provider value={{ lang, t: dict[lang], toggle: () => setLang((l) => (l === 'he' ? 'en' : 'he')) }}>
      {children}
    </Ctx.Provider>
  );
}

export const useI18n = () => useContext(Ctx);

export function formatDate(ms: number, lang: Lang, withTime = false) {
  return new Intl.DateTimeFormat(lang === 'he' ? 'he-IL' : 'en-GB', {
    day: 'numeric',
    month: 'short',
    ...(withTime ? { hour: '2-digit', minute: '2-digit' } : {}),
  }).format(new Date(ms));
}

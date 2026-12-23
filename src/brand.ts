/**
 * Branding in one place. When the "אחי חנית" design arrives, change the
 * values here, the colors in styles.css (the :root block at the top),
 * and replace public/logo.svg + public/icon-*.png.
 */
import logo from './assets/v19/hanit-emblem.webp';
import sea from './assets/v19/sea.webp';

export const brand = {
  appName: { he: 'חנית', en: 'Hanit' },
  /** Big header title and slogan */
  title: { he: 'חנית', en: 'HANIT' },
  /** Small line above the board name and on the sign-in screen */
  squadron: { he: 'שייטת 3', en: 'Flotilla 3' },
  /** Name on the sign-in screen and the board banner */
  ship: { he: 'אח״י חנית', en: 'INS Hanit' },
  tagline: { he: 'כל המשימות של הצוות במקום אחד', en: "All of the team's work in one place" },
  logo,
  /** Bottom background picture (ship at sunset) */
  background: sea,
  /** Turn parts of the app on or off. Departments are hidden for now (Eldar will set them up later). */
  features: { departments: false },
  /** Words that mark a list as "done" (green header, check marks on its cards) */
  doneListWords: ['הושלם', 'בוצע', 'סיום', 'done', 'complete'],
  /** Background colors offered when creating a board */
  boardColors: ['#0b1a33', '#1f6feb', '#0f9d58', '#d97706', '#c2410c', '#7c3aed', '#db2777', '#0891b2', '#475569'],
  /** Colors offered for labels */
  labelColors: ['#22a06b', '#e2b203', '#f97316', '#e5484d', '#8e4ec6', '#1f6feb', '#06b6d4', '#64748b'],
};

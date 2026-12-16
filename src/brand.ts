/**
 * Branding in one place. When the "אחי חנית" design arrives, change the
 * values here, the colors in styles.css (the :root block at the top),
 * and replace public/logo.svg + public/icon-*.png.
 */
import logo from './assets/logo.svg';

export const brand = {
  appName: { he: 'אחי חנית', en: 'Achi Hanit' },
  tagline: { he: 'כל המשימות של הצוות במקום אחד', en: "All of the team's work in one place" },
  logo,
  /** Background colors offered when creating a board */
  boardColors: ['#1f6feb', '#0f9d58', '#d97706', '#c2410c', '#7c3aed', '#db2777', '#0891b2', '#475569'],
  /** Colors offered for labels */
  labelColors: ['#22a06b', '#e2b203', '#f97316', '#e5484d', '#8e4ec6', '#1f6feb', '#06b6d4', '#64748b'],
};

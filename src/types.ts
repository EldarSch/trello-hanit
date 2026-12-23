import type { Timestamp } from 'firebase/firestore';

export interface AppUser {
  uid: string;
  displayName: string;
  email: string;
  photoURL?: string | null;
  /** A name brought over from Trello that nobody has claimed yet */
  placeholder?: boolean;
  /** Set on a placeholder once a real person picked that name */
  claimedBy?: string | null;
  /** The person picked their name on first sign-in */
  nameChosen?: boolean;
  departmentId?: string | null;
}

export interface Department {
  id: string;
  name: string;
  color: string;
}

/** Firestore doc config/team: who are the admins, and the departments. */
export interface TeamConfig {
  admins: string[];
  departments: Department[];
  /** true while the doc does not exist yet */
  missing?: boolean;
}

export interface Label {
  id: string;
  name: string;
  color: string;
}

export interface Board {
  id: string;
  title: string;
  color: string;
  ownerId: string;
  memberIds: string[];
  labels: Label[];
  createdAt?: Timestamp;
}

export interface List {
  id: string;
  title: string;
  pos: number;
  archived?: boolean;
}

export interface ChecklistItem {
  id: string;
  text: string;
  done: boolean;
}

export interface Checklist {
  id: string;
  title: string;
  items: ChecklistItem[];
}

export interface Attachment {
  id: string;
  name: string;
  url: string;
  path: string;
  contentType: string;
  size: number;
  uploadedBy: string;
  uploadedAt: number;
}

/** Repeats the card every day/week/month; `next` = date (YYYY-MM-DD) of the next copy. */
export interface CardRepeat {
  rate: 'daily' | 'weekly' | 'monthly';
  /** day of the month for monthly repeats */
  anchor: number;
  next: string;
}

export interface Card {
  id: string;
  listId: string;
  title: string;
  description: string;
  pos: number;
  labelIds: string[];
  memberIds: string[];
  dueDate: number | null; // ms since epoch
  dueComplete: boolean;
  checklists: Checklist[];
  attachments: Attachment[];
  commentCount: number;
  coverColor?: string | null;
  departmentId?: string | null;
  archived?: boolean;
  archivedAt?: number;
  /** Marked as done with the round check button */
  completed?: boolean;
  completedAt?: number;
  repeat?: CardRepeat | null;
  createdBy: string;
  createdAt?: Timestamp;
}

export interface Comment {
  id: string;
  text: string;
  authorId: string;
  authorName: string;
  authorPhoto?: string | null;
  createdAt?: Timestamp;
}

export interface AppNotification {
  id: string;
  /** 'reminder' = one of my tasks is late or due within a day (made by the app itself) */
  type: 'assigned' | 'comment' | 'reminder';
  boardId: string;
  cardId: string;
  cardTitle: string;
  boardTitle: string;
  dueDate?: number;
  fromName: string;
  text?: string;
  createdAt: number; // ms
  read: boolean;
}

/** A card together with the board it lives on (for cross-board views). */
export type BoardCard = Card & { boardId: string };

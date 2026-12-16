import type { AppUser, Department, TeamConfig } from './types';

export const DEFAULT_DEPARTMENTS: Department[] = [
  { id: 'electronics', name: 'אלקטרוניקה', color: '#1f6feb' },
  { id: 'machine', name: 'מכונה', color: '#f97316' },
  { id: 'weapons', name: 'נשק', color: '#e5484d' },
  { id: 'ganak', name: 'גנ"ק', color: '#22a06b' },
];

export const emptyTeam = (): TeamConfig => ({ admins: [], departments: DEFAULT_DEPARTMENTS, missing: true });

/** Cards may still point at a Trello name someone has claimed: show the person instead. */
export function resolveUsers(map: Record<string, AppUser>) {
  const out: Record<string, AppUser> = { ...map };
  for (const [id, u] of Object.entries(map)) if (u.claimedBy && map[u.claimedBy]) out[id] = map[u.claimedBy];
  return out;
}

/** Everybody you can assign a task to: real people + unclaimed Trello names. */
export const teamList = (map: Record<string, AppUser>) =>
  Object.entries(map)
    .filter(([id, u]) => u.uid === id && !u.claimedBy)
    .map(([, u]) => u)
    .sort((a, b) => a.displayName.localeCompare(b.displayName, 'he'));

export const unclaimedNames = (map: Record<string, AppUser>) => teamList(map).filter((u) => u.placeholder);

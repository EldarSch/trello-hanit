import type { AppUser } from '../types';

/** The design's person colors (soft pastels that read well on the dark navy). */
export const PERSON_COLORS = ['#64dddf', '#b9acff', '#ffbf8a', '#f99fbe', '#76d9b8', '#96c0ff', '#ffe395', '#d1abf3', '#9fe3a3', '#ffa99a'];

const hash = (s: string) => {
  let h = 0;
  for (const ch of s) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return h;
};

export const personColor = (key: string) => PERSON_COLORS[hash(key || '?') % PERSON_COLORS.length];

export const initials = (name: string) =>
  name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => Array.from(w)[0] ?? '')
    .join('')
    .toUpperCase() || '?';

/** A round colored badge with the person's initials. */
export default function Avatar({ user, size = 28, uid }: { user?: Partial<AppUser> | null; size?: number; uid?: string }) {
  const name = user?.displayName || user?.email || '?';
  const key = uid || user?.uid || name;
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: Math.round(size * 0.42), ['--tone' as string]: personColor(key) }} title={name}>
      {initials(name)}
    </span>
  );
}

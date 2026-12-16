import type { AppUser } from '../types';

export default function Avatar({ user, size = 28 }: { user?: Partial<AppUser> | null; size?: number }) {
  const name = user?.displayName || user?.email || '?';
  const initials = name
    .split(/\s+/)
    .map((p) => p[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
  return (
    <span className="avatar" style={{ width: size, height: size, fontSize: size * 0.4 }} title={name}>
      {user?.photoURL ? <img src={user.photoURL} alt={name} referrerPolicy="no-referrer" /> : initials}
    </span>
  );
}

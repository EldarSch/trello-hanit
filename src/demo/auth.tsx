/** Demo build replacement for src/auth.tsx: "Sign in with Google" logs in as a sample user. */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { commit, db } from './store';
import { ME } from './seed';

interface DemoUser {
  uid: string;
  displayName: string | null;
  email: string | null;
  photoURL: string | null;
}

interface AuthCtx {
  user: DemoUser | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ user: null, loading: false, signIn: async () => {}, logout: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<DemoUser | null>(null);
  const signIn = async () => {
    const u = db.users[ME];
    setUser({ uid: u.uid, displayName: u.displayName, email: u.email, photoURL: u.photoURL ?? null });
  };
  // Preview: "regular entry" = someone already signed in opens the app (loading screen, then the board)
  const [loading, setLoading] = useState(false);
  useEffect(() => {
    const on = () => {
      const u = db.users[ME];
      if (u && !u.nameChosen) {
        u.nameChosen = true;
        commit();
      }
      setLoading(true);
      setUser({ uid: u.uid, displayName: u.displayName, email: u.email, photoURL: u.photoURL ?? null });
      setTimeout(() => setLoading(false), 900);
    };
    window.addEventListener('hanit-demo-entry', on);
    return () => window.removeEventListener('hanit-demo-entry', on);
  }, []);
  return <Ctx.Provider value={{ user, loading, signIn, logout: async () => setUser(null) }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

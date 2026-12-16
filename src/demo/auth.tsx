/** Demo build replacement for src/auth.tsx: "Sign in with Google" logs in as a sample user. */
import { createContext, useContext, useState, type ReactNode } from 'react';
import { db } from './store';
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
  return <Ctx.Provider value={{ user, loading: false, signIn, logout: async () => setUser(null) }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

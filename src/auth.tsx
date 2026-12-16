import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isConfigured } from './firebase';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ user: null, loading: true, signIn: async () => {}, logout: async () => {} });

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isConfigured);

  useEffect(() => {
    if (!isConfigured) return;
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        // Keep a public profile so teammates can be added to boards and cards.
        await setDoc(
          doc(db, 'users', u.uid),
          {
            uid: u.uid,
            displayName: u.displayName || u.email || 'User',
            email: (u.email || '').toLowerCase(),
            photoURL: u.photoURL || null,
            lastSeen: serverTimestamp(),
          },
          { merge: true },
        ).catch((e) => console.warn('profile save failed', e));
      }
    });
  }, []);

  const signIn = async () => {
    // Popups are unreliable inside an installed PWA on phones, so use redirect there.
    if (isStandalone()) await signInWithRedirect(auth, googleProvider);
    else await signInWithPopup(auth, googleProvider);
  };

  return <Ctx.Provider value={{ user, loading, signIn, logout: () => signOut(auth) }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

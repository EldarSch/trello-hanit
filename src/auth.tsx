import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';
import { getRedirectResult, onAuthStateChanged, signInWithPopup, signInWithRedirect, signOut, type User } from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db, googleProvider, isConfigured } from './firebase';

interface AuthCtx {
  user: User | null;
  loading: boolean;
  signIn: () => Promise<void>;
  logout: () => Promise<void>;
}

const Ctx = createContext<AuthCtx>({ user: null, loading: true, signIn: async () => {}, logout: async () => {} });

const isStandalone = () => window.matchMedia('(display-mode: standalone)').matches;
const isPhone = () => window.matchMedia('(pointer: coarse)').matches;

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(isConfigured);

  useEffect(() => {
    if (!isConfigured) return;
    getRedirectResult(auth).catch((e) => console.warn('redirect sign-in failed', e));
    return onAuthStateChanged(auth, async (u) => {
      setUser(u);
      setLoading(false);
      if (u) {
        // Keep a public profile so teammates can be added to boards and cards.
        const ref = doc(db, 'users', u.uid);
        const prev = await getDoc(ref).catch(() => null);
        const chosen = prev?.exists() && prev.data().nameChosen;
        await setDoc(
          ref,
          {
            uid: u.uid,
            // after the person picked their name, keep it
            ...(chosen ? {} : { displayName: u.displayName || u.email || 'User' }),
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
    // Phones (and the installed app): full-page redirect. It works because the sign-in
    // helper is served from the app's own domain (authDomain = hanit-trello.web.app).
    if (isStandalone() || isPhone()) return signInWithRedirect(auth, googleProvider);
    try {
      await signInWithPopup(auth, googleProvider);
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code === 'auth/popup-blocked' || code === 'auth/operation-not-supported-in-this-environment') {
        await signInWithRedirect(auth, googleProvider);
      } else throw e;
    }
  };

  return <Ctx.Provider value={{ user, loading, signIn, logout: () => signOut(auth) }}>{children}</Ctx.Provider>;
}

export const useAuth = () => useContext(Ctx);

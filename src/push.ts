/**
 * Phone push notifications (Firebase Cloud Messaging).
 * The device's token is saved under users/{uid}/pushTokens/{token}; the server
 * (functions/) sends a push for every new in-app notification and for due dates.
 * iPhone: only works after "Add to Home Screen" (iOS 16.4+).
 */
import { deleteDoc, doc, setDoc } from 'firebase/firestore';
import { app, db } from './firebase';

const VAPID = import.meta.env.VITE_FIREBASE_VAPID_KEY as string | undefined;
const KEY = 'pushToken';

/** False until the project's web-push key is set (VITE_FIREBASE_VAPID_KEY). */
export const pushConfigured = Boolean(VAPID);

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

export async function pushState(): Promise<PushState> {
  if (isIOS() && !standalone()) return 'needs-install';
  if (!VAPID || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  const { isSupported } = await import('firebase/messaging');
  if (!(await isSupported().catch(() => false))) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  return Notification.permission === 'granted' && localStorage.getItem(KEY) ? 'on' : 'off';
}

async function saveToken(uid: string) {
  const { getMessaging, getToken } = await import('firebase/messaging');
  const reg = await navigator.serviceWorker.ready;
  const token = await getToken(getMessaging(app), { vapidKey: VAPID, serviceWorkerRegistration: reg });
  if (!token) throw new Error('no token');
  const old = localStorage.getItem(KEY);
  if (old && old !== token) await deleteDoc(doc(db, 'users', uid, 'pushTokens', old)).catch(() => undefined);
  await setDoc(doc(db, 'users', uid, 'pushTokens', token), {
    token,
    device: navigator.userAgent.slice(0, 180),
    updatedAt: Date.now(),
  });
  localStorage.setItem(KEY, token);
}

export async function enablePush(uid: string): Promise<PushState> {
  const perm = await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'off';
  await saveToken(uid);
  return 'on';
}

export async function disablePush(uid: string): Promise<PushState> {
  const token = localStorage.getItem(KEY);
  localStorage.removeItem(KEY);
  if (token) {
    await deleteDoc(doc(db, 'users', uid, 'pushTokens', token)).catch(() => undefined);
    const { getMessaging, deleteToken } = await import('firebase/messaging');
    await deleteToken(getMessaging(app)).catch(() => undefined);
  }
  return 'off';
}

/** On app start: tokens can change, keep the saved one fresh. */
export async function refreshPush(uid: string) {
  try {
    if ((await pushState()) === 'on') await saveToken(uid);
  } catch (e) {
    console.warn('push refresh failed', e);
  }
}

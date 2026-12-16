/**
 * Phone push notifications (standard Web Push, free).
 * A small Cloudflare Worker (worker/worker.js) keeps each person's phone subscriptions and
 * sends the pushes: when someone adds you to a card or comments on it, and before due dates.
 * The app proves who you are with your Firebase sign-in token.
 * iPhone: only works after "Add to Home Screen" (iOS 16.4+).
 */
import { auth } from './firebase';
import type { BoardCard } from './types';

const PUSH_URL = ((import.meta.env.VITE_PUSH_URL as string | undefined) || '').replace(/\/$/, '');
const KEY = 'pushEndpoint';

/** False until the worker address is set (VITE_PUSH_URL). */
export const pushConfigured = Boolean(PUSH_URL);

export type PushState = 'unsupported' | 'needs-install' | 'denied' | 'off' | 'on';

const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const standalone = () =>
  window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true;

async function call(path: string, body: unknown) {
  const token = await auth.currentUser?.getIdToken();
  if (!PUSH_URL || !token) return null;
  const r = await fetch(PUSH_URL + path, {
    method: 'POST',
    headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    keepalive: true,
  });
  if (!r.ok) throw new Error(path + ' ' + r.status);
  return r.json();
}

const b64ToBytes = (s: string) => {
  const raw = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

export async function pushState(): Promise<PushState> {
  if (isIOS() && !standalone()) return 'needs-install';
  if (!PUSH_URL || !('serviceWorker' in navigator) || !('PushManager' in window) || !('Notification' in window)) return 'unsupported';
  if (Notification.permission === 'denied') return 'denied';
  if (Notification.permission !== 'granted') return 'off';
  const reg = await navigator.serviceWorker.ready;
  return (await reg.pushManager.getSubscription()) ? 'on' : 'off';
}

const withTimeout = <T,>(p: Promise<T>, ms: number, what: string) =>
  Promise.race([p, new Promise<T>((_, rej) => setTimeout(() => rej(new Error(what + ' timeout')), ms))]);

async function subscribe() {
  const reg = await withTimeout(navigator.serviceWorker.ready, 15000, 'service worker');
  let sub = await reg.pushManager.getSubscription();
  const { publicKey } = await (await fetch(PUSH_URL + '/key')).json();
  const key = b64ToBytes(publicKey);
  // a subscription made with another server key must be replaced
  const cur = sub?.options?.applicationServerKey;
  if (sub && cur && new Uint8Array(cur).join() !== key.join()) {
    await sub.unsubscribe();
    sub = null;
  }
  if (!sub) sub = await withTimeout(reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key }), 20000, 'subscribe');
  const saved = await call('/subscribe', { subscription: sub.toJSON() });
  if (!saved) throw new Error('not signed in');
  localStorage.setItem(KEY, sub.endpoint);
}

/** 'dismissed' = the permission prompt was closed without an answer. */
export async function enablePush(): Promise<PushState | 'dismissed'> {
  const perm = Notification.permission === 'granted' ? 'granted' : await Notification.requestPermission();
  if (perm !== 'granted') return perm === 'denied' ? 'denied' : 'dismissed';
  await subscribe();
  return 'on';
}

export async function disablePush(): Promise<PushState> {
  const reg = await navigator.serviceWorker.ready;
  const sub = await reg.pushManager.getSubscription();
  if (sub) {
    await call('/unsubscribe', { endpoint: sub.endpoint }).catch(() => undefined);
    await sub.unsubscribe().catch(() => undefined);
  }
  localStorage.removeItem(KEY);
  return 'off';
}

/** On app start: make sure the server still has this phone (subscriptions can change). */
export async function refreshPush() {
  try {
    if ((await pushState()) !== 'on') return;
    const reg = await navigator.serviceWorker.ready;
    const sub = await reg.pushManager.getSubscription();
    if (sub && sub.endpoint !== localStorage.getItem(KEY)) await subscribe();
  } catch (e) {
    console.warn('push refresh failed', e);
  }
}

/** Send a test notification to all of my own phones. */
export const testPush = () => call('/test', {}) as Promise<{ devices: number; sent: number } | null>;

/** Ask the server to push a notification to a teammate's phones (best effort). */
export function pushToTeammate(to: string, msg: { title: string; body: string; url: string; tag?: string }) {
  if (!pushConfigured || to.startsWith('trello_')) return;
  call('/notify', { to, ...msg }).catch((e) => console.warn('push notify failed', e));
}

/** Keep the server's list of upcoming due dates in step with the boards. */
let lastSent = '';
export function syncReminders(cards: BoardCard[]) {
  if (!pushConfigured) return;
  const now = Date.now();
  const items = cards
    .filter(
      (c) =>
        c.dueDate &&
        c.dueDate > now - 3600e3 &&
        c.dueDate < now + 60 * 24 * 3600e3 &&
        !c.completed &&
        !c.dueComplete &&
        !c.archived &&
        (c.memberIds ?? []).some((m) => !m.startsWith('trello_')),
    )
    .map((c) => ({ id: c.id, boardId: c.boardId, title: c.title, dueDate: c.dueDate, memberIds: c.memberIds.filter((m) => !m.startsWith('trello_')) }))
    .sort((a, b) => (a.id < b.id ? -1 : 1));
  const sig = JSON.stringify(items);
  if (sig === lastSent || sig === localStorage.getItem('remindersSig')) return;
  lastSent = sig;
  call('/reminders', { items })
    .then(() => localStorage.setItem('remindersSig', sig))
    .catch((e) => {
      lastSent = '';
      console.warn('reminders sync failed', e);
    });
}

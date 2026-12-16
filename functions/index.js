/**
 * Phone push notifications for the Hanit board.
 *  - pushOnNotification: every new in-app notification (assigned to a card, new comment)
 *    is also sent as a push to the person's phones.
 *  - dueReminders: every 15 minutes, remind the people on a card 24 hours and 1 hour
 *    before its due date.
 * Tokens live in users/{uid}/pushTokens/{token} (written by the app, see src/push.ts).
 */
import { initializeApp } from 'firebase-admin/app';
import { FieldValue, getFirestore } from 'firebase-admin/firestore';
import { getMessaging } from 'firebase-admin/messaging';
import { onDocumentCreated } from 'firebase-functions/v2/firestore';
import { onSchedule } from 'firebase-functions/v2/scheduler';
import { logger, setGlobalOptions } from 'firebase-functions/v2';

initializeApp();
const db = getFirestore();
// Same region as the Firestore database (Tel Aviv)
setGlobalOptions({ region: 'me-west1', maxInstances: 5 });

const HOUR = 3600 * 1000;
const cardUrl = (boardId, cardId) => `/b/${boardId}/c/${cardId}`;
const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');

/** Send one message to all of a person's phones; forget tokens that no longer work. */
export async function pushTo(uid, data) {
  if (!uid || uid.startsWith('trello_')) return 0;
  const snap = await db.collection('users').doc(uid).collection('pushTokens').get();
  const tokens = snap.docs.map((d) => d.id);
  if (!tokens.length) return 0;
  const res = await getMessaging().sendEachForMulticast({
    tokens,
    // data only: the app's service worker (public/push-sw.js) shows it
    data: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, String(v ?? '')])),
    webpush: { headers: { Urgency: 'high', TTL: String(24 * 3600) } },
  });
  const dead = [];
  res.responses.forEach((r, i) => {
    const code = r.error?.code ?? '';
    if (code.includes('registration-token-not-registered') || code.includes('invalid-registration-token') || code.includes('invalid-argument')) {
      dead.push(tokens[i]);
    }
  });
  await Promise.all(dead.map((t) => db.collection('users').doc(uid).collection('pushTokens').doc(t).delete()));
  if (res.failureCount) logger.warn('push failures', { uid, failed: res.failureCount, removed: dead.length });
  return res.successCount;
}

export const pushOnNotification = onDocumentCreated('users/{uid}/notifications/{nid}', async (event) => {
  const n = event.data?.data();
  if (!n) return;
  const title =
    n.type === 'assigned'
      ? `${n.fromName || 'מישהו'} שייך/ה אותך למשימה`
      : n.type === 'comment'
        ? `${n.fromName || 'מישהו'} הגיב/ה במשימה`
        : 'חנית';
  const body = n.type === 'comment' && n.text ? `${clip(n.cardTitle, 60)}: ${clip(n.text, 120)}` : clip(n.cardTitle, 160);
  await pushTo(event.params.uid, {
    title,
    body,
    url: cardUrl(n.boardId, n.cardId),
    tag: `card-${n.cardId}`,
  });
});

/** Which reminder is due now for this card, if any (and not sent yet). */
export function reminderFor(card, now) {
  if (!card.dueDate || card.archived || card.completed || card.dueComplete) return null;
  const left = card.dueDate - now;
  const sent = card.pushReminded || {};
  if (left <= 0) return null;
  if (left <= HOUR) return sent.hour ? null : 'hour';
  if (left <= 24 * HOUR) return sent.day ? null : 'day';
  return null;
}

export async function runDueReminders(now = Date.now()) {
  const snap = await db.collectionGroup('cards').where('dueDate', '>', now).where('dueDate', '<=', now + 24 * HOUR).get();
  const boardTitles = {};
  let sent = 0;
  for (const doc of snap.docs) {
    const card = doc.data();
    const which = reminderFor(card, now);
    if (!which) continue;
    const boardRef = doc.ref.parent.parent;
    if (!boardRef) continue;
    if (!(boardRef.id in boardTitles)) boardTitles[boardRef.id] = (await boardRef.get()).get('title') || '';
    const when = new Date(card.dueDate).toLocaleString('he-IL', {
      timeZone: 'Asia/Jerusalem',
      weekday: 'short',
      day: 'numeric',
      month: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
    const title = which === 'hour' ? '⏰ תאריך היעד בעוד פחות משעה' : '📅 תאריך יעד מחר';
    for (const uid of new Set(card.memberIds || [])) {
      sent += await pushTo(uid, {
        title,
        body: `${clip(card.title, 120)} · ${when}`,
        url: cardUrl(boardRef.id, doc.id),
        tag: `due-${doc.id}`,
      });
    }
    // remember it, so each reminder goes out once (an hour reminder also covers the day one)
    await doc.ref.update(
      which === 'hour'
        ? { 'pushReminded.hour': true, 'pushReminded.day': true, 'pushReminded.at': FieldValue.serverTimestamp() }
        : { 'pushReminded.day': true, 'pushReminded.at': FieldValue.serverTimestamp() },
    );
  }
  return sent;
}

export const dueReminders = onSchedule({ schedule: 'every 15 minutes', timeZone: 'Asia/Jerusalem' }, async () => {
  const sent = await runDueReminders();
  logger.info('due reminders sent', { sent });
});

/**
 * hanit-push: free phone push notifications for the Hanit board (Cloudflare Worker).
 *
 * Standard Web Push (VAPID), no Firebase paid plan and no Google keys needed:
 *  - the worker makes its own VAPID key pair on first use and keeps it in KV
 *  - people prove who they are with their Firebase sign-in token (checked against Google's public keys)
 *  - KV "PUSH" keeps: vapid key, each person's phone subscriptions, and the due-date reminders
 *
 * Bindings: KV namespace PUSH. Cron trigger: every 15 minutes ("*\/15 * * * *").
 * Single file with no dependencies, so it can be pasted into the Cloudflare dashboard editor.
 */

const PROJECT_ID = 'hanit-trello';
const APP_ORIGIN = 'https://hanit-trello.web.app';
const ALLOWED_ORIGINS = [APP_ORIGIN, 'https://hanit-trello.firebaseapp.com', 'http://localhost:5173'];
const HOUR = 3600 * 1000;
const MAX_SUBS = 10;

/* ---------------- small helpers ---------------- */

const enc = new TextEncoder();
const b64u = (buf) => {
  const b = new Uint8Array(buf);
  let s = '';
  for (let i = 0; i < b.length; i++) s += String.fromCharCode(b[i]);
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
};
const unb64u = (str) => {
  const s = atob(str.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((str.length + 3) % 4));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
};
const concat = (...parts) => {
  const out = new Uint8Array(parts.reduce((n, p) => n + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
};
const clip = (s, n) => (s && s.length > n ? s.slice(0, n - 1) + '…' : s || '');

const cors = (req) => {
  const origin = req.headers.get('Origin') || '';
  return {
    'Access-Control-Allow-Origin': ALLOWED_ORIGINS.includes(origin) ? origin : APP_ORIGIN,
    'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Authorization, Content-Type',
    'Access-Control-Max-Age': '86400',
    Vary: 'Origin',
  };
};
const json = (req, data, status = 200) =>
  new Response(JSON.stringify(data), { status, headers: { 'Content-Type': 'application/json', ...cors(req) } });

/* ---------------- Firebase sign-in token check ---------------- */

const JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';
let jwksCache = { at: 0, keys: [] };

async function googleKeys() {
  if (Date.now() - jwksCache.at < 3 * HOUR && jwksCache.keys.length) return jwksCache.keys;
  const r = await fetch(JWKS_URL);
  if (!r.ok) throw new Error('jwks ' + r.status);
  jwksCache = { at: Date.now(), keys: (await r.json()).keys };
  return jwksCache.keys;
}

/** Returns the signed-in person's uid, or throws. */
export async function verifyIdToken(token, now = Date.now()) {
  const [h, p, s] = (token || '').split('.');
  if (!h || !p || !s) throw new Error('bad token');
  const header = JSON.parse(new TextDecoder().decode(unb64u(h)));
  const claims = JSON.parse(new TextDecoder().decode(unb64u(p)));
  if (header.alg !== 'RS256') throw new Error('bad alg');
  const jwk = (await googleKeys()).find((k) => k.kid === header.kid);
  if (!jwk) throw new Error('unknown key');
  const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, unb64u(s), enc.encode(h + '.' + p));
  const sec = Math.floor(now / 1000);
  if (!ok) throw new Error('bad signature');
  if (claims.aud !== PROJECT_ID || claims.iss !== 'https://securetoken.google.com/' + PROJECT_ID) throw new Error('wrong project');
  if (!(claims.exp > sec - 60) || !(claims.iat < sec + 300) || !claims.sub) throw new Error('expired');
  return claims.sub;
}

/* ---------------- VAPID key (made once, kept in KV) ---------------- */

export async function vapidKeys(env) {
  const saved = await env.PUSH.get('vapid', 'json');
  if (saved) return saved;
  const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify']);
  const keys = {
    publicKey: b64u(await crypto.subtle.exportKey('raw', pair.publicKey)),
    privateJwk: await crypto.subtle.exportKey('jwk', pair.privateKey),
  };
  await env.PUSH.put('vapid', JSON.stringify(keys));
  return keys;
}

async function vapidAuth(endpoint, keys) {
  const aud = new URL(endpoint).origin;
  const header = b64u(enc.encode(JSON.stringify({ typ: 'JWT', alg: 'ES256' })));
  const claims = b64u(enc.encode(JSON.stringify({ aud, exp: Math.floor(Date.now() / 1000) + 12 * 3600, sub: APP_ORIGIN })));
  const key = await crypto.subtle.importKey('jwk', keys.privateJwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, key, enc.encode(header + '.' + claims));
  return `vapid t=${header}.${claims}.${b64u(sig)}, k=${keys.publicKey}`;
}

/* ---------------- Web Push message encryption (RFC 8291, aes128gcm) ---------------- */

async function hmac(key, data) {
  const k = await crypto.subtle.importKey('raw', key, { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return new Uint8Array(await crypto.subtle.sign('HMAC', k, data));
}

export async function encryptPayload(sub, plaintext, salt = crypto.getRandomValues(new Uint8Array(16))) {
  const uaPublic = unb64u(sub.keys.p256dh);
  const authSecret = unb64u(sub.keys.auth);
  const local = await crypto.subtle.generateKey({ name: 'ECDH', namedCurve: 'P-256' }, true, ['deriveBits']);
  const asPublic = new Uint8Array(await crypto.subtle.exportKey('raw', local.publicKey));
  const uaKey = await crypto.subtle.importKey('raw', uaPublic, { name: 'ECDH', namedCurve: 'P-256' }, false, []);
  const ecdh = new Uint8Array(await crypto.subtle.deriveBits({ name: 'ECDH', public: uaKey }, local.privateKey, 256));
  const prkKey = await hmac(authSecret, ecdh);
  const ikm = await hmac(prkKey, concat(enc.encode('WebPush: info\0'), uaPublic, asPublic, new Uint8Array([1])));
  const prk = await hmac(salt, ikm);
  const cek = (await hmac(prk, concat(enc.encode('Content-Encoding: aes128gcm\0'), new Uint8Array([1])))).slice(0, 16);
  const nonce = (await hmac(prk, concat(enc.encode('Content-Encoding: nonce\0'), new Uint8Array([1])))).slice(0, 12);
  const aes = await crypto.subtle.importKey('raw', cek, 'AES-GCM', false, ['encrypt']);
  const data = concat(enc.encode(plaintext), new Uint8Array([2])); // one record, last-record padding delimiter
  const cipher = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv: nonce }, aes, data));
  const head = new Uint8Array(21);
  head.set(salt, 0);
  new DataView(head.buffer).setUint32(16, 4096);
  head[20] = asPublic.length;
  return concat(head, asPublic, cipher);
}

/** Send one message; returns the HTTP status from the phone's push service. */
async function sendPush(sub, message, keys) {
  const body = await encryptPayload(sub, JSON.stringify(message));
  const r = await fetch(sub.endpoint, {
    method: 'POST',
    headers: {
      Authorization: await vapidAuth(sub.endpoint, keys),
      'Content-Encoding': 'aes128gcm',
      'Content-Type': 'application/octet-stream',
      TTL: String(24 * 3600),
      Urgency: 'high',
      ...(message.tag ? { Topic: message.tag.replace(/[^A-Za-z0-9_-]/g, '').slice(0, 32) } : {}),
    },
    body,
  });
  return r.status;
}

/** Push to all of a person's phones; drop subscriptions the push service says are gone. */
export async function pushToUser(env, uid, message) {
  if (!uid || uid.startsWith('trello_')) return 0;
  const subs = (await env.PUSH.get('subs:' + uid, 'json')) || [];
  if (!subs.length) return 0;
  const keys = await vapidKeys(env);
  let ok = 0;
  const keep = [];
  for (const sub of subs) {
    let status = 0;
    try {
      status = await sendPush(sub, message, keys);
    } catch (e) {
      console.log('push error', e && e.message);
    }
    if (status >= 200 && status < 300) ok++;
    if (status !== 404 && status !== 410) keep.push(sub);
    else console.log('subscription gone', uid);
  }
  if (keep.length !== subs.length) await env.PUSH.put('subs:' + uid, JSON.stringify(keep));
  return ok;
}

/* ---------------- due-date reminders ---------------- */

const fmtWhen = (ms) =>
  new Date(ms).toLocaleString('he-IL', {
    timeZone: 'Asia/Jerusalem',
    weekday: 'short',
    day: 'numeric',
    month: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

/** Which reminder is due now: 'hour', 'day' or null. */
export function reminderFor(r, now) {
  const left = r.dueDate - now;
  if (left <= 0) return null;
  if (left <= HOUR) return r.sent?.hour ? null : 'hour';
  if (left <= 24 * HOUR) return r.sent?.day ? null : 'day';
  return null;
}

/** The app sends the full list of upcoming due dates; keep what was already sent for unchanged dates. */
export function mergeReminders(old, items) {
  const next = {};
  for (const it of items) {
    if (!it || typeof it.id !== 'string' || !(it.dueDate > 0)) continue;
    const prev = old[it.id];
    next[it.id] = {
      boardId: String(it.boardId || ''),
      title: clip(String(it.title || ''), 140),
      dueDate: it.dueDate,
      memberIds: (Array.isArray(it.memberIds) ? it.memberIds : []).filter((x) => typeof x === 'string').slice(0, 30),
      sent: prev && prev.dueDate === it.dueDate ? prev.sent || {} : {},
    };
  }
  return next;
}

export async function runReminders(env, now = Date.now()) {
  const all = (await env.PUSH.get('reminders', 'json')) || {};
  let changed = false;
  let pushed = 0;
  for (const [id, r] of Object.entries(all)) {
    if (r.dueDate < now - 2 * 24 * HOUR) {
      delete all[id];
      changed = true;
      continue;
    }
    const which = reminderFor(r, now);
    if (!which) continue;
    const message = {
      title: which === 'hour' ? '⏰ תאריך היעד בעוד פחות משעה' : '📅 תאריך יעד מחר',
      body: `${r.title} · ${fmtWhen(r.dueDate)}`,
      url: `/b/${r.boardId}/c/${id}`,
      tag: 'due-' + id,
    };
    for (const uid of new Set(r.memberIds)) pushed += await pushToUser(env, uid, message);
    r.sent = which === 'hour' ? { day: true, hour: true } : { ...r.sent, day: true };
    changed = true;
  }
  if (changed) await env.PUSH.put('reminders', JSON.stringify(all));
  return pushed;
}

/* ---------------- HTTP endpoints ---------------- */

async function handle(req, env) {
  const url = new URL(req.url);
  if (req.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors(req) });
  if (req.method === 'GET' && url.pathname === '/key') return json(req, { publicKey: (await vapidKeys(env)).publicKey });
  if (req.method === 'GET' && url.pathname === '/') return json(req, { ok: true, service: 'hanit-push' });
  if (req.method !== 'POST') return json(req, { error: 'not found' }, 404);

  let uid;
  try {
    uid = await verifyIdToken((req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, ''));
  } catch (e) {
    return json(req, { error: 'unauthorized' }, 401);
  }
  const body = await req.json().catch(() => ({}));

  if (url.pathname === '/subscribe') {
    const s = body.subscription;
    if (!s || typeof s.endpoint !== 'string' || !s.endpoint.startsWith('https://') || !s.keys?.p256dh || !s.keys?.auth) {
      return json(req, { error: 'bad subscription' }, 400);
    }
    const subs = ((await env.PUSH.get('subs:' + uid, 'json')) || []).filter((x) => x.endpoint !== s.endpoint);
    subs.push({ endpoint: s.endpoint, keys: { p256dh: s.keys.p256dh, auth: s.keys.auth }, at: Date.now() });
    await env.PUSH.put('subs:' + uid, JSON.stringify(subs.slice(-MAX_SUBS)));
    return json(req, { ok: true });
  }

  if (url.pathname === '/unsubscribe') {
    const subs = (await env.PUSH.get('subs:' + uid, 'json')) || [];
    const keep = subs.filter((x) => x.endpoint !== body.endpoint);
    if (keep.length !== subs.length) await env.PUSH.put('subs:' + uid, JSON.stringify(keep));
    return json(req, { ok: true });
  }

  if (url.pathname === '/notify') {
    // A teammate's action (added you to a card, commented): any signed-in person can notify another.
    if (typeof body.to !== 'string' || body.to === uid) return json(req, { ok: true, sent: 0 });
    const sent = await pushToUser(env, body.to, {
      title: clip(String(body.title || 'חנית'), 80),
      body: clip(String(body.body || ''), 200),
      url: String(body.url || '/').startsWith('/') ? String(body.url || '/') : '/',
      tag: clip(String(body.tag || ''), 60),
    });
    return json(req, { ok: true, sent });
  }

  if (url.pathname === '/test') {
    // "Send me a test notification" from Settings: goes to all of the caller's own phones
    const subs = (await env.PUSH.get('subs:' + uid, 'json')) || [];
    const sent = await pushToUser(env, uid, {
      title: '🔔 התראת בדיקה',
      body: 'ההתראות של חנית עובדות בטלפון הזה',
      url: '/settings',
      tag: 'test',
    });
    return json(req, { ok: true, devices: subs.length, sent });
  }

  if (url.pathname === '/reminders') {
    if (!Array.isArray(body.items) || body.items.length > 2000) return json(req, { error: 'bad items' }, 400);
    const old = (await env.PUSH.get('reminders', 'json')) || {};
    const next = mergeReminders(old, body.items);
    // only write when something really changed (KV free tier: 1,000 writes a day)
    if (JSON.stringify(old) !== JSON.stringify(next)) await env.PUSH.put('reminders', JSON.stringify(next));
    return json(req, { ok: true, count: Object.keys(next).length });
  }

  return json(req, { error: 'not found' }, 404);
}

export default {
  async fetch(req, env) {
    try {
      return await handle(req, env);
    } catch (e) {
      console.log('error', e && e.stack);
      return json(req, { error: 'server error' }, 500);
    }
  },
  async scheduled(_event, env, ctx) {
    ctx.waitUntil(runReminders(env).then((n) => console.log('reminders pushed', n)));
  },
};

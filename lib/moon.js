import { createTransport } from 'nodemailer';
import { MOONS } from './moons.js';
import { timingSafeEqual } from 'node:crypto';

const MIN = 6e4, HOUR = 60 * MIN, DAY = 24 * HOUR;
const nextMoon = t => MOONS.find(m => m > t);
const lastMoon = t => MOONS.filter(m => m <= t).pop() || 0;
const te = new TextEncoder(), td = new TextDecoder();
const b64 = b => btoa(String.fromCharCode(...new Uint8Array(b)));
const un64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));

class Oops extends Error { constructor(status, say) { super(say); this.status = status; } }

/* ---------- secrets ---------- */
let keys;
const derive = env => keys ||= (async () => {
  const s = String(env.MOON_SECRET || ''); if (s.length < 32) { keys = null; throw new Error('MOON_SECRET is missing or shorter than 32 characters'); }
  const base = await crypto.subtle.importKey('raw', te.encode(s), 'HKDF', false, ['deriveKey']);
  const make = (info, alg, uses) => crypto.subtle.deriveKey({ name: 'HKDF', hash: 'SHA-256', salt: te.encode('full-moon'), info: te.encode(info) }, base, alg, false, uses);
  return { mac: await make('match', { name: 'HMAC', hash: 'SHA-256', length: 256 }, ['sign']), aes: await make('notes', { name: 'AES-GCM', length: 256 }, ['encrypt', 'decrypt']) };
})();
async function mac(env, what, text) {
  const k = (await derive(env)).mac;
  return b64(await crypto.subtle.sign('HMAC', k, te.encode(what + '\0' + text)));
}
const aes = async env => (await derive(env)).aes;
// each value is tied to its owner, so one person's row can't be swapped into another's
async function lock(env, owner, text) {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  return b64(iv) + '.' + b64(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: te.encode(owner) }, await aes(env), te.encode(text)));
}
async function unlock(env, owner, box) {
  const [iv, data] = box.split('.');
  return td.decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: un64(iv), additionalData: te.encode(owner) }, await aes(env), un64(data)));
}

/* ---------- contacts ---------- */
export function contact(raw) {
  const s = String(raw || '').trim();
  if (s.length <= 100 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) {
    let [user, host] = s.toLowerCase().split('@');
    user = user.split('+')[0];                                   // me+1@ and me@ are the same person
    if (host === 'googlemail.com') host = 'gmail.com';
    if (host === 'gmail.com') user = user.replaceAll('.', '');
    if (user) return { kind: 'email', id: user + '@' + host, send: s };
  }
  if (/^[\d\s()+.-]+$/.test(s)) {
    let d = s.replace(/\D/g, '');
    if (!s.startsWith('+') && d.length === 10) d = '1' + d;       // assume US and Canada without a country code
    if (d.length >= 8 && d.length <= 15) return { kind: 'phone', id: '+' + d, send: '+' + d };
  }
  return null;
}
const smsReady = env => !!(env.TWILIO_SID && env.TWILIO_TOKEN && env.TWILIO_FROM);

const byGmail = env => !!(env.GMAIL_USER && env.GMAIL_APP_PASSWORD);
let post;
async function gmail(env, to, subject, text) {
  const user = env.GMAIL_USER.trim();
  post ||= createTransport(env.SMTP_TEST || { host: 'smtp.gmail.com', port: 465, secure: true, connectionTimeout: 9000, socketTimeout: 15000, auth: { user, pass: env.GMAIL_APP_PASSWORD.replace(/\s/g, '') } });
  // mail errors can carry the address, so only their number is passed on
  try { await post.sendMail({ from: { name: 'Full Moon', address: user }, to: { name: '', address: to }, subject, text }); }
  catch (e) { throw new Error('gmail failed ' + (e.responseCode || e.code || '')); }
}
async function send(env, kind, to, subject, text) {
  let r;
  if (kind === 'email' && byGmail(env)) return gmail(env, to, subject, text);
  if (kind === 'email') r = await fetch(env.RESEND_URL || 'https://api.resend.com/emails', {
    method: 'POST', headers: { authorization: 'Bearer ' + env.RESEND_API_KEY, 'content-type': 'application/json' },
    body: JSON.stringify({ from: env.FROM, to: [to], subject, text }) });
  else r = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${env.TWILIO_SID}/Messages.json`, {
    method: 'POST', headers: { authorization: 'Basic ' + btoa(env.TWILIO_SID + ':' + env.TWILIO_TOKEN) },
    body: new URLSearchParams({ From: env.TWILIO_FROM, To: to, Body: text }) });
  if (!r.ok) throw new Error('send failed ' + r.status);         // never log who it was for
}

/* ---------- limits ---------- */
async function limit(env, key, max, span) {
  const now = Date.now(), k = await mac(env, 'hit', key + ':' + Math.floor(now / span));
  const { n } = await env.DB.prepare('INSERT INTO moon.hits AS h(k,n,expires) VALUES(?,1,?) ON CONFLICT(k) DO UPDATE SET n=h.n+1 RETURNING n').bind(k, now + span).first();
  if (n > max) throw new Oops(429, 'Too many tries. Give it a little while.');
}

/* ---------- sessions: short, so a borrowed phone doesn't stay signed in ---------- */
async function whoami(env, req) {
  const t = /(?:^|;\s*)moon=([\w-]+)/.exec(req.headers.get('cookie') || '')?.[1];
  if (!t) return null;
  return (await env.DB.prepare('SELECT person FROM moon.sessions WHERE token=? AND expires>?').bind(await mac(env, 'session', t), Date.now()).first())?.person || null;
}
async function signIn(env, person) {
  const t = crypto.randomUUID() + crypto.randomUUID();
  await env.DB.prepare('INSERT INTO moon.sessions(token,person,expires) VALUES(?,?,?)').bind(await mac(env, 'session', t), person, Date.now() + 30 * MIN).run();
  return `moon=${t}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=1800`;
}

/* ---------- what someone can see ---------- */
async function status(env, person) {
  const now = Date.now(), me = await env.DB.prepare('SELECT * FROM moon.people WHERE id=?').bind(person).first();
  const out = { next: nextMoon(now), sms: smsReady(env), canWrite: now >= me.locked_until, writeAt: me.locked_until, state: 'none' };
  const n = await env.DB.prepare("SELECT * FROM moon.notes WHERE person=? AND status='sealed'").bind(person).first();
  if (n) {
    out.state = 'sealed'; out.to = await unlock(env, person, n.to_name); out.waited = n.created <= lastMoon(now);
    return out;
  }
  const m = await env.DB.prepare(`SELECT mine.body mine_body, theirs.body body, theirs.person who, p.name name FROM moon.matches x
    JOIN moon.notes mine ON mine.id IN (x.a,x.b) AND mine.person=?1 JOIN moon.notes theirs ON theirs.id IN (x.a,x.b) AND theirs.id<>mine.id
    JOIN moon.people p ON p.id=theirs.person ORDER BY x.moon DESC LIMIT 1`).bind(person).first();
  if (m) {
    const c = await env.DB.prepare('SELECT sealed FROM moon.contacts WHERE person=? ORDER BY verified LIMIT 1').bind(m.who).first();
    Object.assign(out, { state: 'open', to: await unlock(env, m.who, m.name), body: await unlock(env, m.who, m.body), yours: await unlock(env, person, m.mine_body), reach: await unlock(env, m.who, c.sealed) });
  }
  return out;
}

function readDraft(env, d) {
  const clean = (x, max) => String(x || '').replace(/[\u0000-\u0009\u000b-\u001f\u007f\u202a-\u202e\u2066-\u2069]/g, '').trim().slice(0, max);
  const to = clean(d?.to, 60), me = clean(d?.me, 60), theirs = contact(d?.theirs), note = clean(d?.note, 200);
  if (!to) throw new Oops(400, 'Who is it for?');
  if (!me) throw new Oops(400, 'Add your name, so they’d know it’s you.');
  if (!theirs) throw new Oops(400, 'Enter their phone number or email.');
  if (theirs.kind === 'phone' && !smsReady(env)) throw new Oops(400, 'We can only match by email for now.');
  return { to, me, theirs, note };
}

async function seal(env, person, draft) {
  const now = Date.now(), d = draft, me = await env.DB.prepare('SELECT * FROM moon.people WHERE id=?').bind(person).first();
  if (now < me.locked_until) throw new Oops(409, 'You’ve already written to someone this moon.');
  const target = await mac(env, 'contact', d.theirs.id);
  if (await env.DB.prepare('SELECT 1 FROM moon.contacts WHERE hash=? AND person=?').bind(target, person).first()) throw new Oops(400, 'That’s your own contact. Enter theirs.');
  await env.DB.batch([
    env.DB.prepare("DELETE FROM moon.notes WHERE person=? AND status='sealed'").bind(person),
    env.DB.prepare('UPDATE moon.people SET name=?, locked_until=? WHERE id=?').bind(await lock(env, person, d.me), nextMoon(now), person),
    env.DB.prepare("INSERT INTO moon.notes(id,person,target,to_name,body,status,created) VALUES(?,?,?,?,?,'sealed',?)")
      .bind(crypto.randomUUID(), person, target, await lock(env, person, d.to), await lock(env, person, d.note || 'Hey, it’s me.'), now)]);
}

/* ---------- the full moon ---------- */
async function reveal(env, now) {
  const moon = lastMoon(now);
  if (!moon || now - moon > 3 * DAY) return;
  if (await env.DB.prepare('SELECT 1 FROM moon.moons_done WHERE moon=?').bind(moon).first()) return;
  // one transaction: every pair opens together, or none do. The first line also stops two timers opening the same moon.
  const pairs = 'SELECT a FROM moon.matches WHERE moon=?1::bigint UNION SELECT b FROM moon.matches WHERE moon=?1::bigint';
  try { await env.DB.batch([
    env.DB.prepare('INSERT INTO moon.moons_done(moon,at) VALUES(?,?)').bind(moon, now),
    env.DB.prepare(`INSERT INTO moon.matches(a,b,moon) SELECT a.id,b.id,?1::bigint FROM moon.notes a
      JOIN moon.contacts cb ON cb.hash=a.target JOIN moon.notes b ON b.person=cb.person AND b.status='sealed'
      JOIN moon.contacts ca ON ca.hash=b.target AND ca.person=a.person
      WHERE a.status='sealed' AND a.id<b.id AND a.created<=?1::bigint AND b.created<=?1::bigint ON CONFLICT DO NOTHING`).bind(moon),
    env.DB.prepare(`UPDATE moon.notes SET status='open' WHERE id IN (${pairs})`).bind(moon),
    env.DB.prepare(`INSERT INTO moon.outbox(person,moon) SELECT person,?1::bigint FROM moon.notes WHERE id IN (${pairs}) ON CONFLICT DO NOTHING`).bind(moon)]);
  } catch (e) { if (e.code !== '23505') throw e; }
}
async function deliver(env, now) {
  // claim a few at a time, so overlapping timers never message anyone twice
  const { results } = await env.DB.prepare(`UPDATE moon.outbox SET tries=tries+1, claimed=?1::bigint WHERE (person,moon) IN
    (SELECT person,moon FROM moon.outbox WHERE sent IS NULL AND tries<8 AND claimed<?1::bigint-240000 ORDER BY tries LIMIT 40 FOR UPDATE SKIP LOCKED) RETURNING person,moon`).bind(now).all();
  for (const o of results) {
    const c = await env.DB.prepare('SELECT kind,sealed FROM moon.contacts WHERE person=? ORDER BY verified LIMIT 1').bind(o.person).first();
    try {
      await send(env, c.kind, await unlock(env, o.person, c.sealed), 'The moon is full', `The moon is full. Something opened for you.\n\n${env.SITE}`);
      await env.DB.prepare('UPDATE moon.outbox SET sent=? WHERE person=? AND moon=?').bind(now, o.person, o.moon).run();
    } catch (e) { console.error('delivery', e.message); }
  }
}
async function tidy(env, now) {
  await env.DB.batch([
    env.DB.prepare('DELETE FROM moon.codes WHERE expires<?').bind(now), env.DB.prepare('DELETE FROM moon.sessions WHERE expires<?').bind(now),
    env.DB.prepare('DELETE FROM moon.hits WHERE expires<?').bind(now),
    env.DB.prepare("DELETE FROM moon.notes WHERE status='open' AND id IN (SELECT a FROM moon.matches WHERE moon<?1::bigint UNION SELECT b FROM moon.matches WHERE moon<?1::bigint)").bind(now - 60 * DAY),
    env.DB.prepare('DELETE FROM moon.notes WHERE created<?').bind(now - 365 * DAY),
    env.DB.prepare('DELETE FROM moon.people WHERE created<? AND locked_until<? AND id NOT IN (SELECT person FROM moon.notes)').bind(now - 60 * DAY, now - 60 * DAY)]);
}

/* ---------- requests ---------- */
const sameSite = req => { try { return new URL(req.headers.get('origin')).host === req.headers.get('host'); } catch { return false; } };
const isTimer = async (req, env) => { const secret = await env.timerSecret(); const a = te.encode(req.headers.get('authorization') || ''), b = te.encode('Bearer ' + secret); return !!secret && a.length === b.length && timingSafeEqual(a, b); };
export async function tick(env, now) { await reveal(env, now); await deliver(env, now); if (new Date(now).getUTCMinutes() < 5) await tidy(env, now); }

async function api(req, env, path) {
  if (path === 'tick' && req.method === 'POST') { if (!await isTimer(req, env)) throw new Oops(404, 'Not found'); await tick(env, Date.now()); return { ok: true }; }
  if (path === 'moon' && req.method === 'GET') return { next: nextMoon(Date.now()), sms: smsReady(env) };
  if (path === 'status' && req.method === 'GET') { const p = await whoami(env, req); return p ? status(env, p) : { state: 'out', next: nextMoon(Date.now()), sms: smsReady(env) }; }
  if (req.method !== 'POST') throw new Oops(404, 'Not found');
  if (!sameSite(req) || !req.headers.get('content-type')?.startsWith('application/json')) throw new Oops(403, 'Not allowed');
  const raw = await req.text(); if (raw.length > 4000) throw new Oops(413, 'That’s too long.');
  let body; try { body = JSON.parse(raw || '{}') || {}; } catch { throw new Oops(400, 'Something went wrong.'); }
  const ip = req.headers.get('x-real-ip') || 'local';

  if (path === 'code') {
    const c = contact(body.contact);
    if (!c) throw new Oops(400, 'Enter your phone number or email.');
    if (c.kind === 'phone' && !smsReady(env)) throw new Oops(400, 'We can only confirm email for now.');
    if (body.draft) readDraft(env, body.draft);
    await limit(env, 'ip:' + ip, 12, HOUR); await limit(env, 'to:' + c.id, 5, DAY); await limit(env, 'all', Number(env.CODES_PER_HOUR || 1000), HOUR);
    if (byGmail(env)) await limit(env, 'gmail', 350, DAY);      // Gmail allows about 500 a day; keep the rest for the full moon
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1e6).padStart(6, '0'), h = await mac(env, 'contact', c.id);
    await env.DB.prepare('INSERT INTO moon.codes(contact,code,tries,expires) VALUES(?,?,0,?) ON CONFLICT(contact) DO UPDATE SET code=excluded.code,tries=0,expires=excluded.expires').bind(h, await mac(env, 'code', h + code), Date.now() + 10 * MIN).run();
    try { await send(env, c.kind, c.send, 'Your Full Moon code', `Your Full Moon code is ${code}.\n\nIf you didn’t ask for this, ignore it.`); }
    catch (e) { console.error('code', e.message); throw new Oops(502, 'We couldn’t send your code. Try again in a minute.'); }
    return { ok: true };
  }

  if (path === 'verify') {
    const c = contact(body.contact), now = Date.now(); if (!c) throw new Oops(400, 'Enter your phone number or email.');
    await limit(env, 'try:' + ip, 40, HOUR);
    const draft = body.draft ? readDraft(env, body.draft) : null, h = await mac(env, 'contact', c.id);
    const row = await env.DB.prepare('UPDATE moon.codes SET tries=tries+1 WHERE contact=? AND expires>? AND tries<5 RETURNING code').bind(h, now).first();
    if (!row || row.code !== await mac(env, 'code', h + String(body.code || '').replace(/\D/g, ''))) throw new Oops(400, 'That code didn’t work. Check it, or ask for a new one.');
    await env.DB.prepare('DELETE FROM moon.codes WHERE contact=?').bind(h).run();
    const known = (await env.DB.prepare('SELECT person FROM moon.contacts WHERE hash=?').bind(h).first())?.person, here = body.add ? await whoami(env, req) : null;
    if (body.add && !here) throw new Oops(401, 'Start again, it’s been a while.');
    if (here && known && known !== here) throw new Oops(409, 'That one is already in use here.');
    const person = here || known || crypto.randomUUID();
    if (!known) {
      const add = env.DB.prepare('INSERT INTO moon.contacts(hash,person,sealed,kind,verified) VALUES(?,?,?,?,?)').bind(h, person, await lock(env, person, c.send), c.kind, now);
      await env.DB.batch(here ? [add] : [env.DB.prepare('INSERT INTO moon.people(id,created) VALUES(?,?)').bind(person, now), add]);
    }
    const cookie = await signIn(env, person); let trouble;
    if (draft) try { await seal(env, person, draft); } catch (e) { if (!(e instanceof Oops)) throw e; trouble = e.message; }
    return { cookie, ...(await status(env, person)), trouble };
  }

  const person = await whoami(env, req);
  if (path === 'signout') { if (person) await env.DB.prepare('DELETE FROM moon.sessions WHERE person=?').bind(person).run(); return { cookie: 'moon=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0', state: 'out' }; }
  if (!person) throw new Oops(401, 'Start again, it’s been a while.');
  if (path === 'seal') { await seal(env, person, readDraft(env, body.draft)); return status(env, person); }
  if (path === 'takeback') { await env.DB.prepare("DELETE FROM moon.notes WHERE person=? AND status='sealed'").bind(person).run(); return status(env, person); }
  if (path === 'forget') { await env.DB.prepare('DELETE FROM moon.people WHERE id=?').bind(person).run(); return { cookie: 'moon=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0', state: 'out' }; }
  throw new Oops(404, 'Not found');
}

export async function handle(req, env) {
  const headers = { 'content-type': 'application/json', 'cache-control': 'no-store' };
  try {
    const { cookie, ...out } = await api(req, env, new URL(req.url, 'http://x').pathname.slice(5));
    if (cookie) headers['set-cookie'] = cookie;
    return new Response(JSON.stringify(out), { headers });
  } catch (e) {
    if (!(e instanceof Oops)) console.error(e.message);
    return new Response(JSON.stringify({ error: e instanceof Oops ? e.message : 'Something went wrong. Try again.' }), { status: e.status || 500, headers });
  }
}

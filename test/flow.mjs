// Runs a whole moon against test/server.mjs with a fake mailbox on :9911
import http from 'node:http'; import assert from 'node:assert/strict';
import { MOONS } from '../lib/moons.js';
const B = 'http://localhost:8787', mail = [];
http.createServer((q, r) => { let b = ''; q.on('data', d => b += d); q.on('end', () => { mail.push(JSON.parse(b)); r.end('{}'); }); }).listen(9911);
let ipn = 0;
const person = () => { let cookie = ''; return async (path, body, h = {}) => {
  const r = await fetch(B + '/api/' + path, { method: body ? 'POST' : 'GET', headers: { cookie, origin: B, 'content-type': 'application/json', ...h }, body: body && JSON.stringify(body) });
  const c = r.headers.get('set-cookie'); if (c) cookie = c.split(';')[0];
  return { status: r.status, set: c, ...(await r.json()) }; }; };
const codeFor = a => mail.filter(m => m.to[0] === a).pop().text.match(/\d{6}/)[0];
const tag = Date.now().toString(36), at = n => `${n}.${tag}@test.co`;
async function write(who, from, to, note, name) { const draft = { to, theirs: at(to.toLowerCase()), note, me: name || from };
  let r = await who('code', { contact: at(from.toLowerCase()), draft }); assert.equal(r.status, 200, r.error);
  return who('verify', { contact: at(from.toLowerCase()), code: codeFor(at(from.toLowerCase())), draft }); }
const cron = async t => { const r = await fetch(`${B}/cdn-cgi/handler/scheduled?cron=*/5+*+*+*+*&time=${t}`); assert.equal(r.status, 200, await r.text()); };
const ok = m => console.log('  ok ', m);

const alex = person(), sam = person(), lee = person(), mal = person();
let r = await write(alex, 'Alex', 'Sam', 'I still think about that drive home.'); assert.equal(r.state, 'sealed'); assert.match(r.set, /HttpOnly; Secure; SameSite=Strict/); ok('Alex writes to Sam');
r = await write(lee, 'Lee', 'Sam', 'One sided'); assert.equal(r.state, 'sealed'); ok('Lee writes to Sam, who will never write back');
assert(!mail.some(m => m.to[0] === at('sam'))); ok('Sam has received nothing at all');
r = await alex('seal', { draft: { to: 'Kim', theirs: at('kim'), note: '', me: 'Alex' } }); assert.equal(r.status, 409); ok('Alex cannot write to a second person');
r = await alex('takeback', {}); assert.equal(r.state, 'none'); r = await alex('seal', { draft: { to: 'Kim', theirs: at('kim'), note: '', me: 'Alex' } }); assert.equal(r.status, 409); ok('taking a note back does not free the moon');
const al2 = person(); r = await write(al2, 'Ally', 'Sam', 'I still think about that drive home.'); 
// an impostor claims to be Sam without the code
r = await mal('code', { contact: at('sam'), draft: { to: 'Ally', theirs: at('ally'), me: 'Sam', note: 'x' } });
for (let i = 0; i < 5; i++) { r = await mal('verify', { contact: at('sam'), code: '000000', draft: { to: 'Ally', theirs: at('ally'), me: 'Sam', note: 'x' } }); assert.equal(r.status, 400); }
r = await mal('verify', { contact: at('sam'), code: codeFor(at('sam')) }); assert.equal(r.status, 400); ok('an impostor cannot confirm Sam, and five wrong guesses kill the code');
assert.equal((await mal('status')).state, 'out'); ok('the impostor learns nothing');
assert.equal((await mal('code', { contact: at('x') }, { origin: 'https://evil.example' })).status, 403); ok('other websites cannot use the server');
r = await write(sam, 'Sam', 'Ally', ''); assert.equal(r.state, 'sealed'); assert(!('body' in r)); ok('Sam writes to Ally, and is not told Ally already wrote');
assert.equal((await alex('seal', { draft: { to: 'Me', theirs: at('alex'), me: 'Alex' } })).status, 409);
const before = mail.length; await cron(MOONS[0] - 6e4); assert.equal(mail.length, before); assert.equal((await sam('status')).state, 'sealed'); ok('one minute before the full moon, nothing opens');
await cron(MOONS[0] + 36e4); const got = mail.slice(before); assert.deepEqual(got.map(m => m.to[0]).sort(), [at('ally'), at('sam')].sort()); ok('at the full moon, exactly Sam and Ally are messaged');
assert(got.every(m => !/ally|sam|drive/i.test(m.text + m.subject))); ok('the message names no one');
r = await sam('status'); assert.equal(r.state, 'open'); assert.equal(r.body, 'I still think about that drive home.'); assert.equal(r.to, 'Ally'); assert.equal(r.reach, at('ally')); assert.equal(r.yours, 'Hey, it’s me.');
r = await al2('status'); assert.equal(r.body, 'Hey, it’s me.'); assert.equal(r.reach, at('sam')); ok('both notes open, with a way to reach each other');
r = await lee('status'); assert.equal(r.state, 'sealed'); ok('Lee sees only a sealed note');
await cron(MOONS[0] + 6e5); assert.equal(mail.length, before + 2); ok('running again sends nothing twice');
r = await sam('forget', {}); assert.equal(r.state, 'out'); assert.notEqual((await al2('status')).state, 'open'); ok('erasing Sam removes Sam’s words everywhere');
for (let i = 0; i < 4; i++) await mal('code', { contact: at('zed') }); await mal('code', { contact: at('zed') }); r = await mal('code', { contact: at('zed') }); assert.equal(r.status, 429); ok('codes to one address are limited');
assert.equal((await mal('tick', {})).status, 404); assert.equal((await mal('tick', {}, { authorization: 'Bearer tick' })).status, 200); ok('only the timer can run the timer');
console.log('all good'); process.exit(0);

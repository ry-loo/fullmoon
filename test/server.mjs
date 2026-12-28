// The real pages and API over a throwaway Postgres, with a way to move the clock. Never deployed.
import http from 'node:http'; import fs from 'node:fs'; import { randomBytes } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite'; import { PGLiteSocketServer } from '@electric-sql/pglite-socket';
import { handle, tick } from '../lib/moon.js'; import { open } from '../lib/db.js';
const pg = new PGlite(); await pg.exec(fs.readFileSync(new URL('../supabase/migrations/0001_init.sql', import.meta.url), 'utf8'));
await new PGLiteSocketServer({ db: pg, port: 5499, host: '127.0.0.1' }).start();
const key = () => randomBytes(32).toString('base64');
const env = { DB: open('postgres://postgres:x@127.0.0.1:5499/postgres', { max: 1, ssl: false }), MOON_SECRET: key(), timerSecret: async () => 'tick', RESEND_API_KEY: 't', RESEND_URL: 'http://127.0.0.1:9911/', SITE: 'https://example.com', FROM: 'x' };
const csp = JSON.parse(fs.readFileSync(new URL('../vercel.json', import.meta.url))).headers[0].headers;
const type = { html: 'text/html', js: 'text/javascript', jpg: 'image/jpeg', webp: 'image/webp', woff2: 'font/woff2' };
http.createServer(async (q, r) => { const u = new URL(q.url, 'http://localhost:8787');
  if (u.pathname.startsWith('/cdn-cgi/')) { try { await tick(env, +u.searchParams.get('time')); r.end('ok'); } catch (e) { r.statusCode = 500; r.end(e.stack); } return; }
  if (u.pathname.startsWith('/api/')) { const b = []; for await (const c of q) b.push(c);
    const x = await handle(new Request(u, { method: q.method, headers: q.headers, body: q.method === 'POST' ? Buffer.concat(b) : undefined }), env); r.writeHead(x.status, Object.fromEntries(x.headers)); r.end(await x.text()); return; }
  for (const h of csp) if (!h.key.startsWith('Strict')) r.setHeader(h.key, h.value);
  const f = new URL('../public' + (u.pathname === '/' ? '/index.html' : u.pathname === '/privacy' ? '/privacy.html' : u.pathname), import.meta.url);
  if (!fs.existsSync(f)) { r.statusCode = 404; return r.end(); } r.setHeader('content-type', type[f.pathname.split('.').pop()]); r.end(fs.readFileSync(f)); }).listen(8787, () => console.log('ready'));

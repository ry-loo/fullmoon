import { handle } from '../lib/moon.js';
import { open } from '../lib/db.js';
let DB, secret;
const timerSecret = async () => secret ||= (await DB.prepare("SELECT decrypted_secret s FROM vault.decrypted_secrets WHERE name='moon_timer'").first())?.s;
const run = req => { DB ||= open(process.env.POSTGRES_URL, { ssl: 'require' }); return handle(req, { ...process.env, DB, timerSecret }); };
export const GET = run, POST = run;

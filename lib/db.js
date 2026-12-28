import postgres from 'postgres';
// A small layer over Postgres: ? and ?1 placeholders, and batch() as one transaction
export function open(url, opts = {}) {
  const sql = postgres(url, { prepare: false, max: 3, idle_timeout: 20, connect_timeout: 10, types: { bigint: { to: 20, from: [20], parse: Number, serialize: String } }, ...opts });
  const prepare = text => {
    let n = 0; const q = text.replace(/\?(\d*)/g, (_, d) => '$' + (d || ++n));
    const make = args => ({ q, args, all: async () => ({ results: await sql.unsafe(q, args) }), run: () => sql.unsafe(q, args), first: async () => (await sql.unsafe(q, args))[0] || null });
    return { ...make([]), bind: (...a) => make(a) };
  };
  return { prepare, batch: list => sql.begin(async t => { for (const s of list) await t.unsafe(s.q, s.args); }), end: () => sql.end() };
}

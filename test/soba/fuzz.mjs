import { spawn } from 'child_process'; import { createRequire } from 'module';
const { WebSocket } = createRequire('/home/user/game/package.json')('ws');
const PORT = 41020; const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
let srv, err = '';
async function up() { err = ''; srv = spawn('node', ['dist/server.mjs', String(PORT)], { cwd: '/home/user/game' }); srv.stderr.on('data', (d) => (err += d)); for (let i = 0; i < 100; i++) { await sleep(200); try { if ((await fetch(`http://127.0.0.1:${PORT}/ping`)).ok) return; } catch {} } }
const cli = async (q = '') => { const w = new WebSocket(`ws://127.0.0.1:${PORT}/${q}`); w.m = []; w.on('message', (d, bin) => { if (!bin) w.m.push(JSON.parse(d)); }); w.on('error', () => {}); await new Promise((r) => { w.on('open', r); w.on('close', r); }); return w; };
const hello = async (name = 'A', tok = name) => { const w = await cli(); w.send(JSON.stringify({ t: 'hello', v: 6, name, tok, skin: 1 })); await sleep(150); return w; };
const CASES = {
  chat_obj: ['{"t":"chat","s":{"toString":1}}'],
  hello_name_obj: ['{"t":"hello","v":3,"name":{"toString":null}}'],
  me_name_obj: ['{"t":"me","name":{"toString":0,"valueOf":0}}'],
  u_no_r: ['{"t":"start"}', '{"t":"u","s":99,"e":1,"p":[1,2,3]}'],
  u_p_str: ['{"t":"start"}', '{"t":"u","s":99,"e":1,"p":"abc","r":[0,0]}'],
  set_bots_obj: ['{"t":"set","bots":{"valueOf":1,"toString":1}}'],
  set_speed: ['{"t":"set","speed":1e999,"bots":-5,"diff":99}'],
  start_seed_obj: ['{"t":"start","seed":{"valueOf":1,"toString":1}}'],
  spec_obj: ['{"t":"start"}', '{"t":"spec","id":{"valueOf":1,"toString":1}}'],
  mark_k: ['{"t":"mark","x":1,"z":1,"k":{"valueOf":1,"toString":1}}'],
  garbage: ['{', 'null', '[]', '"x"', '123', '{"t":null}', '{"t":"g","g":[null,1,{"t":"sh"}]}'],
  huge: ['x'.repeat(70000)],
  g_fuzz: ['{"t":"start"}', JSON.stringify({ t: 'g', g: [{ t: 'use', id: 9999 }, { t: 'drop', k: 'bag', id: 'constructor', n: 5 }, { t: 'att', id: 3, s: 7 }, { t: 'det', s: 0, k: '__proto__' }, { t: 'seat', s: 1e9 }, { t: 'enter', v: '__proto__' }, { t: 'pick', i: 'x' }, { t: 'thr', k: 3, p: 'x', v: [] }, { t: 'hit', id: '__proto__', w: 1 }, { t: 'door', i: '__proto__' }, { t: 'rev', id: -1 }, { t: 'fall', d: 'x' }, { t: 'crash', i: 1e999 }] })],
};
const only = process.argv.slice(2);
await up();
for (const [n, msgs] of Object.entries(CASES)) {
  if (only.length && !only.includes(n)) continue;
  if (srv.exitCode !== null) await up();
  const a = await hello('A'); const b = await hello('B'); for (const m of msgs) { a.send(m); await sleep(250); }
  await sleep(200); const dead = srv.exitCode !== null;
  console.log(n, dead ? 'STREZNIK SE JE SESUL code=' + srv.exitCode : 'ok', dead ? (err.match(/(TypeError|RangeError|Error)[^\n]*\n[^\n]*/) || [err.slice(0, 200)])[0].slice(0, 300) : err.slice(0, 300).replace(/\n/g, ' | '), 'A odprt:', a.readyState === 1);
  err = ''; a.close(); b.close(); await sleep(400);
}
srv.kill();

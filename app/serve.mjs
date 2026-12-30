// Strežnik v ločenem procesu aplikacije (utilityProcess)
import fs from 'node:fs'; import path from 'node:path'; import { startServer } from '../server/core.mjs';
const P = process.parentPort, file = path.join(__dirname, 'index.html'); let S = null;
P.on('message', async ({ data }) => { if (data.t === 'start') { try { S = await startServer({ port: data.port || 8080, name: data.name, tries: 20, html: () => fs.readFileSync(file, 'utf8'), log: (...a) => console.error(...a) }); P.postMessage({ t: 'ok', port: S.port, addrs: S.addrs }); } catch (e) { P.postMessage({ t: 'err', s: e.message }); } } else if (data.t === 'stop') { S?.close(); process.exit(0); } });

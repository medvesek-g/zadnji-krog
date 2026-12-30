// Zgradi eno samo datoteko: dist/index.html (+ dist/server.js)
import * as esbuild from 'esbuild'; import fs from 'node:fs';
const min = !process.argv.includes('--dev'), only = process.argv.find((a) => a.startsWith('--entry='))?.slice(8), t = Date.now(); fs.mkdirSync('dist', { recursive: true });
const opt = { bundle: true, write: false, minify: min, format: 'iife', target: 'es2022', logLevel: 'warning', legalComments: 'none' };
const work = (await esbuild.build({ ...opt, entryPoints: ['src/sim/worker.js'] })).outputFiles[0].text; const plug = { name: 'worker', setup(b) { b.onResolve({ filter: /^worker:/ }, () => ({ path: 'w', namespace: 'wk' })); b.onLoad({ filter: /.*/, namespace: 'wk' }, () => ({ contents: 'export default ' + JSON.stringify(work), loader: 'js' })); } };
const loader = { '.glb': 'binary', '.ogg': 'binary', '.mp3': 'binary', '.bin': 'binary', '.webp': 'dataurl', '.css': 'text', '.png': 'dataurl' };
const js = (await esbuild.build({ ...opt, entryPoints: [only || 'src/client/main.js'], plugins: [plug], loader })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const html = fs.readFileSync('src/client/index.html', 'utf8').replace('/*CSS*/', () => fs.existsSync('src/client/style.css') ? fs.readFileSync('src/client/style.css', 'utf8') : '').replace('/*JS*/', () => js); const out = only ? 'dist/' + only.split('/').pop().replace('.js', '.html') : 'dist/index.html'; fs.writeFileSync(out, html);
if (!only) { const s = await esbuild.build({ ...opt, format: 'esm', platform: 'node', minify: false, entryPoints: ['server/server.mjs'], banner: { js: "import{createRequire as __cr}from'module';const require=__cr(import.meta.url);" } }); fs.writeFileSync('dist/server.mjs', s.outputFiles[0].text); }
console.log(out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB', Date.now() - t + ' ms');

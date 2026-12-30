// Zgradi eno samo datoteko: dist/index.html (+ dist/server.js)
import * as esbuild from 'esbuild'; import fs from 'node:fs';
const min = !process.argv.includes('--dev'), only = process.argv.find((a) => a.startsWith('--entry='))?.slice(8), t = Date.now(); fs.mkdirSync('dist', { recursive: true });
const opt = { bundle: true, write: false, minify: min, format: 'iife', target: 'es2022', logLevel: 'warning', legalComments: 'none', define: { __DEV__: String(!min) } };
const work = (await esbuild.build({ ...opt, entryPoints: ['src/sim/worker.js'] })).outputFiles[0].text; const plug = { name: 'worker', setup(b) { b.onResolve({ filter: /^worker:/ }, () => ({ path: 'w', namespace: 'wk' })); b.onLoad({ filter: /.*/, namespace: 'wk' }, () => ({ contents: 'export default ' + JSON.stringify(work), loader: 'js' })); } };
const loader = { '.glb': 'binary', '.ogg': 'binary', '.mp3': 'binary', '.bin': 'binary', '.webp': 'dataurl', '.css': 'text', '.png': 'dataurl' };
const js = (await esbuild.build({ ...opt, entryPoints: [only || 'src/client/main.js'], plugins: [plug], loader })).outputFiles[0].text.replace(/<\/script/gi, '<\\/script');
const font = (w) => ['latin', 'latin-ext'].map((q) => `@font-face{font-family:"Barlow Condensed";font-weight:${w};font-display:block;src:url(data:font/woff2;base64,${fs.readFileSync(`node_modules/@fontsource/barlow-condensed/files/barlow-condensed-${q}-${w}-normal.woff2`).toString('base64')}) format('woff2');unicode-range:${q === 'latin' ? 'U+0000-00FF,U+2000-206F,U+2190-2193,U+2212' : 'U+0100-02BA,U+1E00-1E9F'}}`).join(''); const CSS = only ? '' : [500, 600, 700].map(font).join('') + fs.readFileSync('src/client/style.css', 'utf8');
const html = fs.readFileSync('src/client/index.html', 'utf8').replace('/*CSS*/', () => CSS).replace('/*JS*/', () => js); const out = only ? 'dist/' + only.split('/').pop().replace('.js', '.html') : 'dist/index.html'; fs.writeFileSync(out, html);
if (!only) { const s = await esbuild.build({ ...opt, format: 'esm', platform: 'node', minify: false, entryPoints: ['server/server.mjs'], banner: { js: "import{createRequire as __cr}from'module';const require=__cr(import.meta.url);" } }); fs.writeFileSync('dist/server.mjs', s.outputFiles[0].text); }
console.log(out, (fs.statSync(out).size / 1e6).toFixed(2) + ' MB', Date.now() - t + ' ms');

// aplikacija za Windows: node build.mjs --app -> dist/app (nato electron-builder)
if (process.argv.includes('--app')) {
  fs.mkdirSync('dist/app', { recursive: true }); for (const [i, o] of [['app/main.mjs', 'main.cjs'], ['app/serve.mjs', 'serve.cjs']]) { const r = await esbuild.build({ ...opt, format: 'cjs', platform: 'node', minify: false, external: ['electron'], entryPoints: [i] }); fs.writeFileSync('dist/app/' + o, r.outputFiles[0].text); }
  for (const f of ['preload.cjs', 'package.json', 'icon.png', 'icon.ico', 'splash.bmp']) if (fs.existsSync('app/' + f)) fs.copyFileSync('app/' + f, 'dist/app/' + f); fs.copyFileSync(out, 'dist/app/index.html'); console.log('dist/app');
}

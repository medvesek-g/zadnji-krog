// Razvojna različica: ista igra kot src/client/main.js in skrito okno za prijave Claudu
import './klepet.js';
import '../client/main.js';
import { belezi } from './stanje.js';
belezi(window.__app);

// Ko Claude posodobi stran na claude.ai, se odprta stran naloži na novo. Med tekmo in ob odprtem klepetu to počaka.
const hot = window.claude?.hot, zaseden = () => window.__app.view0 === 'game' || !!document.querySelector('.ck[open]'); let caka = false;
hot?.accept?.((u) => { if (!zaseden()) return void u.restart(); caka = true; u.defer(); });
if (hot?.accept) setInterval(() => { if (caka && !zaseden()) { caka = false; hot.restart(); } }, 1000);

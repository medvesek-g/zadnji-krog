// Obleka igralca po delih. Vsak del je število, cela obleka je polje: [obraz, pokrivalo, zgoraj, spodaj, obutev, nahrbtnik, čelada]
// zgoraj/spodaj: barva, druga barva, vzorec, dolgi rokavi / dolžina hlačnic (0 dolge, 1 kratke, 2 zelo kratke)
export const PAT = { plain: 0, camo: 1, stripes: 2, plaid: 3, dots: 4, hearts: 5, flowers: 6, tux: 7, hero: 8, bones: 9, xmas: 10, cow: 11, leo: 12, vest: 13, jersey: 14, folk: 15, rainbow: 16, side: 17, denim: 18, glitter: 19, check: 20, melon: 21 };
const T = PAT;
export const HATS = ['Brez pokrivala', 'Kapa s šiltom', 'Obrnjena kapa', 'Kapa s cofom', 'Kavbojski klobuk', 'Slamnik', 'Cilinder', 'Kuharska kapa', 'Rojstnodnevni klobuček', 'Božičkova kapa', 'Krona', 'Polhovka', 'Mačja ušesa', 'Samorog', 'Petelinji greben', 'Kapa s propelerjem', 'Prometni stožec', 'Lonec', 'Potica', 'Jajce na oko', 'Kurent'];
export const TOPS = [
  { n: 'Olivna majica', c: 0x8b9a6b, d: 0x5b6846 }, { n: 'Maskirna majica', c: 0x8b9a6b, p: T.camo }, { n: 'Siva majica', c: 0x9a9da0 }, { n: 'Modra majica', c: 0x4f7196 }, { n: 'Rdeča majica', c: 0xa83a32 }, { n: 'Črna majica', c: 0x2b2d30 },
  { n: 'Mornarska majica', c: 0xe9e6dc, d: 0x223a66, p: T.stripes, k: 26, l: 1 }, { n: 'Drvarska srajca', c: 0xb02a24, d: 0x17181a, p: T.plaid, l: 1 }, { n: 'Havajska srajca', c: 0x1f8f95, d: 0xf7e36a, p: T.flowers }, { n: 'Smoking', c: 0x17181c, d: 0xf0efe9, p: T.tux, l: 1 }, { n: 'Superjunak', c: 0x1c4fb8, d: 0xf0c22c, p: T.hero, l: 1 },
  { n: 'Okostnjak', c: 0x131416, d: 0xeceadf, p: T.bones, l: 1 }, { n: 'Babičin pulover', c: 0xa3232b, d: 0xf1eee4, p: T.xmas, l: 1 }, { n: 'Krava', c: 0xf0eee8, d: 0x1b1a19, p: T.cow, l: 1 }, { n: 'Leopard', c: 0xd59a47, d: 0x2b1a0e, p: T.leo, l: 1 }, { n: 'Odsevni jopič', c: 0xd9f02a, d: 0xdfe4e6, p: T.vest }, { n: 'Nogometni dres', c: 0x2f9e4f, d: 0xf4f4f0, p: T.jersey },
  { n: 'Narodna noša', c: 0xf3f0e6, d: 0x8e1f25, p: T.folk, l: 1 }, { n: 'Pižama s srčki', c: 0xf3a6bd, d: 0xc3213f, p: T.hearts, l: 1 }, { n: 'Mavrica', c: 0xffffff, d: 0xffffff, p: T.rainbow, l: 1 }, { n: 'Čebela', c: 0xf3c11d, d: 0x18150f, p: T.stripes, k: 10, l: 1 }, { n: 'Lubenica', c: 0xe2414c, d: 0x2c8b3c, p: T.melon },
];
export const BOTS = [
  { n: 'Olivne hlače', c: 0x6a6d58 }, { n: 'Maskirne hlače', c: 0x7b7f62, p: T.camo }, { n: 'Kavbojke', c: 0x4a6a94, p: T.denim }, { n: 'Črne hlače', c: 0x2c2e33 }, { n: 'Rjave hlače', c: 0x7d6747 }, { n: 'Trenirka', c: 0x9f2430, d: 0xf0efe9, p: T.side }, { n: 'Kratke hlače', c: 0xa8926a, s: 1 },
  { n: 'Spodnjice s srčki', c: 0xf4f1ec, d: 0xd4243f, p: T.hearts, s: 2 }, { n: 'Okostnjak', c: 0x131416, d: 0xeceadf, p: T.bones }, { n: 'Krava', c: 0xf0eee8, d: 0x1b1a19, p: T.cow }, { n: 'Leopard', c: 0xd59a47, d: 0x2b1a0e, p: T.leo }, { n: 'Pižama s srčki', c: 0xf3a6bd, d: 0xc3213f, p: T.hearts }, { n: 'Smoking', c: 0x17181c, d: 0x3a3b42, p: T.side },
  { n: 'Irharice', c: 0x7a4b26, d: 0x3f7a3a, p: T.side, s: 1 }, { n: 'Baletno krilo', c: 0xf5b7cd, g: 'tutu' }, { n: 'Kopalke in račka', c: 0x2374c4, d: 0xf6f2e8, p: T.dots, s: 1, g: 'racka' }, { n: 'Čebela', c: 0xf3c11d, d: 0x18150f, p: T.stripes, k: 10 }, { n: 'Disko hlače', c: 0x8a3fc0, d: 0xf0d9ff, p: T.glitter }, { n: 'Kuharske hlače', c: 0xf2f1ec, d: 0x2a2c30, p: T.check }, { n: 'Mavrica', c: 0xffffff, d: 0xffffff, p: T.rainbow },
];
// obutev: barva, druga barva, h višina škornja ali nogavice, d barva pasu nad obutvijo, g dodatna oblika
export const SHOES = [
  { n: 'Vojaški škornji', c: 0x4b3a2a }, { n: 'Črni škornji', c: 0x26272a }, { n: 'Bele superge', c: 0xeceae4, d: 0xc92f36, p: 1 }, { n: 'Rdeče superge', c: 0xc22a2f, d: 0xf2efe8, p: 1 }, { n: 'Gumijasti škornji', c: 0xf0c419, h: 0.43 }, { n: 'Natikači in bele nogavice', c: 0xf4f3ee, d: 0x20344f, h: 0.33, p: 2 }, { n: 'Neenake nogavice', c: 0xe2552f, d: 0x2f8fd0, h: 0.42, p: 3 }, { n: 'Kavbojski škornji', c: 0x8a4f24, d: 0xe9c98d, h: 0.4, p: 4 },
  { n: 'Copati zajčki', c: 0xf3c3d2, g: 'zajcek' }, { n: 'Copati račke', c: 0xf5cf2d, g: 'racka' }, { n: 'Klovnovski čevlji', c: 0xd3222b, d: 0xf6d33c, g: 'klovn' }, { n: 'Plavuti', c: 0x1fa3b8, g: 'plavut' },
];
export const PACKS = ['Vojaški', 'Mucka', 'Medvedek', 'Panda', 'Žabica', 'Zajček', 'Pikapolonica', 'Želva', 'Lubenica', 'Krof', 'Raketa', 'Angelska krila', 'Potica'];
export const HELMS = ['Vojaška', 'Mucka', 'Medvedek', 'Panda', 'Žabica', 'Zajček', 'Pikapolonica', 'Petelin', 'Viking', 'Samorog', 'Buča', 'Lubenica', 'Morski pes'];
// osnovna barva videza (od daleč)
export const PACKC = [0, 0xf4e6d2, 0xa56a3a, 0xf4f2ec, 0x69b844, 0xf3eef0, 0xc9202c, 0x4f8a3a, 0xe33b48, 0xf284b4, 0xe9ebee, 0xf7f6f1, 0x9a5a28], HELMC = [0, 0xf4e6d2, 0xa56a3a, 0xf4f2ec, 0x69b844, 0xf3eef0, 0xc9202c, 0xf3efe6, 0x8d9399, 0xf6d5ea, 0xe8781e, 0x2f8f3e, 0x6f8798];
export const FACES = 24;
export const PARTS = [['obraz', FACES], ['pokrivalo', HATS.length], ['zgoraj', TOPS.length], ['spodaj', BOTS.length], ['obutev', SHOES.length], ['nahrbtnik', PACKS.length], ['celada', HELMS.length]];
export const partName = (i, v) => (i === 0 ? 'Obraz ' + (v + 1) : i === 1 ? HATS[v] : i === 2 ? TOPS[v].n : i === 3 ? BOTS[v].n : i === 4 ? SHOES[v].n : i === 5 ? PACKS[v] : HELMS[v]);
const h = (n) => HATS.indexOf(n), t = (n) => TOPS.findIndex((q) => q.n === n), b = (n) => BOTS.findIndex((q) => q.n === n), s = (n) => SHOES.findIndex((q) => q.n === n), p = (n) => PACKS.indexOf(n), c = (n) => HELMS.indexOf(n);
// pripravljeni kompleti [pokrivalo, zgoraj, spodaj, obutev, nahrbtnik, čelada]
export const SETS = [
  ['Vojak', [h('Kapa s šiltom'), t('Maskirna majica'), b('Maskirne hlače'), s('Vojaški škornji'), p('Vojaški'), c('Vojaška')]],
  ['Mucka', [h('Mačja ušesa'), t('Pižama s srčki'), b('Pižama s srčki'), s('Copati zajčki'), p('Mucka'), c('Mucka')]],
  ['Na plaži', [h('Slamnik'), t('Havajska srajca'), b('Kopalke in račka'), s('Plavuti'), p('Lubenica'), c('Morski pes')]],
  ['Kuhar v copatih', [h('Kuharska kapa'), t('Siva majica'), b('Kuharske hlače'), s('Copati račke'), p('Potica'), c('Buča')]],
  ['Čebela', [h('Kapa s cofom'), t('Čebela'), b('Čebela'), s('Črni škornji'), p('Angelska krila'), c('Pikapolonica')]],
  ['Okostnjak', [h('Cilinder'), t('Okostnjak'), b('Okostnjak'), s('Črni škornji'), p('Želva'), c('Buča')]],
  ['Superjunak', [h('Krona'), t('Superjunak'), b('Spodnjice s srčki'), s('Gumijasti škornji'), p('Raketa'), c('Viking')]],
  ['Narodnjak', [h('Polhovka'), t('Narodna noša'), b('Irharice'), s('Neenake nogavice'), p('Potica'), c('Petelin')]],
  ['Krava na paši', [h('Kavbojski klobuk'), t('Krava'), b('Krava'), s('Gumijasti škornji'), p('Medvedek'), c('Viking')]],
  ['Labodje jezero', [h('Samorog'), t('Drvarska srajca'), b('Baletno krilo'), s('Vojaški škornji'), p('Zajček'), c('Samorog')]],
  ['Poroka', [h('Cilinder'), t('Smoking'), b('Spodnjice s srčki'), s('Natikači in bele nogavice'), p('Angelska krila'), c('Zajček')]],
  ['Klovn', [h('Kapa s propelerjem'), t('Mavrica'), b('Kuharske hlače'), s('Klovnovski čevlji'), p('Krof'), c('Žabica')]],
  ['Mojster', [h('Prometni stožec'), t('Odsevni jopič'), b('Kavbojke'), s('Gumijasti škornji'), p('Želva'), c('Morski pes')]],
  ['Pustni', [h('Kurent'), t('Leopard'), b('Leopard'), s('Neenake nogavice'), p('Medvedek'), c('Viking')]],
  ['Disko', [h('Obrnjena kapa'), t('Leopard'), b('Disko hlače'), s('Bele superge'), p('Žabica'), c('Žabica')]],
  ['Zajtrk', [h('Jajce na oko'), t('Lubenica'), b('Spodnjice s srčki'), s('Copati zajčki'), p('Krof'), c('Lubenica')]],
];
// iz omrežja ali shranjenih nastavitev: vedno veljavna obleka
export const cleanFit = (f, d = 0) => PARTS.map(([, n], i) => { const v = Array.isArray(f) ? Number(f[i]) : NaN; return Number.isInteger(v) && v >= 0 && v < n ? v : i === 0 ? ((d % n) + n) % n : 0; });
export const randFit = (r) => PARTS.map(([, n]) => Math.floor(r() * n) % n);
// boti: večinoma običajna oblačila, vsak peti smešen
export function botFit(r) {
  const w = (l) => l[Math.floor(r() * l.length) % l.length]; const face = Math.floor(r() * FACES) % FACES; if (r() < 0.2) { const q = SETS[1 + Math.floor(r() * (SETS.length - 1)) % (SETS.length - 1)][1]; return [face, ...q]; }
  return [face, r() < 0.45 ? 0 : w([1, 1, 2, 3, 4, 5]), w([0, 1, 1, 2, 3, 4, 5, 6, 7, 8]), w([0, 1, 1, 2, 2, 3, 4, 5, 6]), w([0, 0, 1, 1, 2, 3, 7]), r() < 0.12 ? 1 + (Math.floor(r() * 12) % 12) : 0, r() < 0.1 ? 1 + (Math.floor(r() * 12) % 12) : 0];
}

// Ročno postavljena karta otoka. x = vzhod, z = jug. Svet je 2400 x 2400 m.
export const WORLD = 2400, HALF = 1200, SEA = 0;
export const MAP_SEED = 7341;

// Imenovane lokacije (tier: kakovost loota 1..3)
export const PLACES = [
  { id: 'city',   name: 'Bežigrad',     x: -90,  z: 70,   r: 215, tier: 2 },
  { id: 'port',   name: 'Luka Pristan', x: 800,  z: 560,  r: 180, tier: 2 },
  { id: 'air',    name: 'Letališče',    x: -560, z: 570,  r: 260, tier: 2 },
  { id: 'mil',    name: 'Vojašnica',    x: 20,   z: -760, r: 170, tier: 3 },
  { id: 'lip',    name: 'Dobrova',      x: 668,  z: -430, r: 200, tier: 2 },
  { id: 'bre',    name: 'Brezje',       x: -660, z: -300, r: 120, tier: 1 },
  { id: 'pow',    name: 'Elektrarna',   x: 840,  z: 60,   r: 130, tier: 2 },
  { id: 'castle', name: 'Stari grad',   x: 240,  z: -290, r: 70,  tier: 3 },
  { id: 'farm',   name: 'Kmetije',      x: 100,  z: 660,  r: 140, tier: 1 },
  { id: 'quarry', name: 'Kamnolom',     x: -860, z: 110,  r: 120, tier: 1 },
  { id: 'saw',    name: 'Žaga',         x: -330, z: -590, r: 85,  tier: 1 },
  { id: 'light',  name: 'Svetilnik',    x: -110, z: 985,  r: 45,  tier: 1 },
  { id: 'fish',   name: 'Ribiška vas',  x: -800, z: -620, r: 95,  tier: 1 },
  { id: 'school', name: 'Stara šola',   x: 235,  z: 265,  r: 80,  tier: 2 },
  { id: 'radar',  name: 'Radar',        x: -400, z: -110, r: 45,  tier: 3 },
  { id: 'ruins',  name: 'Ruševine',     x: 860,  z: -210, r: 60,  tier: 1 },
  { id: 'camp',   name: 'Kamp',         x: 330,  z: 860,  r: 60,  tier: 1 },
];
export const placeById = Object.fromEntries(PLACES.map((p) => [p.id, p]));

// Izravnave terena: pravokotnik (hw, hd, kot) na višini h z mehkim robom
export const FLATS = [
  { id: 'city',   x: -90,  z: 70,   hw: 162, hd: 206, a: 0,     h: 15, b: 95 },
  { id: 'port',   x: 790,  z: 560,  hw: 160, hd: 130, a: 0,     h: 3.4, b: 45 },
  { id: 'air',    x: -560, z: 570,  hw: 270, hd: 130, a: 0.1,   h: 9,  b: 80 },
  { id: 'mil',    x: 20,   z: -760, hw: 150, hd: 115, a: 0,     h: 19, b: 70 },
  { id: 'lip',    x: 668,  z: -430, hw: 196, hd: 150, a: 0,     h: 23, b: 60 },
  { id: 'bre',    x: -660, z: -300, hw: 95,  hd: 85,  a: 0.35,  h: 27, b: 60 },
  { id: 'pow',    x: 840,  z: 60,   hw: 105, hd: 100, a: 0,     h: 9,  b: 60 },
  { id: 'castle', x: 240,  z: -290, hw: 48,  hd: 48,  a: 0.4,   h: 66, b: 60 },
  { id: 'farm',   x: 100,  z: 660,  hw: 130, hd: 105, a: -0.1,  h: 11, b: 70 },
  { id: 'quarry', x: -860, z: 110,  hw: 80,  hd: 70,  a: 0.2,   h: 13, b: 26 },
  { id: 'saw',    x: -330, z: -590, hw: 60,  hd: 52,  a: 0.5,   h: 31, b: 50 },
  { id: 'light',  x: -110, z: 985,  hw: 26,  hd: 26,  a: 0,     h: 11, b: 40 },
  { id: 'fish',   x: -800, z: -620, hw: 75,  hd: 55,  a: -0.7,  h: 3.6, b: 45 },
  { id: 'school', x: 235,  z: 265,  hw: 62,  hd: 52,  a: 0.12,  h: 15, b: 55 },
  { id: 'radar',  x: -400, z: -110, hw: 30,  hd: 28,  a: 0.3,   h: 112, b: 60 },
  { id: 'ruins',  x: 860,  z: -210, hw: 40,  hd: 36,  a: 0.3,   h: 21, b: 45 },
  { id: 'camp',   x: 330 - 60,  z: 870,  hw: 36,  hd: 34,  a: 0.3,   h: 7, b: 45 },
];
placeById.camp.x = 270; placeById.camp.z = 870;

// Poglobljeno morsko dno ob pomolih
export const DREDGE = [{ x: 1010, z: 560, hw: 56, hd: 160, a: 0, h: -6, b: 6 }];

export const HILLS = [
  { x: -390, z: -130, r: 330, h: 100 },
  { x: 240,  z: -290, r: 170, h: 52 },
  { x: 800,  z: -700, r: 260, h: 52 },
  { x: -900, z: 180,  r: 200, h: 46 },
  { x: 640,  z: 230,  r: 170, h: 26 },
  { x: -230, z: 420,  r: 150, h: 24 },
  { x: -520, z: -760, r: 200, h: 34 },
];

// Reka deli otok na zahod in vzhod
export const RIVER = [[330, -1230], [335, -1000], [325, -760], [370, -590], [430, -420], [440, -250], [455, -90], [470, 80], [440, 250], [410, 420], [405, 600], [430, 800], [450, 960], [440, 1230]];
export const RIVER_HW = 15;

export const BRIDGES = [
  { x: 340, z: -690, a: 0.0,  hl: 38, hw: 5, y: 9.5 },
  { x: 462, z: -20,  a: 0.0,  hl: 38, hw: 5, y: 8 },
  { x: 408, z: 520,  a: 0.0,  hl: 38, hw: 5, y: 6.5 },
];

// Ceste: w = širina, t: 'a' asfalt, 'd' makadam
export const ROADS = [
  // letališče -> mesto
  { w: 8, t: 'a', p: [[-330, 560], [-250, 500], [-185, 402], [-90, 335], [-25, 305], [-10, 268]] },
  // mesto -> šola -> srednji most -> elektrarna
  { w: 8, t: 'a', p: [[64, 144], [110, 140], [170, 118], [240, 80], [330, 10], [380, -20], [424, -20], [500, -20], [560, -20], [650, 20], [736, 50]] },
  // mesto -> kmetije
  { w: 8, t: 'a', p: [[-10, 268], [0, 350], [20, 460], [40, 555]] },
  // obvoznica okrog Bežigrada
  { w: 7, t: 'a', p: [[-245, -32], [-262, 20], [-264, 69], [-264, 120], [-262, 165], [-262, 220], [-245, 261]] },
  { w: 7, t: 'a', p: [[64, -22], [130, -10], [200, 25], [240, 80]] },
  // kmetije -> južni most -> luka
  { w: 8, t: 'a', p: [[230, 640], [300, 560], [330, 520], [370, 520], [446, 520], [500, 520], [570, 530], [634, 540]] },
  // luka -> elektrarna -> Lipnica
  { w: 8, t: 'a', p: [[760, 432], [745, 330], [780, 230], [800, 160]] },
  { w: 8, t: 'a', p: [[860, -40], [820, -140], [785, -225], [805, -295], [840, -335]] },
  // Lipnica -> severni most -> vojašnica
  { w: 8, t: 'a', p: [[476, -381], [472, -470], [450, -560], [420, -660], [400, -690], [378, -690], [302, -690], [260, -690], [170, -740]] },
  // Dobrova: 641 proti severu in Horjulska proti mostu
  { w: 7, t: 'a', p: [[634, -564], [592, -628], [510, -668], [425, -667]] },
  { w: 7, t: 'a', p: [[512, -292], [500, -200], [508, -100], [520, -20]] },
  // vojašnica -> žaga -> Brezje
  { w: 7, t: 'a', p: [[-130, -745], [-200, -690], [-250, -640], [-275, -610]] },
  { w: 6, t: 'd', p: [[-390, -575], [-470, -500], [-540, -410], [-590, -370]] },
  // mesto -> vojašnica (mimo grajskega hriba)
  { w: 8, t: 'a', p: [[0, -122], [-20, -170], [-60, -235], [-20, -340], [-40, -480], [-20, -600], [0, -645]] },
  // Brezje -> kamnolom -> letališče
  { w: 7, t: 'a', p: [[-690, -215], [-720, -110], [-760, 0], [-790, 70]] },
  { w: 7, t: 'a', p: [[-830, 185], [-780, 290], [-720, 380], [-690, 450]] },
  // Brezje -> ribiška vas
  { w: 6, t: 'd', p: [[-740, -350], [-780, -440], [-790, -530], [-785, -570]] },
  // mesto -> radar (makadam po hribu)
  { w: 5, t: 'd', p: [[-264, 69], [-300, 72], [-350, 90], [-470, 60], [-520, -30], [-500, -130], [-440, -160], [-400, -140]] },
  // grad
  { w: 5, t: 'd', p: [[-20, -340], [60, -400], [170, -400], [250, -385], [262, -336]] },
  // svetilnik
  { w: 5, t: 'd', p: [[60, 760], [0, 840], [-70, 920], [-105, 965]] },
  // kamp
  { w: 5, t: 'd', p: [[180, 755], [230, 800], [262, 845]] },
  // ruševine
  { w: 5, t: 'd', p: [[820, -140], [850, -170], [860, -190]] },
  // šola
  { w: 7, t: 'a', p: [[240, 80], [250, 150], [242, 215]] },
  { w: 6, t: 'd', p: [[215, 315], [200, 420], [150, 520], [130, 560]] },
];
// samostojne hiše ob cestah: [x, z, kot, tip]
export const LONE = [
  [-255, 455, 0.9, 'cottage'], [-160, 330, 2.6, 'house2'], [-48, 408, 1.4, 'cottage'], [296, 60, 0.4, 'gas'],
  [560, 20, 3.1, 'house2'], [610, -55, 0, 'cottage'], [735, 262, 1.3, 'cottage'], [690, 380, 1.4, 'house2'],
  [745, -262, 0.5, 'cottage'], [418, -590, 1.3, 'cottage'], [250, -735, 3.1, 'cottage'], [-180, -640, 0.6, 'cottage'],
  [-430, -460, 2.4, 'cottage'], [-520, -470, -0.7, 'shed'], [-20, -270, -1.6, 'cottage'], [-95, -400, 1.6, 'house2'], [20, -520, -1.5, 'cottage'],
  [-755, -60, 1.3, 'cottage'], [-690, 320, -1.1, 'house2'], [-815, 250, 1.9, 'cottage'], [-820, -400, 1.4, 'cottage'],
  [-560, 60, 0.4, 'cottage'], [120, -365, 0.2, 'cottage'], [40, 830, -0.7, 'cottage'], [222, 440, -1.4, 'house2'],
  [560, 120, 0.3, 'cottage'], [620, 780, 0.7, 'cottage'], [540, 700, -0.5, 'house2'], [560, 330, 1.1, 'cottage'],
  [-420, 330, -0.4, 'house2'], [-560, 250, 0.9, 'cottage'], [-650, 180, 0.2, 'shed'], [540, -780, 0.4, 'house2'], [700, -640, -0.6, 'cottage'],
  [860, -480, 1.4, 'cottage'], [170, -920, 0.4, 'cottage'], [-160, -930, -0.4, 'house2'], [-560, -640, 0.8, 'cottage'], [-880, -140, 1.7, 'cottage'],
  [-300, 760, 0.3, 'cottage'], [-200, 880, -1.0, 'house2'], [330, 700, 1.6, 'cottage'], [880, 290, -1.5, 'house2'], [138, 103, 0.35, 'gas'],
  [-600, 400, 3.2, 'gas'], [528, -190, -1.57, 'gas'], [300, 380, 0.7, 'barn'], [-480, 180, 0.4, 'barn'], [660, 160, 0.9, 'barn'],
];

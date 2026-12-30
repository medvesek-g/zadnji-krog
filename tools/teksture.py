# Zapakira izbrane CC0 materiale (ambientCG) v assets/tex.bin.  Raba: python3 -I tools/teksture.py <mapa s slikami> [velikost] [kakovost]
# Barva stene = razmerje do povprečja (barvo določi igra), barva tal = prava barva s predpisanim povprečjem; druga slika: normala x,y + hrapavost.
import sys, io, json, struct
import numpy as np
from PIL import Image
SRC = sys.argv[1]; S = int(sys.argv[2]) if len(sys.argv) > 2 else 1024; Q = int(sys.argv[3]) if len(sys.argv) > 3 else 58
# ime: (vir, m/ploščico, kontrast, moč normale, zasuk)
WALL = {
 'plaster': ('Plaster002', 2.6, 1.5, 1.5, 0), 'brick': ('Bricks059', 1.15, .85, 1, 0), 'concrete': ('Concrete034', 3.0, 1.3, 1.2, 0), 'stoneb': ('Bricks084', 2.2, 1.15, 1.1, 0),
 'planks': ('Planks002', 1.5, .9, 1, 1), 'tiles': ('RoofingTiles012B', 2.6, 1.0, 1.0, 0), 'metal': ('MetalPlates014', 2.4, .75, 1, 0), 'corr': ('CorrugatedSteel005', 1.5, .8, .9, 0),
 'parquet': ('WoodFloor051', 2.0, 1.0, 1, 0), 'ftile': ('Tiles002', 1.6, 1.0, 1, 0), 'fabric': ('Fabric066', .55, .8, 1, 0), 'hay': ('Ground072', 1.3, .9, 1, 0), 'bark': ('Bark001', 1.1, .8, 1, 0),
 'rock': ('Rock048', 2.8, .8, 1, 0), 'veneer': ('Wood049', 1.1, .95, .7, 0) }
GROUND = [ # (vir, povprečna barva sRGB, kontrast, moč normale)
 ('trava', 'Grass005', (84, 98, 46), .95, 1), ('zemlja', 'Ground067', (118, 97, 70), .85, 1), ('skala', 'Rock026', (122, 117, 108), .72, 1), ('pesek', 'Ground054', (196, 178, 136), 1.0, 1),
 ('asfalt', 'Asphalt031', (80, 81, 83), .85, 1), ('tlak', 'PavingStones038', (142, 140, 134), .9, 1), ('listje', 'Ground023', (82, 66, 46), .8, 1), ('beton', 'Concrete023', (146, 144, 138), .7, 1), ('makadam', 'Gravel002', (139, 134, 124), .95, 1), ('asfalt2', 'Asphalt022', (74, 75, 76), .9, 1) ]
lin = lambda c: np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)
enc = lambda c: np.where(c <= .0031308, c * 12.92, 1.055 * np.clip(c, 1e-6, None) ** (1 / 2.4) - .055)
def load(i, k, rot):
    a = Image.open(f'{SRC}/{i}_{k}.jpg').convert('RGB').resize((S, S), Image.LANCZOS)
    if rot: a = a.transpose(Image.ROTATE_90)
    return np.asarray(a.transpose(Image.FLIP_TOP_BOTTOM), dtype=np.float32) / 255
def nrm(i, m, rot):
    n = load(i, 'NormalGL', rot)[..., :2] * 2 - 1
    if rot: n = np.stack([-n[..., 1], n[..., 0]], -1)
    n -= n.mean((0, 1)); return np.clip(n * m * .5 + .5, 0, 1)
def avif(a, q, sub): b = io.BytesIO(); Image.fromarray((np.clip(a, 0, 1) * 255 + .5).astype(np.uint8)).save(b, 'AVIF', quality=q, subsampling=sub, speed=4); return b.getvalue()
def soft(r, k): r = np.clip(r, 1e-4, None) ** k; return r / r.mean((0, 1))
SAT = dict(tiles=.3, hay=.5, bark=.45, veneer=.6, parquet=.6, planks=.6, stoneb=.6)
def add(kind, name, scale, c, n): return kind, name, scale, avif(c, Q, '4:2:0'), avif(n, Q - 6, '4:4:4')
def wall(n):
    i, sc, k, m, rot = WALL[n]; r = soft(lin(load(i, 'Color', rot)), k); g = r.mean(-1, keepdims=True); r = g + (r - g) * SAT.get(n, .8); ro = load(i, 'Roughness', rot)[..., :1]
    return add('w', n, sc, enc(np.clip(r / 4, 0, 1)), np.concatenate([nrm(i, m, rot), ro], -1))
def ground(j):
    n, i, col, k, m = GROUND[j]; r = soft(lin(load(i, 'Color', 0)), k); c = np.clip(r * lin(np.array(col, dtype=np.float32) / 255), 0, 1); h = c.mean(-1, keepdims=True); lo, hi = np.percentile(h, [2, 98]); h = np.clip((h - lo) / (hi - lo + 1e-6), 0, 1)
    return add('g', n, 0, enc(c), np.concatenate([nrm(i, m, 0), h], -1))
from multiprocessing import Pool
with Pool(4) as P: R = P.map(wall, WALL, 1) + P.map(ground, range(len(GROUND)), 1)
E = [dict(k=k, n=n, s=c, a=len(a), b=len(b)) for k, n, c, a, b in R]; blob = b''.join(a + b for *_, a, b in R)
H = json.dumps(dict(s=S, e=E), separators=(',', ':')).encode(); open('assets/tex.bin', 'wb').write(struct.pack('<I', len(H)) + H + blob); print('skupaj', (len(H) + len(blob)) / 1e6, 'MB')

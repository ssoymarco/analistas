"""Fotos de los jugadores de fútbol (alineaciones, plantillas, perfiles y líderes): proto/img/fbx<hoja>.webp (hojas de unas 160 fotos, con los
equipos de una misma liga juntos; celdas de 64 px con transparencia) y proto/fbx.json ({id del jugador: [hoja, casilla, tipo]}).
Van en pocas hojas y no una por equipo porque el artefacto admite 512 archivos.

El proveedor manda tres tipos de foto sin decir cuál es cuál; aquí se reconocen mirando la imagen:
  w  retrato sobre un cuadro blanco (9 de cada 10)
  o  foto con su fondo original (campo, pared, publicidad)
  t  recorte con fondo transparente
y su relleno (una silueta gris, siempre el mismo archivo) se descarta: en pantalla va la silueta propia.
Las fotos originales se guardan en api_fb/fotos/ (no van en el repositorio; se vuelven a bajar si faltan: no gastan
consultas de la cuenta, salen del servidor de imágenes del proveedor).
"""
import collections, hashlib, json, math, os, subprocess
from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)); RAW = S + '/api_fb/fotos/'; OUT = S + '/proto/'; CEL, COLS, POR_HOJA = 64, 16, 160
RELLENO = {'430d67fd'}                                                     # huella (md5, 8 letras) del relleno del proveedor
os.makedirs(RAW, exist_ok=True)
F = json.load(open(OUT + 'fb.json')); G = {g[0]: g for g in F['G']}
eq = collections.OrderedDict()                                             # jugador → equipo (el primero con el que aparece)
for gid, d in F['D'].items():
    g = G.get(int(gid))
    if not g or len(d.get('l') or []) != 2: continue
    for s, l in enumerate(d['l']):
        for q in l['xi'] + l['bn']:
            if q[0]: eq.setdefault(q[0], g[5 + s])
for t, x in (F.get('XI') or {}).items():
    for q in x[1]['xi'] + x[1].get('bn', []):
        if q[0]: eq.setdefault(q[0], int(t))
for p, d in json.load(open(OUT + 'fbp.json'))['PL'].items():                 # y los jugadores con perfil (plantillas, líderes): misma hoja, mismo trato
    eq.setdefault(int(p), d['t'])
falta = [p for p in eq if not os.path.exists(f'{RAW}{p}.png') or os.path.getsize(f'{RAW}{p}.png') < 200]
if falta:
    print('bajando', len(falta), 'fotos')
    subprocess.run(['xargs', '-P', '6', '-I{}', 'curl', '-s', '-m', '25', '-o', RAW + '{}.png', 'https://media.api-sports.io/football/players/{}.png'], input='\n'.join(map(str, falta)), text=True)
def tipo(im):
    w, h = im.size; cs = [im.getpixel(p) for p in ((1, 1), (w - 2, 1), (1, h // 2), (w - 2, h // 2))]
    return 't' if all(p[3] < 16 for p in cs) else 'w' if all(p[3] > 240 and min(p[:3]) > 235 for p in cs) else 'o'
lig = {}                                                                   # equipo → liga (para juntar en una hoja a los que juegan entre sí)
for g in F['G']:
    lig.setdefault(g[5], g[1]); lig.setdefault(g[6], g[1])
por = collections.defaultdict(list); n = collections.Counter()
for p, t in eq.items():
    try:
        b = open(f'{RAW}{p}.png', 'rb').read(); assert len(b) > 200
        if hashlib.md5(b).hexdigest()[:8] in RELLENO: n['relleno'] += 1; continue
        im = Image.open(f'{RAW}{p}.png').convert('RGBA')
    except Exception: n['sin foto'] += 1; continue
    k = tipo(im); n[k] += 1; por[t].append((p, k, im.resize((CEL, CEL), Image.LANCZOS)))
hojas = [[]]
for t in sorted(por, key=lambda t: (str(lig.get(t, '')), t)):
    if hojas[-1] and len(hojas[-1]) + len(por[t]) > POR_HOJA: hojas.append([])
    hojas[-1] += por[t]
for f in os.listdir(OUT + 'img'):
    if f.startswith('fbx') and f.endswith('.webp'): os.remove(OUT + 'img/' + f)
kb = 0; P = {}
for h, ims in enumerate(hojas):
    hoja = Image.new('RGBA', (COLS * CEL, math.ceil(len(ims) / COLS) * CEL), (0, 0, 0, 0))
    for i, (p, k, im) in enumerate(ims): hoja.paste(im, ((i % COLS) * CEL, (i // COLS) * CEL)); P[p] = [h, i, k]
    hoja.save(f'{OUT}img/fbx{h}.webp', 'WEBP', quality=72, method=6); kb += os.path.getsize(f'{OUT}img/fbx{h}.webp')
json.dump({'cel': [COLS, CEL], 'P': P}, open(OUT + 'fbx.json', 'w'), separators=(',', ':'))
print('jugadores', len(eq), dict(n), '· hojas', len(hojas), '·', kb // 1024, 'KB ·', 'fbx.json', os.path.getsize(OUT + 'fbx.json') // 1024, 'KB')

"""Arma proto/bb_live.json: la muestra del vivo de béisbol, con las lecturas reales de una medición (bb_medir.py).

Uso: bb_live_prep.py [carpeta o .tar.gz de la medición]      (por omisión, mediciones/bb_lmp_1202)
- Solo entran los juegos de la Liga Mexicana del Pacífico (22): MLB y LMB están fuera de temporada hasta 2027.
- Limpia las lecturas igual que tendrá que hacerlo el servidor: el proveedor a veces sirve durante un minuto una copia
  vieja (los hits o una casilla retroceden y luego vuelven). Un retroceso solo se acepta si dura más de 5 minutos
  (entonces es una corrección del anotador).
- Cada lectura queda como [segundo, entrada (0 = por empezar, 10 = entradas extra, 99 = final), casillas visita, casillas local,
  H, E, H, E (, extra visita, extra local)].
- Récord de cada equipo antes del juego: se calcula con el calendario de la LMP (api_bb/games_22_2026.json).
"""
import io, json, os, subprocess, sys, tarfile, datetime
from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)) + '/'; A = S + 'api_bb/'; IMG = S + 'proto/img/'; OUT = S + 'proto/bb_live.json'
src = sys.argv[1] if len(sys.argv) > 1 else S + 'mediciones/bb_lmp_1202'
if os.path.isdir(src): lines = open(src.rstrip('/') + '/lecturas.jsonl').read().splitlines()
else:
    with tarfile.open(src if os.path.exists(src) else src + '.tar.gz') as tf:
        m = next(x for x in tf.getmembers() if x.name.endswith('lecturas.jsonl')); lines = tf.extractfile(m).read().decode().splitlines()
LMP = 22
# Tabla propia (el proveedor solo da un nombre corto sin acentos): nombre, apodo, siglas y color.
TEAMS = {299: ('Águilas de Mexicali', 'Águilas', 'MXL', '#B5121B'), 300: ('Algodoneros de Guasave', 'Algodoneros', 'GSV', '#1D4F91'), 301: ('Cañeros de Los Mochis', 'Cañeros', 'MOC', '#0B7A3B'),
         302: ('Naranjeros de Hermosillo', 'Naranjeros', 'HMO', '#F26B21'), 303: ('Charros de Jalisco', 'Charros', 'JAL', '#0A2240'), 304: ('Mayos de Navojoa', 'Mayos', 'NAV', '#D62828'),
         305: ('Venados de Mazatlán', 'Venados', 'MZT', '#C8102E'), 306: ('Tomateros de Culiacán', 'Tomateros', 'CUL', '#7A1F2B'), 307: ('Yaquis de Obregón', 'Yaquis', 'OBR', '#0B3D91'),
         1012: ('Jaguares de Nayarit', 'Jaguares', 'NAY', '#C99700')}
ts = lambda s: int(datetime.datetime.strptime(s, '%Y-%m-%dT%H:%M:%SZ').replace(tzinfo=datetime.timezone.utc).timestamp())
by = {}
for l in lines:
    r = json.loads(l); g = r['g']
    if g['league']['id'] == LMP: by.setdefault(g['id'], []).append((ts(r['t']), g))

def snap(g):
    s = g['scores']; st = g['status']['short']; cells = lambda t: [s[t]['innings'][str(i)] for i in range(1, 10)]
    return dict(st=0 if st == 'NS' else 99 if st == 'FT' else int(st[2:]) if st.startswith('IN') else -1, a=cells('away'), h=cells('home'), ax=s['away']['innings']['extra'], hx=s['home']['innings']['extra'],
                aH=s['away']['hits'] or 0, aE=s['away']['errors'] or 0, hH=s['home']['hits'] or 0, hE=s['home']['errors'] or 0)
filled = lambda c: sum(v is not None for v in c)
def behind(x, ok):                 # ¿la lectura retrocede respecto de lo ya aceptado?
    return (x['st'] < ok['st'] or filled(x['a']) < filled(ok['a']) or filled(x['h']) < filled(ok['h']) or any(x[k] < ok[k] for k in ('aH', 'hH', 'aE', 'hE'))
            or tot(x, 'a') < tot(ok, 'a') or tot(x, 'h') < tot(ok, 'h'))
tot = lambda x, k: sum(v or 0 for v in x[k]) + (x[k + 'x'] or 0)
code = lambda c: ''.join('.' if v is None else chr(48 + v) if v < 10 else chr(87 + v) for v in c)       # 0-9, luego a = 10, b = 11…
G = []; stale = 0
for gid, L in sorted(by.items(), key=lambda x: (x[1][0][1]['timestamp'], x[0])):
    L.sort(key=lambda x: x[0]); g0 = L[0][1]; ok = None; R = []; acc = []
    for i, (t, g) in enumerate(L):
        x = snap(g)
        if x['st'] < 0: continue
        if ok and behind(x, ok):
            later = [snap(g2) for t2, g2 in L[i + 1:] if t2 - t <= 300]
            if any(not behind(y, ok) for y in later) or not later and i + 1 < len(L): stale += 1; continue      # copia vieja: se ignora
        ok = x; acc.append((t, x))
    # Entradas extra: el proveedor marca «FT» en cuanto acaba la novena aunque el juego siga empatado, y sigue llenando la casilla
    # «extra». Una lectura FT no es el final si el marcador está empatado o si la casilla extra todavía cambia después.
    for i, (t, x) in enumerate(acc):
        if x['st'] != 99: continue
        tied = tot(x, 'a') == tot(x, 'h'); xs = lambda y: (y['ax'], y['hx'])
        if tied or any(xs(y) != xs(x) for _, y in acc[i + 1:]): x['st'] = 10
    for t, x in acc:
        row = [t, x['st'], code(x['a']), code(x['h']), x['aH'], x['aE'], x['hH'], x['hE']] + ([x['ax'] or 0, x['hx'] or 0] if x['ax'] is not None or x['hx'] is not None else [])
        if not R or R[-1][1:] != row[1:]: R.append(row)
    G.append(dict(id=gid, ts=g0['timestamp'], a=g0['teams']['away']['id'], h=g0['teams']['home']['id'], R=R))

# Récord antes de cada juego, con el calendario de la liga
rec = {}; prev = json.load(open(OUT)) if os.path.exists(OUT) else None
if os.path.exists(A + f'games_{LMP}_2026.json'):
    cal = json.load(open(A + f'games_{LMP}_2026.json'))['response']; t0 = min(g['ts'] for g in G)
    for g in cal:
        if g['status']['short'] != 'FT' or g['timestamp'] >= t0 - 6 * 3600: continue
        a, h = g['scores']['away']['total'], g['scores']['home']['total']
        if a is None or h is None or a == h: continue
        for side, w in (('away', a > h), ('home', h > a)): r = rec.setdefault(g['teams'][side]['id'], [0, 0]); r[0 if w else 1] += 1
elif prev: rec = {int(k): v['r'] for k, v in prev['T'].items() if v.get('r')}

os.makedirs(IMG, exist_ok=True); os.makedirs(A + 'img', exist_ok=True); T = {}
for tid in sorted({t for g in G for t in (g['a'], g['h'])}):
    n, s, a, c = TEAMS[tid]; T[tid] = dict(n=n, s=s, a=a, c=c); f = A + f'img/bb{tid}.png'
    if rec.get(tid): T[tid]['r'] = rec[tid]
    if not os.path.exists(IMG + f'bb{tid}.webp'):
        if not os.path.exists(f) or os.path.getsize(f) < 200: subprocess.run(['curl', '-s', '-m', '25', '-o', f, f'https://media.api-sports.io/baseball/teams/{tid}.png'])
        try: im = Image.open(f).convert('RGBA'); im.thumbnail((96, 96)); im.save(IMG + f'bb{tid}.webp', 'WEBP', quality=85)
        except Exception: T[tid]['nl'] = 1; print('sin logo:', tid, n, file=sys.stderr)
json.dump(dict(lg='Liga Mexicana del Pacífico', lga='LMP', T=T, G=G), open(OUT, 'w'), ensure_ascii=False, separators=(',', ':'))
print(f"{len(G)} juegos, {sum(len(g['R']) for g in G)} lecturas ({stale} copias viejas ignoradas), {os.path.getsize(OUT) / 1024:.1f} KB")
for g in G: print(' ', g['id'], T[g['a']]['a'], '@', T[g['h']]['a'], len(g['R']), 'lecturas · última', g['R'][-1][1:4] if g['R'] else '—')

"""Arma proto/bb.json y los logos (img/bb*.webp) de béisbol desde api_bb/ (bb_fetch.py; si falta, descomprime bb_api.tar.gz).

El proveedor solo da el juego (carreras por entrada, hits, errores), así que casi todo lo demás se calcula aquí o en
bb.js con esos juegos:
- Series: los juegos seguidos contra el mismo rival en la misma casa (así se lee el béisbol). En postemporada, la ronda
  se deduce de las etiquetas del proveedor y de las fechas (llegan mal: comodines y Serie Mundial son las dos «Final»).
- Probabilidad de ganar por entrada: con todas las temporadas del proveedor (bb_fetch.py hist), cuántas veces ganó el
  local según la entrada y la ventaja. Sin historial se conserva la tabla ya guardada en proto/bb.json.
- Historial entre equipos desde 2010 (MLB), 2009 (LMB) y 2013 (LMP).
Tablas propias: abreviatura, apodo, colores, ciudad y estadio de cada equipo de MLB; nombre completo, apodo, zona y
ciudad de cada equipo de LMB (el proveedor los trae por ciudad: «Mexico», «Jalisco», «Laguna»); nombre completo, apodo,
siglas, ciudad, estadio y colores de cada equipo de la LMP. Se revisan cada año.

Liga Mexicana del Pacífico (22), liga de invierno: la temporada «2026» va de octubre de 2026 a enero de 2027.
- Charros de Jalisco juega en las dos ligas mexicanas con el mismo id del proveedor (303). Aquí son dos equipos (uno por
  liga, cada uno con su tabla y sus números) unidos por «club»: se siguen juntos y cada perfil enlaza al otro.
- La temporada regular se juega en dos vueltas y cada una reparte puntos por lugar. El proveedor no da vueltas ni puntos:
  bb.js los calcula con los juegos y con la fecha en que empieza la segunda vuelta (HV).
- El proveedor marca como «cancelados» los juegos a más de unos 12 días (los va pasando a «por jugar» conforme se acercan):
  un cancelado con fecha futura se trata como programado.
- Su historial (bbh_fetch.py, api_bbh/) alimenta su propia probabilidad de ganar por entrada y el historial entre equipos.
"""
import collections, datetime, glob, io, json, os, subprocess, sys, tarfile, time
from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_bb/'; OUT = S + '/proto/'; IMG = OUT + 'img/'; SEASON = 2026
if not os.path.exists(A + f'games_1_{SEASON}.json'): tarfile.open(S + '/bb_api.tar.gz').extractall(S)
L = lambda n: json.load(open(A + n + '.json'))['response']
has = lambda n: os.path.exists(A + n + '.json')

# ── Tablas propias ──
MLB = {  # nombre del proveedor: abreviatura, apodo, color, color alterno, estadio, ciudad
 'Arizona Diamondbacks': ('ARI', 'Diamondbacks', '#A71930', '#30CED8', 'Chase Field', 'Phoenix'), 'Athletics': ('ATH', 'Athletics', '#006B3F', '#EFB21E', 'Sutter Health Park', 'West Sacramento'),
 'Atlanta Braves': ('ATL', 'Braves', '#CE1141', '#13274F', 'Truist Park', 'Atlanta'), 'Baltimore Orioles': ('BAL', 'Orioles', '#DF4601', '#27251F', 'Oriole Park at Camden Yards', 'Baltimore'),
 'Boston Red Sox': ('BOS', 'Red Sox', '#BD3039', '#0C2340', 'Fenway Park', 'Boston'), 'Chicago Cubs': ('CHC', 'Cubs', '#0E3386', '#CC3433', 'Wrigley Field', 'Chicago'),
 'Chicago White Sox': ('CWS', 'White Sox', '#4A4F57', '#C4CED4', 'Rate Field', 'Chicago'), 'Cincinnati Reds': ('CIN', 'Reds', '#C6011F', '#27251F', 'Great American Ball Park', 'Cincinnati'),
 'Cleveland Guardians': ('CLE', 'Guardians', '#00385D', '#E50022', 'Progressive Field', 'Cleveland'), 'Colorado Rockies': ('COL', 'Rockies', '#4B3F9E', '#C4CED4', 'Coors Field', 'Denver'),
 'Detroit Tigers': ('DET', 'Tigers', '#0C2340', '#FA4616', 'Comerica Park', 'Detroit'), 'Houston Astros': ('HOU', 'Astros', '#EB6E1F', '#002D62', 'Daikin Park', 'Houston'),
 'Kansas City Royals': ('KC', 'Royals', '#004687', '#BD9B60', 'Kauffman Stadium', 'Kansas City'), 'Los Angeles Angels': ('LAA', 'Angels', '#BA0021', '#003263', 'Angel Stadium', 'Anaheim'),
 'Los Angeles Dodgers': ('LAD', 'Dodgers', '#005A9C', '#EF3E42', 'Dodger Stadium', 'Los Ángeles'), 'Miami Marlins': ('MIA', 'Marlins', '#00A3E0', '#EF3340', 'loanDepot park', 'Miami'),
 'Milwaukee Brewers': ('MIL', 'Brewers', '#12284B', '#FFC52F', 'American Family Field', 'Milwaukee'), 'Minnesota Twins': ('MIN', 'Twins', '#002B5C', '#D31145', 'Target Field', 'Mineápolis'),
 'New York Mets': ('NYM', 'Mets', '#FF5910', '#002D72', 'Citi Field', 'Nueva York'), 'New York Yankees': ('NYY', 'Yankees', '#0C2340', '#C4CED4', 'Yankee Stadium', 'Nueva York'),
 'Philadelphia Phillies': ('PHI', 'Phillies', '#E81828', '#002D72', 'Citizens Bank Park', 'Filadelfia'), 'Pittsburgh Pirates': ('PIT', 'Pirates', '#FDB827', '#27251F', 'PNC Park', 'Pittsburgh'),
 'San Diego Padres': ('SD', 'Padres', '#7A5A3C', '#FFC425', 'Petco Park', 'San Diego'), 'San Francisco Giants': ('SF', 'Giants', '#FD5A1E', '#27251F', 'Oracle Park', 'San Francisco'),
 'Seattle Mariners': ('SEA', 'Mariners', '#005C5C', '#0C2C56', 'T-Mobile Park', 'Seattle'), 'St.Louis Cardinals': ('STL', 'Cardinals', '#C41E3A', '#0C2340', 'Busch Stadium', 'San Luis'),
 'Tampa Bay Rays': ('TB', 'Rays', '#8FBCE6', '#092C5C', 'Tropicana Field', 'St. Petersburg'), 'Texas Rangers': ('TEX', 'Rangers', '#003278', '#C0111F', 'Globe Life Field', 'Arlington'),
 'Toronto Blue Jays': ('TOR', 'Blue Jays', '#134A8E', '#E8291C', 'Rogers Centre', 'Toronto'), 'Washington Nationals': ('WSH', 'Nationals', '#AB0003', '#14225A', 'Nationals Park', 'Washington'),
 'American League': ('LA', 'Liga Americana', '#BF0D3E', '#041E42', '', ''), 'National League': ('LN', 'Liga Nacional', '#041E42', '#BF0D3E', '', '')}
LMB = {  # id del proveedor: nombre completo, apodo, abreviatura, zona, ciudad
 281: ('Rieleros de Aguascalientes', 'Rieleros', 'AGS', 'Norte', 'Aguascalientes'), 844: ('Bravos de León', 'Bravos', 'LEO', 'Sur', 'León'), 933: ('Caliente de Durango', 'Caliente', 'DUR', 'Norte', 'Durango'),
 282: ('Piratas de Campeche', 'Piratas', 'CAM', 'Sur', 'Campeche'), 809: ('Dorados de Chihuahua', 'Dorados', 'CHI', 'Norte', 'Chihuahua'), 283: ('Tecolotes de los Dos Laredos', 'Tecolotes', 'LAR', 'Norte', 'Nuevo Laredo'),
 303: ('Charros de Jalisco', 'Charros', 'JAL', 'Norte', 'Zapopan'), 285: ('Algodoneros de Unión Laguna', 'Algodoneros', 'LAG', 'Norte', 'Torreón'), 287: ('Diablos Rojos del México', 'Diablos Rojos', 'MEX', 'Sur', 'Ciudad de México'),
 288: ('Acereros de Monclova', 'Acereros', 'MVA', 'Norte', 'Monclova'), 289: ('Sultanes de Monterrey', 'Sultanes', 'MTY', 'Norte', 'Monterrey'), 291: ('Guerreros de Oaxaca', 'Guerreros', 'OAX', 'Sur', 'Oaxaca'),
 292: ('Pericos de Puebla', 'Pericos', 'PUE', 'Sur', 'Puebla'), 914: ('Conspiradores de Querétaro', 'Conspiradores', 'QRO', 'Sur', 'Querétaro'), 293: ('Tigres de Quintana Roo', 'Tigres', 'QR', 'Sur', 'Cancún'),
 294: ('Saraperos de Saltillo', 'Saraperos', 'SAL', 'Norte', 'Saltillo'), 296: ('Olmecas de Tabasco', 'Olmecas', 'TAB', 'Sur', 'Villahermosa'), 297: ('Toros de Tijuana', 'Toros', 'TIJ', 'Norte', 'Tijuana'),
 457: ('El Águila de Veracruz', 'El Águila', 'VER', 'Sur', 'Veracruz'), 298: ('Leones de Yucatán', 'Leones', 'YUC', 'Sur', 'Mérida')}
MLBDIV = {'LA Este': 'BAL BOS NYY TB TOR', 'LA Central': 'CWS CLE DET KC MIN', 'LA Oeste': 'ATH HOU LAA SEA TEX', 'LN Este': 'ATL MIA NYM PHI WSH', 'LN Central': 'CHC CIN MIL PIT STL', 'LN Oeste': 'ARI COL LAD SD SF'}
DIVOF = {a: k.split() for k, v in MLBDIV.items() for a in v.split()}
# Colores de LMB (aproximados, para distinguir a los equipos en las gráficas) y equipos cuyo logo del proveedor no sirve:
# León y Oaxaca traen la imagen de relleno, Durango no existe (404), Querétaro llega vacío y «Mexico» trae el de la selección nacional.
LMBC = {281: ('#14306B', '#B91C1C'), 844: ('#9F1D35', '#1E3A8A'), 933: ('#DC2626', '#111827'), 282: ('#D81E1E', '#111827'), 809: ('#B8922E', '#5B2A86'), 283: ('#17264D', '#C8102E'), 303: ('#0E469A', '#D4A017'),
        285: ('#6B1E2E', '#C9A227'), 287: ('#C8102E', '#111827'), 288: ('#D11F2D', '#8A8D8F'), 289: ('#2A2A7E', '#D22A2A'), 291: ('#C2410C', '#111827'), 292: ('#0B6B3A', '#F2C200'), 914: ('#6D28D9', '#111827'),
        293: ('#1B1464', '#E8531D'), 294: ('#0E6B62', '#C9A227'), 296: ('#2E7D5B', '#7E0E0E'), 297: ('#B62A2A', '#111827'), 457: ('#C8102E', '#111827'), 298: ('#0E5A2A', '#EE620E')}
NOLOGO = {844, 291, 933, 914, 287}
ALIAS = {26: 963, 284: 933, 286: 844}          # mismo equipo con otro id en temporadas anteriores: Oakland Athletics, Generales de Durango y Bravos de León
LG = {1: 'mlb', 21: 'lmb', 22: 'lmp'}
LMP = {  # id del proveedor: nombre completo, apodo, siglas, ciudad, estadio, color, color alterno
 299: ('Águilas de Mexicali', 'Águilas', 'MXL', 'Mexicali', 'El Nido de los Águilas', '#B5121B', '#111827'), 300: ('Algodoneros de Guasave', 'Algodoneros', 'GSV', 'Guasave', 'Estadio Francisco Carranza Limón', '#1D4F91', '#C9A227'),
 301: ('Cañeros de Los Mochis', 'Cañeros', 'MOC', 'Los Mochis', 'Estadio Emilio Ibarra Almada', '#0B7A3B', '#F2C200'), 302: ('Naranjeros de Hermosillo', 'Naranjeros', 'HMO', 'Hermosillo', 'Estadio Fernando Valenzuela', '#F26B21', '#111827'),
 303: ('Charros de Jalisco', 'Charros', 'JAL', 'Zapopan', 'Estadio Panamericano', '#0E469A', '#D4A017'), 304: ('Mayos de Navojoa', 'Mayos', 'NAV', 'Navojoa', 'Estadio Manuel «Ciclón» Echeverría', '#D62828', '#1E3A8A'),
 305: ('Venados de Mazatlán', 'Venados', 'MZT', 'Mazatlán', 'Estadio Teodoro Mariscal', '#C8102E', '#111827'), 306: ('Tomateros de Culiacán', 'Tomateros', 'CUL', 'Culiacán', 'Estadio Tomateros', '#7A1F2B', '#C9A227'),
 307: ('Yaquis de Obregón', 'Yaquis', 'OBR', 'Ciudad Obregón', 'Estadio Yaquis', '#0B3D91', '#D62828'), 1012: ('Jaguares de Nayarit', 'Jaguares', 'NAY', 'Tepic', 'Estadio Coloso del Pacífico', '#C99700', '#111827')}
CLUB = 100000                                  # un club que juega en dos ligas: su equipo de la LMP lleva el id del proveedor + CLUB
LMPID = lambda i: i + CLUB if i in LMB else i
LMP_ALIAS = {1013: 304}                        # 2025-26: la franquicia de Navojoa jugó en Tucson
LMP_V2 = '2026-11-24T12:00:00+00:00'           # empieza la segunda vuelta (la primera cerró el 22-nov)

# ── Logos: del proveedor, a 96 px ──
os.makedirs(IMG, exist_ok=True); os.makedirs(A + 'img', exist_ok=True)
def fetch_img(url, name):
    f = A + 'img/' + name
    if not os.path.exists(f) or os.path.getsize(f) < 200: subprocess.run(['curl', '-s', '-m', '25', '-o', f, url])
    return f
def logo(url, key):
    try: im = Image.open(fetch_img(url, key + '.png')).convert('RGBA')
    except Exception: print('sin logo en el proveedor:', key, file=sys.stderr); return None      # se dibujan sus iniciales
    if im.getextrema()[3][0] == 255:                      # sin transparencia (Diablos Rojos llega en JPG): se quita el fondo blanco desde las esquinas
        from PIL import ImageDraw
        for xy in ((0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1)):
            if min(im.getpixel(xy)[:3]) > 235: ImageDraw.floodfill(im, xy, (255, 255, 255, 0), thresh=40)
    im.thumbnail((96, 96)); im.save(IMG + key + '.webp', 'WEBP', quality=85); return im
# ── Equipos ──
T = {}
for t in L(f'teams_1_{SEASON}'):
    ab, s, c, c2, ven, city = MLB[t['name']]; g = DIVOF.get(ab)
    T[t['id']] = {'n': t['name'].replace('St.Louis', 'St. Louis'), 's': s, 'a': ab, 'c': c, 'c2': c2, 'lg': 'mlb', 'city': city, 'ven': ven,
                  'conf': g[0] if g else '', 'div': g[1] if g else '', 'as': 0 if g else 1}
    logo(t['logo'], f"bb{t['id']}")
for t in L(f'teams_21_{SEASON}'):
    if t['id'] in LMB:
        n, sh, ab, zone, city = LMB[t['id']]; c, c2 = LMBC[t['id']]; T[t['id']] = {'n': n, 's': sh, 'a': ab, 'c': c, 'c2': c2, 'lg': 'lmb', 'city': city, 'ven': '', 'conf': zone, 'div': '', 'as': 0}
        if t['id'] in NOLOGO or logo(t['logo'], f"bb{t['id']}") is None: T[t['id']]['nl'] = 1          # se dibujan sus iniciales con su color
    else: logo(t['logo'], f"bb{t['id']}"); T[t['id']] = {'n': 'Estrellas de la LMB', 's': 'Estrellas LMB', 'a': 'LMB', 'c': '#0F766E', 'c2': '#94A3B8', 'lg': 'lmb', 'city': '', 'ven': '', 'conf': '', 'div': '', 'as': 1}
for t in L(f'teams_22_{SEASON}'):
    n, sh, ab, city, ven, c, c2 = LMP[t['id']]; k = LMPID(t['id'])
    T[k] = {'n': n, 's': sh, 'a': ab, 'c': c, 'c2': c2, 'lg': 'lmp', 'city': city, 'ven': ven, 'conf': 'G', 'div': '', 'as': 0}
    if k != t['id']: T[k].update(im=t['id'], club=t['id'], alt=t['id']); T[t['id']].update(club=t['id'], alt=k)
    if logo(t['logo'], f"bb{t['id']}") is None: T[k]['nl'] = 1
for lid in (1, 21, 22): logo(f'https://media.api-sports.io/baseball/leagues/{lid}.png', f'bbl{lid}')

# ── Juegos de la temporada ──
ST = {'FT': 0, 'NS': 1, 'POST': 2, 'CANC': 3, 'ABD': 4}
def inn(s):
    v = [s['innings'][str(i)] for i in range(1, 10)]
    while v and v[-1] is None: v.pop()
    return v
raw = {}; G = []
for lid in (1, 21, 22):
    for g in L(f'games_{lid}_{SEASON}'):
        a, h = g['teams']['away']['id'], g['teams']['home']['id']
        if lid == 22: a, h = LMPID(a), LMPID(h)
        if a not in T or h not in T: print('equipo desconocido', g['teams'], file=sys.stderr); continue
        sa, sh = g['scores']['away'], g['scores']['home']; st = ST.get(g['status']['short'], 3)
        if lid == 22 and st == 3 and g['timestamp'] > time.time(): st = 1           # «cancelado» con fecha futura: el proveedor aún no lo activa
        if st == 0 and sh['total'] is None: st = 5                                  # «terminado» sin marcador: juego fantasma
        row = [g['id'], g['timestamp'], a, h, st] + ([inn(sa), inn(sh), sa['innings']['extra'], sh['innings']['extra'], sa['hits'], sa['errors'], sh['hits'], sh['errors']] if st == 0 else [])
        if st == 0: assert sum(v or 0 for v in row[5]) + (row[7] or 0) == sa['total'] and sum(v or 0 for v in row[6]) + (row[8] or 0) == sh['total'], g['id']
        raw[g['id']] = g; G.append(row)
G.sort(key=lambda r: (r[1], r[0]))

# ── Series ──
# Temporada regular: en el calendario de cada equipo, juegos seguidos contra el mismo rival y con la misma localía.
SR = []; ser_of = {}
reg = [r for r in G if not raw[r[0]]['week'] and r[4] != 3]
by_team = collections.defaultdict(list)
for r in reg: by_team[r[3]].append(r); by_team[r[2]].append(r)
for t, l in by_team.items():
    cur = None
    for r in l:
        key = (r[2], r[3])
        if cur and cur[0] == key and r[1] - cur[2] < 3.2 * 86400: cur[1].append(r[0]); cur[2] = r[1]
        else:
            cur = [key, [r[0]], r[1]]
            if r[3] == t: SR.append(cur)                                             # la serie se registra una vez, desde el local
        if r[3] != t: pass
# (el visitante ve los mismos juegos; basta con la lista del local)
SR = [['r'] + c[1] for c in SR]
# Postemporada: ronda por etiqueta del proveedor y fechas.
post = [r for r in G if raw[r[0]]['week']]
groups = collections.OrderedDict()
for r in post:
    wk = raw[r[0]]['week']; pair = tuple(sorted((r[2], r[3]))); k = None
    for key in reversed(groups):                                                   # misma etiqueta y mismo cruce, con menos de 6 días entre juegos
        if key[0] == wk and key[1] == pair and r[1] - groups[key][-1][1] < 6 * 86400: k = key; break
    if k is None: k = (wk, pair, r[1]); groups[k] = []
    groups[k].append(r)
for (wk, pair, t0), l in groups.items():
    lid = T[pair[0]]['lg']
    if T[pair[0]]['as'] or T[pair[1]]['as']: kind = 'asg'
    elif lid == 'lmp': kind = {'Quarter-finals': 'q1', 'Semi-finals': 'q2', 'Final': 'q3'}.get(wk, 'q1')
    elif lid == 'mlb':
        firstq = min((k[2] for k in groups if k[0] == 'Quarter-finals' and T[k[1][0]]['lg'] == 'mlb'), default=1e12)
        kind = {'Quarter-finals': 'ds', 'Semi-finals': 'cs'}.get(wk) or ('wc' if t0 < firstq else 'ws')
    else:
        prev = lambda t: any(k[0] == 'Quarter-finals' and t in k[1] and groups[k][-1][1] < t0 for k in groups if k != (wk, pair, t0))
        kind = {'Semi-finals': 'p3', 'Final': 'p4'}.get(wk) or ('p2' if prev(pair[0]) and prev(pair[1]) else 'p1')
    SR.append([kind] + [r[0] for r in l])
SR.sort(key=lambda s: next(r[1] for r in G if r[0] == s[1]))
for k, s in enumerate(SR):
    for gid in s[1:]: ser_of[gid] = k
for r in G: r.append(ser_of.get(r[0], -1))

# ── Temporada siguiente (solo el calendario) ──
N27 = sorted([[g['id'], g['timestamp'], g['teams']['away']['id'], g['teams']['home']['id']] for g in (L(f'games_1_{SEASON + 1}') if has(f'games_1_{SEASON + 1}') else []) if g['teams']['away']['id'] in T and g['teams']['home']['id'] in T and not T[g['teams']['home']['id']]['as']], key=lambda r: r[1])
pre = sorted(g['timestamp'] for g in L(f'games_71_{SEASON + 1}')) if has(f'games_71_{SEASON + 1}') else []

# ── Historial: todas las temporadas del proveedor ──
AH = S + '/api_bbh/'                                       # temporadas anteriores (bbh_fetch.py): de ahí sale el historial de la LMP
hfile = lambda lid, y: A + f'games_{lid}_{y}.json' if has(f'games_{lid}_{y}') else AH + f'games_{lid}_{y}.json'
if not os.path.exists(AH + 'games_22_2025.json') and os.path.exists(S + '/bbh_api.tar.gz'):
    with tarfile.open(S + '/bbh_api.tar.gz') as tf: tf.extractall(S, members=[m for m in tf.getmembers() if '/games_22_' in m.name])
def season_games(lid, y):                                  # temporada regular y postemporada; antes de 2025 la pretemporada de MLB venía mezclada
    gs = [g for g in json.load(open(hfile(lid, y)))['response'] if g['status']['short'] == 'FT' and g['scores']['home']['total'] is not None]
    if lid == 1 and y < 2025:                              # el día inaugural es la fecha desde la que quedan ~2,430 juegos de temporada regular
        regs = sorted(g['timestamp'] for g in gs if not g['week']); n = 900 if y == 2020 else 2430
        cut = regs[max(0, len(regs) - n)]; gs = [g for g in gs if g['week'] or g['timestamp'] >= cut]
    return gs
WP = {}; H = {}; nohist = []
for lid, y0 in ((1, 2010), (21, 2009), (22, 2013)):
    N = collections.Counter(); W = collections.Counter(); meet = collections.defaultdict(list); n = 0; hist = False
    tid = (lambda i: LMPID(LMP_ALIAS.get(i, i))) if lid == 22 else (lambda i: ALIAS.get(i, i))
    for y in range(y0, SEASON + 1):
        if not os.path.exists(hfile(lid, y)): continue
        hist = hist or y < SEASON
        for g in season_games(lid, y):
            ai, hi = (tid(g['teams'][k]['id']) for k in ('away', 'home')); sa, sh = g['scores']['away'], g['scores']['home']
            if ai in T and hi in T and not T[ai]['as'] and not T[hi]['as'] and y < SEASON:
                meet[tuple(sorted((ai, hi)))].append([g['timestamp'], ai, hi, sa['total'], sh['total']])
            if sa['innings']['1'] is None or sh['total'] == sa['total'] or sa['innings']['7'] is None: continue
            seven = sa['innings']['8'] is None and sh['innings']['8'] is None       # juego de 7 entradas: la 7.ª pesa como la 9.ª
            n += 1; lead = 0; hw = sh['total'] > sa['total']
            for i in range(1, 10):
                for half, side in ((0, sa), (1, sh)):
                    v = side['innings'][str(i)]
                    if v is None: continue
                    lead += v if half else -v; k = (i + 2 if seven else i, half, max(-8, min(8, lead))); N[k] += 1; W[k] += hw
    if not hist: nohist.append(LG[lid]); continue
    if n > 3000:
        tb = {}
        for i in range(1, 10):
            for half in (0, 1):
                row = []
                for d in range(-8, 9):
                    num = den = 0
                    for dd, wt in ((d, 1), (d - 1, .25), (d + 1, .25)):            # se suaviza con las ventajas vecinas cuando hay pocos casos
                        if N[(i, half, dd)] and (dd == d or N[(i, half, d)] < 60): num += W[(i, half, dd)] * wt; den += N[(i, half, dd)] * wt
                    row.append(round(num / den, 3) if den else (1 if d > 0 else 0))
                for k in range(1, 17): row[k] = max(row[k], row[k - 1])               # más ventaja nunca da menos probabilidad
                tb[f'{i}{half}'] = row
        WP[LG[lid]] = {'n': n, 'y0': y0, 't': tb}
    for pair, l in meet.items():
        l.sort(); wa = sum((x[3] > x[4]) == (x[1] == pair[0]) for x in l)
        H[f'{pair[0]}-{pair[1]}'] = [wa, len(l) - wa, datetime.datetime.fromtimestamp(l[0][0], datetime.timezone.utc).year, l[-6:][::-1]]
if nohist and os.path.exists(OUT + 'bb.json'):             # sin historial descargado de una liga se conserva lo ya calculado para ella
    old = json.load(open(OUT + 'bb.json')); lgof = lambda k: T[int(k.split('-')[0])]['lg'] if int(k.split('-')[0]) in T else ''
    WP.update({k: v for k, v in old['WP'].items() if k in nohist}); H.update({k: v for k, v in old['H'].items() if lgof(k) in nohist})
    print('sin historial de', nohist, ': se conservan su WP y su H de proto/bb.json')

# ── Momios: lectura del mercado, sin nombres de casas. El proveedor solo los publica el día del juego y los borra a la semana. ──
def read_odds(o):
    """Promedia las casas: probabilidad del local, total de carreras, línea de carreras (±1.5), primeras 5 entradas, 1.ª entrada y entradas extra."""
    def fair(pairs):                                        # [(momio a, momio b)] → probabilidad de a, sin el margen de la casa
        ps = [(1 / a) / (1 / a + 1 / b) for a, b in pairs if a > 1 and b > 1]; return sum(ps) / len(ps) if ps else None
    bets = collections.defaultdict(list)
    for bk in o['bookmakers']:
        for bt in bk['bets']: bets[bt['name']].append({v['value']: float(v['odd']) for v in bt['values']})
    r = {}; ml = fair([(v['Home'], v['Away']) for v in bets['Home/Away'] if 'Home' in v and 'Away' in v])
    if ml is None: return None
    r['ph'] = round(ml * 100)
    lines = collections.Counter()                           # el total donde más y menos pagan casi igual
    for v in bets['Over/Under']:
        for k in v:
            if k.startswith('Over ') and 'Under ' + k[5:] in v and abs(v[k] - v['Under ' + k[5:]]) < .35: lines[float(k[5:])] += 1
    if lines:
        t = lines.most_common(1)[0][0]; r['tot'] = t; ex = ml * 2 - 1                      # reparto del total según quién es favorito
        r['th'] = round(t / 2 + ex * 1.2, 1); r['ta'] = round(t / 2 - ex * 1.2, 1)
    # Línea de carreras: el proveedor escribe la línea siempre desde el local («Home -1.5» contra «Away -1.5» es local −1.5 contra visitante +1.5).
    if ml >= .5: rl = fair([(v['Home -1.5'], v['Away -1.5']) for v in bets['Asian Handicap'] if 'Home -1.5' in v and 'Away -1.5' in v]); fav = 'h'
    else: rl = fair([(v['Away +1.5'], v['Home +1.5']) for v in bets['Asian Handicap'] if 'Home +1.5' in v and 'Away +1.5' in v]); fav = 'a'
    if rl is not None: r['rl'] = [fav, round(rl * 100)]
    f5 = [v for v in bets['1x2 (1st 5 Innings)'] if {'Home', 'Away'} <= set(v)]
    if f5: p = [(1 / v['Home']) / (1 / v['Home'] + 1 / v['Away']) for v in f5]; r['f5'] = round(sum(p) / len(p) * 100)
    r1 = fair([(v['Over 0.5'], v['Under 0.5']) for v in bets['Over/Under (1st Inning)'] if 'Over 0.5' in v and 'Under 0.5' in v])
    if r1 is not None: r['r1'] = round(r1 * 100)
    xi = fair([(v['Yes'], v['No']) for v in bets['Extra Innings'] if 'Yes' in v and 'No' in v])
    if xi is not None: r['xi'] = round(xi * 100)
    return r
O = {}
gids = {r[0] for r in G}
for f in sorted(glob.glob(A + 'odds_*.json')):               # el proveedor borra los momios a la semana: cada descarga se guarda con su fecha (odds_22_2026_1202.json)
    for o in json.load(open(f))['response']:
        r = read_odds(o)
        if r and o['game']['id'] in gids: O[o['game']['id']] = r

out = {'season': SEASON, 'T': T, 'G': G, 'SR': SR, 'N27': N27, 'pre': [pre[0], len(pre)] if pre else None, 'WP': WP, 'H': H, 'O': O,
       'HV': {'lmp': int(datetime.datetime.fromisoformat(LMP_V2).timestamp())}}
json.dump(out, open(OUT + 'bb.json', 'w'), separators=(',', ':'), ensure_ascii=False)
kinds = collections.Counter(s[0] for s in SR)
print('equipos', len(T), 'juegos', len(G), 'series', dict(kinds), '2027', len(N27), 'pares con historial', len(H), 'WP', {k: v['n'] for k, v in WP.items()}, 'bb.json', os.path.getsize(OUT + 'bb.json'))

"""Arma proto/data.json y proto/img/ con las respuestas guardadas de API-Sports F1.
Uso: python3 prep.py <carpeta api> <carpeta img>   (ambas las deja fetch.py; no están en el repositorio)."""
import json, os, sys, re
API, IMG = sys.argv[1].rstrip('/') + '/', sys.argv[2].rstrip('/') + '/'
S = os.path.dirname(os.path.abspath(__file__))
def get(p):
    f = API + p.replace('/', '_').replace('?', '_').replace('&', '_') + '.json'
    return json.load(open(f))['response'] if os.path.exists(f) else None

# Tablas propias: el proveedor trae mal abreviaturas, país y fecha de nacimiento de los novatos.
DRV = {4:('Fernando Alonso','Alonso','ALO','ES'),5:('Valtteri Bottas','Bottas','BOT','FI'),6:('Nico Hülkenberg','Hülkenberg','HUL','DE'),
 10:('Sergio Pérez','Pérez','PER','MX'),20:('Lewis Hamilton','Hamilton','HAM','GB'),24:('Carlos Sainz','Sainz','SAI','ES'),
 25:('Max Verstappen','Verstappen','VER','NL'),28:('Esteban Ocon','Ocon','OCO','FR'),31:('Lance Stroll','Stroll','STR','CA'),
 34:('Charles Leclerc','Leclerc','LEC','MC'),36:('Pierre Gasly','Gasly','GAS','FR'),49:('Lando Norris','Norris','NOR','GB'),
 50:('Alexander Albon','Albon','ALB','TH'),51:('George Russell','Russell','RUS','GB'),82:('Yuki Tsunoda','Tsunoda','TSU','JP'),
 89:('Liam Lawson','Lawson','LAW','NZ'),94:('Jack Doohan','Doohan','DOO','AU'),97:('Oscar Piastri','Piastri','PIA','AU'),
 99:('Frederik Vesti','Vesti','VES','DK'),100:('Isack Hadjar','Hadjar','HAD','FR'),101:('Oliver Bearman','Bearman','BEA','GB'),
 104:('Ayumu Iwasa','Iwasa','IWA','JP'),105:('Franco Colapinto','Colapinto','COL','AR'),106:('Kimi Antonelli','Antonelli','ANT','IT'),
 108:('Luke Browning','Browning','BRO','GB'),109:('Ryo Hirakawa','Hirakawa','HIR','JP'),110:('Gabriel Bortoleto','Bortoleto','BOR','BR'),
 111:('Dino Beganovic','Beganovic','BEG','SE'),114:('Arvid Lindblad','Lindblad','LIN','GB'),115:('Paul Aron','Aron','ARO','EE'),
 117:('Jak Crawford','Crawford','CRA','US'),119:('Leonardo Fornaroli','Fornaroli','FOR','IT'),120:('Colton Herta','Herta','HER','US'),
 123:('Jak Crawford','Crawford','CRA','US'),124:('Nikola Tsolov','Tsolov','TSO','BG'),125:('Gabriele Minì','Minì','MIN','IT'),
 126:('Freddie Slater','Slater','SLA','GB'),127:('Rafael Câmara','Câmara','CAM','BR')}
# Números de auto de 2026 (tabla propia: el proveedor los trae del año anterior) y fechas de nacimiento que llegan mal.
NUM = {82:22,109:50,127:51,49:1,25:3,106:12,51:63,20:44,34:16,97:81,100:6,89:30,114:41,36:10,105:43,101:87,28:31,110:5,6:27,24:55,50:23,4:14,31:18,10:11,5:77}
BORN = {105:('2003-05-27','Pilar, Argentina'),110:('2004-10-14','São Paulo, Brasil'),114:('2007-08-08','Londres, Reino Unido')}
TEAM = {5:('Mercedes','#27F4D2'),3:('Ferrari','#E8002D'),1:('Red Bull','#3671C6'),2:('McLaren','#FF8000'),7:('Racing Bulls','#6692FF'),
 13:('Alpine','#FF87BC'),14:('Haas','#B6BABD'),20:('Audi','#FF4A1C'),12:('Williams','#1868DB'),17:('Aston Martin','#229971'),19:('Cadillac','#C9A227')}
GP = {1:('Australia','🇦🇺','Melbourne'),4:('China','🇨🇳','Shanghái'),19:('Japón','🇯🇵','Suzuka'),2:('Baréin','🇧🇭','Sakhir'),
 32:('Arabia Saudita','🇸🇦','Yeda'),34:('Miami','🇺🇸','Miami'),9:('Canadá','🇨🇦','Montreal'),7:('Mónaco','🇲🇨','Montecarlo'),
 6:('Barcelona','🇪🇸','Barcelona'),11:('Austria','🇦🇹','Spielberg'),12:('Gran Bretaña','🇬🇧','Silverstone'),15:('Bélgica','🇧🇪','Spa-Francorchamps'),
 14:('Hungría','🇭🇺','Budapest'),5:('Países Bajos','🇳🇱','Zandvoort'),16:('Italia','🇮🇹','Monza'),216:('España','🇪🇸','Madrid'),
 8:('Azerbaiyán','🇦🇿','Bakú'),17:('Singapur','🇸🇬','Marina Bay'),20:('Estados Unidos','🇺🇸','Austin'),21:('México','🇲🇽','Ciudad de México'),
 22:('Brasil','🇧🇷','São Paulo'),35:('Las Vegas','🇺🇸','Las Vegas'),33:('Qatar','🇶🇦','Lusail'),23:('Abu Dabi','🇦🇪','Yas Marina')}
FULL = {6:'Gran Premio de Barcelona-Cataluña', 34:'Gran Premio de Miami', 35:'Gran Premio de Las Vegas', 20:'Gran Premio de Estados Unidos', 5:'Gran Premio de los Países Bajos'}
KIND = {'1st Practice':'fp1','2nd Practice':'fp2','3rd Practice':'fp3','Sprint':'spr','Race':'race'}
num = lambda s: float(re.sub(r'[^0-9.]', '', s)) if s and re.search(r'\d', s) else None

def rows(rid):
    return [[x['driver']['id'], (x['team'] or {}).get('id'), x['position'], x['time'], x['gap'], x['laps'], int(x['grid']) if x['grid'] and str(x['grid']).isdigit() else None, x['pits']] for x in get(f'rankings/races?race={rid}') or []]
def merged(parts):          # Q1/Q2/Q3 (o los tres tramos de la clasificación sprint) en una sola tabla
    res = [rows(p['id']) for p in parts]; best = {}; order = []
    for n, r in reversed(list(enumerate(res))):
        for x in r:
            best.setdefault(x[0], {'t': x[1], 'laps': 0, 'q': [None, None, None]})['q'][n] = x[3]
            if x[0] not in order: order.append(x[0])
    return [[d, best[d]['t'], i + 1] + best[d]['q'] for i, d in enumerate(order)]

def weekend(rs):
    rs.sort(key=lambda r: r['date']); out = []; q = {}
    for r in rs:
        st = {'Completed':'done','Cancelled':'canc'}.get(r['status'], 'sched'); t = r['type']
        if 'Qualifying' in t or 'Shootout' in t:
            k = 'sq' if 'Shootout' in t else 'q'
            if k not in q: q[k] = {'k': k, 'id': r['id'], 'd': r['date'], 'st': st, 'parts': []}; out.append(q[k])
            q[k]['parts'].append(r); q[k]['st'] = st; continue
        s = {'k': KIND[t], 'id': r['id'], 'd': r['date'], 'st': st}
        if st == 'done':
            s['R'] = rows(r['id'])
            if s['k'] in ('race', 'spr'):
                s['laps'] = r['laps']['total']; s['dist'] = num(r['distance'])
                if r['fastest_lap']['time']: s['fl'] = [r['fastest_lap']['driver']['id'], r['fastest_lap']['time']]
                s['grid'] = [[x['driver']['id'], (x['team'] or {}).get('id'), x['position'], x['time']] for x in get(f"rankings/startinggrid?race={r['id']}") or []]
                s['fast'] = [[x['driver']['id'], x['position'], x['lap'], x['time'], num(x['avg_speed'])] for x in get(f"rankings/fastestlaps?race={r['id']}") or []]
                s['pits'] = [[x['driver']['id'], x['stops'], x['lap'], x['time'], x['total_time']] for x in get(f"pitstops?race={r['id']}") or []]
                if s['pits'] and not any(x[7] for x in s['R']):      # recién terminada: la tabla aún trae 0 paradas y las paradas ya están
                    n = {}
                    for x in s['pits']: n[x[0]] = max(n.get(x[0], 0), x[1] or 0)
                    for x in s['R']: x[7] = n.get(x[0], 0)
        elif s['k'] == 'race': s['laps'] = r['laps']['total']
        out.append(s)
    for s in out:
        if 'parts' in s:
            p = s.pop('parts'); s['ids'] = [x['id'] for x in p]; s['pd'] = [x['date'] for x in p]
            if s['st'] == 'done': s['R'] = merged(p)
    return out

R26, R25 = get('races?season=2026'), get('races?season=2025')
circ = {c['id']: c for c in get('circuits')}
groups = []
for r in sorted(R26, key=lambda r: r['date']):       # un fin de semana = misma competencia y fechas seguidas (Baréin aparece dos veces)
    g = next((g for g in groups if g['comp'] == r['competition']['id'] and abs((__import__('datetime').datetime.fromisoformat(r['date']) - __import__('datetime').datetime.fromisoformat(g['rs'][0]['date'])).days) < 6), None)
    if not g: g = {'comp': r['competition']['id'], 'rs': []}; groups.append(g)
    g['rs'].append(r)
prev = {}
for r in R25:
    if r['type'] == 'Race' and r['status'] == 'Completed':
        res = get(f"rankings/races?race={r['id']}") or []; grid = get(f"rankings/startinggrid?race={r['id']}") or []
        prev[r['competition']['id']] = {'y': 2025, 'pod': [x['driver']['id'] for x in res[:3]], 'pole': [grid[0]['driver']['id'], grid[0]['time']] if grid else None}
G = []; rnd = 0
for g in groups:
    n, fl, city = GP[g['comp']]; c = circ[g['rs'][0]['circuit']['id']]; canc = all(r['status'] == 'Cancelled' for r in g['rs'])
    if not canc: rnd += 1
    e = {'k': g['comp'], 'r': None if canc else rnd, 'n': n, 'full': FULL.get(g['comp'], 'Gran Premio de ' + n), 'fl': fl, 'city': city, 'cid': c['id'], 'circ': c['name'],
         'C': {'laps': c['laps'], 'len': num(c['length']), 'dist': num(c['race_distance']), 'rec': c['lap_record'] if c['lap_record']['time'] else None, 'first': c['first_grand_prix'], 'cap': c['capacity'] or None},
         'S': weekend(g['rs'])}
    if c['id'] == 62: e.update(n='Baréin', full='Gran Premio de Baréin en Malasia', fl='🇲🇾', city='Sepang')
    if canc: e['x'] = 1
    elif g['comp'] in prev and c['id'] != 62: e['prev'] = prev[g['comp']]
    G.append(e)
NAMES = {}
for y in range(2025, 2011, -1):                # ganadores anteriores en el mismo circuito (podio y pole)
    for r in (get(f'races?season={y}') if y == 2025 else get(f'races?season={y}&type=Race')) or []:
        if r['type'] != 'Race' or r['status'] != 'Completed': continue
        res = get(f"rankings/races?race={r['id']}") or []; grid = get(f"rankings/startinggrid?race={r['id']}") or []
        if len(res) < 3: continue
        for x in res[:3] + grid[:1]: NAMES[x['driver']['id']] = (x['driver']['name'], x['driver']['abbr'])
        for g in G:
            if g['cid'] == r['circuit']['id'] and not g.get('x'):
                g.setdefault('H', []).append([y] + [x['driver']['id'] for x in res[:3]] + [grid[0]['driver']['id'] if grid else None])
if os.path.exists(S + '/hist_f1.json'):          # 2012-2024 ya no cambian: guardados aparte para no volver a pedir 13 temporadas
    HF = json.load(open(S + '/hist_f1.json'))
    for i, n in HF['N'].items(): NAMES.setdefault(int(i), tuple(n))
    for g in G:
        if g.get('x'): continue
        have = {h[0] for h in g.get('H', [])}; add = [h for h in HF['H'].get(str(g['cid']), []) if h[0] not in have]
        if add: g['H'] = sorted(g.get('H', []) + add, key=lambda h: -h[0])
used = {x[0] for g in G for s in g['S'] for x in s.get('R', [])} | {d for p in prev.values() for d in p['pod']} | {x['driver']['id'] for x in get('rankings/drivers?season=2026')} | {d for g in G for h in g.get('H', []) for d in h[1:] if d}
from PIL import Image
def webp(src, dst, w):
    try: im = Image.open(IMG + src).convert('RGBA')
    except Exception: return int(os.path.exists(S + '/proto/img/' + dst))      # sin el original: se queda la imagen ya armada
    if im.width > w: im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(S + '/proto/img/' + dst, 'WEBP', quality=82, method=6); return 1
D = {}
for i in sorted(used):
    p = (get(f'drivers?id={i}') or [{}])[0]; pn = p.get('name') or NAMES.get(i, ('?', None))[0]
    n = DRV.get(i) or (pn, pn.replace(' Jr', '').split()[-1], p.get('abbr') or NAMES.get(i, (0, None))[1] or pn[:3].upper(), None)
    D[i] = {'n': n[0], 's': n[1], 'a': n[2], 'cc': n[3], 'img': webp(f'd{i}.png', f'd{i}.webp', 150)}
    if i in NUM: D[i]['num'] = NUM[i]
    if p.get('grands_prix_entered') is not None:                      # ficha de trayectoria (solo pilotos con datos)
        bd, bp = BORN.get(i, (p.get('birthdate'), p.get('birthplace')))
        hb = p.get('highest_race_finish') or {}
        D[i]['pf'] = {'born': bd, 'place': bp, 'gp': p['grands_prix_entered'], 'wc': p['world_championships'], 'pod': p['podiums'], 'pts': p['career_points'],
                      'best': [hb.get('position'), hb.get('number')], 'grid': p.get('highest_grid_position'),
                      'teams': [[t['season'], (t['team'] or {}).get('id'), (t['team'] or {}).get('name')] for t in p.get('teams', []) if t['team'] and t['team'].get('id')]}
T = {}
for i, (n, c) in TEAM.items():
    webp(f't{i}.png', f't{i}.webp', 120); p = next(t for t in get('teams') if t['id'] == i); hb = p.get('highest_race_finish') or {}
    T[i] = {'n': n, 'c': c, 'full': p['name'], 'base': p['base'], 'first': p['first_team_entry'], 'wc': p['world_championships'], 'best': [hb.get('position'), hb.get('number')],
            'poles': p['pole_positions'], 'fl': p['fastest_laps'], 'pres': p['president'], 'dir': p['director'], 'tec': p['technical_manager'], 'chassis': p['chassis'], 'engine': p['engine']}
for g in G: webp(f"c{g['cid']}.png", f"c{g['cid']}.webp", 532)
ST = {'d': [[x['driver']['id'], (x['team'] or {}).get('id'), x['points'] or 0, x['wins'] or 0] for x in get('rankings/drivers?season=2026')],
      't': [[x['team']['id'], x['points'] or 0] for x in get('rankings/teams?season=2026')]}
json.dump({'season': 2026, 'D': D, 'T': T, 'G': G, 'ST': ST}, open(S + '/proto/data.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('GP', len(G), 'rondas', rnd, 'pilotos', len(D), 'data.json', os.path.getsize(S + '/proto/data.json'))

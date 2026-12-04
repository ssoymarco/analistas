"""Arma proto/nfl.json y las imágenes de la NFL desde las respuestas guardadas del proveedor (api_nfl/).

api_nfl/ no está en el repositorio como carpeta: viene comprimida en nfl_api.tar.gz (se descomprime sola).
La baja nfl_fetch.py: calendario 2026, tabla, planteles, bajas y el detalle de los partidos de las semanas pedidas
(anotaciones, estadísticas de equipo y de jugadores). Las fotos de jugadores van en una hoja por equipo (img/afs*.webp).
Al final llama a nfl_vivo.py, que agrega el partido medido en vivo (mediciones/nfl_<id>.tar.gz).
"""
import glob, hashlib, json, os, re, subprocess, tarfile, shutil
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_nfl/'; IMG = S + '/proto/img/'
if not os.path.isdir(A) and os.path.exists(S + '/nfl_api.tar.gz'): tarfile.open(S + '/nfl_api.tar.gz').extractall(S)
os.makedirs(A + 'img', exist_ok=True)
def load(f):
    try: return json.load(open(A + f))['response']
    except Exception: return None

# Tabla propia: abreviatura, apodo, conferencia, división y dos colores (principal y alterno) que se leen en claro y oscuro.
TEAMS = {
 'Arizona Cardinals': ('ARI', 'Cardinals', 'NFC', 'Oeste', '#B02A4C', '#FFB612'), 'Atlanta Falcons': ('ATL', 'Falcons', 'NFC', 'Sur', '#C2203A', '#A5ACAF'),
 'Baltimore Ravens': ('BAL', 'Ravens', 'AFC', 'Norte', '#6A4FC9', '#B8962E'), 'Buffalo Bills': ('BUF', 'Bills', 'AFC', 'Este', '#1D5FD6', '#C60C30'),
 'Carolina Panthers': ('CAR', 'Panthers', 'NFC', 'Sur', '#0085CA', '#A5ACAF'), 'Chicago Bears': ('CHI', 'Bears', 'NFC', 'Norte', '#E0561B', '#3A5A9B'),
 'Cincinnati Bengals': ('CIN', 'Bengals', 'AFC', 'Norte', '#FB4F14', '#A1A1A4'), 'Cleveland Browns': ('CLE', 'Browns', 'AFC', 'Norte', '#F0582A', '#8B5A2B'),
 'Dallas Cowboys': ('DAL', 'Cowboys', 'NFC', 'Este', '#3B6FD4', '#869397'), 'Denver Broncos': ('DEN', 'Broncos', 'AFC', 'Oeste', '#FB4F14', '#2E5DAA'),
 'Detroit Lions': ('DET', 'Lions', 'NFC', 'Norte', '#0076B6', '#B0B7BC'), 'Green Bay Packers': ('GB', 'Packers', 'NFC', 'Norte', '#2E7D4F', '#FFB612'),
 'Houston Texans': ('HOU', 'Texans', 'AFC', 'Sur', '#B5273C', '#3A5A9B'), 'Indianapolis Colts': ('IND', 'Colts', 'AFC', 'Sur', '#2A6FD0', '#A2AAAD'),
 'Jacksonville Jaguars': ('JAX', 'Jaguars', 'AFC', 'Sur', '#0A8FA3', '#D7A22A'), 'Kansas City Chiefs': ('KC', 'Chiefs', 'AFC', 'Oeste', '#E31837', '#FFB81C'),
 'Las Vegas Raiders': ('LV', 'Raiders', 'AFC', 'Oeste', '#A5ACAF', '#6B7280'), 'Los Angeles Chargers': ('LAC', 'Chargers', 'AFC', 'Oeste', '#0080C6', '#FFC20E'),
 'Los Angeles Rams': ('LAR', 'Rams', 'NFC', 'Oeste', '#2A5BD7', '#FFD100'), 'Miami Dolphins': ('MIA', 'Dolphins', 'AFC', 'Este', '#008E97', '#FC4C02'),
 'Minnesota Vikings': ('MIN', 'Vikings', 'NFC', 'Norte', '#6F3FC0', '#FFC62F'), 'New England Patriots': ('NE', 'Patriots', 'AFC', 'Este', '#C60C30', '#3A5A9B'),
 'New Orleans Saints': ('NO', 'Saints', 'NFC', 'Sur', '#C9B27F', '#8A7B55'), 'New York Giants': ('NYG', 'Giants', 'NFC', 'Este', '#2253C4', '#A71930'),
 'New York Jets': ('NYJ', 'Jets', 'AFC', 'Este', '#1F8A5B', '#A5ACAF'), 'Philadelphia Eagles': ('PHI', 'Eagles', 'NFC', 'Este', '#11808A', '#A5ACAF'),
 'Pittsburgh Steelers': ('PIT', 'Steelers', 'AFC', 'Norte', '#FFB612', '#A5ACAF'), 'San Francisco 49ers': ('SF', '49ers', 'NFC', 'Oeste', '#C62828', '#B3995D'),
 'Seattle Seahawks': ('SEA', 'Seahawks', 'NFC', 'Oeste', '#69BE28', '#3A6FB0'), 'Tampa Bay Buccaneers': ('TB', 'Buccaneers', 'NFC', 'Sur', '#D50A0A', '#9C8F82'),
 'Tennessee Titans': ('TEN', 'Titans', 'AFC', 'Sur', '#4B92DB', '#C8102E'), 'Washington Commanders': ('WAS', 'Commanders', 'NFC', 'Este', '#9A2D3F', '#FFB612')}

def fetch_img(url, name):
    f = A + 'img/' + name
    if not os.path.exists(f) or os.path.getsize(f) < 200: subprocess.run(['curl', '-s', '-m', '20', '-o', f, url])
    return f
def logo(tid, url):
    try: im = Image.open(fetch_img(url, f't{tid}.png')).convert('RGBA'); im.thumbnail((96, 96)); im.save(IMG + f'af{tid}.webp', 'WEBP', quality=85)
    except Exception as e: print('sin logo', tid, e)
def md5(f):
    try: return hashlib.md5(open(f, 'rb').read()).hexdigest()
    except Exception: return None
def face(pid, url):                        # retrato 250×194 con fondo transparente: se recorta al cuadro central
    try:
        f = fetch_img(url, f'p{pid}.png')
        if md5(f) in NOPIC: return None    # «image not available»: el proveedor manda la misma imagen de relleno
        im = Image.open(f).convert('RGBA')
        if im.getbbox() is None: return None
        w, h = im.size; s = min(w, h); return im.crop(((w - s) // 2, 0, (w - s) // 2 + s, s)).resize((CELL, CELL), Image.LANCZOS)
    except Exception: return None
CELL, COLS, NOPIC = 64, 10, set()

# ── Calendario: pretemporada, 18 semanas y postemporada (el proveedor deja la postemporada sin equipos hasta que se define) ──
games = sorted((g for g in load('games_2026.json') if g['league']['id'] == 1 and g['teams']['home']['id'] and g['teams']['away']['id']), key=lambda g: g['game']['date']['timestamp'])
STG = {'Pre Season': 'pre', 'Regular Season': 'reg', 'Post Season': 'post'}
POST = {'Wild Card': 'Comodines', 'Divisional Round': 'Ronda divisional', 'Conference Championships': 'Campeonatos de conferencia', 'Super Bowl': 'Super Bowl', 'Pro Bowl': 'Pro Bowl', 'Hall of Fame Weekend': 'Salón de la Fama'}
def rlabel(stage, week):
    m = re.search(r'\d+', week)
    return POST.get(week) or (f'Semana {m.group()}' if stage == 'Regular Season' else f'Pretemporada {m.group()}')
T, G, R, rk = {}, [], [], {}
homev = {}
for g in games:
    if g['game']['stage'] == 'Regular Season': homev.setdefault(g['teams']['home']['id'], Counter())[g['game']['venue']['name']] += 1
for g in games:
    for side in ('home', 'away'):
        t = g['teams'][side]
        if t['id'] not in T and t['name'] in TEAMS:
            a, s, conf, div, c, c2 = TEAMS[t['name']]; T[t['id']] = {'n': t['name'], 's': s, 'a': a, 'conf': conf, 'div': div, 'c': c, 'c2': c2}; logo(t['id'], t['logo'])
    key = (g['game']['stage'], g['game']['week'])
    if key not in rk: rk[key] = len(R); R.append({'lab': rlabel(*key), 'st': STG[key[0]]})
    q = lambda sc: [sc[f'quarter_{k}'] or 0 for k in range(1, 5)] + ([sc['overtime']] if sc['overtime'] is not None else [])
    played = g['scores']['home']['total'] is not None; h = g['teams']['home']['id']
    x = {'id': g['game']['id'], 'r': rk[key], 'ts': g['game']['date']['timestamp'], 'venue': g['game']['venue']['name'], 'city': g['game']['venue']['city'], 'st': g['game']['status']['short'],
         'h': h, 'a': g['teams']['away']['id'], 'hq': q(g['scores']['home']) if played else None, 'aq': q(g['scores']['away']) if played else None}
    if h in homev and g['game']['venue']['name'] and g['game']['venue']['name'] != homev[h].most_common(1)[0][0]: x['nv'] = 1      # sede distinta a la habitual del local
    G.append(x)

# ── Tabla ──
ST = {}
for s in load('standings_2026.json') or []:
    ST[s['team']['id']] = {'w': s['won'], 'l': s['lost'], 't': s['ties'], 'pf': s['points']['for'], 'pa': s['points']['against'], 'pos': s['position'], 'home': s['records']['home'], 'road': s['records']['road'],
                           'conf': s['records']['conference'], 'div': s['records']['division'], 'stk': s['streak']}

# ── Jugadores: ficha suelta (players?id=), plantel 2026 del equipo o, a falta de ambos, el de 2024 ──
ros = {}
for f in glob.glob(A + 'players_*_2024.json'):
    for p in json.load(open(f))['response']: ros[p['id']] = dict(p, old=1)
for f in glob.glob(A + 'player_*.json') + glob.glob(A + 'players_*_2026.json'):
    for p in json.load(open(f))['response']: ros[p['id']] = p
def cm(h):
    m = re.match(r"(\d+)' ?(\d+)", h or ''); return round((int(m.group(1)) * 12 + int(m.group(2))) * 2.54) if m else None
def kg(w):
    m = re.match(r'(\d+)', w or ''); return round(int(m.group(1)) * 0.4536) if m else None
P, PIC = {}, {}
def player(pid, name, img, tid):
    if pid in P: return
    r = ros.get(pid, {}); P[pid] = {'n': r.get('name') or name, 'pos': r.get('position'), 'g': r.get('group'), 'num': r.get('number'), 'age': r.get('age'), 'h': cm(r.get('height')), 'w': kg(r.get('weight')),
                                    'col': r.get('college'), 'exp': r.get('experience')}
    P[pid] = {k: v for k, v in P[pid].items() if v is not None or k == 'exp'}
    PIC.setdefault(tid, []).append((pid, img))

# ── Detalle de cada partido con datos ──
num = lambda v: None if v is None else (int(v) if re.fullmatch(r'-?\d+', str(v)) else float(v) if re.fullmatch(r'-?\d+\.\d+', str(v)) else v)
X = {}
LASTR = max(g['r'] for g in G if g['hq'])
for g in G:
    if g['r'] != LASTR: continue
    gid = g['id']; ev, ts, ps = load(f'events_{gid}.json'), load(f'tstats_{gid}.json'), load(f'pstats_{gid}.json')
    if not ev or not ts or not ps: continue
    x = X[gid] = {'ev': [], 'ts': {}, 'ps': {}}
    for t in ts: x['ts'][t['team']['id']] = t['statistics']
    for t in ps:
        grp = x['ps'][t['team']['id']] = {}
        for gr in t['groups']:
            rows = grp[gr['name']] = []
            for p in gr['players']:
                player(p['player']['id'], p['player']['name'], p['player']['image'], t['team']['id'])
                rows.append([p['player']['id'], {s['name']: num(s['value']) for s in p['statistics'] if s['value'] is not None}])
    for e in ev:
        pid = (e['player'] or {}).get('id')
        if pid: player(pid, e['player']['name'], e['player']['image'], e['team']['id'])
        x['ev'].append([e['quarter'], e['minute'], e['team']['id'], pid, e['type'], e['comment'], e['score']['home'], e['score']['away']])
INJ = {}
for tid in T:                              # bajas: es el estado de hoy (inactivos del último partido, lesionados, PUP)
    INJ[tid] = []
    for i in load(f'injuries_{tid}.json') or []:
        player(i['player']['id'], i['player']['name'], i['player']['image'], tid)
        INJ[tid].append([i['player']['id'], i['date'], i['status'], (i['description'] or '').replace('&apos;', "'")])

# ── Temporada: promedios y lugares de cada equipo, totales por jugador y organigrama por uso real ──
frac = lambda v: [int(x) for x in re.split(r'[-/]', str(v or '0-0'))]
REG = [g for g in G if R[g['r']]['st'] == 'reg' and g['hq']]
TS = {t: Counter() for t in T}; SS = {}; USE = {t: {} for t in T}; APP = {t: {} for t in T}; GL = {}
for g in REG:
    ts, ps = load(f"tstats_{g['id']}.json"), load(f"pstats_{g['id']}.json")
    if not ts or not ps: continue
    st = {t['team']['id']: t['statistics'] for t in ts}
    for tid, opp, pf, pa in ((g['h'], g['a'], sum(g['hq']), sum(g['aq'])), (g['a'], g['h'], sum(g['aq']), sum(g['hq']))):
        a, b, c = st.get(tid), st.get(opp), TS[tid]
        if not a or not b: continue
        m3, a3 = frac(a['first_downs']['third_down_efficiency']); mr, ar = frac(a['red_zone']['made_att'])
        c.update(gp=1, pf=pf, pa=pa, yds=a['yards']['total'], ydsA=b['yards']['total'], pas=a['passing']['total'], pasA=b['passing']['total'], rus=a['rushings']['total'], rusA=b['rushings']['total'],
                 to=a['turnovers']['total'], tk=b['turnovers']['total'], sk=a['sacks']['total'], skA=b['sacks']['total'], m3=m3, a3=a3, mr=mr, ar=ar)
    for t in ps:
        tid = t['team']['id']
        for gr in t['groups']:
            for p in gr['players']:
                pid = p['player']['id']; v = {x['name']: num(x['value']) or 0 for x in p['statistics']}; ss = SS.setdefault(pid, Counter()); u = USE[tid].setdefault(pid, []); APP[tid].setdefault(pid, set()).add(g['id']); gl = GL.setdefault(pid, {}).setdefault(g['id'], Counter(tid=tid))
                n = gr['name']
                if n == 'Passing': c_, a_ = frac(v['comp att']); d_ = dict(pc=c_, pa=a_, py=v['yards'], ptd=v['passing touch downs'], pin=v['interceptions']); ss.update(d_); gl.update(d_); u.append((g['ts'], 'att', a_))
                elif n == 'Rushing': d_ = dict(rn=v['total rushes'], ry=v['yards'], rtd=v['rushing touch downs']); ss.update(d_); gl.update(d_); u.append((g['ts'], 'car', v['total rushes']))
                elif n == 'Receiving': d_ = dict(cr=v['total receptions'], ct=v['targets'], cy=v['yards'], ctd=v['receiving touch downs']); ss.update(d_); gl.update(d_); u.append((g['ts'], 'tgt', v['targets']))
                elif n == 'Defensive': d_ = dict(tk=v['tackles'], sk=v['sacks'], tfl=v['tfl'], pd=v['passes defended'], qh=v['qb hts'], ff=v['ff']); ss.update(d_); gl.update(d_); u.append((g['ts'], 'def', v['tackles'] + 2 * v['sacks'] + v['passes defended']))
                elif n == 'Interceptions': ss.update(it=v['total interceptions']); gl.update(it=v['total interceptions'])
                elif n == 'Kicking': m_, a_ = frac(v['field goals']); xm, xa = frac(v['extra point']); d_ = dict(fgm=m_, fga=a_, xpm=xm, xpa=xa); ss.update(d_); gl.update(d_); u.append((g['ts'], 'kick', a_ + xa))
                elif n == 'Punting': d_ = dict(pn=v['total'], pyd=v['yards']); ss.update(d_); gl.update(d_); u.append((g['ts'], 'punt', v['total']))
for pid, st_ in APP_ALL.items() if (APP_ALL := {p: set().union(*[APP[t].get(p, set()) for t in T]) for p in SS}) else []: SS[pid]['gp'] = len(st_)
for t, c in TS.items(): TS[t] = dict(c)
RK = [('pf', 1), ('pa', 0), ('yds', 1), ('ydsA', 0), ('pas', 1), ('pasA', 0), ('rus', 1), ('rusA', 0)]
for k, desc in RK:
    order = sorted(TS, key=lambda t: TS[t].get(k, 0) / max(1, TS[t].get('gp', 1)), reverse=bool(desc))
    for n, t in enumerate(order): TS[t].setdefault('rk', {})[k] = n + 1
order = sorted(TS, key=lambda t: (TS[t].get('tk', 0) - TS[t].get('to', 0)), reverse=True)
for n, t in enumerate(order): TS[t]['rk']['tom'] = n + 1
for k, fn, desc in (('sk', lambda t: TS[t].get('sk', 0), 1), ('skA', lambda t: TS[t].get('skA', 0), 0), ('p3', lambda t: TS[t].get('m3', 0) / max(1, TS[t].get('a3', 1)), 1), ('rz', lambda t: TS[t].get('mr', 0) / max(1, TS[t].get('ar', 1)), 1)):
    for n, t in enumerate(sorted(TS, key=fn, reverse=bool(desc))): TS[t]['rk'][k] = n + 1
for t in T:
    if homev.get(t): T[t]['venue'] = homev[t].most_common(1)[0][0]; T[t]['city'] = next(g['city'] for g in G if g['h'] == t and g['venue'] == T[t]['venue'])
# Organigrama: el proveedor no da el oficial ni las jugadas en el campo; se ordena cada posición por el uso de los
# últimos cinco partidos del equipo (pases lanzados, acarreos y veces buscado, tacleadas), solo con el plantel actual.
ROSTER = {}
for f in glob.glob(A + 'players_*_2026.json'):
    tid = int(os.path.basename(f).split('_')[1]); ROSTER[tid] = {p['id']: p for p in json.load(open(f))['response']}
GRP = {'QB': 'QB', 'RB': 'RB', 'FB': 'RB', 'WR': 'WR', 'TE': 'TE', 'DT': 'DL', 'DE': 'DL', 'NT': 'DL', 'DL': 'DL', 'LB': 'LB', 'OLB': 'LB', 'ILB': 'LB', 'MLB': 'LB', 'CB': 'CB', 'DB': 'CB', 'S': 'S', 'FS': 'S', 'SS': 'S', 'PK': 'K', 'K': 'K', 'P': 'P'}
FACET = {'QB': ('att',), 'RB': ('car', 'tgt'), 'WR': ('tgt',), 'TE': ('tgt',), 'DL': ('def',), 'LB': ('def',), 'CB': ('def',), 'S': ('def',), 'K': ('kick',), 'P': ('punt',)}
KEEP = {'QB': 3, 'RB': 4, 'WR': 6, 'TE': 3, 'DL': 7, 'LB': 7, 'CB': 5, 'S': 4, 'K': 1, 'P': 1}
DC = {}
for tid in T:
    last5 = sorted({g['ts'] for g in REG if tid in (g['h'], g['a'])})[-5:]; dc = DC[tid] = {}
    for pid, rows in USE[tid].items():
        r = ROSTER.get(tid, {}).get(pid)
        if not r or GRP.get(r['position']) is None or r['group'] == 'Practice Squad' and not any(ts_ in last5[-2:] for ts_, _, _ in rows): continue
        grp = GRP[r['position']]; use = sum(v for ts_, f, v in rows if ts_ in last5 and f in FACET[grp]); played = len({ts_ for ts_, _, _ in rows if ts_ in last5})
        if played: dc.setdefault(grp, []).append((use + played * .01, pid))
    for grp in dc: dc[grp] = [pid for _, pid in sorted(dc[grp], reverse=True)[:KEEP[grp]]]
    for grp in dc:
        for pid in dc[grp]: r = ROSTER[tid][pid]; player(pid, r['name'], r['image'], tid)
# Plantel completo de cada equipo (para el perfil del equipo) y a qué equipo pertenece cada jugador
for tid, ros_ in ROSTER.items():
    for pid, r in ros_.items(): player(pid, r['name'], r['image'], tid); P[pid]['t'] = tid
for tid in T:
    for pid in APP[tid]:
        if pid in P and 't' not in P[pid]: P[pid]['t'] = tid
for tid, l in INJ.items():
    for r in l: P[r[0]].setdefault('t', tid)
for pid in P:
    if pid in SS: P[pid]['ss'] = {k: (round(v, 1) if isinstance(v, float) else v) for k, v in SS[pid].items() if v}
# Bitácora partido a partido, cifras de temporada que no vienen por partido y trayectoria (totales del proveedor por temporada)
LOGF = {'QB': ('pc', 'pa', 'py', 'ptd', 'pin', 'rn', 'ry', 'rtd'), 'RB': ('rn', 'ry', 'rtd', 'ct', 'cr', 'cy', 'ctd'), 'WR': ('ct', 'cr', 'cy', 'ctd'), 'TE': ('ct', 'cr', 'cy', 'ctd'), 'K': ('fgm', 'fga', 'xpm', 'xpa'), 'P': ('pn', 'pyd')}
DEFF = ('tk', 'sk', 'tfl', 'pd', 'it', 'qh')
TSG = {g['id']: g['ts'] for g in G}
keep = {pid for dc in DC.values() for l in dc.values() for pid in l} | {r[0] for l in INJ.values() for r in l if r[0] in SS}
iv = lambda v: None if v in (None, '') else num(str(v).replace(',', ''))
def season_rows(y):
    out = {}
    for f in glob.glob(A + f'pseason_*_{y}.json'):
        for x in json.load(open(f))['response']:
            for t in x['teams']:
                d = {g['name']: {s_['name']: s_['value'] for s_ in g['statistics']} for g in t['groups']}
                if t['team']['id'] in T: out.setdefault(x['player']['id'], []).append((t['team']['id'], d))
    return out
HISTF = {'QB': lambda d: [iv(d.get('Passing', {}).get(k)) for k in ('completions', 'passing attempts', 'yards', 'passing touchdowns', 'interceptions', 'quaterback rating')],
         'RB': lambda d: [iv(d.get('Rushing', {}).get(k)) for k in ('rushing attempts', 'yards', 'rushing touchdowns')] + [iv(d.get('Receiving', {}).get(k)) for k in ('receptions', 'receiving yards')],
         'WR': lambda d: [iv(d.get('Receiving', {}).get(k)) for k in ('receiving targets', 'receptions', 'receiving yards', 'receiving touchdowns')],
         'K': lambda d: [iv(d.get('Kicking', {}).get(k)) for k in ('field goals made', 'field goals attempts', 'longest goal made', 'extra points made', 'extra points attempts')],
         'P': lambda d: [iv(d.get('Punting', {}).get(k)) for k in ('punts', 'gross punting avg', 'inside 20 yards punt')],
         'D': lambda d: [iv(d.get('Defense', {}).get(k)) for k in ('total tackles', 'sacks', 'interceptions', 'passes defended')]}
HISTF['TE'] = HISTF['WR']
past = {y: season_rows(y) for y in (2025, 2024, 2023)}; cur_ = season_rows(2026)
for pid in keep:
    if pid not in P: continue
    grp = GRP.get(P[pid].get('pos')); fl = LOGF.get(grp, DEFF); hk = grp if grp in HISTF else 'D'
    P[pid]['log'] = [[gid, c['tid']] + [round(c.get(f, 0), 1) if isinstance(c.get(f, 0), float) else c.get(f, 0) for f in fl] for gid, c in sorted(GL.get(pid, {}).items(), key=lambda kv: TSG[kv[0]])]
    h = [[y, tid] + HISTF[hk](d) for y in (2025, 2024, 2023) for tid, d in past[y].get(pid, []) if any(v for v in HISTF[hk](d))]
    if h: P[pid]['hist'] = h
    for tid, d in cur_.get(pid, []):
        sx = {}
        for g_, k_, o_ in (('Passing', 'longest pass', 'lp'), ('Passing', 'sacks', 'skd'), ('Passing', 'quaterback rating', 'rt'), ('Rushing', 'longest rush', 'lr'), ('Rushing', 'rushing first downs', 'r1'), ('Rushing', 'over 20 yards', 'r20'), ('Rushing', 'fumbles lost', 'fl'),
                           ('Receiving', 'longest reception', 'lc'), ('Receiving', 'yards after catch', 'yac'), ('Receiving', 'receiving first downs', 'c1'), ('Receiving', 'over 20 yards', 'c20'), ('Kicking', 'longest goal made', 'lk'),
                           ('Punting', 'net punting avg', 'net'), ('Punting', 'inside 20 yards punt', 'in20'), ('Punting', 'longest punt', 'lpu'), ('Defense', 'forced fumbles', 'ff'), ('Defense', 'fumbles recovered', 'fr'), ('Scoring', 'total points', 'pts')):
            v = iv(d.get(g_, {}).get(k_))
            if v: sx[o_] = v
        if 'Kicking' in d: sx['fgd'] = [frac(d['Kicking'].get(f'field goals from {r}', '0-0')) for r in ('1 19 yards', '20 29 yards', '30 39 yards', '40 49 yards', '50 yards')]
        if sx: P[pid]['sx'] = sx

# ── Próxima semana: lectura de los momios (sin nombres de casas) e historial entre los dos equipos ──
def balanced(vals, rx):            # la línea donde los dos lados pagan casi igual
    d = {}
    for v in vals:
        m = re.fullmatch(rx, v['value'])
        if m: d.setdefault(float(m.group(2)), {})[m.group(1)] = float(v['odd'])
    ok = [(abs(list(o.values())[0] - list(o.values())[1]), L) for L, o in d.items() if len(o) == 2]
    return min(ok)[1] if ok else None
O, H = {}, {}
PRE = lambda d: d[5:7] == '08' or (d[5:7] == '09' and d[8:10] <= '04')      # temporadas viejas llegan sin etapa: agosto y los primeros días de septiembre eran pretemporada
for g in G:
    if g['hq'] and g['r'] != LASTR: continue
    od = None if g['hq'] else load(f"odds_{g['id']}.json")
    if od and od[0]['bookmakers']:
        bk = max(od[0]['bookmakers'], key=lambda b: len(b['bets'])); bets = {}
        for b in bk['bets']: bets.setdefault(b['name'], b['values'])
        o = {}
        ml = {v['value']: float(v['odd']) for v in bets.get('Home/Away', [])}
        if len(ml) == 2: o['ph'] = round(100 * (1 / ml['Home']) / (1 / ml['Home'] + 1 / ml['Away']))
        sp = balanced(bets.get('Asian Handicap', []), r'(Home|Away) ([+-]?\d+(?:\.\d+)?)')
        if sp is not None: o['sp'] = sp                                     # hándicap del local: +2.5 = el visitante es favorito por 2.5
        tot = balanced(bets.get('Over/Under', []), r'(Over|Under) (\d+(?:\.\d+)?)')
        if tot is not None: o['tot'] = tot
        qb = {}
        for v in bets.get('Player Passing Yards', []):
            m = re.fullmatch(r'(.+) - (Over|Under) (\d+(?:\.\d+)?)', v['value'])
            if m: qb.setdefault(m.group(1), {}).setdefault(float(m.group(3)), {})[m.group(2)] = float(v['odd'])
        o['qb'] = [[n, min((abs(x.get('Over', 9) - x.get('Under', 0)), L) for L, x in d.items())[1]] for n, d in qb.items()]
        for side, key in (('h', 'Home Anytime Goal Scorer'), ('a', 'Away Anytime Goal Scorer')):
            o['td' + side] = [[v['value'], min(95, round(92 / float(v['odd'])))] for v in sorted(bets.get(key, []), key=lambda v: float(v['odd']))[:3]]
        O[g['id']] = o
    hh = load(f"h2h_{g['a']}-{g['h']}.json") or []
    past = [x for x in hh if x['scores']['home']['total'] is not None and x['game']['stage'] != 'Pre Season' and not PRE(x['game']['date']['date']) and x['teams']['home']['id'] in T and x['teams']['away']['id'] in T]
    if past: H[g['id']] = [[x['game']['date']['date'], x['teams']['away']['id'], x['teams']['home']['id'], x['scores']['away']['total'], x['scores']['home']['total']] for x in sorted(past, key=lambda x: x['game']['date']['timestamp'])[-6:]]

# ── Fotos: una hoja por equipo con todos sus jugadores (64 px por celda, 10 columnas) ──
SP = {}
with ThreadPoolExecutor(8) as ex: list(ex.map(lambda a: fetch_img(a[1], f'p{a[0]}.png'), [x for l in PIC.values() for x in l]))
NOPIC.clear(); NOPIC |= {h for h, n in Counter(md5(A + f'img/p{pid}.png') for l in PIC.values() for pid, _ in l).items() if n > 3}
for tid, lst in PIC.items():
    with ThreadPoolExecutor(8) as ex: ims = list(ex.map(lambda a: face(*a), lst))
    ok = [(pid, im) for (pid, _), im in zip(lst, ims) if im]
    if not ok: continue
    rows = (len(ok) + COLS - 1) // COLS; sheet = Image.new('RGBA', (COLS * CELL, rows * CELL), (0, 0, 0, 0))
    for k, (pid, im) in enumerate(ok): sheet.paste(im, ((k % COLS) * CELL, (k // COLS) * CELL)); P[pid]['sp'] = [tid, k]
    sheet.save(IMG + f'afs{tid}.webp', 'WEBP', quality=78, method=6); SP[tid] = rows
for f in glob.glob(IMG + 'afp*.webp'): os.remove(f)
json.dump({'season': 2026, 'T': T, 'R': R, 'G': G, 'ST': ST, 'TS': TS, 'DC': DC, 'INJ': INJ, 'O': O, 'H': H, 'AVG': round(sum(sum(g['hq']) + sum(g['aq']) for g in REG) / max(1, len(REG)), 1), 'P': P, 'SP': SP, 'X': X}, open(S + '/proto/nfl.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('equipos', len(T), 'rondas', len(R), 'partidos', len(G), 'con detalle', len(X), 'momios', len(O), 'historiales', len(H), 'jugadores', len(P), 'con foto', sum('sp' in p for p in P.values()), 'nfl.json', os.path.getsize(S + '/proto/nfl.json'))
subprocess.run(['python3', S + '/nfl_vivo.py'])            # agrega el partido medido en vivo (clave L)

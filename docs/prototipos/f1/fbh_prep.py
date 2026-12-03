"""Arma las TEMPORADAS ANTERIORES de fútbol para el selector de temporadas, a partir de api_fbh/ (fbh_fetch.py).

Salen dos cosas:
  proto/fbh.json         el índice: de cada liga, la lista de temporadas (la actual primero) con su campeón. Pesa poco y
                         se carga al abrir el prototipo, para que el selector se pueda abrir de inmediato.
  proto/fbh_<liga>.json  todo lo de las temporadas anteriores de esa liga: tabla, partidos con resultado, líderes, los
                         equipos que no están en fb.json y sus escudos. Se carga hasta que alguien elige una temporada.

Cada temporada anterior tiene una clave numérica propia (liga × 100000 + año × 10 + torneo), que en el prototipo se
comporta como una liga más: así el perfil de liga dibuja una temporada vieja con el mismo código que la actual.
La Liga MX se parte en sus dos torneos (torneo 1 = Apertura, 2 = Clausura); en las demás el torneo es 0.

Lo calculamos nosotros: el campeón (líder de la tabla en las ligas; ganador de la final en copas y en la Liga MX), la
tabla de un torneo cuando el proveedor no la tiene (con los resultados de la fase regular) y la limpieza de los líderes
(el proveedor trae filas imposibles en temporadas viejas: jugadores con más partidos de los que jugó su equipo).
Los nombres en español, las siglas y los nombres de las rondas salen de fb_prep.py, para que no haya dos listas.
Si api_fbh/ no existe, se descomprime fbh_api.tar.gz.
"""
import base64, colorsys, glob, hashlib, io, json, os, re, statistics, subprocess, tarfile
from PIL import Image
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_fbh/'; P = S + '/proto/'
if not os.path.isdir(A) and os.path.exists(S + '/fbh_api.tar.gz'): tarfile.open(S + '/fbh_api.tar.gz').extractall(S)
os.makedirs(A + 'logos', exist_ok=True)
J = lambda name: (json.load(open(A + name + '.json')).get('response') if os.path.exists(A + name + '.json') else None)

# Nombres, siglas y colores: las mismas tablas y funciones de fb_prep.py (ese archivo no se puede importar: al cargarlo se ejecuta entero).
_src = open(S + '/fb_prep.py').read(); _ns = {'os': os, 'subprocess': subprocess, 'Image': Image, 'colorsys': colorsys, 'statistics': statistics, 're': re}
exec(_src[_src.index('# ── Ligas:'):_src.index('dias = sorted(')], _ns)
LG, ES, CORTO, AB, colores = _ns['LG'], _ns['ES'], _ns['CORTO'], _ns['AB'], _ns['colores']

ACTUAL = 2026
LIGAS = [262, 39, 140, 2, 13, 143]
ST = {'NS': 0, 'TBD': 0, 'FT': 1, 'AET': 2, 'PEN': 3, 'PST': 5, 'CANC': 6, 'ABD': 6, 'SUSP': 6, 'AWD': 1, 'WO': 1}
FB = json.load(open(P + 'fb.json'))['T']          # los equipos que el prototipo ya conoce
# Marcadores que el proveedor tiene mal y se corrigen a mano: {partido: (local, visitante)}
CORRIGE = {338399: (1, 0)}          # final de la Copa del Rey 2019/20: la ganó la Real Sociedad 1-0 y el proveedor la tiene al revés

# ── Rondas: el proveedor las ha nombrado distinto de un año a otro ──
FIJAS = {'1st Qualifying Round': 'Primera ronda previa', '2nd Qualifying Round': 'Segunda ronda previa', '3rd Qualifying Round': 'Tercera ronda previa', '1st Round': 'Primera ronda', '2nd Round': 'Segunda ronda',
         '3rd Round': 'Tercera ronda', '1/128-finals': 'Ronda previa', 'Round of 128': 'Ronda de 128', 'Round of 64': 'Ronda de 64', '16th Finals': 'Dieciseisavos de final', 'Round of 32': 'Dieciseisavos de final',
         '8th Finals': 'Octavos de final', 'Round of 16': 'Octavos de final', 'Quarter-finals': 'Cuartos de final', 'Semi-finals': 'Semifinales', 'Final': 'Final', 'Finals': 'Final',
         'Play-offs': 'Repechaje', 'Play-offs Round': 'Repechaje', 'Knockout Round Play-offs': 'Repechaje a octavos'}
def ronda(lg, y, r):
    if lg == 262:
        r = r.split(' - ', 1)[1]
        if r.isdigit(): return 'Jornada ' + r
        if r.startswith('Play-In') or r in ('Play-offs', 'Reclasificación', 'Reclasificacion'): return 'Play-In' if y >= 2023 else 'Reclasificación'
        return FIJAS[r]
    m = re.match(r'(Regular Season|League Stage) - (\d+)$', r)
    if m: return 'Jornada ' + m.group(2)
    m = re.match(r'(?i)(Group Stage|Group \w) - (\d+)$', r)
    if m: return 'Grupos · Jornada ' + m.group(2)
    if r.lower().startswith('preliminary'): return 'Ronda preliminar'
    if lg == 2 and r == 'Round of 32': return 'Repechaje a octavos'          # así llamó un año al repechaje de la fase de liga
    return FIJAS[r]

# ── Zonas de la tabla: el número de color y una descripción que el prototipo sabe nombrar (zoneName en fb.js) ──
def zona(lg, d):
    x = (d or '').lower()
    if not x: return 0, None
    if 'relegation' in x: return 'r', 'Relegation'
    if lg == 262: return (2, 'Reclasificacion') if 'play' in x else (1, 'Quarter-finals')
    if lg in (2, 13):
        if 'europa league' in x: return 2, 'Europa League'
        if 'sudamericana' in x: return 2, 'Sudamericana'
        if '1/16' in x or x == 'playoffs': return 2, 'Play-in'          # del 9 al 24 de la fase de liga: repechaje
        return 1, 'Knockout'
    if 'champions' in x: return 1, 'Champions League'
    if 'conference' in x: return 3, 'Conference League'
    if 'europa' in x: return 2, 'Europa League'
    return 0, None

# ── Equipos nuevos (los que no están en fb.json) y escudos ──
TN = {}          # nombre que da el proveedor, por id
def escudo(tid):
    raw = next((f for f in (f'{A}logos/teams_{tid}.png', f'{S}/api_fb/logos/teams_{tid}.png') if os.path.exists(f) and os.path.getsize(f) > 200), None)
    if not raw:
        raw = f'{A}logos/teams_{tid}.png'; subprocess.run(['curl', '-s', '-m', '20', '-o', raw, f'https://media.api-sports.io/football/teams/{tid}.png'])
    try: return Image.open(raw).convert('RGBA')
    except Exception: return None
def b64(im):
    t = im.copy(); t.thumbnail((64, 64)); o = io.BytesIO(); t.save(o, 'WEBP', quality=82); return base64.b64encode(o.getvalue()).decode()
def tono(tid):          # color para las siglas de un equipo sin escudo: siempre el mismo para el mismo equipo
    h = int(hashlib.md5(str(tid).encode()).hexdigest()[:4], 16) / 65535; r, g, b = colorsys.hls_to_rgb(h, .42, .45)
    return ['#%02x%02x%02x' % (round(r * 255), round(g * 255), round(b * 255)), '#94a3b8']
def equipo(tid, con_escudo):
    n = TN[tid]; es = ES.get(n, n); im = escudo(tid) if con_escudo else None
    ab = AB.get(n) or ''.join(c for c in es.replace('’', '').replace('.', '').replace('-', ' ').split()[0] if c.isalpha())[:3].upper()
    t = {'n': es, 'a': ab, 'c': colores(im) if im is not None else tono(tid), 'i': 1 if im is not None else 0}
    if es in CORTO and CORTO[es] != es: t['s'] = CORTO[es]
    return t, im

def etiqueta(lg, s):
    a, b = s['start'][:4], s['end'][:4]
    if a == b and int(s['start'][5:7]) >= 7: b = str(int(a) + 1)          # temporada en curso que empezó en la segunda mitad del año: su final aún no tiene fecha, pero cae en el año siguiente
    return a if a == b or lg == 13 else f'{a}/{b[2:]}'          # la Libertadores se nombra por su año aunque la final se juegue en enero

def tabla_calc(ms):          # tabla con los resultados de la fase regular, cuando el proveedor no tiene la del torneo
    t = {}
    for m in sorted(ms, key=lambda m: m[2]):
        if m[3] not in (1, 2, 3): continue
        for tid, f, c, casa in ((m[4], m[6], m[7], 1), (m[5], m[7], m[6], 0)):
            r = t.setdefault(tid, [0, tid, 0, 0, 0, 0, 0, 0, 0, '', 0, None, [0, 0, 0], [0, 0, 0]]); k = 0 if f > c else 1 if f == c else 2
            r[2] += (3, 1, 0)[k]; r[3] += 1; r[4 + k] += 1; r[7] += f; r[8] += c; r[9] = (r[9] + 'WDL'[k])[-5:]; r[12 if casa else 13][k] += 1
    rows = sorted(t.values(), key=lambda r: (-r[2], -(r[7] - r[8]), -r[7]))
    for i, r in enumerate(rows): r[0] = i + 1
    return rows

def campeon(final, crudos):          # ganador de la final: global, luego penales, luego lo que diga el proveedor
    final = sorted(final, key=lambda m: m[2])
    if not final or any(m[3] not in (1, 2, 3) for m in final): return None
    u = final[-1]; a, b = u[4], u[5]; tot = {a: 0, b: 0}
    for m in final:
        if {m[4], m[5]} != {a, b}: return None
        tot[m[4]] += m[6]; tot[m[5]] += m[7]
    if tot[a] != tot[b]: return a if tot[a] > tot[b] else b
    if u[8]: return (a if u[8][0] > u[8][1] else b) if u[8][0] is not None else (a, b)[u[8][2]]
    w = crudos[u[0]]['teams']
    return a if w['home'].get('winner') else b if w['away'].get('winner') else None

def lideres_torneo(ms, ev):
    """Líderes de un torneo sumando lo de cada partido (fbh_fetch.py goles): el proveedor solo los da de la temporada entera.
    Devuelve (líderes, partidos con detalle, partidos cuyo marcador no cuadra con sus goles)."""
    P = {}; con = 0; mal = 0          # jugador → nombre, {equipo: [partidos, minutos]}, goles, de penal, asistencias, amarillas, rojas
    def j(pid, n): return P.setdefault(pid if pid else 'n:' + (n or '?'), {'id': pid, 'n': n, 't': {}, 'g': 0, 'pk': 0, 'a': 0, 'y': 0, 'r': 0})
    for m in ms:
        d = ev.get(str(m[0]))
        if not d or m[3] not in (1, 2, 3): continue
        con += 1
        for pid, n, tid, mins in d['p']:
            if mins: q = j(pid, n); q['n'] = n; o = q['t'].setdefault(tid, [0, 0]); o[0] += 1; o[1] += mins
        goles = 0
        for el, tid, typ, det, pid, pn, aid, an, com in d['e']:
            if com == 'Penalty Shootout' or (el or 0) > 120: continue          # la tanda no cuenta
            if typ == 'Goal' and det in ('Normal Goal', 'Penalty', 'Own Goal'):
                goles += 1
                if det == 'Own Goal': continue
                q = j(pid, pn); q['g'] += 1; q['pk'] += det == 'Penalty'; q['t'].setdefault(tid, [0, 0])
                if aid or an: j(aid, an)['a'] += 1; j(aid, an)['t'].setdefault(tid, [0, 0])
            elif typ == 'Card':
                q = j(pid, pn); q['t'].setdefault(tid, [0, 0]); q['y' if det == 'Yellow Card' else 'r'] += 1
        if goles != (m[6] or 0) + (m[7] or 0): mal += 1
    out = {}
    for key in 'gayr':
        rows = []
        for q in P.values():
            if not q[key] or not q['t'] or not q['id']: continue
            tid = max(q['t'], key=lambda t: q['t'][t][0]); ap = sum(o[0] for o in q['t'].values()); mins = sum(o[1] for o in q['t'].values())
            rows.append([q['id'], q['n'], tid, q[key], ap, mins, q['pk'] if key == 'g' else q['g']])
        if rows: out[key] = sorted(rows, key=lambda r: (-r[3], r[5]))[:20]
    return out, con, mal

INDICE = {}; avisos = []; arreglados = [0]
for lg in LIGAS:
    info = J(f'liga_{lg}')[0]; temporadas = {s['year']: s for s in info['seasons']}
    T = {}; I = {}; SS = {}; lista = []; quiere_escudo = set(); usados = set()
    s0 = temporadas[ACTUAL]; lista.append([None, 'Apertura ' + s0['start'][:4] if lg == 262 else etiqueta(lg, s0), None, None])
    for y in sorted((y for y in temporadas if y < ACTUAL), reverse=True):
        fx = J(f'fx_{lg}_{y}')
        if not fx: continue
        crudos = {x['fixture']['id']: x for x in fx}; filas = {1: [], 2: []} if lg == 262 else {0: []}
        for x in sorted(fx, key=lambda x: x['fixture']['timestamp']):
            st = ST.get(x['fixture']['status']['short'], 6)
            if st == 0: continue          # nunca se jugó
            for sd in ('home', 'away'): TN[x['teams'][sd]['id']] = x['teams'][sd]['name']
            sc = x['score']
            if st in (1, 2) and sc['penalty']['home'] is not None and sc['penalty']['home'] != sc['penalty']['away']: st = 3          # hubo tanda y el proveedor lo dejó como partido normal
            pen = [sc['penalty']['home'], sc['penalty']['away']] if st == 3 else None
            gh, ga = CORRIGE.get(x['fixture']['id'], (x['goals']['home'], x['goals']['away']))
            if x['fixture']['id'] in CORRIGE: x['teams']['home']['winner'] = gh > ga; x['teams']['away']['winner'] = ga > gh
            ft = (sc['fulltime']['home'], sc['fulltime']['away']); et = (sc['extratime']['home'], sc['extratime']['away'])
            if st == 3 and ft[0] is not None and et == ft and ft != (0, 0) and (gh, ga) == (2 * ft[0], 2 * ft[1]): gh, ga = ft; arreglados[0] += 1          # penales con la prórroga anotada dos veces: vale el marcador de los 90
            if pen and pen[0] is None: pen = [None, None, 0 if x['teams']['home'].get('winner') else 1]
            t = 0 if lg != 262 else 1 if x['league']['round'].startswith('Apertura') else 2
            filas[t].append([x['fixture']['id'], ronda(lg, y, x['league']['round']), x['fixture']['timestamp'], st, x['teams']['home']['id'], x['teams']['away']['id'], gh, ga, pen])
        grupos = (J(f'tabla_{lg}_{y}') or [{}])[0].get('league', {}).get('standings') or []
        juegos = {}          # partidos de cada equipo en toda la temporada: tope para creerle a una fila de líderes
        for t in filas:
            for m in filas[t]:
                if m[3] in (1, 2, 3):
                    for tid in (m[4], m[5]): juegos[tid] = juegos.get(tid, 0) + 1
        LX0 = {}
        for kind, key in (('topscorers', 'g'), ('topassists', 'a'), ('topyellowcards', 'y'), ('topredcards', 'r')):
            rows = []
            for e in J(f'top_{lg}_{y}_{kind}') or []:
                z = e['statistics'][0]; tid = z['team']['id']; ap = z['games']['appearences'] or 0
                v = {'g': z['goals']['total'], 'a': z['goals']['assists'], 'y': z['cards']['yellow'], 'r': (z['cards']['red'] or 0) + (z['cards']['yellowred'] or 0)}[key] or 0
                if not v or tid not in juegos or ap > juegos[tid] or ap < 1: continue          # fila imposible: fuera
                TN.setdefault(tid, z['team']['name'])
                rows.append([e['player']['id'], e['player']['name'], tid, v, ap, z['games']['minutes'] or 0, (z['penalty']['scored'] or 0) if key == 'g' else z['goals']['total'] or 0])
            if rows: LX0[key] = sorted(rows, key=lambda r: -r[3])
        EV = json.load(open(f'{A}ev_{lg}_{y}.json')) if os.path.exists(f'{A}ev_{lg}_{y}.json') else None          # goles de cada partido (solo Liga MX)
        for t, ms in filas.items():
            if not ms: continue
            key = lg * 100000 + y * 10 + t; lbl = etiqueta(lg, temporadas[y]) if not t else ('Apertura ' + temporadas[y]['start'][:4] if t == 1 else 'Clausura ' + temporadas[y]['end'][:4])
            reg = [m for m in ms if m[1].startswith('Jornada')]
            TB = []; calc = 0
            for g in grupos:
                n = g[0].get('group') or ''
                if (len(g) > 24 and lg != 2) or (t == 1 and 'Apertura' not in n) or (t == 2 and 'Clausura' not in n): continue
                gm = re.search(r'Group \w+', n)
                TB.append({'n': gm.group(0) if gm else n, 'r': [[s['rank'], s['team']['id'], s['points'], s['all']['played'], s['all']['win'], s['all']['draw'], s['all']['lose'], s['all']['goals']['for'], s['all']['goals']['against'], s.get('form') or '',
                                                                *zona(lg, s.get('description')), [s['home']['win'], s['home']['draw'], s['home']['lose']], [s['away']['win'], s['away']['draw'], s['away']['lose']]] for s in g]})
                for s in g: TN.setdefault(s['team']['id'], s['team']['name'])
            if not TB and reg and not LG[lg][3]: TB = [{'n': '', 'r': tabla_calc(reg)}]; calc = 1
            if TB and reg and not calc and len(TB) == 1 and not LG[lg][3]:          # ¿la tabla del proveedor cuadra con los resultados? Si no, vale la calculada
                mio = {r[1]: r for r in tabla_calc(reg)}; mal = [r[1] for r in TB[0]['r'] if r[1] in mio and (r[3] != mio[r[1]][3] or abs(r[2] - mio[r[1]][2]) > 12)]
                if len(mal) > len(TB[0]['r']) / 3: avisos.append(f'{LG[lg][0]} {lbl}: la tabla del proveedor no cuadra con los resultados ({len(mal)} filas); se usa la calculada'); TB = [{'n': '', 'r': tabla_calc(reg)}]; calc = 1
                elif mal: avisos.append(f'{LG[lg][0]} {lbl}: {len(mal)} filas de la tabla no cuadran con los resultados')
            final = [m for m in ms if m[1] == 'Final']
            ch = (TB[0]['r'][0][1] if TB and not LG[lg][3] and lg != 262 else campeon(final, crudos))
            if lg == 262 and not final: ch = None
            rd = {}
            for m in ms: rd[m[1]] = min(rd.get(m[1], 9e12), m[2])
            lx = dict(LX0, rd=sorted(rd, key=rd.get)); propios = False
            if EV:          # líderes del torneo, sumados partido por partido
                lt, con, mal = lideres_torneo(ms, EV); jug = sum(1 for m in ms if m[3] in (1, 2, 3))
                if con >= .97 * jug and lt.get('g'):
                    lx = dict(lt, rd=lx['rd']); propios = True
                    for k in 'gayr':
                        for r in lt.get(k, []): TN.setdefault(r[2], str(r[2]))
                    if mal: avisos.append(f'{LG[lg][0]} {lbl}: en {mal} de {con} partidos los goles anotados no suman el marcador (los líderes pueden quedar un gol abajo)')
                else: avisos.append(f'{LG[lg][0]} {lbl}: solo {con} de {jug} partidos con detalle; se dejan los líderes de la temporada entera')
            s = {'G': ms, 'LX': lx}
            if TB: s['TB'] = TB
            if calc: s['calc'] = 1
            if ch: s['ch'] = ch
            if lg == 262 and not propios: s['lxs'] = etiqueta(lg, temporadas[y])          # los líderes del proveedor son de la temporada entera (Apertura y Clausura juntos)
            SS[str(key)] = s
            lista.append([key, lbl, ch, None])
            # escudo: los de la tabla, los de la fase final y los líderes; el resto de la copa va con siglas
            quiere_escudo |= {r[1] for g in TB for r in g['r']} | {tid for m in ms if m[1] in ('Octavos de final', 'Cuartos de final', 'Semifinales', 'Final', 'Play-In', 'Reclasificación', 'Repechaje a octavos') for tid in (m[4], m[5])}
            quiere_escudo |= {r[2] for k in 'gayr' for r in lx.get(k, [])}
            usados |= {tid for m in ms for tid in (m[4], m[5])} | {r[2] for k in 'gayr' for r in lx.get(k, [])}
    lista[1:] = sorted(lista[1:], key=lambda e: -(e[0] % 100000 // 10 * 10 + (2 if e[0] % 10 == 1 else 5 if e[0] % 10 == 2 else 0)))          # la más reciente primero: el Clausura de un año va después de su Apertura
    for tid in sorted(usados):
        k = str(tid); quiere = tid in quiere_escudo
        if k in FB:
            if quiere and not FB[k]['i']:          # el prototipo lo conoce, pero solo con siglas: aquí lleva escudo
                im = escudo(tid)
                if im is not None: I[k] = b64(im)
            continue
        T[k], im = equipo(tid, quiere)
        if im is not None: I[k] = b64(im)
    nombre = lambda tid: (FB.get(str(tid)) or T.get(str(tid)) or {}).get('n')
    for e in lista:
        if e[2]: e[3] = nombre(e[2])
    INDICE[str(lg)] = lista
    json.dump({'T': T, 'I': I, 'S': SS}, open(f'{P}fbh_{lg}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print(f'fbh_{lg}.json', os.path.getsize(f'{P}fbh_{lg}.json') // 1024, 'KB ·', LG[lg][0], '·', len(SS), 'temporadas ·', sum(len(s['G']) for s in SS.values()), 'partidos ·', len(T), 'equipos nuevos ·', len(I), 'escudos')
    print('   ', ' · '.join(f'{e[1]}: {e[3] or "—"}' for e in lista[1:]))
json.dump(INDICE, open(P + 'fbh.json', 'w'), ensure_ascii=False, separators=(',', ':'))
print('fbh.json', os.path.getsize(P + 'fbh.json'), 'bytes')
print('marcadores de penales corregidos:', arreglados[0])
for a in avisos: print('OJO', a)

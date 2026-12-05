"""Arma las TEMPORADAS ANTERIORES de MLB, LMB y LMP para el selector del perfil de liga: proto/bbh.json (índice) y
proto/bbh_<liga>_<año>.json (una por temporada, se pide hasta que alguien la elige). Lee api_bbh/ (bbh_fetch.py; si
falta, descomprime bbh_api.tar.gz). LMB y LMP tienen su bloque más abajo (ver MULTIDEPORTE_PENDIENTES.md).

Lo que da el proveedor y lo que se deduce aquí:
- Los juegos llegan sin fase: pretemporada y temporada regular vienen igual. La regular va desde el día inaugural
  de cada año (tabla INICIO) y cada equipo tiene un cupo de 162 juegos contando desde el final (60 en 2020; 163 con
  juego de desempate en 2013 y 2018): así se van los juegos de exhibición del fin de semana inaugural. Las series
  inaugurales en el extranjero (2012, 2014, 2019, 2024 y 2025) se agregan por fecha y equipos.
- Postemporada: «Quarter-finals» son las Series Divisionales y «Semi-finals» las de Campeonato; «Final» son dos
  cosas, los comodines (antes de las divisionales) y la Serie Mundial. El Juego de Estrellas también llega como
  «Final» y se descarta por equipo. En 2020 la ronda de comodines llega sin etiqueta: son los juegos posteriores al
  último día de la temporada regular.
- Tabla: el proveedor solo la tiene para 2024 y 2025 (se comprueba contra ella); se calcula con los resultados.
  Campeón de división: mejor porcentaje y, si empatan, el que ganó más duelos entre ellos (regla desde 2022; antes
  se jugaba un juego 163, que viene en los datos). El lugar de cada clasificado (1.º a 8.º de su liga) es el oficial:
  sale del cuadro de postemporada (quién recibió a quién y con quién se cruzó después), no de cómo se desempata.
- Temporadas incompletas: a 2010-2014 y 2019 les faltan juegos en el proveedor («falta» dice cuántos). Se arman,
  pero el índice las marca para que la pantalla decida si las ofrece.
- Corrección a mano: al proveedor le faltan el juego 6 de la Serie Mundial 2020 y el 7 de la de 2025 (MANUAL). Sin
  ellos la serie no cierra.
- Números: se calculan aquí con la pizarra de cada juego de temporada regular (igual que en la temporada en curso).
- Nombre del equipo: el proveedor da el de cada temporada (Cleveland Indians, Oakland Athletics, Florida Marlins).
"""
import collections, datetime, itertools, json, os, tarfile
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_bbh/'; OUT = S + '/proto/'; SAL = os.environ.get('BBH_OUT', OUT)          # BBH_OUT: otra carpeta de salida
if not os.path.exists(A + 'liga_1.json'): tarfile.open(S + '/bbh_api.tar.gz').extractall(S)
L = lambda n: json.load(open(A + n + '.json'))['response']
HOY = {int(k): v for k, v in json.load(open(OUT + 'bb.json'))['T'].items() if v['lg'] == 'mlb' and not v['as']}; assert len(HOY) == 30
ID = lambda i: 963 if i == 26 else i                                        # Athletics: 26 hasta 2024, 963 desde 2025
INICIO = {2010: '04-04', 2011: '03-31', 2012: '04-04', 2013: '03-31', 2014: '03-30', 2015: '04-05', 2016: '04-03', 2017: '04-02', 2018: '03-29', 2019: '03-28',
          2020: '07-23', 2021: '04-01', 2022: '04-07', 2023: '03-30', 2024: '03-28', 2025: '03-27'}
FUERA_PAIS = {2012: ('03-28', '03-29', 'SEA', 'ATH'), 2014: ('03-22', '03-23', 'LAD', 'ARI'), 2019: ('03-20', '03-21', 'SEA', 'ATH'), 2024: ('03-20', '03-21', 'LAD', 'SD'), 2025: ('03-18', '03-19', 'LAD', 'CHC')}
DESEMPATE = {2013: ('TB', 'TEX'), 2018: ('CHC', 'MIL', 'LAD', 'COL')}
OFICIAL = {2010: 2430, 2011: 2429, 2012: 2430, 2013: 2431, 2014: 2430, 2015: 2429, 2016: 2428, 2017: 2430, 2018: 2431, 2019: 2429, 2020: 898, 2021: 2429, 2022: 2430, 2023: 2430, 2024: 2429, 2025: 2430}
CAMPEON = {2010: 'SF', 2011: 'STL', 2012: 'SF', 2013: 'BOS', 2014: 'SF', 2015: 'KC', 2016: 'CHC', 2017: 'HOU', 2018: 'BOS', 2019: 'WSH', 2020: 'LAD', 2021: 'ATL', 2022: 'HOU', 2023: 'TEX', 2024: 'LAD', 2025: 'LAD'}
ANTES = {'Cleveland Indians': ('Indians', 'CLE', 1), 'Oakland Athletics': ('Athletics', 'OAK', 0), 'Florida Marlins': ('Marlins', 'FLA', 1)}          # apodo, abreviatura, sin logo (van sus iniciales)
AB = {v['a']: k for k, v in HOY.items()}
# [id, fecha y hora de la Ciudad de México, visitante, local, carreras visitante, carreras local, entradas extra]
MANUAL = {2025: [[900000101, '2025-11-01T18:00', 'LAD', 'TOR', 5, 4, 1]], 2020: [[900000102, '2020-10-27T18:08', 'TB', 'LAD', 1, 3, 0]]}
CDMX = datetime.timezone(datetime.timedelta(hours=-6))
GANA = {'wc': 1, 'ds': 3, 'cs': 4, 'ws': 4}
def formato(y): return (8, 2) if y == 2020 else (6, 2) if y >= 2022 else (5, 1) if y >= 2012 else (4, 0)          # clasificados por liga, juegos para ganar el comodín

fila = lambda g, par: [g['id'], g['timestamp'], par(g)[0], par(g)[1], g['scores']['away']['total'], g['scores']['home']['total'], 1 if g['scores']['home']['innings']['extra'] is not None or g['scores']['away']['innings']['extra'] is not None else 0]

def cuentas(reg, T, par):
    """Tabla y números de la temporada regular con los resultados de cada juego."""
    st = {t: dict(t=t, w=0, l=0, rf=0, ra=0, hw=0, hl=0, aw=0, al=0, h=0, hn=0, e=0, sho=0, r1w=0, r1l=0) for t in T}; h2h = collections.Counter()
    N = dict(n=0, r=0, h=0, hn=0, hw=0, one=0, ext=0, sho=0, wo=0, ni=0, first=0, come=0, inn=[0] * 9)       # la temporada regular en números; ni: juegos con la pizarra completa
    for g in reg:
        a, h = par(g); sa, sh = g['scores']['away'], g['scores']['home']; pa, ph = sa['total'], sh['total']
        st[a]['rf'] += pa; st[a]['ra'] += ph; st[h]['rf'] += ph; st[h]['ra'] += pa
        if sa['hits'] is not None and sh['hits'] is not None:
            N['h'] += sa['hits'] + sh['hits']; N['hn'] += 1
            for t, x in ((a, sa), (h, sh)): st[t]['h'] += x['hits']; st[t]['hn'] += 1; st[t]['e'] += x['errors'] or 0
        if pa == ph: continue                                                 # empate (Cubs en Pirates, 2016): se jugó pero no cuenta
        w, l = (a, h) if pa > ph else (h, a); st[w]['w'] += 1; st[l]['l'] += 1; st[w]['aw' if w == a else 'hw'] += 1; st[l]['al' if l == a else 'hl'] += 1; h2h[(w, l)] += 1
        ai, hi = sa['innings'], sh['innings']; ext = ai['extra'] is not None or hi['extra'] is not None
        N['n'] += 1; N['r'] += pa + ph; N['hw'] += ph > pa; N['ext'] += ext
        if abs(pa - ph) == 1: N['one'] += 1; st[w]['r1w'] += 1; st[l]['r1l'] += 1
        if min(pa, ph) == 0: N['sho'] += 1; st[w]['sho'] += 1
        if sum(v or 0 for v in ai.values()) != pa or sum(v or 0 for v in hi.values()) != ph or ai['1'] is None: continue
        N['ni'] += 1; N['wo'] += ph > pa and (hi['extra'] is not None or (hi['9'] is not None and ph - hi['9'] <= pa))          # el local ganó en su último turno
        x = y2 = 0; prim = None; abajo = 0                                    # marcador media entrada por media entrada
        for i in range(1, 10):
            for lado, v in ((0, ai[str(i)]), (1, hi[str(i)])):
                if not v: continue
                N['inn'][i - 1] += v
                if lado: y2 += v
                else: x += v
                if prim is None: prim = lado
                abajo = max(abajo, (x - y2) if ph > pa else (y2 - x))
        N['first'] += prim is not None and (prim == 1) == (ph > pa); N['come'] += abajo >= 3
    return st, N, h2h

def temporada(y):
    raw = [g for g in L(f'games_1_{y}') if g['status']['short'] == 'FT' and g['scores']['home']['total'] is not None and ID(g['teams']['home']['id']) in HOY and ID(g['teams']['away']['id']) in HOY]
    par = lambda g: (ID(g['teams']['away']['id']), ID(g['teams']['home']['id'])); dia = lambda g: g['date'][:10]
    ini = f'{y}-{INICIO[y]}'; fp = FUERA_PAIS.get(y); fin20 = '2020-09-27'
    sin = sorted([g for g in raw if not g['week']], key=lambda g: -g['timestamp']); post = [g for g in raw if g['week']]
    ds0 = min((g['timestamp'] for g in post if g['week'] == 'Quarter-finals'), default=9e12)
    extra = [g for g in post if g['week'] == 'Semi-finals' and g['timestamp'] < ds0]      # 2013: el juego de desempate Tampa Bay-Texas llega como «Semi-finals»; es el 163 de la temporada regular
    if extra: assert y == 2013 and len(extra) == 1, (y, len(extra)); post = [g for g in post if g not in extra]; sin = extra + sin
    if y == 2020: post += [g for g in sin if dia(g) > fin20]; sin = [g for g in sin if dia(g) <= fin20]
    n = collections.Counter(); reg = []
    cupo = lambda t: (60 if y == 2020 else 162) + (1 if HOY[t]['a'] in DESEMPATE.get(y, ()) else 0)
    for g in sin:
        a, h = par(g)
        if not (dia(g) >= ini or (fp and dia(g)[5:] in fp[:2] and {a, h} == {AB[fp[2]], AB[fp[3]]})): continue
        if n[a] < cupo(a) and n[h] < cupo(h): n[a] += 1; n[h] += 1; reg.append(g)
    # ── Equipos de esa temporada ──
    T = {}
    for g in raw:
        for s in ('away', 'home'):
            t = ID(g['teams'][s]['id']); nom = g['teams'][s]['name']; hoy = HOY[t]; ant = ANTES.get(nom)
            conf, div = hoy['conf'], hoy['div']
            if hoy['a'] == 'HOU' and y <= 2012: conf, div = 'LN', 'Central'
            T[t] = [nom.replace('St.Louis', 'St. Louis'), ant[0] if ant else hoy['s'], ant[1] if ant else hoy['a'], ant[2] if ant else 0, conf, div]
    assert len(T) == 30, (y, len(T))
    # ── Tabla ──
    st, N, h2h = cuentas(reg, T, par)
    falta = OFICIAL[y] - len(reg); assert falta >= 0, (y, falta)
    prov = {ID(t['team']['id']): (t['games']['win']['total'], t['games']['lose']['total']) for x in L(f'tabla_1_{y}') for t in x if t['group']['name'] in ('American League', 'National League') and y >= 2024}
    for t, p in prov.items(): assert (st[t]['w'], st[t]['l']) == p, (y, T[t][0], st[t]['w'], st[t]['l'], p)
    pct = lambda x: x['w'] / max(1, x['w'] + x['l'])
    # ── Postemporada ──
    for i, f, a, h, pa, ph, x in MANUAL.get(y, []):
        assert not any(g['id'] == i for g in raw), i
        post.append({'id': i, 'timestamp': int(datetime.datetime.fromisoformat(f).replace(tzinfo=CDMX).timestamp()), 'week': 'Final', 'teams': {'away': {'id': AB[a]}, 'home': {'id': AB[h]}},
                     'scores': {'away': {'total': pa, 'innings': {'extra': x or None}}, 'home': {'total': ph, 'innings': {'extra': None}}}})
    post.sort(key=lambda g: g['timestamp'])
    tipo = lambda g: {'Quarter-finals': 'ds', 'Semi-finals': 'cs'}.get(g['week']) or ('wc' if g['timestamp'] < ds0 else 'ws')
    ser = collections.OrderedDict()
    for g in post: ser.setdefault((tipo(g), frozenset(par(g))), []).append(g)
    PO = []; nq, nwc = formato(y); ORD = ['wc', 'ds', 'cs', 'ws']
    for (k, _), l in ser.items():
        a = ID(l[0]['teams']['home']['id']); b = next(t for t in par(l[0]) if t != a); w = collections.Counter()
        for g in l: pa, ph = g['scores']['away']['total'], g['scores']['home']['total']; w[par(g)[0] if pa > ph else par(g)[1]] += 1
        need = nwc if k == 'wc' else GANA[k]; assert max(w.values()) == need, (y, k, T[a][2], T[b][2], dict(w))
        PO.append([k, T[a][4] if T[a][4] == T[b][4] else '', a, b, w[a], w[b], [fila(g, par) for g in l]])
    PO.sort(key=lambda p: (-ORD.index(p[0]), p[1] == 'LN', p[6][0][1]))
    cuenta = collections.Counter(p[0] for p in PO)
    assert cuenta == {'wc': {0: 0, 1: 2, 2: 8 if y == 2020 else 4}[nwc], 'ds': 4, 'cs': 2, 'ws': 1} or (nwc == 0 and cuenta == {'ds': 4, 'cs': 2, 'ws': 1}), (y, cuenta)
    ws = next(p for p in PO if p[0] == 'ws'); campeon = ws[2] if ws[4] > ws[5] else ws[3]; assert T[campeon][2] == CAMPEON[y] or HOY[campeon]['a'] == CAMPEON[y], (y, T[campeon][2])
    enpo = {t for p in PO for t in p[2:4]}
    # ── Orden por liga: campeones de división, comodines y el resto ──
    C = {}
    for cf in ('LA', 'LN'):
        ch = []
        for dv in ('Este', 'Central', 'Oeste'):
            l = [x for x in st.values() if T[x['t']][4] == cf and T[x['t']][5] == dv]; top = max(pct(x) for x in l); emp = [x for x in l if abs(pct(x) - top) < 1e-9]
            ch.append(sorted(emp, key=lambda x: -sum(h2h[(x['t'], o['t'])] - h2h[(o['t'], x['t'])] for o in emp if o is not x))[0])
        liga = [x for x in st.values() if T[x['t']][4] == cf]; orden = lambda x: (-pct(x), -(x['rf'] - x['ra']))
        wc = sorted([x for x in liga if x['t'] in enpo and x not in ch], key=orden); ch.sort(key=orden)
        # Lugares oficiales de los clasificados: salen del cuadro (quién recibió a quién y con quién se cruzó), no de los empates
        chs = {x['t'] for x in ch}; wcs = [p for p in PO if p[0] == 'wc' and p[1] == cf]; dss = [p for p in PO if p[0] == 'ds' and p[1] == cf]
        gano = lambda p: p[2] if p[4] > p[5] else p[3]; rival = lambda t: next(p[3] if p[2] == t else p[2] for p in dss if t in p[2:4])
        if not falta and nq >= 5:
            if nq == 5:
                (w,) = wcs; s1 = rival(gano(w)); d = next(p for p in dss if s1 not in p[2:4]); sem = [s1, d[2], d[3], w[2], w[3]]
            elif nq == 6:
                a = next(p for p in wcs if p[2] in chs); b2 = next(p for p in wcs if p[2] not in chs); sem = [rival(gano(b2)), rival(gano(a)), a[2], b2[2], b2[3], a[3]]
            else:                                                           # 2020: 1-8, 2-7, 3-6 y 4-5; luego el ganador del 1-8 contra el del 4-5
                c4 = next(p for p in wcs if p[2] not in chs); c1 = next(p for p in wcs if gano(p) == rival(gano(c4))); otras = [p for p in wcs if p is not c4 and p is not c1]; sem = None
                for c2, c3 in (otras, otras[::-1]):
                    l = [c1[2], c2[2], c3[2], c4[2], c4[3], c3[3], c2[3], c1[3]]; p_ = [pct(st[t]) for t in l]
                    if p_[1] >= p_[2] and p_[3] >= p_[4] >= p_[5] and p_[6] >= p_[7] and len({T[t][5] for t in l[3:6]}) == 3: assert sem is None, (y, cf); sem = l
            assert sem and set(sem[:3]) == chs and set(sem) == chs | {x['t'] for x in wc}, (y, cf, [T[t][2] for t in sem])
            assert [round(pct(st[t]), 6) for t in sem[:3]] == sorted([round(pct(st[t]), 6) for t in sem[:3]], reverse=True), (y, cf, [T[t][2] for t in sem])
            ch = [st[t] for t in sem[:3]]; wc = [st[t] for t in sem[3:]]
        rest = sorted([x for x in liga if x not in ch and x not in wc], key=orden)
        if not falta: assert all(x['t'] in enpo for x in ch) and len(ch) + len(wc) == nq, (y, cf, [T[x['t']][2] for x in ch], [T[x['t']][2] for x in wc])
        C[cf] = [x['t'] for x in ch + wc + rest]
    d = {'y': y, 'n': 60 if y == 2020 else 162, 'nq': nq, 'wc': nwc, 'falta': falta, 'man': len(MANUAL.get(y, [])), 'ch': campeon, 'T': T, 'C': C, 'PO': PO,
         'N': [N[k] for k in ('n', 'r', 'h', 'hn', 'hw', 'one', 'ext', 'sho', 'wo', 'ni', 'first', 'come')] + [N['inn']],
         'ST': {t: [x['w'], x['l'], x['rf'], x['ra'], x['hw'], x['hl'], x['aw'], x['al'], x['h'], x['hn'], x['e'], x['sho'], x['r1w'], x['r1l']] for t, x in st.items()}}
    json.dump(d, open(SAL + f'bbh_mlb_{y}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    return [y, str(y), campeon, T[campeon][0], T[campeon][3], falta], len(reg), os.path.getsize(SAL + f'bbh_mlb_{y}.json')

# ── LMB ──
# Por ahora 2021 a 2025: el formato de hoy (seis clasificados por zona, Primer Playoff, Series de Zona con el mejor
# perdedor, Series de Campeonato y Serie del Rey). De 2019 hacia atrás el formato cambia casi cada año (puntos por
# vuelta, dos torneos en 2018, juego de comodín) y hay menos con qué comprobar: pendiente.
LMB = {int(k): v for k, v in json.load(open(OUT + 'bb.json'))['T'].items() if v['lg'] == 'lmb' and v['conf']}; assert len(LMB) == 20
LMB_ID = {284: 933, 286: 844, 598: 303}                                   # Durango y León cambiaron de número; los Mariachis de Guadalajara (2021-2023) dejaron su lugar a los Charros de Jalisco
LMB_ANTES = {284: ('Generales de Durango', 'Generales', 'DUR'), 598: ('Mariachis de Guadalajara', 'Mariachis', 'GDL')}
LMB_CAMPEON = {2021: 'TIJ', 2022: 'YUC', 2023: 'PUE', 2024: 'MEX', 2025: 'MEX'}

def lmb(y):
    I = lambda i: LMB_ID.get(i, i); gana = lambda g: 'home' if g['scores']['home']['total'] > g['scores']['away']['total'] else 'away'
    raw = sorted([g for g in L(f'games_21_{y}') if g['status']['short'] == 'FT' and g['scores']['home']['total'] is not None and I(g['teams']['home']['id']) in LMB and I(g['teams']['away']['id']) in LMB], key=lambda g: g['timestamp'])
    par = lambda g: (I(g['teams']['away']['id']), I(g['teams']['home']['id'])); dia = lambda g: g['date'][:10]
    T = {}
    for g in raw:
        for s in ('away', 'home'):
            i = g['teams'][s]['id']; hoy = LMB[I(i)]; ant = LMB_ANTES.get(i)
            T[I(i)] = [ant[0] if ant else hoy['n'], ant[1] if ant else hoy['s'], ant[2] if ant else hoy['a'], 1 if ant else 0, hoy['conf'], '']
    # Fin de la temporada regular: el último día en que juega casi toda la liga. Lo que sigue es postemporada.
    juegan = collections.defaultdict(set)
    for g in raw: juegan[dia(g)] |= set(par(g))
    fin = max(d for d, l in juegan.items() if len(l) >= len(T) - 4)
    reg = [g for g in raw if dia(g) <= fin]; post = [g for g in raw if dia(g) > fin]; assert not any(g['week'] for g in reg), y
    st, N, h2h = cuentas(reg, T, par); pct = lambda x: x['w'] / max(1, x['w'] + x['l']); orden = lambda x: (-pct(x), -(x['rf'] - x['ra']))
    # Series: por cruce, la primera a cuatro victorias (dos equipos pueden cruzarse dos veces: el mejor perdedor). La ronda sale del camino de cada equipo.
    abiertas = {}; series = []
    for g in post:
        k = frozenset(par(g)); s = abiertas.get(k)
        if s is None: s = abiertas[k] = {'g': [], 'w': collections.Counter()}; series.append(s)
        w = I(g['teams'][gana(g)]['id']); s['g'].append(g); s['w'][w] += 1
        if s['w'][w] == 4: del abiertas[k]
    assert not abiertas, (y, [[T[t][2] for t in k] for k in abiertas])
    ronda = {}; PO = []
    for s in series:
        a = I(s['g'][0]['teams']['home']['id']); b = next(t for t in par(s['g'][0]) if t != a); n = 1 + max(ronda.get(a, 0), ronda.get(b, 0)); ronda[a] = ronda[b] = n
        PO.append([f'p{n}', T[a][4] if T[a][4] == T[b][4] else '', a, b, s['w'][a], s['w'][b], [fila(g, par) for g in s['g']]])
    assert collections.Counter(p[0] for p in PO) == {'p1': 6, 'p2': 4, 'p3': 2, 'p4': 1}, (y, collections.Counter(p[0] for p in PO))
    assert all(p[1] for p in PO if p[0] != 'p4') and not PO[-1][1], y
    PO.sort(key=lambda p: (-int(p[0][1]), p[1] == 'Sur', p[6][0][1]))
    fin_ = PO[0]; campeon = fin_[2] if fin_[4] > fin_[5] else fin_[3]; assert T[campeon][2] == LMB_CAMPEON[y], (y, T[campeon][2])
    # Lugares de los clasificados: por porcentaje; los empates los decide el cuadro (1.º contra 6.º, 2.º contra 5.º y 3.º contra 4.º).
    # No se usa quién abrió en casa: en 2021 Tabasco, segundo del Sur, abrió su serie de visitante.
    C = {}
    for z in ('Norte', 'Sur'):
        zona = sorted([x for x in st.values() if T[x['t']][4] == z], key=orden); seis = zona[:6]
        cruces = {frozenset(p[2:4]) for p in PO if p[0] == 'p1' and p[1] == z}; assert len(cruces) == 3 and {t for c in cruces for t in c} == {x['t'] for x in seis}, (y, z)
        grupos = [list(g) for _, g in itertools.groupby(seis, key=lambda x: round(pct(x), 6))]
        buenas = [l for l in (sum(c, ()) for c in itertools.product(*[itertools.permutations(g) for g in grupos])) if all(frozenset((l[n]['t'], l[5 - n]['t'])) in cruces for n in range(3))]
        assert buenas, (y, z, [T[x['t']][2] for x in seis])
        C[z] = [x['t'] for x in buenas[0]] + [x['t'] for x in zona[6:]]
    dudas = ''
    d = {'y': y, 'n': 0, 'nq': 6, 'wc': 0, 'falta': 0, 'man': 0, 'ch': campeon, 'T': T, 'C': C, 'PO': PO,
         'N': [N[k] for k in ('n', 'r', 'h', 'hn', 'hw', 'one', 'ext', 'sho', 'wo', 'ni', 'first', 'come')] + [N['inn']],
         'ST': {t: [x['w'], x['l'], x['rf'], x['ra'], x['hw'], x['hl'], x['aw'], x['al'], x['h'], x['hn'], x['e'], x['sho'], x['r1w'], x['r1l']] for t, x in st.items()}}
    json.dump(d, open(SAL + f'bbh_lmb_{y}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    jj = sorted(x['w'] + x['l'] for x in st.values())
    return [y, str(y), campeon, T[campeon][0], T[campeon][3], 0], len(reg), fin, (jj[0], jj[-1]), dudas

# ── LMP ──
# Temporadas de invierno: la 2019 del proveedor es la 2019-20. Se arman las de diez equipos (2019-20 en adelante), que el
# proveedor tiene completas. De 2013-14 a 2018-19 (ocho equipos) le faltan unos 46 de los 272 juegos de cada temporada:
# sin ellos no salen las tablas de vuelta ni los puntos, así que no se ofrecen.
# El proveedor no da vueltas ni puntos. La primera vuelta termina el día LMP_CORTE (fechas de la liga); cada vuelta da
# puntos por lugar (LMP_PTS) y pasan los ocho con más puntos, que se cruzan 1-8, 2-7, 3-6 y 4-5.
# Empates dentro de una tabla: entre dos equipos, quién ganó más juegos entre ellos; entre tres o más, carreras anotadas
# entre permitidas. Esa regla da 13 de las 14 tablas de vuelta oficiales; el lugar que se guarda es el OFICIAL
# (LMP_OFICIAL, comprobado con el récord de cada equipo), y el script avisa cuando la regla no lo reproduce.
# Tabla general: puntos, porcentaje y la misma regla; se comprueba con los cruces de la primera ronda.
# Playoffs: «Quarter-finals», «Semi-finals» y «Final», a ganar 4.
LMP_TODOS = {int(k): v for k, v in json.load(open(OUT + 'bb.json'))['T'].items()}
LMP_ID = {303: 100303, 1013: 304}                                         # Charros: su perfil de la LMP; Tucson (2025-26) es la franquicia de Navojoa
LMP_ANTES = {1013: ('Tucson Baseball Team', 'Tucson', 'TUC')}
LMP_PTS = [10, 9, 8, 7, 6, 5.5, 5, 4.5, 4, 3.5]
LMP_CORTE = {2019: '2019-11-21', 2020: '2020-11-26', 2021: '2021-11-11', 2022: '2022-11-20', 2023: '2023-11-23', 2024: '2024-11-21', 2025: '2025-11-23'}
LMP_CAMPEON = {2019: 'CUL', 2020: 'CUL', 2021: 'JAL', 2022: 'MOC', 2023: 'HMO', 2024: 'JAL', 2025: 'JAL'}
# Juego que el proveedor dejó como pospuesto y la liga dio por ganado: Yaquis fue descalificado por casos de COVID-19 (22-nov-2020, 9-0 para Águilas).
LMP_MANUAL = {2020: {61970: (0, 9)}}
LMP_NOTA = {2020: 'Incluye el juego del 22 de noviembre que la liga dio por ganado a Águilas (9-0) por descalificación de Yaquis.'}
# Tablas oficiales: primera vuelta, segunda vuelta y orden de la tabla general (siglas de hoy; NAV en 2025-26 es Tucson).
LMP_OFICIAL = {
    2019: ('OBR 22-13, HMO 21-13, JAL 21-14, CUL 19-16, MTY 18-17, MZT 17-18, MOC 15-20, GSV 15-20, MXL 15-20, NAV 11-23', 'OBR 22-9, MXL 19-13, CUL 18-13, JAL 18-14, HMO 17-14, MOC 17-16, NAV 14-18, MZT 14-19, GSV 12-19, MTY 8-24', 'OBR HMO JAL CUL MXL MOC MZT MTY GSV NAV'),
    2020: ('OBR 21-8, HMO 15-11, MTY 14-12, CUL 15-13, GSV 14-13, JAL 15-14, MZT 14-14, MXL 13-16, NAV 10-19, MOC 9-20', 'HMO 18-12, MXL 17-12, GSV 17-13, OBR 16-14, MTY 15-15, JAL 15-15, MZT 14-16, CUL 14-16, NAV 13-17, MOC 10-19', 'HMO OBR GSV MTY MXL CUL JAL MZT NAV MOC'),
    2021: ('NAV 20-12, GSV 19-13, JAL 18-14, OBR 18-14, CUL 17-15, HMO 16-16, MTY 15-17, MZT 14-18, MXL 14-18, MOC 9-23', 'MXL 22-14, HMO 20-16, NAV 20-16, MTY 18-17, JAL 18-17, OBR 18-18, GSV 18-18, CUL 16-20, MZT 15-21, MOC 14-22', 'NAV HMO GSV JAL MXL OBR MTY CUL MZT MOC'),
    2022: ('HMO 21-14, GSV 20-15, OBR 19-16, MOC 19-16, MZT 19-16, NAV 16-19, MXL 16-19, MTY 16-19, JAL 15-20, CUL 14-21', 'MOC 22-11, HMO 22-11, OBR 19-14, MTY 16-17, GSV 16-17, MXL 15-18, NAV 15-18, JAL 14-19, MZT 14-19, CUL 12-21', 'HMO MOC OBR GSV MTY MXL NAV MZT JAL CUL'),
    2023: ('GSV 23-12, NAV 18-14, CUL 18-15, MOC 19-16, MZT 17-18, HMO 17-18, MXL 17-18, OBR 17-18, JAL 13-22, MTY 11-19', 'JAL 22-11, HMO 20-13, MZT 19-14, MOC 17-16, MXL 17-16, OBR 16-17, CUL 16-17, GSV 16-17, MTY 15-18, NAV 7-26', 'GSV HMO MOC MZT JAL CUL NAV MXL OBR MTY'),
    2024: ('CUL 25-10, MOC 20-15, HMO 19-16, GSV 18-17, JAL 17-18, MXL 16-18, OBR 16-18, NAV 16-19, MZT 15-20, MTY 12-23', 'HMO 23-10, JAL 20-13, CUL 18-15, MXL 18-15, MOC 17-16, GSV 17-16, OBR 16-17, MZT 15-18, MTY 12-21, NAV 9-24', 'CUL HMO JAL MOC GSV MXL OBR MZT NAV MTY'),
    2025: ('OBR 22-13, MOC 21-14, NAY 20-15, HMO 20-15, JAL 20-15, MXL 18-17, CUL 18-17, NAV 13-22, MZT 12-23, GSV 11-24', 'CUL 22-11, HMO 20-13, NAY 20-13, JAL 18-15, OBR 18-15, MOC 17-16, GSV 15-18, MXL 15-18, NAV 10-23, MZT 10-23', 'NAY OBR HMO CUL MOC JAL MXL GSV NAV MZT'),
}
MST = datetime.timezone(datetime.timedelta(hours=-7))

def lmp_orden(st, h2h, clave):
    """Ordena por `clave`; empate de dos: juegos entre ellos; de tres o más: carreras anotadas entre permitidas."""
    ra = lambda t: st[t]['rf'] / max(1, st[t]['ra']); out = []
    for _, g in itertools.groupby(sorted(st, key=lambda t: tuple(-x for x in clave(t))), key=lambda t: tuple(round(x, 9) for x in clave(t))):
        g = list(g)
        if len(g) == 2 and h2h[(g[0], g[1])] != h2h[(g[1], g[0])]: g = g if h2h[(g[0], g[1])] > h2h[(g[1], g[0])] else g[::-1]
        elif len(g) > 1: g.sort(key=lambda t: -ra(t))
        out += g
    return out

def lmp(y):
    I = lambda i: LMP_ID.get(i, i); man = LMP_MANUAL.get(y, {}); todos = L(f'games_22_{y}')
    for g in todos:
        if g['id'] in man: assert g['status']['short'] != 'FT', g['id']; g['status']['short'] = 'FT'; g['scores']['away']['total'], g['scores']['home']['total'] = man[g['id']]
    raw = sorted([g for g in todos if g['status']['short'] == 'FT' and g['scores']['home']['total'] is not None and g['teams']['home']['id'] not in (460, 461)], key=lambda g: g['timestamp'])
    par = lambda g: (I(g['teams']['away']['id']), I(g['teams']['home']['id'])); dia = lambda g: datetime.datetime.fromtimestamp(g['timestamp'], MST).strftime('%Y-%m-%d')
    T = {}
    for g in raw:
        for s in ('away', 'home'):
            i = g['teams'][s]['id']; hoy = LMP_TODOS[I(i)]; ant = LMP_ANTES.get(i)
            T[I(i)] = [ant[0] if ant else hoy['n'], ant[1] if ant else hoy['s'], ant[2] if ant else hoy['a'], 1 if ant else 0, 'G', '']
    assert len(T) == 10, (y, len(T)); SG = {LMP_TODOS[t]['a']: t for t in T}
    reg = [g for g in raw if not g['week']]; post = [g for g in raw if g['week']]; corte = LMP_CORTE[y]; pct = lambda x: x['w'] / max(1, x['w'] + x['l'])
    V = []; pts = collections.defaultdict(list); avisos = []
    for n, l in enumerate(([g for g in reg if dia(g) <= corte], [g for g in reg if dia(g) > corte])):
        st_, _, h = cuentas(l, T, par); regla = lmp_orden(st_, h, lambda t: (pct(st_[t]),))
        ofi = [(SG[x.split()[0]], x.split()[1]) for x in LMP_OFICIAL[y][n].split(', ')]; orden = [t for t, _ in ofi]
        for t, r in ofi: assert f"{st_[t]['w']}-{st_[t]['l']}" == r, (y, n + 1, T[t][2], st_[t]['w'], st_[t]['l'], r)
        assert [round(pct(st_[t]), 9) for t in orden] == sorted([round(pct(st_[t]), 9) for t in orden], reverse=True), (y, n + 1)
        if regla != orden: avisos.append(f'V{n + 1}: la regla de empates no da el orden oficial')
        for i, t in enumerate(orden): pts[t].append(LMP_PTS[i])
        V.append({'a': l[0]['timestamp'], 'b': l[-1]['timestamp'], 'r': [[t, st_[t]['w'], st_[t]['l'], st_[t]['rf'], st_[t]['ra'], LMP_PTS[i]] for i, t in enumerate(orden)]})
    st, N, h2h = cuentas(reg, T, par); tot = lambda t: sum(pts[t])
    regla = lmp_orden(st, h2h, lambda t: (tot(t), pct(st[t]))); gen = [SG[a] for a in LMP_OFICIAL[y][2].split()]
    assert [tot(t) for t in gen] == sorted([tot(t) for t in gen], reverse=True), (y, [(T[t][2], tot(t)) for t in gen])
    if regla != gen: avisos.append('general: la regla de empates no da el orden oficial (' + ' '.join(T[t][2] for t in regla) + ')')
    # Playoffs
    ser = collections.OrderedDict()
    for g in post: ser.setdefault((g['week'], frozenset(par(g))), []).append(g)
    KD = {'Quarter-finals': 'q1', 'Semi-finals': 'q2', 'Final': 'q3'}; PO = []
    for (wk, _), l in ser.items():
        a = I(l[0]['teams']['home']['id']); b = next(t for t in par(l[0]) if t != a); w = collections.Counter()
        for g in l: w[par(g)[0] if g['scores']['away']['total'] > g['scores']['home']['total'] else par(g)[1]] += 1
        assert max(w.values()) == 4, (y, wk, T[a][2], T[b][2], dict(w))
        PO.append([KD[wk], '', a, b, w[a], w[b], [fila(g, par) for g in l]])
    assert collections.Counter(p[0] for p in PO) == {'q1': 4, 'q2': 2, 'q3': 1}, (y, collections.Counter(p[0] for p in PO))
    PO.sort(key=lambda p: (-int(p[0][1]), p[6][0][1]))
    fin_ = PO[0]; campeon = fin_[2] if fin_[4] > fin_[5] else fin_[3]; assert T[campeon][2] == LMP_CAMPEON[y], (y, T[campeon][2])
    lugar = {t: n + 1 for n, t in enumerate(gen)}; cruces = sorted(tuple(sorted((lugar[p[2]], lugar[p[3]]))) for p in PO if p[0] == 'q1')
    assert cruces == [(1, 8), (2, 7), (3, 6), (4, 5)], (y, cruces)                                                    # el orden oficial cuadra con los cruces
    d = {'y': y, 'lbl': f'{y}-{str(y + 1)[2:]}', 'n': 68, 'nq': 8, 'wc': 0, 'falta': 0, 'nj': 340 - len(reg), 'nota': LMP_NOTA.get(y, ''), 'man': len(man), 'ch': campeon, 'T': T, 'C': {'G': gen}, 'V': V, 'PT': {t: pts[t] for t in T}, 'PO': PO,
         'N': [N[k] for k in ('n', 'r', 'h', 'hn', 'hw', 'one', 'ext', 'sho', 'wo', 'ni', 'first', 'come')] + [N['inn']],
         'ST': {t: [x['w'], x['l'], x['rf'], x['ra'], x['hw'], x['hl'], x['aw'], x['al'], x['h'], x['hn'], x['e'], x['sho'], x['r1w'], x['r1l']] for t, x in st.items()}}
    json.dump(d, open(SAL + f'bbh_lmp_{y}.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    return [y, d['lbl'], campeon, T[campeon][0], T[campeon][3], 0], len(reg), avisos, ' · '.join(f"{T[t][2]} {st[t]['w']}-{st[t]['l']} {tot(t):g}" for t in gen)

if __name__ == '__main__':
    idx = [[None, '2026', None, None, 0, 0]]
    for y in range(2025, 2009, -1):
        e, n, kb = temporada(y); idx.append(e); print(y, e[3], n, 'juegos de temporada regular', f'· faltan {e[5]}' if e[5] else '', kb // 1024, 'KB')
    print('MLB: temporadas', len(idx) - 1, '· completas', sum(1 for e in idx[1:] if not e[5]))
    idl = [[None, '2026', None, None, 0, 0]]
    for y in range(2025, 2020, -1):
        e, n, fin, jj, dudas = lmb(y); idl.append(e); print('LMB', y, e[3], n, 'juegos de temporada regular hasta', fin, '· por equipo de', jj[0], 'a', jj[1], dudas or '')
    idp = [[None, '2026-27', None, None, 0, 0]]
    for y in range(2025, 2018, -1):
        e, n, avisos, gen = lmp(y); idp.append(e); print('LMP', e[1], e[3], n, 'juegos de temporada regular', '· ' + '; '.join(avisos) if avisos else '', '\n    ', gen)
    json.dump({'mlb': idx, 'lmb': idl, 'lmp': idp}, open(SAL + 'bbh.json', 'w'), ensure_ascii=False, separators=(',', ':'))

"""Arma las TEMPORADAS ANTERIORES de la NBA para el selector del perfil de liga: proto/bkh.json (índice) y
proto/bkh_nba_<año>.json (una por temporada, se pide hasta que alguien la elige). Lee api_bkh/ (bkh_fetch.py; si
falta, descomprime bkh_api.tar.gz).

Lo que da el proveedor y lo que se deduce aquí:
- Los partidos llegan sin fase: pretemporada, fase regular, Play-In y primera ronda vienen sin etiqueta. La fase
  regular va del día inaugural al último día (tabla INICIO/FIN, comprobada: cada equipo suma sus 82, 66 o 72
  partidos). Lo anterior es pretemporada (no se usa) y los Juegos de Estrellas se descartan por equipo.
- Playoffs: una serie son los partidos de un mismo cruce después de la fase regular (4 o más). La ronda no sale de
  la etiqueta (llega mal: primera ronda sin etiqueta o como «Quarter-finals») sino del camino: una serie es de la
  ronda siguiente a la última que jugaron sus equipos. Los cruces de un solo partido son el Play-In.
- Tabla: desde 2019-20 la del proveedor (orden, ganados y perdidos). Antes no existe: se calcula con los resultados
  (porcentaje; empates por duelos entre ellos, luego récord en la conferencia y diferencia de puntos).
- NBA Cup: sus cuartos y semifinales cuentan para la tabla y el proveedor los guarda en otra liga; se agregan.
- Corrección a mano: en 2018-19 al proveedor le faltan los juegos 4 a 6 de la final del Este y las Finales
  completas (MANUAL). Sin ellos no habría campeón.
"""
import collections, datetime, glob, json, os, tarfile
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_bkh/'; OUT = S + '/proto/'
if not os.path.exists(A + 'liga_12.json'): tarfile.open(S + '/bkh_api.tar.gz').extractall(S)
L = lambda n: json.load(open(A + n + '.json'))['response']
NB = json.load(open(OUT + 'nbafull.json')); CONF = {int(k[2:]): v for k, v in NB['conf'].items()}; NOM = {int(k[2:]): v for k, v in NB['teams'].items() if k.startswith('bk')}

REG = {'2008-2009': ('2008-10-28', '2009-04-15'), '2009-2010': ('2009-10-27', '2010-04-14'), '2010-2011': ('2010-10-26', '2011-04-13'), '2011-2012': ('2011-12-25', '2012-04-26'),
       '2012-2013': ('2012-10-30', '2013-04-17'), '2013-2014': ('2013-10-29', '2014-04-16'), '2014-2015': ('2014-10-28', '2015-04-15'), '2015-2016': ('2015-10-27', '2016-04-13'),
       '2016-2017': ('2016-10-25', '2017-04-12'), '2017-2018': ('2017-10-17', '2018-04-11'), '2018-2019': ('2018-10-16', '2019-04-10'), '2019-2020': ('2019-10-22', '2020-08-14'),
       '2020-2021': ('2020-12-22', '2021-05-16'), '2021-2022': ('2021-10-19', '2022-04-10'), '2022-2023': ('2022-10-18', '2023-04-09'), '2023-2024': ('2023-10-24', '2024-04-14'),
       '2024-2025': ('2024-10-22', '2025-04-13'), '2025-2026': ('2025-10-21', '2026-04-12')}
PARTIDOS = {'2011-2012': 66, '2020-2021': 72}                    # por equipo; las demás, 82 (2019-20 quedó trunca: no se comprueba)
TOR, GSW, MIL = 159, 141, 148
# 2018-19: [id, fecha y hora de la Ciudad de México, local, visitante, puntos local, puntos visitante]. Los dos primeros existen en el proveedor sin marcador.
MANUAL = {'2018-2019': [[23134, '2019-05-21T19:30', TOR, MIL, 120, 102], [23135, '2019-05-23T19:30', MIL, TOR, 99, 105], [900000001, '2019-05-25T19:30', TOR, MIL, 100, 94],
                        [900000002, '2019-05-30T20:00', TOR, GSW, 118, 109], [900000003, '2019-06-02T19:00', TOR, GSW, 104, 109], [900000004, '2019-06-05T20:00', GSW, TOR, 109, 123],
                        [900000005, '2019-06-07T20:00', GSW, TOR, 92, 105], [900000006, '2019-06-10T20:00', TOR, GSW, 105, 106], [900000007, '2019-06-13T20:00', GSW, TOR, 110, 114]]}
assert NOM[TOR]['a'] == 'TOR' and NOM[GSW]['a'] == 'GSW' and NOM[MIL]['a'] == 'MIL'
CDMX = datetime.timezone(datetime.timedelta(hours=-5))            # mayo y junio de 2019: horario de verano
K_REG, K_CUP, K_CUPF, K_PI, K_R1 = 0, 1, 2, 3, 4                  # tipo de partido; las rondas de playoffs son 4, 5, 6 y 7

def temporada(s):
    a, b = REG[s]; y = int(s[:4]); lbl = f'{y}/{str(y + 1)[2:]}'
    G = []
    for g in L(f'games_12_{s}'):
        h, v = g['teams']['home']['id'], g['teams']['away']['id']; d = g['date'][:10]
        if h not in NOM or v not in NOM or g['status']['short'] not in ('FT', 'AOT') or d < a: continue
        if '2020-03-12' < d < '2020-07-30': continue                        # 2019-20: ensayos en la burbuja antes de reanudar la temporada
        sh, sv = g['scores']['home'], g['scores']['away']
        G.append([g['id'], g['timestamp'], h, v, sh['total'], sv['total'], K_REG if d <= b else -1, 1 if sh['over_time'] is not None or sv['over_time'] is not None else 0])
    if os.path.exists(A + f'cup_{s}.json'):
        for g in L(f'cup_{s}'):
            G.append([g['id'], g['timestamp'], g['teams']['home']['id'], g['teams']['away']['id'], g['scores']['home']['total'], g['scores']['away']['total'], K_CUPF if 'Final' in g['week'] and 'Semi' not in g['week'] and 'Quarter' not in g['week'] else K_CUP, 1 if g['scores']['home']['over_time'] is not None else 0])
    for i, f, h, v, ph, pv in MANUAL.get(s, []):
        assert not any(r[0] == i for r in G), i
        G.append([i, int(datetime.datetime.fromisoformat(f).replace(tzinfo=CDMX).timestamp()), h, v, ph, pv, -1, 0])
    G.sort(key=lambda r: (r[1], r[0]))
    # ── Playoffs: series por cruce; la ronda sale del camino de cada equipo ──
    cruces = collections.OrderedDict()
    for r in G:
        if r[6] == -1: cruces.setdefault(tuple(sorted((r[2], r[3]))), []).append(r)
    ronda = {}; PO = []
    for par, l in cruces.items():
        if len(l) < 4:
            for r in l: r[6] = K_PI
            continue
        n = 1 + max(ronda.get(par[0], 0), ronda.get(par[1], 0)); ronda[par[0]] = ronda[par[1]] = n
        w = collections.Counter(r[2] if r[4] > r[5] else r[3] for r in l)
        for r in l: r[6] = K_R1 + n - 1
        alto = l[0][2]; bajo = par[0] if par[1] == alto else par[1]                       # el de mejor lugar abre en casa
        assert max(w.values()) == 4, (s, par, w)
        PO.append([n, CONF[alto] if CONF[alto] == CONF[bajo] else '', alto, bajo, w[alto], w[bajo]])
    assert collections.Counter(p[0] for p in PO) == {1: 8, 2: 4, 3: 2, 4: 1}, (s, collections.Counter(p[0] for p in PO))
    final = next(p for p in PO if p[0] == 4); campeon = final[2] if final[4] == 4 else final[3]
    # ── Tabla de la fase regular ──
    st = {t: dict(t=t, w=0, l=0, hw=0, hl=0, aw=0, al=0, pf=0, pa=0, cw=0, cl=0) for t in NOM}; dif = collections.defaultdict(int)
    for r in G:
        if r[6] not in (K_REG, K_CUP): continue
        h, v, ph, pv = r[2:6]; gh = ph > pv
        for t, o, f, c, gano, casa in ((h, v, ph, pv, gh, 1), (v, h, pv, ph, not gh, 0)):
            x = st[t]; x['w' if gano else 'l'] += 1; x[('h' if casa else 'a') + ('w' if gano else 'l')] += 1; x['pf'] += f; x['pa'] += c
            if CONF[t] == CONF[o]: x['c' + ('w' if gano else 'l')] += 1
            dif[(t, o)] += 1 if gano else -1
    n = PARTIDOS.get(s, 82)
    if s not in ('2019-2020', '2012-2013'): assert all(x['w'] + x['l'] == n for x in st.values()), (s, sorted({x['w'] + x['l'] for x in st.values()}))
    pct = lambda x: x['w'] / (x['w'] + x['l'])
    R = {}; calc = 0
    prov = [y for x in (L(f'tabla_12_{s}') or []) for y in x if 'Conference' in (y['group']['name'] or '') and 'Regular' in (y['stage'] or '')]
    for cf in 'WE':
        ts = [x for x in st.values() if CONF[x['t']] == cf]
        if prov:
            pos = {y['team']['id']: (y['position'], y['games']['win']['total'], y['games']['lose']['total']) for y in prov if ('West' in y['group']['name']) == (cf == 'W')}
            assert len(pos) == 15, (s, cf, len(pos))
            for x in ts: assert (x['w'], x['l']) == pos[x['t']][1:], (s, NOM[x['t']]['a'], x['w'], x['l'], pos[x['t']])
            ts.sort(key=lambda x: pos[x['t']][0])
        else:
            calc = 1; grupos = collections.defaultdict(list)
            for x in ts: grupos[round(pct(x), 6)].append(x)
            ts = []
            for p in sorted(grupos, reverse=True):
                g = grupos[p]; ids = {x['t'] for x in g}
                g.sort(key=lambda x: (-sum(dif[(x['t'], o)] for o in ids if o != x['t']), -x['cw'] / max(1, x['cw'] + x['cl']), -(x['pf'] - x['pa'])))
                ts += g
        R[cf] = [[x['t'], x['w'], x['l'], x['hw'], x['hl'], x['aw'], x['al'], x['pf'], x['pa']] for x in ts]
    lugar = {r[0]: i + 1 for cf in 'WE' for i, r in enumerate(R[cf])}
    for p in PO: p += [lugar[p[2]], lugar[p[3]]]
    d = {'s': s, 'lbl': lbl, 'n': n if s != '2019-2020' else 0, 'pi': 1 if y >= 2020 else 0, 'calc': calc, 'man': len(MANUAL.get(s, [])), 'ch': campeon, 'R': R, 'PO': PO, 'G': G}
    json.dump(d, open(OUT + f'bkh_nba_{y}.json', 'w'), separators=(',', ':'))
    return [y, lbl, 'bk%d' % campeon, NOM[campeon]['n']], len(G), os.path.getsize(OUT + f'bkh_nba_{y}.json')

if __name__ == '__main__':
    idx = [[None, '2026/27', None, None]]; tot = 0
    for s in sorted(REG, reverse=True):
        e, n, kb = temporada(s); idx.append(e); tot += n; print(s, e[3], n, 'partidos', kb // 1024, 'KB')
    json.dump({'nba': idx}, open(OUT + 'bkh.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('temporadas', len(idx) - 1, 'partidos', tot, 'bkh.json', os.path.getsize(OUT + 'bkh.json'))

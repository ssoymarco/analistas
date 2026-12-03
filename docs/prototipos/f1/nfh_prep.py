"""Arma las TEMPORADAS ANTERIORES de la NFL para el selector del perfil de liga: proto/nfh.json (índice) y
proto/nfh_<año>.json (una por temporada, se pide hasta que alguien la elige). Lee api_nfh/ (nfh_fetch.py; si falta,
descomprime nfh_api.tar.gz).

Lo que da el proveedor y lo que se deduce o corrige aquí:
- Semana y fase: hasta 2020 los partidos llegan sin semana ni fase. La temporada regular empieza la semana del Día
  del Trabajo de EE. UU. (primer lunes de septiembre) y cada semana va de jueves a miércoles; son 17 semanas hasta
  2020 y 18 desde 2021. Lo anterior es pretemporada (no se usa). Después vienen Comodines, Divisional, Campeonatos
  de conferencia y Super Bowl, en ese orden de semanas. El Pro Bowl se descarta por equipo.
- Marcador sin estado: los partidos que se fueron a tiempo extra llegan con marcador y sin estado; cuentan.
- Tabla: la del proveedor trae ganados y perdidos pero nunca los empates, así que se calcula con los resultados y se
  comprueba contra la suya (ganados, perdidos y puntos). De la suya se toma el lugar en la división.
- Partidos que faltan o están mal (MANUAL y MARCADOR): se agregan o corrigen a mano y se comprueban contra los
  ganados, perdidos y puntos de la tabla del proveedor. Los tres de playoffs de 2021 no tienen contra qué comprobarse.
- Lugares de la conferencia: campeones de división y comodines salen de quién jugó los playoffs, y sus empates se
  resuelven con los cruces (quién recibió a quién en cada ronda), así que los lugares de los clasificados son los
  oficiales. Entre los eliminados, el orden de los empatados puede no ser el oficial.
"""
import collections, datetime, itertools, json, os, tarfile
S = os.path.dirname(os.path.abspath(__file__)); A = S + '/api_nfh/'; OUT = S + '/proto/'
if not os.path.exists(A + 'liga_1.json'): tarfile.open(S + '/nfh_api.tar.gz').extractall(S)
L = lambda n: json.load(open(A + n + '.json'))['response']
T = {int(k): v for k, v in json.load(open(OUT + 'nfl.json'))['T'].items()}; AB = {v['a']: k for k, v in T.items()}

# Partidos que el proveedor no tiene: [fecha y hora UTC, visitante, local, puntos visitante, puntos local]
MANUAL = {2010: [['2010-12-29T01:00', 'MIN', 'PHI', 24, 14]],
          2018: [['2018-09-10T23:10', 'NYJ', 'DET', 48, 17], ['2018-09-11T02:20', 'LAR', 'LV', 33, 13], ['2018-10-30T00:15', 'NE', 'BUF', 25, 6], ['2018-12-18T01:15', 'NO', 'CAR', 12, 9], ['2018-12-25T01:15', 'DEN', 'LV', 14, 27]],
          2020: [['2020-09-11T00:20', 'HOU', 'KC', 20, 34]],
          2021: [['2022-01-16T01:15', 'NE', 'BUF', 17, 47], ['2022-01-17T01:15', 'PIT', 'KC', 21, 42], ['2022-01-22T21:30', 'CIN', 'TEN', 19, 16]]}
# Marcadores mal en el proveedor (visitante, local, tiempo extra). 2014: solo trae la primera mitad. 2016: se quedó con un
# marcador parcial. 2017: el total no coincide con la suma de sus propios cuartos.
MARCADOR = {1458: (17, 22, 0), 2217: (22, 17, 0), 2218: (30, 27, 1), 2469: (3, 17, 0), 2535: (34, 31, 0), 2545: (3, 31, 0)}
FUERA = {4209}                                             # 2022: Bills en Bengals, suspendido y cancelado; el proveedor guarda el 3-7 del momento
dudas = []
RONDA = [21, 22, 23, 24]                                   # Comodines, Divisional, Campeonatos de conferencia, Super Bowl

def trabajo(y):
    d = datetime.date(y, 9, 1)
    while d.weekday() != 0: d += datetime.timedelta(1)
    return d

def temporada(y):
    jue = datetime.datetime.combine(trabajo(y) + datetime.timedelta(3), datetime.time(0), datetime.timezone.utc).timestamp()          # jueves 00:00 UTC de la semana 1
    nreg = 17 if y <= 2020 else 18; G = []
    for g in L(f'games_{y}'):
        a, h = g['teams']['away']['id'], g['teams']['home']['id']; gm = g['game']; ts = gm['date']['timestamp']; pa, ph = g['scores']['away']['total'], g['scores']['home']['total']
        if a not in T or h not in T or gm['id'] in FUERA or gm['status']['short'] == 'NS' or pa is None or ph is None: continue
        if gm['status']['short'] is None and pa == 0 and ph == 0: continue                    # pospuesto que quedó en el calendario
        w = int((ts - jue) // 604800) + 1
        if gm['stage'] == 'Pre Season' or (not gm['stage'] and w < 1): continue
        if gm['stage'] == 'Regular Season': w2 = int(gm['week'].split()[-1]); assert abs(w2 - w) <= 1, (y, gm['id'], gm['week'], w); w = w2          # desde 2021 manda la etiqueta (hay partidos en miércoles)
        elif gm['stage']: assert w > nreg, (y, gm['id'], gm['week'], w)
        te = 1 if gm['status']['short'] in ('AOT', None) or g['scores']['home']['overtime'] is not None or g['scores']['away']['overtime'] is not None else 0
        if gm['id'] in MARCADOR: pa, ph, te = MARCADOR[gm['id']]
        G.append([gm['id'], ts, a, h, pa, ph, w, te])
    for n, (f, a, h, pa, ph) in enumerate(MANUAL.get(y, [])):
        ts = int(datetime.datetime.fromisoformat(f).replace(tzinfo=datetime.timezone.utc).timestamp())
        assert not any({r[2], r[3]} == {AB[a], AB[h]} and abs(r[1] - ts) < 3 * 86400 for r in G), (y, a, h)
        G.append([900000000 + y * 100 + n, ts, AB[a], AB[h], pa, ph, int((ts - jue) // 604800) + 1, 0])
    G.sort(key=lambda r: (r[1], r[0]))
    post = sorted({r[6] for r in G if r[6] > nreg}); assert len(post) == 4, (y, post)
    for r in G:
        if r[6] > nreg: r[6] = RONDA[post.index(r[6])]
    npo = 7 if y >= 2020 else 6
    assert [sum(1 for r in G if r[6] == k) for k in RONDA] == [6 if y >= 2020 else 4, 4, 2, 1], (y, [sum(1 for r in G if r[6] == k) for k in RONDA])
    # ── Tabla con los resultados ──
    st = {t: dict(t=t, w=0, l=0, e=0, pf=0, pa=0, hw=0, hl=0, he=0, aw=0, al=0, ae=0, dw=0, dl=0, de=0) for t in T}
    for r in G:
        if r[6] > nreg: continue
        a, h, pa, ph = r[2:6]
        for t, o, f, c, casa in ((h, a, ph, pa, 'h'), (a, h, pa, ph, 'a')):
            x = st[t]; k = 'w' if f > c else 'l' if f < c else 'e'; x[k] += 1; x[casa + k] += 1; x['pf'] += f; x['pa'] += c
            if T[t]['conf'] == T[o]['conf'] and T[t]['div'] == T[o]['div']: x['d' + k] += 1
    prov = {r['team']['id']: r for r in L(f'tabla_{y}')}; mal = []
    for t, x in st.items():
        p = prov[t]; n = x['w'] + x['l'] + x['e']
        assert n == (16 if y <= 2020 else 17) or (y == 2022 and T[t]['a'] in ('BUF', 'CIN') and n == 16), (y, T[t]['a'], n)
        if (x['w'], x['l']) != (p['won'], p['lost']) or (x['pf'], x['pa']) != (p['points']['for'], p['points']['against']): mal.append((T[t]['a'], x['w'], x['l'], x['e'], x['pf'], x['pa'], p['won'], p['lost'], p['points']['for'], p['points']['against']))
        x['pos'] = p['position']
    # El lugar 1 del proveedor no respeta los desempates: el campeón de división es el que descansó o fue local en la ronda de comodines.
    local_wc = {r[3] for r in G if r[6] == RONDA[0]}; en_wc = {t for r in G if r[6] == RONDA[0] for t in (r[2], r[3])}; en_po = {t for r in G if r[6] > nreg for t in (r[2], r[3])}
    for cf in ('AFC', 'NFC'):
        for dv in ('Este', 'Norte', 'Sur', 'Oeste'):
            l = sorted([x for x in st.values() if T[x['t']]['conf'] == cf and T[x['t']]['div'] == dv], key=lambda x: x['pos'])
            ch = [x for x in l if x['t'] in en_po and (x['t'] in local_wc or x['t'] not in en_wc)]; assert len(ch) == 1, (y, cf, dv, [T[x['t']]['a'] for x in ch])
            if ch[0] is not l[0]: print('  campeón de división corregido:', y, cf, dv, T[ch[0]['t']]['a'], 'en lugar de', T[l[0]['t']]['a'])
            for n, x in enumerate([ch[0]] + [x for x in l if x is not ch[0]]): x['pos'] = n + 1
    pct = lambda x: (x['w'] + x['e'] / 2) / max(1, x['w'] + x['l'] + x['e']); orden = lambda x: (-pct(x), -(x['pf'] - x['pa']))
    enpo = {t for r in G if r[6] > nreg for t in (r[2], r[3])}; comod = {t for r in G if r[6] == RONDA[0] for t in (r[2], r[3])}; C = {}
    for cf in ('AFC', 'NFC'):
        ts = [x for x in st.values() if T[x['t']]['conf'] == cf]
        ch = sorted([x for x in ts if x['pos'] == 1], key=lambda x: (x['t'] in comod,) + orden(x))           # primero los que descansaron en la primera ronda
        wc = sorted([x for x in ts if x['pos'] != 1 and x['t'] in enpo], key=orden); rest = sorted([x for x in ts if x['pos'] != 1 and x['t'] not in enpo], key=orden)
        assert len(ch) == 4 and len(wc) == npo - 4 and all(x['t'] in enpo for x in ch), (y, cf, len(ch), len(wc))
        # Los empates entre clasificados se resuelven con los cruces: en comodines el 3 recibe al 6 y el 4 al 5 (y el 2 al 7 desde 2020);
        # en la ronda divisional el 1 recibe al peor sembrado que quede; siempre es local el mejor sembrado.
        ids = {x['t'] for x in ts}; pos = [r for r in G if nreg < r[6] < RONDA[3] and r[3] in ids]
        def cumple(l):
            s = {x['t']: n + 1 for n, x in enumerate(l)}
            if any(s[r[3]] > s[r[2]] for r in pos) or any(s[r[3]] + s[r[2]] != 9 for r in pos if r[6] == RONDA[0]): return False
            dv = [r for r in pos if r[6] == RONDA[1]]; vivos = max(s[r[2]] for r in dv)
            return all(s[r[2]] == vivos for r in dv if s[r[3]] == 1)
        def variantes(l):
            grupos = [list(g) for _, g in itertools.groupby(l, key=lambda x: round(pct(x), 6))]
            for combo in itertools.product(*[itertools.permutations(g) for g in grupos]): yield [x for g in combo for x in g]
        nb = sum(1 for x in ch if x['t'] not in comod)
        buenas = [a + b + c for a in variantes(ch[:nb]) for b in variantes(ch[nb:]) for c in variantes(wc) if cumple(a + b + c)]
        assert buenas, (y, cf, [T[x['t']]['a'] for x in ch + wc])
        if len(buenas) > 1: dudas.append((y, cf, [[T[x['t']]['a'] for x in l] for l in buenas]))
        if [x['t'] for x in buenas[0]] != [x['t'] for x in ch + wc]: print('  siembra corregida con los cruces:', y, cf, [T[x['t']]['a'] for x in ch + wc], '→', [T[x['t']]['a'] for x in buenas[0]])
        C[cf] = [x['t'] for x in buenas[0] + rest]
    sb = next(r for r in G if r[6] == RONDA[3]); campeon = sb[2] if sb[4] > sb[5] else sb[3]
    d = {'y': y, 'nreg': nreg, 'npo': npo, 'man': len(MANUAL.get(y, [])), 'ch': campeon, 'C': C, 'G': G,
         'ST': {t: [x['w'], x['l'], x['e'], x['pf'], x['pa'], x['hw'], x['hl'], x['he'], x['aw'], x['al'], x['ae'], x['dw'], x['dl'], x['de'], x['pos']] for t, x in st.items()}}
    json.dump(d, open(OUT + f'nfh_{y}.json', 'w'), separators=(',', ':'))
    assert not mal, (y, mal)                                 # ganados, perdidos y puntos de los 32 equipos cuadran con la tabla del proveedor
    return [y, str(y), campeon, T[campeon]['n']], len(G), mal

if __name__ == '__main__':
    idx = [[None, '2026', None, None]]; tot = 0
    for y in range(2025, 2009, -1):
        e, n, mal = temporada(y); idx.append(e); tot += n; print(y, e[3], n, 'partidos', '· no cuadra con la tabla del proveedor:' if mal else '', mal or '')
    json.dump({'nfl': idx}, open(OUT + 'nfh.json', 'w'), ensure_ascii=False, separators=(',', ':'))
    print('temporadas', len(idx) - 1, 'partidos', tot)
    print('siembras que los cruces no terminan de decidir:', dudas or 'ninguna')

"""Descarga fútbol del proveedor (API-Sports, v3.football) a api_fb/ (va comprimida en fb_api.tar.gz, no como carpeta).

Uso: fb_fetch.py            días alrededor de la fecha del prototipo y, de los partidos elegidos, su detalle
     fb_fetch.py dias       solo los partidos de cada día (3 llamadas), para elegir
     fb_fetch.py hoy <fecha>  vuelve a pedir un día y el detalle de lo que ya empezó (para el momento «en vivo»)
     fb_fetch.py probable     última alineación de los equipos que no tienen ninguna guardada (para la «alineación probable»)

OJO: la app en producción usa esta misma cuenta (7,500 llamadas al día). Este guion gasta unas 80; no repetirlo sin
necesidad. Lo ya descargado no se vuelve a pedir.
"""
import json, os, subprocess, sys, time
A = os.path.dirname(os.path.abspath(__file__)) + '/api_fb/'; B = 'https://v3.football.api-sports.io/'; TZ = 'America/Mexico_City'
DIAS = ['2026-11-28', '2026-11-29', '2026-11-30', '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']
SEASON = 2026
# Ligas del prototipo (ids de API-Sports): las que la app trata como principales.
LIGAS = {262: 'Liga MX', 140: 'LaLiga', 39: 'Premier League', 135: 'Serie A', 78: 'Bundesliga', 61: 'Ligue 1', 2: 'Champions League', 3: 'Europa League',
         253: 'MLS', 71: 'Brasileirão', 128: 'Liga Profesional Argentina', 13: 'Copa Libertadores', 143: 'Copa del Rey', 45: 'FA Cup', 137: 'Coppa Italia', 81: 'DFB Pokal', 66: 'Coupe de France', 848: 'Conference League'}
os.makedirs(A, exist_ok=True)
N = [0]
def get(path, name, force=False):
    f = A + name + '.json'
    if os.path.exists(f) and not force:
        try:
            d = json.load(open(f))
            if not d.get('errors'): return d['response']
        except Exception: pass
    for k in range(4):
        out = subprocess.run(['curl', '-s', '-m', '30', B + path], capture_output=True, text=True).stdout; N[0] += 1
        try: d = json.loads(out)
        except Exception: time.sleep(2); continue
        if d.get('errors'): print('ERR', path, d['errors'], file=sys.stderr); time.sleep(8); continue
        json.dump(d, open(f, 'w')); time.sleep(.35); return d['response']
    return None

if __name__ == '__main__':
    dias = {d: get(f'fixtures?date={d}&timezone={TZ}', f'dia_{d}') or [] for d in DIAS}
    if 'dias' in sys.argv:
        for d, fx in dias.items():
            mine = [f for f in fx if f['league']['id'] in LIGAS]
            print(d, len(fx), 'partidos ·', len(mine), 'de las ligas del prototipo')
            for f in sorted(mine, key=lambda f: (f['league']['id'], f['fixture']['date'])):
                print('   ', f['fixture']['id'], f['fixture']['date'][11:16], f['fixture']['status']['short'].ljust(4), str(f['league']['id']).rjust(4), f['league']['name'][:22].ljust(22), f['league']['round'][:26].ljust(26),
                      f"{f['teams']['home']['name']} {f['goals']['home']}-{f['goals']['away']} {f['teams']['away']['name']}")
        print('llamadas nuevas:', N[0]); sys.exit()
    if 'hoy' in sys.argv:          # fb_fetch.py hoy <fecha>: vuelve a pedir ese día y el detalle de todo lo que ya empezó (2 a 4 llamadas)
        dia = sys.argv[sys.argv.index('hoy') + 1]; fx = get(f'fixtures?date={dia}&timezone={TZ}', f'dia_{dia}', force=True) or []
        ids = [f['fixture']['id'] for f in fx if f['league']['id'] in LIGAS and f['league']['id'] not in (66, 45) and f['fixture']['status']['short'] not in ('NS', 'TBD', 'PST', 'CANC')]
        for k in range(0, len(ids), 20):
            lote = ids[k:k + 20]; get('fixtures?ids=' + '-'.join(map(str, lote)) + f'&timezone={TZ}', f'det_hoy_{dia}_{k // 20}', force=True)
        print(dia, 'empezados con detalle:', len(ids), '· llamadas nuevas:', N[0]); sys.exit()
    if 'perfiles' in sys.argv:          # fb_fetch.py perfiles: lo que piden los perfiles de equipo, jugador y liga (unas 200 llamadas la primera vez)
        import glob
        raw = lambda name: json.load(open(A + name + '.json')) if os.path.exists(A + name + '.json') else None
        EQ = {541: 140, 529: 140, 530: 140, 548: 140, 542: 140, 531: 140, 2278: 262, 2287: 262, 2295: 262, 2281: 262, 2282: 262, 2279: 262, 2286: 262, 42: 39, 50: 39}          # equipo: su liga
        ya = {x['fixture']['id'] for f in glob.glob(A + 'det_*.json') + glob.glob(A + 'fx_*.json') for x in json.load(open(f))['response'] if x.get('events') or x.get('lineups')}
        for t, lg in EQ.items():
            get(f'teams?id={t}', f'tm_{t}'); get(f'teams/statistics?league={lg}&season={SEASON}&team={t}', f'tst_{t}'); get(f'players/squads?team={t}', f'sq_{t}'); get(f'transfers?team={t}', f'trt_{t}')
            get(f'players?team={t}&season={SEASON}', f'pls_{t}_1'); tot = ((raw(f'pls_{t}_1') or {}).get('paging') or {}).get('total', 1)
            for pg in range(2, min(tot, 5) + 1): get(f'players?team={t}&season={SEASON}&page={pg}', f'pls_{t}_{pg}')
            fx = get(f'fixtures?team={t}&season={SEASON}&timezone={TZ}', f'fxt_{t}') or []
            falt = [f['fixture']['id'] for f in fx if f['fixture']['status']['short'] in ('FT', 'AET', 'PEN') and f['fixture']['id'] not in ya]
            for k in range(0, len(falt), 20):
                lote = falt[k:k + 20]; r = get('fixtures?ids=' + '-'.join(map(str, lote)) + f'&timezone={TZ}', f'detp_{t}_{k // 20}'); ya.update(lote)
        for lg in (262, 140, 39, 13, 143, 2): get(f'fixtures?league={lg}&season={SEASON}&timezone={TZ}', f'lgfx_{lg}')
        for lg in (262, 140, 39, 2):
            for kind in ('topscorers', 'topassists', 'topyellowcards', 'topredcards'): get(f'players/{kind}?league={lg}&season={SEASON}', f'top_{lg}_{kind}')
        for lg in (2, 13): get(f'standings?league={lg}&season={SEASON}', f'tabla_{lg}')
        for pid in [int(x) for x in sys.argv[sys.argv.index('perfiles') + 1:]]:          # jugadores con trayectoria completa
            get(f'transfers?player={pid}', f'ptr_{pid}'); get(f'trophies?player={pid}', f'ptro_{pid}'); get(f'sidelined?player={pid}', f'psl_{pid}')
            for sea in (SEASON - 1, SEASON - 2, SEASON - 3): get(f'players?id={pid}&season={sea}', f'psea_{pid}_{sea}')
        print('perfiles · llamadas nuevas:', N[0]); sys.exit()
    if 'probable' in sys.argv:          # fb_fetch.py probable: la última alineación de los equipos que aún no tienen ninguna guardada antes de su partido (una llamada por equipo y una por cada 20 partidos)
        import glob
        det = {x['fixture']['id']: x for f in glob.glob(A + 'det*.json') + glob.glob(A + 'fx_*.json') for x in json.load(open(f))['response'] if len(x.get('lineups') or []) == 2}
        tiene = lambda t, ts: any(t in (x['teams']['home']['id'], x['teams']['away']['id']) and x['fixture']['timestamp'] < ts for x in det.values())
        falta = {}
        for fx in dias.values():
            for f in fx:
                if f['league']['id'] in LIGAS and f['league']['id'] != 45 and f['fixture']['date'][:10] >= '2026-12-02':
                    for t in (f['teams']['home']['id'], f['teams']['away']['id']):
                        if not tiene(t, f['fixture']['timestamp']): falta[t] = min(falta.get(t, 9e12), f['fixture']['timestamp'])
        ids = []
        for t, ts in sorted(falta.items()):
            prev = sorted((x for x in get(f'fixtures?team={t}&last=3&timezone={TZ}', f'ult_{t}') or [] if x['fixture']['timestamp'] < ts and x['fixture']['status']['short'] in ('FT', 'AET', 'PEN')), key=lambda x: -x['fixture']['timestamp'])
            if prev and prev[0]['fixture']['id'] not in det: ids.append(prev[0]['fixture']['id'])
        ids = sorted(set(ids))
        for k in range(0, len(ids), 20): get('fixtures?ids=' + '-'.join(map(str, ids[k:k + 20])) + f'&timezone={TZ}', f'detu_{k // 20}')
        print('equipos sin alineación previa:', len(falta), '· partidos pedidos:', len(ids), '· llamadas nuevas:', N[0]); sys.exit()
    if 'dt' in sys.argv:          # fb_fetch.py dt: ficha de los entrenadores de LaLiga que aparecen en las alineaciones guardadas (una llamada cada uno)
        import glob
        ids = sorted({(l.get('coach') or {}).get('id') for f in glob.glob(A + 'det_*.json') + glob.glob(A + 'fx_*.json') for x in json.load(open(f))['response'] if x['league']['id'] == 140 for l in x.get('lineups') or []} - {None, 0})
        for i in ids: get(f'coachs?id={i}', f'dt_{i}')
        print('entrenadores:', len(ids), '· llamadas nuevas:', N[0]); sys.exit()
    FIN = ('FT', 'AET', 'PEN'); SIN_DETALLE = {66, 45}          # copas con decenas de partidos menores: solo en la lista del día
    todos = [f for fx in dias.values() for f in fx if f['league']['id'] in LIGAS]
    # 1) detalle completo (eventos, alineaciones, estadísticas y jugadores) de los terminados, de 20 en 20
    term = [f['fixture']['id'] for f in todos if f['fixture']['status']['short'] in FIN and f['league']['id'] not in SIN_DETALLE]
    for k in range(0, len(term), 20):
        lote = term[k:k + 20]; get('fixtures?ids=' + '-'.join(map(str, lote)) + f'&timezone={TZ}', f'det_{lote[0]}_{len(lote)}')
    # 2) tablas de las ligas con tabla
    for lg in (262, 140, 39, 135, 78, 61, 71, 253, 128): get(f'standings?league={lg}&season={SEASON}', f'tabla_{lg}')
    # 3) previas: lo que el proveedor sabe antes del partido (forma, comparación, enfrentamientos), momios y bajas
    prev = [f for f in todos if f['fixture']['status']['short'] == 'NS' and f['fixture']['date'][:10] in ('2026-12-02', '2026-12-03') and f['league']['id'] in (140, 39, 262)]
    for f in prev:
        i = f['fixture']['id']; get(f'predictions?fixture={i}', f'pred_{i}'); get(f'odds?fixture={i}', f'odds_{i}'); get(f'injuries?fixture={i}', f'bajas_{i}')
    # 4) historial entre los dos equipos de algunos terminados destacados
    for i in (1570470, 1651507, 1557477, 1570465, 1651509, 1647178, 1557480, 1550211):
        f = next((x for x in todos if x['fixture']['id'] == i), None)
        if f: get(f"fixtures/headtohead?h2h={f['teams']['home']['id']}-{f['teams']['away']['id']}&last=10", f'h2h_{i}')
    print('terminados con detalle:', len(term), '· previas:', len(prev), '· llamadas nuevas:', N[0])

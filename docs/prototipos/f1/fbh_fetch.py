"""Descarga las TEMPORADAS ANTERIORES de fútbol (API-Sports, v3.football) a api_fbh/ (va comprimida en fbh_api.tar.gz).

Para el selector de temporadas del perfil de liga. De cada liga con perfil en el prototipo baja la lista de temporadas
que el proveedor tiene y, de cada temporada anterior a la actual: la tabla, todos los partidos (con resultado y ronda)
y los líderes (goles, asistencias, amarillas, rojas). Son 6 llamadas por temporada; una temporada terminada no cambia,
así que se baja una sola vez.

Uso: fbh_fetch.py            todo lo que falte (lo ya descargado no se vuelve a pedir)
     fbh_fetch.py cuenta     solo dice cuántas llamadas faltan, sin hacer ninguna
     fbh_fetch.py goles      los goles, asistencias, tarjetas y minutos de cada partido de la Liga MX, para sacar los
                             líderes de cada torneo (el proveedor los da de la temporada entera, Apertura y Clausura
                             juntos). Van 20 partidos por llamada: unas 170 llamadas. De cada respuesta (medio mega) se
                             guarda solo lo que se usa, en ev_<liga>_<año>.json.

OJO: la app en producción usa esta misma cuenta (7,500 llamadas al día). La primera vez son unas 450.
"""
import json, os, subprocess, sys, time
A = os.path.dirname(os.path.abspath(__file__)) + '/api_fbh/'; B = 'https://v3.football.api-sports.io/'; TZ = 'America/Mexico_City'
ACTUAL = 2026
LIGAS = [262, 39, 140, 2, 13, 143]          # las que tienen perfil de liga en el prototipo (fb_fetch.py perfiles)
TOPS = ('topscorers', 'topassists', 'topyellowcards', 'topredcards')
os.makedirs(A, exist_ok=True)
N = [0]; SOLO_CONTAR = 'cuenta' in sys.argv

def get(path, name):
    f = A + name + '.json'
    if os.path.exists(f):
        try:
            d = json.load(open(f))
            if not d.get('errors'): return d['response']
        except Exception: pass
    if SOLO_CONTAR: N[0] += 1; return None
    for k in range(4):
        out = subprocess.run(['curl', '-s', '-m', '40', B + path], capture_output=True, text=True).stdout; N[0] += 1
        try: d = json.loads(out)
        except Exception: time.sleep(2); continue
        if d.get('errors'): print('ERR', path, d['errors'], file=sys.stderr); time.sleep(8); continue
        json.dump(d, open(f, 'w')); time.sleep(.3); return d['response']
    return None

def goles(lg):
    for f in sorted(os.listdir(A)):
        if not (f.startswith(f'fx_{lg}_') and f.endswith('.json')): continue
        y = f[:-5].split('_')[-1]; out = A + f'ev_{lg}_{y}.json'
        ev = json.load(open(out)) if os.path.exists(out) else {}
        ids = [x['fixture']['id'] for x in json.load(open(A + f))['response'] if x['fixture']['status']['short'] in ('FT', 'AET', 'PEN') and str(x['fixture']['id']) not in ev]
        for i in range(0, len(ids), 20):
            if SOLO_CONTAR: N[0] += 1; continue
            d = None
            for k in range(4):
                txt = subprocess.run(['curl', '-s', '-m', '90', B + 'fixtures?ids=' + '-'.join(map(str, ids[i:i + 20]))], capture_output=True, text=True).stdout; N[0] += 1
                try: d = json.loads(txt)
                except Exception: d = None
                if d and not d.get('errors'): break
                print('ERR', lg, y, (d or {}).get('errors'), file=sys.stderr); d = None; time.sleep(8)
            if not d: continue
            for x in d['response']:
                ev[str(x['fixture']['id'])] = {
                    'e': [[e['time']['elapsed'], e['team']['id'], e['type'], e['detail'], e['player']['id'], e['player']['name'], e['assist']['id'], e['assist']['name'], e.get('comments')] for e in x.get('events') or [] if e['type'] in ('Goal', 'Card')],
                    'p': [[q['player']['id'], q['player']['name'], t['team']['id'], q['statistics'][0]['games'].get('minutes') or 0] for t in x.get('players') or [] for q in t['players']]}
            json.dump(ev, open(out, 'w'), ensure_ascii=False, separators=(',', ':')); time.sleep(.3)
        print(lg, y, len(ev), 'partidos con detalle')

if __name__ == '__main__':
    if 'goles' in sys.argv:
        goles(262); print('llamadas', 'que faltan:' if SOLO_CONTAR else 'nuevas:', N[0]); sys.exit()
    for lg in LIGAS:
        r = get(f'leagues?id={lg}', f'liga_{lg}')
        if not r:
            if SOLO_CONTAR: N[0] += 16 * 6          # sin la lista no se sabe cuántas temporadas hay: estimado
            continue
        años = sorted(s['year'] for s in r[0]['seasons'] if s['year'] < ACTUAL)
        for y in años:
            cov = next(s for s in r[0]['seasons'] if s['year'] == y)['coverage']
            get(f'fixtures?league={lg}&season={y}&timezone={TZ}', f'fx_{lg}_{y}')
            if cov.get('standings'): get(f'standings?league={lg}&season={y}', f'tabla_{lg}_{y}')
            if cov.get('top_scorers'): get(f'players/topscorers?league={lg}&season={y}', f'top_{lg}_{y}_topscorers')
            if cov.get('top_assists'): get(f'players/topassists?league={lg}&season={y}', f'top_{lg}_{y}_topassists')
            if cov.get('top_cards'):
                for kind in TOPS[2:]: get(f'players/{kind}?league={lg}&season={y}', f'top_{lg}_{y}_{kind}')
        print(r[0]['league']['name'], '·', len(años), 'temporadas anteriores:', años[0] if años else '', 'a', años[-1] if años else '')
    print('llamadas', 'que faltan:' if SOLO_CONTAR else 'nuevas:', N[0])

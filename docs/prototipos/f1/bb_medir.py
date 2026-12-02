"""Mide cada cuánto cambia API-Sports durante los juegos de béisbol en vivo y guarda cada lectura.

Uso: bb_medir.py <minutos> <carpeta> [id de liga ...]      (sin ligas: todas las que tengan juego; LMP = 22, MLB = 1, LMB = 21)
- Una sola llamada trae todos los juegos del día (`games?date=`), así que se consulta cada 15 s el día UTC en curso y,
  de madrugada, también el anterior (un juego que empezó antes de la medianoche UTC conserva su fecha).
- cambios.log: una línea por cada cambio de un juego (estado, carreras por entrada, hits, errores) con su hora UTC.
- lecturas.jsonl: la respuesta completa del juego cada vez que cambia. Es la base para saber si se distingue la parte
  alta de la baja, si los hits llegan durante la entrada o al cerrarla, y para armar la onda de ofensiva por entrada.
- Momios de los juegos por empezar o en curso cada 5 minutos (¿siguen moviéndose en vivo?).
Se puede cortar y volver a lanzar con la misma carpeta: sigue donde iba.
"""
import datetime, json, os, subprocess, sys, time
mins = float(sys.argv[1]); out = sys.argv[2].rstrip('/') + '/'; ligas = {int(x) for x in sys.argv[3:]}; os.makedirs(out, exist_ok=True)
B = 'https://v1.baseball.api-sports.io/'; log = open(out + 'cambios.log', 'a'); lec = open(out + 'lecturas.jsonl', 'a'); last = {}; odds = {}; calls = 0
now = lambda: datetime.datetime.now(datetime.timezone.utc)
def get(p):
    global calls; calls += 1
    try: return json.loads(subprocess.run(['curl', '-s', '-m', '8', B + p], capture_output=True, text=True).stdout)
    except Exception as e: return {'response': None, 'errors': str(e)}
def linea(g):
    s = g['scores']; inn = lambda t: ''.join('·' if v is None else str(v) if v < 10 else f'({v})' for k, v in s[t]['innings'].items() if k != 'extra') + (f"+{s[t]['innings']['extra']}" if s[t]['innings']['extra'] is not None else '')
    return f"{g['status']['short']:5s} {g['teams']['away']['name']} {s['away']['total']} [{inn('away')}] H{s['away']['hits']} E{s['away']['errors']} @ {g['teams']['home']['name']} {s['home']['total']} [{inn('home')}] H{s['home']['hits']} E{s['home']['errors']}"
end = time.time() + mins * 60; n = 0
while time.time() < end:
    t0 = time.time(); ts = now(); days = [ts.date()] + ([ts.date() - datetime.timedelta(days=1)] if ts.hour < 9 else []); vivos = []
    for d in days:
        r = get(f'games?date={d}')
        if r.get('errors'): log.write(f"{ts:%d %H:%M:%S} ERROR {r['errors']}\n"); log.flush(); continue
        for g in r.get('response') or []:
            if ligas and g['league']['id'] not in ligas: continue
            st = g['status']['short']; key = json.dumps([g['status'], g['scores']], sort_keys=True)
            if st not in ('NS', 'FT', 'POST', 'CANC', 'ABD') or (st == 'NS' and 0 < g['timestamp'] - ts.timestamp() < 3600): vivos.append(g['id'])
            if last.get(g['id']) != key:
                if g['id'] in last or st not in ('NS', 'FT', 'POST', 'CANC', 'ABD'):
                    log.write(f"{ts:%d %H:%M:%S} {'CAMBIO' if g['id'] in last else 'inicial'} {g['id']} {g['league']['name']} :: {linea(g)}\n"); log.flush()
                    lec.write(json.dumps({'t': f'{ts:%Y-%m-%dT%H:%M:%SZ}', 'g': g}, separators=(',', ':')) + '\n'); lec.flush()
                last[g['id']] = key
    if n % 20 == 0:
        for gid in vivos[:8]:
            r = (get(f'odds?game={gid}').get('response') or [None])[0]; key = json.dumps(r and r['bookmakers'], sort_keys=True)
            if odds.get(gid) != key:
                log.write(f"{ts:%d %H:%M:%S} {'MOMIOS cambian' if gid in odds else 'momios'} {gid} :: {len(r['bookmakers']) if r else 0} casas\n"); log.flush()
                if r: json.dump(r, open(f'{out}{ts:%d_%H%M%S}_odds_{gid}.json', 'w'))
                odds[gid] = key
    n += 1; time.sleep(max(0, 15 - (time.time() - t0)))
log.write(f"{now():%d %H:%M:%S} FIN vueltas={n} llamadas={calls}\n"); log.close(); lec.close()

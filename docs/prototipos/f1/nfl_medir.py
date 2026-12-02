"""Mide cada cuánto cambia API-Sports durante un partido de NFL y guarda cada lectura.

Uso: nfl_medir.py <minutos> <carpeta> <id del partido>
- Antes del inicio consulta una vez por minuto (marcador, bajas y momios: los inactivos salen ~90 min antes).
- Con el partido en juego: marcador cada 15 s; anotaciones y estadísticas de equipo cada 30 s; jugadores cada 60 s.
- cambios.log: una línea por cada cambio con su hora UTC. Cada respuesta que cambió se guarda completa.
- lecturas.jsonl: una línea por consulta del marcador con estado, reloj, marcador y las últimas estadísticas de equipo.
  Es la base del índice de presión por tramo y de las estadísticas por cuarto.
Se puede cortar y volver a lanzar con la misma carpeta: sigue donde iba.
"""
import datetime, hashlib, json, os, subprocess, sys, time
mins = float(sys.argv[1]); out = sys.argv[2].rstrip('/') + '/'; gid = sys.argv[3]; os.makedirs(out, exist_ok=True)
B = 'https://v1.american-football.api-sports.io/'; log = open(out + 'cambios.log', 'a'); lec = open(out + 'lecturas.jsonl', 'a'); last = {}; calls = 0
now = lambda: datetime.datetime.now(datetime.timezone.utc)
def get(p):
    global calls; calls += 1
    try: return json.loads(subprocess.run(['curl', '-s', '-m', '8', B + p], capture_output=True, text=True).stdout)
    except Exception as e: return {'response': None, 'errors': str(e)}
def resumen(p, r):
    if not r: return 'vacío'
    if p.startswith('games?'):
        g = r[0]; s = g['scores']; return f"estado={g['game']['status']['short']} reloj={g['game']['status']['timer']} {s['away']['total']}-{s['home']['total']} cuartos={[s['away'][f'quarter_{k}'] for k in range(1, 5)]}/{[s['home'][f'quarter_{k}'] for k in range(1, 5)]}"
    if p.startswith('games/events'): e = r[-1]; return f"{len(r)} anotaciones · última {e['quarter']} {e['minute']} {e['type']} {e['comment']}"
    if p.startswith('games/statistics/teams'): return ' | '.join(f"{t['team']['name'].split()[-1]}: jugadas {t['statistics']['plays']['total']}, yardas {t['statistics']['yards']['total']}, 1y10 {t['statistics']['first_downs']['total']}, posesión {t['statistics']['posession']['total']}" for t in r)
    if p.startswith('games/statistics/players'): return ' | '.join(f"{t['team']['name'].split()[-1]}: {sum(len(g['players']) for g in t['groups'])} filas" for t in r)
    if p.startswith('injuries'): return f"{len(r)} bajas · {sum('Inactive' in (x['description'] or '') for x in r)} inactivos"
    if p.startswith('odds'): return f"{len(r[0]['bookmakers'])} casas · actualización {r[0]['update']}"
    return f'{len(r)} filas'
def poll(p):
    d = get(p); r = d.get('response'); ts = now()
    if d.get('errors'): log.write(f"{ts:%d %H:%M:%S} ERROR {p} {d['errors']}\n"); log.flush(); return last.get(p, (None, None))[1]
    h = hashlib.md5(json.dumps(r, sort_keys=True).encode()).hexdigest()
    if last.get(p, (None,))[0] != h:
        if p in last or r:
            log.write(f"{ts:%d %H:%M:%S} {'CAMBIO' if p in last else 'inicial'} {p} :: {resumen(p, r)}\n"); log.flush()
            json.dump(r, open(f"{out}{ts:%d_%H%M%S}_{p.replace('/', '_').replace('?', '_').replace('=', '')}.json", 'w'))
        last[p] = (h, r)
    return r
g0 = (get(f'games?id={gid}').get('response') or [{}])[0]; teams = [g0['teams']['away']['id'], g0['teams']['home']['id']] if g0 else []
end = time.time() + mins * 60; n = 0
while time.time() < end:
    t0 = time.time(); g = poll(f'games?id={gid}'); st = g[0]['game']['status']['short'] if g else 'NS'; live = st not in ('NS', 'FT', 'AOT', 'CANC', 'PST')
    if st in ('FT', 'AOT') and n > 8 and last.get('fin', 0) > 20: break            # veinte vueltas después del final, para ver correcciones tardías
    if st in ('FT', 'AOT'): last['fin'] = last.get('fin', 0) + 1
    if not live and st == 'NS':
        if n % 5 == 0:
            for t in teams: poll(f'injuries?team={t}')
            poll(f'odds?game={gid}')
        pause = 60
    else:
        if n % 2 == 0: poll(f'games/events?id={gid}'); poll(f'games/statistics/teams?id={gid}')
        if n % 4 == 0: poll(f'games/statistics/players?id={gid}')
        if n % 40 == 0:
            for t in teams: poll(f'injuries?team={t}')
        pause = 15
    if g:
        ts = (last.get(f'games/statistics/teams?id={gid}') or (None, None))[1] or []; s = g[0]['scores']
        lec.write(json.dumps({'t': f'{now():%Y-%m-%dT%H:%M:%SZ}', 'st': st, 'reloj': g[0]['game']['status']['timer'], 'a': s['away']['total'], 'h': s['home']['total'],
                              'eq': {t['team']['id']: t['statistics'] for t in ts}}, separators=(',', ':')) + '\n'); lec.flush()
    n += 1; time.sleep(max(0, pause - (time.time() - t0)))
log.write(f"{now():%d %H:%M:%S} FIN vueltas={n} llamadas={calls}\n"); log.close(); lec.close()

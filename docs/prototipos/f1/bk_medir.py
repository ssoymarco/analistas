"""Mide qué tan al día llega el reloj de la NBA (el minuto del cuarto) durante los partidos de un día.

Uso: bk_medir.py <minutos> <carpeta> <fecha AAAA-MM-DD en UTC> [temporada]
- Una sola consulta cada 15 s trae todos los partidos del día (estado, minuto del cuarto y marcador).
- cambios.jsonl: una línea por partido cada vez que cambia su estado, su minuto o su marcador, con la hora UTC.
- Al terminar (o con `bk_medir.py resumen <carpeta>`) escribe resumen.txt: por partido, cada cuánto cambió el minuto
  mientras se jugaba, cuánto duró cada minuto de reloj en tiempo real y los huecos más largos sin cambio.
Se puede cortar y volver a lanzar con la misma carpeta: sigue donde iba.
"""
import datetime, json, os, subprocess, sys, time
B = 'https://v1.basketball.api-sports.io/'
now = lambda: datetime.datetime.now(datetime.timezone.utc)

def resumen(out):
    rows = [json.loads(l) for l in open(out + 'cambios.jsonl')] if os.path.exists(out + 'cambios.jsonl') else []
    by = {}
    for r in rows: by.setdefault(r['id'], []).append(r)
    L = []
    for gid, rs in by.items():
        play = [r for r in rs if r['st'] in ('Q1', 'Q2', 'Q3', 'Q4', 'OT')]
        L.append(f"== {rs[0]['n']} ({gid}) · {len(rs)} cambios · estados: {' '.join(dict.fromkeys(r['st'] for r in rs))}")
        if not play: L.append('   sin lecturas en juego'); continue
        # cada vez que cambia el minuto dentro de un cuarto: cuánto tiempo real pasó desde el cambio anterior
        gaps = []; prev = None
        for r in play:
            k = (r['st'], r['tm'])
            if prev and k != prev[0]:
                gaps.append(((datetime.datetime.fromisoformat(r['ts']) - prev[1]).total_seconds(), prev[0], k))
            if not prev or k != prev[0]: prev = (k, datetime.datetime.fromisoformat(r['ts']))
        same = [g for g in gaps if g[1][0] == g[2][0]]          # cambios de minuto dentro del mismo cuarto
        if same:
            s = sorted(g[0] for g in same); med = s[len(s) // 2]
            L.append(f"   cambios de minuto en juego: {len(same)} · mediana {med:.0f} s · más de 3 min: {sum(x > 180 for x in s)} · más de 5 min: {sum(x > 300 for x in s)} · el más largo {s[-1] / 60:.1f} min")
            saltos = [g for g in same if g[1][1] is not None and g[2][1] is not None and abs(int(g[2][1]) - int(g[1][1])) > 1]
            L.append(f"   saltos de más de un minuto de reloj: {len(saltos)}" + (' · ' + ', '.join(f"{g[1][0]} {g[1][1]}→{g[2][1]} tras {g[0]:.0f} s" for g in saltos[:8]) if saltos else ''))
        # marcador que cambia sin que cambie el minuto (lo normal) y minuto vacío en juego
        L.append(f"   lecturas en juego sin minuto: {sum(r['tm'] is None for r in play)} de {len(play)}")
    open(out + 'resumen.txt', 'w').write('\n'.join(L) + '\n'); print('\n'.join(L))

if sys.argv[1] == 'resumen': resumen(sys.argv[2].rstrip('/') + '/'); sys.exit()
mins = float(sys.argv[1]); out = sys.argv[2].rstrip('/') + '/'; day = sys.argv[3]; season = sys.argv[4] if len(sys.argv) > 4 else '2026-2027'
os.makedirs(out, exist_ok=True); log = open(out + 'cambios.jsonl', 'a'); last = {}; calls = 0; end = time.time() + mins * 60
while time.time() < end:
    t0 = time.time(); calls += 1
    try: d = json.loads(subprocess.run(['curl', '-s', '-m', '8', f'{B}games?league=12&season={season}&date={day}'], capture_output=True, text=True).stdout)
    except Exception as e: d = {'response': None}
    gs = d.get('response') or []; ts = now().isoformat(timespec='seconds')
    for g in gs:
        s = g['scores']; k = (g['status']['short'], g['status'].get('timer'), s['away']['total'], s['home']['total'])
        if last.get(g['id']) != k:
            last[g['id']] = k
            log.write(json.dumps({'ts': ts, 'id': g['id'], 'n': f"{g['teams']['away']['name']} en {g['teams']['home']['name']}", 'st': k[0], 'tm': k[1], 'a': k[2], 'h': k[3],
                                  'q': [[s[x].get(f'quarter_{i}') for i in range(1, 5)] for x in ('away', 'home')]}, ensure_ascii=False) + '\n'); log.flush()
    live = any(g['status']['short'] not in ('NS', 'FT', 'AOT', 'POST', 'CANC') for g in gs)
    if gs and all(g['status']['short'] in ('FT', 'AOT', 'POST', 'CANC') for g in gs): break
    time.sleep(max(1, (15 if live else 60) - (time.time() - t0)))
print('consultas', calls); resumen(out)

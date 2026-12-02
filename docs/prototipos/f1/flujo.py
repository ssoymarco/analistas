"""Posición de cada piloto vuelta por vuelta (proto/flow.json), para el «Flujo de la carrera».
API-Sports no lo entrega; sale de la telemetría abierta de OpenF1. Uso: flujo.py <carpeta de trabajo>"""
import json, subprocess, time, os, sys, datetime, bisect
W = sys.argv[1].rstrip('/') + '/'; S = os.path.dirname(os.path.abspath(__file__))
def get(u, f):
    if os.path.exists(W + f): return json.load(open(W + f))
    for k in range(5):
        o = subprocess.run(['curl', '-s', '-m', '90', 'https://api.openf1.org/v1/' + u], capture_output=True, text=True).stdout
        try:
            d = json.loads(o)
            if isinstance(d, list): json.dump(d, open(W + f, 'w')); time.sleep(0.4); return d
        except Exception: pass
        time.sleep(4)
    return []
ts = lambda s: datetime.datetime.fromisoformat(s).timestamp()
D = json.load(open(S + '/proto/data.json')); num2id = {v['num']: int(k) for k, v in D['D'].items() if 'num' in v}
abbr2id = {v['a']: int(k) for k, v in D['D'].items()}
out = {}; names = {}
for m in get('meetings?year=2026', 'meetings26.json'):
    if 'Testing' in m['meeting_name'] or m.get('is_cancelled'): continue
    ses = [s for s in get(f"sessions?meeting_key={m['meeting_key']}", f"ses{m['meeting_key']}.json") if s['session_name'] == 'Race']
    if not ses or ts(ses[0]['date_start']) > time.time(): continue
    sk = ses[0]['session_key']
    laps = get(f'laps?session_key={sk}', f'laps{sk}.json'); pos = get(f'position?session_key={sk}', f'pos{sk}.json'); drs = get(f'drivers?session_key={sk}', f'drv{sk}.json')
    if not laps or not pos: print('sin datos', m['meeting_name']); continue
    idof = {}
    for d in drs:
        i = num2id.get(d['driver_number']) or abbr2id.get(d.get('name_acronym')); idof[d['driver_number']] = i; names[d['driver_number']] = (d.get('name_acronym'), d.get('full_name'), i)
    n = max(l['lap_number'] for l in laps); first = {}
    for l in laps:                                   # momento en que el primer auto termina cada vuelta
        if l.get('date_start') and l.get('lap_duration'): e = ts(l['date_start']) + l['lap_duration']; first[l['lap_number']] = min(first.get(l['lap_number'], 9e18), e)
    by = {}
    for p in sorted(pos, key=lambda p: p['date']): by.setdefault(p['driver_number'], []).append((ts(p['date']), p['position']))
    last = {}                                        # última vuelta que completó cada piloto (después ya no se dibuja)
    for l in laps:
        if l.get('lap_duration'): last[l['driver_number']] = max(last.get(l['driver_number'], 0), l['lap_number'])
    rows = {}
    for dn, tl in by.items():
        if not idof.get(dn): continue
        times = [t for t, _ in tl]; r = []
        for lap in range(1, n + 1):
            if lap not in first or lap > last.get(dn, 0): r.append(0); continue
            k = bisect.bisect_right(times, first[lap] + 4) - 1; r.append(tl[k][1] if k >= 0 else 0)
        rows[idof[dn]] = r
    out[str(m['date_start'][:10])] = {'laps': n, 'P': rows}; print(m['meeting_name'], n, 'vueltas', len(rows), 'pilotos')
json.dump(out, open(S + '/proto/flow.json', 'w'), separators=(',', ':'))
print('flow.json', os.path.getsize(S + '/proto/flow.json'))
print('números distintos a la tabla propia:', {k: v for k, v in names.items() if v[2] is None or D['D'][str(v[2])].get('num') != k})

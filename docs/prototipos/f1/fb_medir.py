"""Mide fútbol en vivo: consulta varios partidos a la vez una vez por minuto (una sola llamada, `fixtures?ids=`) y
guarda cada lectura, para armar el índice de presión real (igual que el servidor de la app: conteos acumulados de
ataque por minuto) y ver cada cuánto actualiza el proveedor.

Uso: fb_medir.py <minutos> <id> [<id> ...]      (hasta 20 partidos por llamada)
Deja una línea por lectura y partido en mediciones/fb_<id>.jsonl y la última respuesta completa en api_fb/fx_<id>.json.
OJO: la app en producción usa esta misma cuenta; una medición de dos horas gasta ~120 llamadas.
"""
import json, os, subprocess, sys, time
S = os.path.dirname(os.path.abspath(__file__)); M = S + '/mediciones/'; A = S + '/api_fb/'; B = 'https://v3.football.api-sports.io/'
os.makedirs(M, exist_ok=True); os.makedirs(A, exist_ok=True)
mins = int(sys.argv[1]); ids = sys.argv[2:]; fin = time.time() + mins * 60; last = {}
def num(v):
    if v is None: return None
    if isinstance(v, str): v = v.strip().rstrip('%')
    try: return float(v)
    except Exception: return None
while time.time() < fin:
    t0 = time.time()
    try:
        out = subprocess.run(['curl', '-s', '-m', '25', B + 'fixtures?ids=' + '-'.join(ids) + '&timezone=America/Mexico_City'], capture_output=True, text=True).stdout
        d = json.loads(out)
        if d.get('errors'): print(time.strftime('%H:%M:%S'), 'ERR', d['errors'], flush=True)
        for f in d.get('response') or []:
            i = f['fixture']['id']; st = f['fixture']['status']
            rec = {'t': int(t0), 'st': st['short'], 'el': st.get('elapsed'), 'ex': st.get('extra'), 'g': [f['goals']['home'], f['goals']['away']],
                   'stats': [{x['type']: num(x['value']) for x in (s.get('statistics') or [])} for s in (f.get('statistics') or [])],
                   'ev': [[e['time']['elapsed'], e['time'].get('extra'), e['team']['id'], e['type'], e['detail'], (e.get('player') or {}).get('name'), (e.get('assist') or {}).get('name'), e.get('comments')] for e in (f.get('events') or [])]}
            key = json.dumps([rec['st'], rec['el'], rec['g'], rec['stats'], len(rec['ev'])])
            rec['chg'] = key != last.get(i); last[i] = key
            open(f'{M}fb_{i}.jsonl', 'a').write(json.dumps(rec, ensure_ascii=False, separators=(',', ':')) + '\n')
            json.dump({'response': [f]}, open(f'{A}fx_{i}.json', 'w'))
            if rec['chg']: print(time.strftime('%H:%M:%S'), i, rec['st'], rec['el'], rec['g'], 'eventos', len(rec['ev']), flush=True)
        if d.get('response') and all(f['fixture']['status']['short'] in ('FT', 'AET', 'PEN', 'PST', 'CANC', 'ABD') for f in d['response']): print('todos terminaron'); break
    except Exception as e:
        print(time.strftime('%H:%M:%S'), 'fallo', e, flush=True)
    time.sleep(max(5, 60 - (time.time() - t0)))

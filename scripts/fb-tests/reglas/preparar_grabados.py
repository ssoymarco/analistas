#!/usr/bin/env python3
"""Arma grabados.json: lo que la prueba de reglas necesita de cada partido grabado y no está en la grabación.

Las grabaciones (docs/prototipos/f1/mediciones/fb_<id>.jsonl, una lectura por minuto) traen estado, marcador y
eventos, pero no los equipos, la liga ni los ids de los jugadores. Eso sale de la última respuesta completa de cada
partido (docs/prototipos/f1/api_fb/fx_<id>.json, que no está en el repositorio: viene en fb_api.tar.gz).
Uso: python3 preparar_grabados.py
"""
import glob, json, os, re

AQUI = os.path.dirname(os.path.abspath(__file__))
F1 = os.path.join(AQUI, '..', '..', '..', 'docs', 'prototipos', 'f1')
out = {}
for ruta in sorted(glob.glob(os.path.join(F1, 'mediciones', 'fb_*.jsonl'))):
    i = re.search(r'fb_(\d+)\.jsonl$', ruta).group(1)
    r = json.load(open(os.path.join(F1, 'api_fb', f'fx_{i}.json')))['response'][0]
    jug = {}
    for e in r.get('events') or []:
        for k in ('player', 'assist'):
            p = e.get(k) or {}
            if p.get('id') and p.get('name'):
                jug[p['name']] = p['id']
    out[i] = {
        'ts': r['fixture']['timestamp'],
        'liga': {k: r['league'][k] for k in ('id', 'name', 'country', 'season', 'round')},
        'local': {'id': r['teams']['home']['id'], 'name': r['teams']['home']['name']},
        'visita': {'id': r['teams']['away']['id'], 'name': r['teams']['away']['name']},
        'jugadores': jug,
        'titulares': [{'id': s['player']['id'], 'name': s['player']['name'], 'equipo': l['team']['id']}
                      for l in (r.get('lineups') or []) for s in (l.get('startXI') or [])],
    }
json.dump(out, open(os.path.join(AQUI, 'grabados.json'), 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(out), 'partidos ->', 'grabados.json', os.path.getsize(os.path.join(AQUI, 'grabados.json')) // 1024, 'KB')

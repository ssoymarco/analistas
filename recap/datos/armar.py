"""Arma los «paquetes» del Sports Recap 2026: un resumen ya calculado por equipo y por jugador.

Uso:  python3 recap/datos/armar.py
Sale: recap/src/datos.js  (window.RECAP = {...})

Todo sale de lo que el servidor ya guarda (ver fuentes.py): no gasta consultas del proveedor.
Año calendario 2026, con los días contados en la hora del centro de México. Lo que no existe no se
inventa: el campo queda vacío y la tarjeta no lo muestra.
"""
import json, os, re, sys, datetime, collections
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import fuentes as F

MX = 6 * 3600                                     # UTC-6 todo el año
Y0 = int(datetime.datetime(2026, 1, 1, 6, tzinfo=datetime.UTC).timestamp())
Y1 = int(datetime.datetime(2027, 1, 1, 6, tzinfo=datetime.UTC).timestamp())
MES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']


def dia(ts):
    d = datetime.datetime.fromtimestamp(ts - MX, datetime.UTC)
    return d.year * 10000 + d.month * 100 + d.day


def en2026(ts):
    return Y0 <= ts < Y1


def ord_es(n):
    return f'{n}.º'


# ───────────────────────────── cálculo común ─────────────────────────────

def resumen(gs, sp):
    """gs: partidos terminados de 2026 en orden. Devuelve las cifras de la tarjeta del equipo."""
    gs = sorted(gs, key=lambda g: g['ts'])
    w = sum(g['res'] == 1 for g in gs); d = sum(g['res'] == 0 for g in gs); l = sum(g['res'] == -1 for g in gs)
    out = {'p': len(gs), 'w': w, 'd': d, 'l': l, 'gf': sum(g['gf'] for g in gs), 'ga': sum(g['ga'] for g in gs)}

    def ficha(g):
        return {'o': g['opp'], 'gf': g['gf'], 'ga': g['ga'], 'd': dia(g['ts']), 'h': 1 if g['home'] else 0, 'c': g['comp']}
    wins = [g for g in gs if g['res'] == 1]; loss = [g for g in gs if g['res'] == -1]
    if wins: out['best'] = ficha(max(wins, key=lambda g: (g['gf'] - g['ga'], g['gf'], g['ts'])))
    if loss: out['worst'] = ficha(max(loss, key=lambda g: (g['ga'] - g['gf'], g['ga'], g['ts'])))
    # rachas
    best = cur = 0; bi = None; nw = cnw = 0
    for i, g in enumerate(gs):
        if g['res'] == 1:
            cur += 1; cnw = 0
            if cur > best: best, bi = cur, i
        else:
            cur = 0; cnw += 1; nw = max(nw, cnw)
    if best >= 2:
        out['streak'] = {'n': best, 'a': dia(gs[bi - best + 1]['ts']), 'b': dia(gs[bi]['ts'])}
    if nw >= 3: out['dry'] = nw
    # cerrados
    cl = [g for g in gs if g['close']]
    out['close'] = len(cl); out['closeL'] = sum(g['res'] == -1 for g in cl); out['closeW'] = sum(g['res'] == 1 for g in cl)
    # rivales
    opp = collections.OrderedDict()
    for g in gs:
        o = opp.setdefault(g['opp'], [0, 0, 0, 0, 0])
        o[0 if g['res'] == 1 else 1 if g['res'] == 0 else 2] += 1; o[3] += g['gf']; o[4] += g['ga']
    cand = [(k, v) for k, v in opp.items() if sum(v[:3]) >= 2]
    cli = max(cand, key=lambda kv: (kv[1][0] - kv[1][2], kv[1][0], kv[1][3] - kv[1][4]), default=None)
    bes = max(cand, key=lambda kv: (kv[1][2] - kv[1][0], kv[1][2], kv[1][4] - kv[1][3]), default=None)
    if cli and cli[1][0] >= 2 and cli[1][0] > cli[1][2]: out['cli'] = {'o': cli[0], 'w': cli[1][0], 'd': cli[1][1], 'l': cli[1][2], 'gf': cli[1][3], 'ga': cli[1][4]}
    if bes and bes[1][2] >= 2 and bes[1][2] > bes[1][0]: out['bes'] = {'o': bes[0], 'w': bes[1][0], 'd': bes[1][1], 'l': bes[1][2], 'gf': bes[1][3], 'ga': bes[1][4]}
    # filas para el teléfono: [día, resultado, a favor, en contra, índice del rival, local]
    names = list(opp.keys())
    out['on'] = names
    out['g'] = [[dia(g['ts']), g['res'], g['gf'], g['ga'], names.index(g['opp']), 1 if g['home'] else 0] for g in gs]
    return out


# ───────────────────────────── fútbol ─────────────────────────────

CLUBS = F.club_names(); PAIS = F.paises_es(); KIT = F.kit_colors()
FB_FIX = {'Guadalajara Chivas': 'Chivas', 'Guadalajara': 'Chivas', 'Pumas UNAM': 'Pumas', 'Tigres UANL': 'Tigres', 'CF Pachuca': 'Pachuca',
          'U.N.A.M. - Pumas': 'Pumas', 'Club America': 'América', 'CD Olimpia': 'Olimpia', 'Mazatlán': 'Mazatlán', 'FC Juárez': 'Juárez',
          'Los Angeles Galaxy': 'LA Galaxy', 'San Diego': 'San Diego FC', 'Austin': 'Austin FC', 'CDS Tampico Madero': 'Tampico Madero'}
COMP = {'Liga MX': 'Liga MX', 'CONCACAF Champions League': 'Concachampions', 'Leagues Cup': 'Leagues Cup', 'World Cup': 'Mundial',
        'Friendlies': 'Amistoso', 'CONCACAF Nations League': 'Liga de Naciones', 'CONCACAF Gold Cup': 'Copa Oro',
        'Campeón de Campeones': 'Campeón de Campeones', 'Major League Soccer': 'MLS', 'FIFA Club World Cup': 'Mundial de Clubes'}
RONDA = [('Round of 32', 'dieciseisavos de final', 1), ('Round of 16', 'octavos de final', 2), ('8th Finals', 'octavos de final', 2),
         ('Quarter-finals', 'cuartos de final', 3), ('Semi-finals', 'semifinales', 4), ('Third place', 'tercer lugar', 4.5), ('3rd Place Final', 'tercer lugar', 4.5), ('Final', 'final', 5)]


def fb_name(tid, name):
    n = CLUBS.get(str(tid), (None,))[0] or PAIS.get(name) or name
    return FB_FIX.get(n, FB_FIX.get(name, n))


def ko_round(rnd):
    r = rnd.split(' - ')[-1].strip()
    for k, es, o in RONDA:
        if r == k: return es, o
    return None


def fb_team(tid, name, short, liga, nacional=False):
    fx = []
    for season in (2025, 2026):
        d = F.doc(f'fb_team_fixtures/{tid}_{season}')
        if d: fx += [dict(f, _s=season) for f in d['fixtures']]
    seen = set(); gs = []; todos = []
    for f in fx:
        if f['id'] in seen: continue
        seen.add(f['id'])
        amistoso = f['league'].startswith('Friendlies')
        if amistoso and not nacional: continue          # los amistosos de clubes no cuentan
        todos.append(f)
        if not en2026(f['timestamp']) or f['statusShort'] not in ('FT', 'AET', 'PEN'): continue
        home = str(f['homeId']) == str(tid)
        gf, ga = (f['homeScore'], f['awayScore']) if home else (f['awayScore'], f['homeScore'])
        ko = ko_round(f['round'])
        gs.append({'id': f['id'], 'ts': f['timestamp'], 'opp': fb_name(f['awayId'] if home else f['homeId'], f['awayName'] if home else f['homeName']),
                   'home': home, 'gf': gf, 'ga': ga, 'res': (gf > ga) - (gf < ga), 'comp': COMP.get(f['league'], f['league']),
                   'close': abs(gf - ga) == 1, 'ko': ko, 'f': f})
    T = resumen(gs, 'fb')
    # eliminaciones y títulos: última ronda de eliminación directa de cada torneo sin partidos pendientes
    fases = collections.defaultdict(list)
    for f in todos:
        pre = f['round'].split(' - ')[0] if ' - ' in f['round'] and f['league'] == 'Liga MX' else ''
        fases[(f['leagueId'], f['_s'], pre)].append(f)
    fin = []
    for (lid, s, pre), L in fases.items():
        kos = [f for f in L if ko_round(f['round']) and f['statusShort'] in ('FT', 'AET', 'PEN')]
        if not kos or not any(en2026(f['timestamp']) for f in kos): continue
        if any(f['statusShort'] in ('NS', 'TBD', 'PST') for f in L): continue    # sigue vivo
        top = max(ko_round(f['round'])[1] for f in kos if ko_round(f['round'])[1] != 4.5)
        ult = [f for f in kos if ko_round(f['round'])[1] == top]
        es = ko_round(ult[0]['round'])[0]
        home = str(ult[0]['homeId']) == str(tid)
        rival = fb_name(ult[0]['awayId'] if home else ult[0]['homeId'], ult[0]['awayName'] if home else ult[0]['homeName'])
        torneo = COMP.get(ult[0]['league'], ult[0]['league']) + (f' {pre}' if pre else '')
        gano = False
        if top == 5:
            a = b = 0
            for f in ult:
                h = str(f['homeId']) == str(tid)
                a += f['homeScore'] if h else f['awayScore']; b += f['awayScore'] if h else f['homeScore']
                if f.get('homePen') is not None:
                    a += 0.1 * (f['homePen'] if h else f['awayPen']); b += 0.1 * (f['awayPen'] if h else f['homePen'])
            gano = a > b
        fin.append({'t': torneo, 'r': es, 'o': rival, 'w': gano, 'd': dia(max(f['timestamp'] for f in ult))})
    fin.sort(key=lambda x: x['d'])
    T['fin'] = fin
    T['elim'] = sum(1 for x in fin if not x['w'])
    T['titles'] = [x['t'] for x in fin if x['w']]
    # goles con minuto (solo de los partidos que el servidor ya tiene con detalle)
    plantel = {str(x['id']): x['name'] for x in ((F.doc(f'fb_teams/{tid}') or {}).get('squad') or [])}
    sc = collections.Counter(); nom = {}; late_f = late_a = 0; con = 0
    for g in gs:
        det = F.doc(f"fb_match_details/{g['id']}")
        goles = [e for e in ((det or {}).get('events') or []) if e.get('type') in ('goal', 'penalty-goal', 'own-goal')]
        mine = 'home' if g['home'] else 'away'
        # el autogol viene con el equipo de quien lo metió: cuenta para el otro lado
        lado = lambda e: e['team'] if e['type'] != 'own-goal' else ('home' if e['team'] == 'away' else 'away')
        if not det or sum(lado(e) == mine for e in goles) != g['gf'] or len(goles) != g['gf'] + g['ga']: continue
        con += 1
        for e in goles:
            if e.get('minute', 0) >= 85:
                if lado(e) == mine: late_f += 1
                else: late_a += 1
            if lado(e) == mine and e['type'] != 'own-goal' and e.get('playerId'):
                k = str(e['playerId']); sc[k] += 1; nom[k] = plantel.get(k) or e.get('player') or nom.get(k)
    if con >= 0.9 * len(gs) and sc:
        T['sc'] = [{'n': nom[k], 'v': v} for k, v in sc.most_common(6)]
        T['late'] = {'f': late_f, 'a': late_a}
    c = KIT.get(str(tid), ('#22c55e', '#0b3d1e'))
    T.update({'id': f'fb:{tid}', 'sp': 'fb', 'n': name, 'a': short, 'lg': liga, 'c': list(c), 'u': 'goles', 'hrs': 1.9,
              'logo': F.imagen(f'https://media.api-sports.io/football/teams/{tid}.png'),
              'per': 'Todo 2026' + (' · amistosos incluidos' if nacional else ' · partidos oficiales')})
    return T


# ───────────────────────────── NBA ─────────────────────────────

BK = F.doc('bk_season_index/12_2026-2027'); BKH = F.proto('bkh_nba_2025.json'); BKC = F.bk_colors()
BKT = BK['teams']
BK_RONDA = {4: 'primera ronda', 5: 'semifinales de conferencia', 6: 'finales de conferencia', 7: 'Finales de la NBA'}


def bk_games():
    out = []
    for g in BKH['G']:                                   # 2025-26: [id, ts, local, visita, pl, pv, tipo, tiempo extra]
        if en2026(g[1]) and g[6] in (0, 1, 3, 4, 5, 6, 7) and g[4] is not None:
            out.append((g[1], str(g[2]), str(g[3]), g[4], g[5], bool(g[7]), g[6]))
    for r in BK['games']:                                # 2026-27: id,ts,local,visita,pl,pv,estado,fase
        i, ts, h, a, ph, pa, st, fase = r.split(',')
        if st in ('FT', 'AOT') and fase != 'preseason' and en2026(int(ts)):
            out.append((int(ts), h, a, int(ph), int(pa), st == 'AOT', 0))
    return out


BKG = bk_games()


def bk_team(tid):
    tid = str(tid); t = BKT[tid]; gs = []
    for ts, h, a, ph, pa, ot, tipo in BKG:
        if tid not in (h, a): continue
        home = h == tid; gf, ga = (ph, pa) if home else (pa, ph)
        gs.append({'ts': ts, 'opp': BKT[a if home else h]['shortName'], 'home': home, 'gf': gf, 'ga': ga, 'res': 1 if gf > ga else -1,
                   'comp': 'Playoffs' if tipo >= 4 else 'NBA', 'close': abs(gf - ga) <= 3 or ot})
    T = resumen(gs, 'bk')
    fin = []
    series = [p for p in BKH['PO'] if int(tid) in p[2:4]]   # [ronda, conf, A, B, ganados A, ganados B, ...]
    if series:
        s = max(series, key=lambda p: p[0]); soyA = s[2] == int(tid)
        mios, suyos = (s[4], s[5]) if soyA else (s[5], s[4])
        rival = BKT[str(s[3] if soyA else s[2])]['shortName']
        gano = mios > suyos
        if gano and s[0] == 4: fin.append({'t': 'NBA 2025-26', 'r': 'campeón', 'o': rival, 'w': True, 'x': f'{mios}-{suyos}'})
        else: fin.append({'t': 'Playoffs 2026', 'r': ['', 'primera ronda', 'semifinales de conferencia', 'finales de conferencia', 'Finales de la NBA'][s[0]], 'o': rival, 'w': False, 'x': f'{mios}-{suyos}'})
    T['fin'] = fin; T['elim'] = sum(1 for x in fin if not x['w']); T['titles'] = ['NBA 2025-26'] if any(x['w'] for x in fin) else []
    st = F.doc('bk_standings/12_2026-2027')
    for grp in st['groups']:
        if grp['kind'] != 'conference': continue
        for r in grp['rows']:
            if r['teamId'] == tid:
                S = [g for g in gs if g['ts'] > 1790000000]
                T['now'] = f"{sum(g['res'] == 1 for g in S)}-{sum(g['res'] == -1 for g in S)} · {ord_es(r['position'])} del {'Oeste' if 'West' in grp['name'] or 'Oeste' in grp['name'] else 'Este'} en la 2026-27"
    T.update({'id': f'bk:{tid}', 'sp': 'bk', 'n': t['shortName'], 'a': t['code'], 'lg': 'NBA', 'c': list(BKC.get(t['code'], ('#888', '#444'))), 'u': 'puntos', 'hrs': 2.3,
              'logo': F.imagen(t['logo']), 'per': 'Todo 2026 · cierre de la 2025-26 y arranque de la 2026-27'})
    return T


# ───────────────────────────── NFL ─────────────────────────────

NF = F.doc('nfl_season_index/2026'); NFH = F.proto('nfh_2025.json'); NFC = F.nfl_colors(); NFT = NF['teams']
NF_RONDA = {21: 'ronda de comodines', 22: 'ronda divisional', 23: 'campeonato de conferencia', 24: 'Super Bowl LX'}


def nfl_games():
    out = []
    for g in NFH['G']:                                   # 2025: [id, ts, visita, local, pv, pl, semana, tiempo extra]
        if en2026(g[1]) and g[4] is not None:
            out.append((g[1], str(g[3]), str(g[2]), g[5], g[4], bool(g[7]), g[6]))
    for r in NF['games']:                                # 2026: id,ts,ronda,local,visita,pl,pv,estado,…
        p = r.split(',')
        etapa = NF['rounds'][int(p[2])].split('|')[1]
        if p[7] in ('FT', 'AOT') and etapa != 'pre' and en2026(int(p[1])):
            out.append((int(p[1]), p[3], p[4], int(p[5]), int(p[6]), p[7] == 'AOT', 0))
    return out


NFG = nfl_games()


def nfl_team(tid):
    tid = str(tid); t = NFT[tid]; gs = []
    for ts, h, a, ph, pa, ot, wk in NFG:
        if tid not in (h, a): continue
        home = h == tid; gf, ga = (ph, pa) if home else (pa, ph)
        gs.append({'ts': ts, 'opp': NFT[a if home else h]['shortName'], 'home': home, 'gf': gf, 'ga': ga, 'res': (gf > ga) - (gf < ga),
                   'comp': 'Playoffs' if wk >= 21 else 'NFL', 'close': abs(gf - ga) <= 8, 'wk': wk})
    T = resumen(gs, 'nfl')
    fin = []
    po = [g for g in gs if g['wk'] >= 21]
    if po:
        u = max(po, key=lambda g: g['ts'])
        if u['wk'] == 24 and u['res'] == 1: fin.append({'t': 'Super Bowl LX', 'r': 'campeón', 'o': u['opp'], 'w': True, 'x': f"{u['gf']}-{u['ga']}"})
        else: fin.append({'t': 'Playoffs de enero', 'r': NF_RONDA[u['wk']], 'o': u['opp'], 'w': False, 'x': f"{u['gf']}-{u['ga']}"})
    T['fin'] = fin; T['elim'] = sum(1 for x in fin if not x['w']); T['titles'] = ['Super Bowl LX'] if any(x['w'] for x in fin) else []
    for r in F.doc('nfl_standings/2026')['rows']:
        if r['teamId'] == tid:
            S = [g for g in gs if g['wk'] == 0]
            w, l, e = sum(g['res'] == 1 for g in S), sum(g['res'] == -1 for g in S), sum(g['res'] == 0 for g in S)
            T['now'] = f"{w}-{l}" + (f"-{e}" if e else '') + f" · {ord_es(r['divisionRank'])} de la {r['conference']} {r['division']} en la temporada 2026"
    T.update({'id': f'nfl:{tid}', 'sp': 'nfl', 'n': t['shortName'], 'a': t['code'], 'lg': 'NFL', 'c': list(NFC.get(tid, ('#888', '#444'))), 'u': 'puntos', 'hrs': 3.1,
              'logo': F.imagen(t['logo']), 'per': 'Todo 2026 · playoffs de enero y temporada 2026'})
    return T


# ───────────────────────────── MLB ─────────────────────────────

BB = F.doc('bb_season_index/1_2026'); BBT = F.bb_teams()
BBN = {r.split(',')[0]: r.split(',') for r in BB['teams']}
BB_RONDA = {'wc': 'Serie de Comodines', 'ds': 'Serie Divisional', 'cs': 'Serie de Campeonato', 'ws': 'Serie Mundial'}


def bb_team(tid):
    tid = str(tid); gs = []
    for r in BB['games']:                                # id,ts,visita,local,estado,cv,cl,tipo,serie,entradas…
        p = r.split(',')
        if tid not in (p[2], p[3]) or p[4] != 'FT' or p[7] == 'asg' or p[5] == '' or not en2026(int(p[1])): continue
        home = p[3] == tid; gf, ga = (int(p[6]), int(p[5])) if home else (int(p[5]), int(p[6]))
        if gf == ga: continue
        extra = p[11] != '' or p[12] != ''
        gs.append({'ts': int(p[1]), 'opp': BBN[p[2] if home else p[3]][2], 'home': home, 'gf': gf, 'ga': ga, 'res': 1 if gf > ga else -1,
                   'comp': BB_RONDA.get(p[7], 'MLB'), 'close': abs(gf - ga) == 1 or extra, 'k': p[7]})
    T = resumen(gs, 'bb')
    fin = []
    orden = ['wc', 'ds', 'cs', 'ws']
    po = [g for g in gs if g['k'] in orden]
    if po:
        k = max((g['k'] for g in po), key=orden.index); S = [g for g in po if g['k'] == k]
        mios = sum(g['res'] == 1 for g in S); suyos = len(S) - mios
        if k == 'ws' and mios > suyos: fin.append({'t': 'Serie Mundial 2026', 'r': 'campeón', 'o': S[0]['opp'], 'w': True, 'x': f'{mios}-{suyos}'})
        else: fin.append({'t': 'Postemporada', 'r': BB_RONDA[k], 'o': S[0]['opp'], 'w': False, 'x': f'{mios}-{suyos}'})
    T['fin'] = fin; T['elim'] = sum(1 for x in fin if not x['w']); T['titles'] = ['Serie Mundial 2026'] if any(x['w'] for x in fin) else []
    for grp in F.doc('bb_standings/1_2026')['groups']:
        if grp.get('kind') != 'division': continue
        for r in grp['rows']:
            if r['teamId'] == tid:
                T['now'] = f"{r['won']}-{r['lost']} · {ord_es(r['rank'])} de la {grp['name']} en la temporada regular"
    n, apodo, code, c1, c2 = BBT[tid]
    # los azules muy oscuros no se leen sobre fondo negro: se aclara el principal con el alterno si hace falta
    T.update({'id': f'bb:{tid}', 'sp': 'bb', 'n': apodo, 'a': code, 'lg': 'MLB', 'c': [c1, c2], 'u': 'carreras', 'hrs': 2.7,
              'logo': F.imagen(f'https://media.api-sports.io/baseball/teams/{tid}.png'), 'per': 'Temporada 2026 completa · sin pretemporada'})
    return T


# ───────────────────────────── jugadores ─────────────────────────────

F1 = F.doc('f1_season/2026')


def f1_driver(did):
    did = str(did); d = F1['drivers'][did]; s = F1['stats']['d'][did]; t = F1['teams'][d['t']]
    tab = next(x for x in F1['table']['d'] if x['id'] == did)
    # mejor resultado y en qué Gran Premio
    mejor = None
    for gp in F1['gps']:
        res = F1['res'].get(gp['id'])
        if not res: continue
        for line in res.get('race', []):
            p = line.split(',')
            if p[0] == did and p[3] == '' and (mejor is None or int(p[2]) < mejor[0]): mejor = (int(p[2]), gp['n'], int(p[4]) if p[4] else None)
    gan = round(s['gs'] / s['gn'] - s['fs'] / s['fn'], 1) if s['gn'] and s['fn'] else None
    st = []
    if tab['wins']: st.append(['Victorias', str(tab['wins'])])
    if s['pods']: st.append(['Podios', str(s['pods'])])
    if s['poles']: st.append(['Poles', str(s['poles'])])
    st.append(['Mejor resultado', f"{ord_es(mejor[0])} · GP de {mejor[1]}"])
    st.append(['Carreras terminadas', f"{s['fn']} de {s['races']}"])
    if tab['pts']: st.append(['Puntos', str(tab['pts'])])
    if gan is not None and gan > 0: st.append(['Lugares ganados por carrera', f'+{gan}'.replace('.', '.')])
    if tab['wins'] or tab['pos'] <= 3: hero = {'v': ord_es(tab['pos']), 'k': 'del campeonato'}
    elif tab['pts']: hero = {'v': str(tab['pts']), 'k': 'puntos en el campeonato'}
    else: hero = {'v': str(s['races']), 'k': 'Grandes Premios corridos'}
    tag = 'Campeón del mundo 2026' if tab['pos'] == 1 else f"{ord_es(tab['pos'])} del campeonato" if tab['pos'] <= 10 else f"{t['n']} · {s['races']} Grandes Premios"
    if tab['pos'] > 10: st.append(['Lugar en el campeonato', ord_es(tab['pos'])])
    return {'id': f'f1:{did}', 'sp': 'f1', 'k': 'p', 'n': d['n'], 'a': d['a'], 'team': t['n'], 'c': [t['c'], '#111111'], 'num': d.get('num'),
            'img': F.imagen(d['img'], 300) if d.get('img') else None, 'hero': hero, 'st': st[:5], 'tag': tag, 'per': 'Temporada 2026 completa · Fórmula 1',
            'pos': tab['pos'], 'wins': tab['wins']}


def bk_player(pid, nombre):
    p = F.doc(f'bk_player_seasons/{pid}_12_2026-2027')
    G = [v for v in p['games'].values() if v[15] == 'regular' and v[4] > 0]
    n = len(G); pts = sum(v[5] for v in G); reb = sum(v[6] for v in G); ast = sum(v[7] for v in G)
    top = max(G, key=lambda v: v[5]); t = BKT[p['teamId']]
    L = F.doc('bk_leaders/12_2026-2027'); rank = next((i + 1 for i, x in enumerate(L['pts']) if x['playerId'] == str(pid)), None)
    td = sum(1 for v in G if v[5] >= 10 and v[6] >= 10 and v[7] >= 10)
    st = [['Rebotes por partido', f'{reb / n:.1f}'], ['Asistencias por partido', f'{ast / n:.1f}'],
          ['Su mejor noche', f"{top[5]} puntos a {BKT[top[1]]['shortName']}"], ['Partidos de 30 o más', str(sum(1 for v in G if v[5] >= 30))]]
    if td: st.append(['Triples-dobles', str(td)])
    return {'id': f'bk:p{pid}', 'sp': 'bk', 'k': 'p', 'n': nombre, 'a': ''.join(w[0] for w in nombre.split())[:2].upper(), 'team': t['shortName'],
            'c': list(BKC.get(t['code'])), 'img': None, 'hero': {'v': f'{pts / n:.1f}', 'k': 'puntos por partido'}, 'st': st,
            'tag': f'{ord_es(rank)} anotador de la NBA' if rank and rank > 1 else 'Líder anotador de la NBA' if rank == 1 else None,
            'per': f'Temporada 2026-27 · {n} partidos, de octubre a hoy', 'logo': F.imagen(t['logo'])}


def fb_player(pid, nombre, torneos, color):
    p = F.doc(f'fb_players/{pid}')
    S = [s for s in p['stats'] if s['season'] == 2026 and s['league'] in torneos and s['appearances']]
    g = sum(s['goals'] or 0 for s in S); a = sum(s['assists'] or 0 for s in S); ap = sum(s['appearances'] for s in S)
    st = [[COMP.get(s['league'], s['league']), f"{s['goals']} {'gol' if s['goals'] == 1 else 'goles'} en {s['appearances']} partidos"] for s in S if s['goals']]
    st.insert(0, ['Asistencias', str(a)])
    return {'id': f'fb:p{pid}', 'sp': 'fb', 'k': 'p', 'n': nombre, 'a': str(p.get('number') or ''), 'team': fb_name(p['currentTeam']['id'], p['currentTeam']['name']),
            'c': color, 'img': F.imagen(p['photo'], 300), 'hero': {'v': str(g), 'k': f'goles en {ap} partidos'}, 'st': st[:5],
            'tag': None, 'per': 'Torneos de 2026: ' + ', '.join(COMP.get(s['league'], s['league']) for s in S)}


# ───────────────────────────── armado ─────────────────────────────

def main():
    equipos = [
        fb_team(2287, 'América', 'AME', 'Liga MX'),
        fb_team(16, 'México', 'MEX', 'Selección', nacional=True),
        bk_team(145), nfl_team(29), bb_team(18),
        bk_team(next(k for k, v in BKT.items() if v['code'] == 'GSW')), bk_team(next(k for k, v in BKT.items() if v['code'] == 'BOS')),
        nfl_team(17), nfl_team(14), nfl_team(22), bb_team(25),
    ]
    campeon = F1['table']['d'][0]['id']
    jugadores = [f1_driver(10), bk_player(612, 'Luka Dončić'),
                 fb_player(154, 'Lionel Messi', ('Major League Soccer', 'World Cup', 'Leagues Cup', 'CONCACAF Champions League'), ['#f7a8b8', '#1a1a1a']),
                 f1_driver(campeon)]
    data = {'corte': dia(int(datetime.datetime.now(datetime.UTC).timestamp())), 'teams': equipos, 'players': jugadores,
            'def': ['fb:2287', 'fb:16', 'bk:145', 'nfl:29', 'bb:18', 'f1:10', 'bk:p612']}
    for t in equipos:
        print(f"{t['n']:10} {t['p']:3} PJ  {t['w']}-{t['d']}-{t['l']}  {t['gf']}:{t['ga']}  cerrados {t['close']} ({t['closeL']} perdidos)  racha {t.get('streak')}  sin ganar {t.get('dry')}")
        print('   mejor', t.get('best'), '\n   peor ', t.get('worst'), '\n   fin  ', t['fin'], t.get('now'), '\n   cliente', t.get('cli'), 'bestia', t.get('bes'))
        if t.get('sc'): print('   goles', t['sc'], t['late'])
    for p in jugadores: print(p['n'], p['hero'], p['st'], p['tag'], '|', p['per'])
    out = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'src', 'datos.js')
    open(out, 'w', encoding='utf-8').write('window.RECAP=' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')
    print('datos.js', os.path.getsize(out) // 1024, 'KB')


if __name__ == '__main__':
    main()

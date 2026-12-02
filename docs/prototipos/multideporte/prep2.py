import json, os, html, collections, statistics, glob
S=os.path.dirname(os.path.abspath(__file__)); A=S+'/api'
J=lambda f: json.load(open(f))
old=J(S+'/base-data.json')
ABBR={'Atlanta Hawks':'ATL','Boston Celtics':'BOS','Brooklyn Nets':'BKN','Charlotte Hornets':'CHA','Chicago Bulls':'CHI','Cleveland Cavaliers':'CLE','Dallas Mavericks':'DAL','Denver Nuggets':'DEN','Detroit Pistons':'DET','Golden State Warriors':'GSW','Houston Rockets':'HOU','Indiana Pacers':'IND','Los Angeles Clippers':'LAC','Los Angeles Lakers':'LAL','Memphis Grizzlies':'MEM','Miami Heat':'MIA','Milwaukee Bucks':'MIL','Minnesota Timberwolves':'MIN','New Orleans Pelicans':'NOP','New York Knicks':'NYK','Oklahoma City Thunder':'OKC','Orlando Magic':'ORL','Philadelphia 76ers':'PHI','Phoenix Suns':'PHX','Portland Trail Blazers':'POR','Sacramento Kings':'SAC','San Antonio Spurs':'SAS','Toronto Raptors':'TOR','Utah Jazz':'UTA','Washington Wizards':'WAS'}
teams={k:v for k,v in old['teams'].items()}
def T(t):
    k='bk%d'%t['id']
    if k not in teams:
        n=t['name']; teams[k]={'n':n,'s':'Trail Blazers' if 'Trail' in n else n.split()[-1],'a':ABBR.get(n,n[:3].upper())}
    return k
allg=J(A+'/cur_season.json')['response']
G=[]; fin_ids=set(); home_of={}
for g in sorted(allg,key=lambda g:(g['timestamp'],g['id'])):
    d=g['date'][:10]; st=g['status']['short']
    if d<'2026-10-20' or st=='CANC': continue
    done=st in('FT','AOT')
    if not done and d>'2027-01-31': continue
    q=lambda s:[s['quarter_1'],s['quarter_2'],s['quarter_3'],s['quarter_4']]+([s['over_time']] if s['over_time'] is not None else [])
    h=T(g['teams']['home']); a=T(g['teams']['away'])
    G.append([g['id'],d,g['date'][11:16],h,a,'F' if done else 'N',q(g['scores']['home']) if done else [],q(g['scores']['away']) if done else [],g['venue'] or ''])
    if done: fin_ids.add(g['id']); home_of[g['id']]=g['teams']['home']['id']
# NBA Cup knockout games (separate league id at the provider)
CUPW={'NBA Cup - Quarter-finals':'Cuartos de final','NBA Cup - Semi-finals':'Semifinales','NBA Cup - Final':'Final'}
for g in J(A+'/cur_cup.json')['response']:
    if g['status']['short']=='CANC': continue
    G.append([g['id'],g['date'][:10],g['date'][11:16],T(g['teams']['home']),T(g['teams']['away']),'N',[],[],g['venue'] or '','NBA Cup · '+CUPW.get(g['week'],g['week'] or '')])
G.sort(key=lambda r:(r[1],r[2],r[0]))
# past-season meetings, so every row of "últimos enfrentamientos" opens a full game
past_ids=set(J(A+'/past_ids.json')); X=[]
import datetime
REGEND={'2023-2024':'2024-04-14','2024-2025':'2025-04-13','2025-2026':'2026-04-12'}
ROUND={'NBA - Quarter-finals':'Semifinales de conferencia','NBA - Semi-finals':'Finales de conferencia','NBA - Final':'Finales'}
def complabel(g,series):
    s=g['league']['season']; d=g['date'][:10]; yy=s[:5]+s[7:]
    end=REGEND.get(s)
    if not end: return f'NBA · {yy}'
    if d<=end: return f'NBA · Temporada regular {yy}'
    dd=(datetime.date.fromisoformat(d)-datetime.date.fromisoformat(end)).days
    if dd<=5: return f'NBA · Play-In {s[5:]}'
    n=1+sum(1 for x in series if x['date']<g['date'])
    # the provider leaves first-round games unlabelled, so the round falls back to "Primera ronda"
    return f"NBA · Playoffs {s[5:]} · {ROUND.get(g['week'],'Primera ronda')} · Juego {n}"
for f in glob.glob(A+'/h2/*.json'):
    allp=[g for g in J(f)['response'] if g['league']['id']==12 and g['status']['short'] in('FT','AOT')]
    for g in allp:
        if g['id'] in past_ids and g['id'] not in home_of:
            s=g['league']['season']; end=REGEND.get(s,'9999')
            series=[x for x in allp if x['league']['season']==s and x['date'][:10]>end and (datetime.date.fromisoformat(x['date'][:10])-datetime.date.fromisoformat(end)).days>5] if end!='9999' else []
            q=lambda sc:[sc['quarter_1'],sc['quarter_2'],sc['quarter_3'],sc['quarter_4']]+([sc['over_time']] if sc['over_time'] is not None else [])
            sr=None
            if any(x['id']==g['id'] for x in series):
                w=collections.Counter()
                for x in series:
                    if x['date']<=g['date']: w[T(x['teams']['home']) if x['scores']['home']['total']>x['scores']['away']['total'] else T(x['teams']['away'])]+=1
                a,b=T(g['teams']['home']),T(g['teams']['away']); lead=a if w[a]>=w[b] else b; oth=b if lead==a else a
                sr=(f"Serie empatada {w[a]}–{w[b]}" if w[a]==w[b] else f"{teams[lead]['s']} {'ganó' if w[lead]==4 else 'gana'} la serie {w[lead]}–{w[oth]}")
            X.append([g['id'],g['date'][:10],g['date'][11:16],T(g['teams']['home']),T(g['teams']['away']),'F',q(g['scores']['home']),q(g['scores']['away']),g['venue'] or '',complabel(g,series),sr])
            home_of[g['id']]=g['teams']['home']['id']
fin_ids|=set(home_of)
for k,v in J(S+'/team_colors.json').items(): teams[k]['c']=v
# players
pos={};ctry={}
for f in glob.glob(A+'/ros/*.json'):
    for p in J(f)['response']:
        if p['position']: pos[p['id']]=p['position'][0]
        if p['country']: ctry[p['id']]=p['country']
def names(n):
    n=html.unescape(n).strip()
    parts=n.split(' ')
    if len(parts)>1 and len(parts[0])==2 and parts[0][1]=='.': return n,n        # "R. Sheppard", "J. B. James"
    if len(parts)==1: return n,n
    first=parts[-1]; last=' '.join(parts[:-1])
    return f'{first[0]}. {last}', f'{first} {last}'
P={};B=collections.defaultdict(list); derived=0; rows=0; raw=collections.defaultdict(list)
for f in sorted(glob.glob(A+'/box/players_*.json'))+sorted(glob.glob(A+'/pastbox/players_*.json')):
    for x in J(f)['response']:
        if x['game']['id'] in fin_ids: raw[x['game']['id']].append(x)
# The provider's "field_goals" means two-pointers in some games and all field goals in others:
# decide per game with the points identity (pts = 2*FG2 + 3*3P + FT).
MODE={}
for gid,xs in raw.items():
    two=tot=0
    for x in xs:
        fg=x['field_goals']
        if not fg['attempts']: continue
        f=fg['total'] or 0; t=x['threepoint_goals']['total'] or 0; ft=x['freethrows_goals']['total'] or 0; pts=x['points'] or 0
        a2=2*f+3*t+ft==pts; at=2*f+t+ft==pts
        two+=a2 and not at; tot+=at and not a2
    MODE[gid]='tot' if tot>two else 'two'
    for x in xs:
        m=x['minutes'] or '0:00'; mm,ss=(m.split(':')+['0'])[:2]; sec=(int(mm) if mm.isdigit() else 0)*60+(int(ss) if ss.isdigit() else 0)
        if sec==0 and not x['points']: continue
        pid=x['player']['id']
        if pid not in P:
            s,full=names(x['player']['name']); P[pid]=[s,full,pos.get(pid,''),ctry.get(pid,'')]
        tp=x['threepoint_goals']; ft=x['freethrows_goals']; fg=x['field_goals']; pts=x['points'] or 0
        tpm=tp['total'] or 0; tpa=tp['attempts'] or 0; ftm=ft['total'] or 0; fta=ft['attempts'] or 0
        if fg['attempts']:
            fgm,fga=fg['total'] or 0,fg['attempts']
            if MODE[gid]=='two': fgm+=tpm; fga+=tpa
        else:
            two_=(pts-3*tpm-ftm)/2; fgm=int(two_)+tpm if two_==int(two_) and two_>=0 else 0; fga=-1; derived+=1
        B[gid].append([pid,0 if x['team']['id']==home_of[gid] else 1,1 if x['type']=='starters' else 0,sec,pts,x['rebounds']['total'] or 0,x['assists'] or 0,fgm,fga,tpm,tpa,ftm,fta]); rows+=1
print('player rows',rows,'fg derived',derived,'players',len(P),'with pos',sum(1 for p in P.values() if p[2]),'modes',collections.Counter(MODE.values()))
TB={}
for f in sorted(glob.glob(A+'/box/teams_*.json'))+sorted(glob.glob(A+'/pastbox/teams_*.json')):
    for x in J(f)['response']:
        gid=x['game']['id']
        if gid not in fin_ids: continue
        fgm,fga=x['field_goals']['total'],x['field_goals']['attempts']
        if fgm is not None and MODE.get(gid)=='two': fgm+=x['threepoint_goals']['total'] or 0; fga+=x['threepoint_goals']['attempts'] or 0
        r=[fgm,fga,x['threepoint_goals']['total'],x['threepoint_goals']['attempts'],x['freethrows_goals']['total'],x['freethrows_goals']['attempts'],x['rebounds']['total'],x['assists'],x['steals'],x['blocks'],x['turnovers']]
        TB.setdefault(gid,[None,None])[0 if x['team']['id']==home_of[gid] else 1]=r
# standings order
st=[y for x in J(A+'/cur_stand.json')['response'] for y in x if y['stage']=='NBA - Regular Season']
conf={};div={};order={'conf':collections.defaultdict(list),'div':collections.defaultdict(list)}
rec=collections.Counter(); los=collections.Counter()
for g in G:
    if g[5]=='F':
        hw=sum(g[6])>sum(g[7]); rec[g[3] if hw else g[4]]+=1; los[g[4] if hw else g[3]]+=1
bad=[]
for r in sorted(st,key=lambda r:r['position']):
    k=T(r['team']); gname=r['group']['name']
    if 'Conference' in gname:
        conf[k]='W' if 'West' in gname else 'E'; order['conf'][gname].append(k)
        if (rec[k],los[k])!=(r['games']['win']['total'],r['games']['lose']['total']): bad.append((teams[k]['a'],rec[k],los[k],r['games']['win']['total'],r['games']['lose']['total']))
    else:
        dn=gname.replace(' Division',''); div[k]=dn; order['div'][dn].append(k)
print('record mismatches vs provider',bad)
def h2h(gid):
    out=[]
    for g in sorted(J(f'{A}/h2/{gid}.json')['response'],key=lambda g:g['date']):
        if g['league']['id']!=12 or g['status']['short']=='CANC': continue
        out.append({'id':g['id'],'d':g['date'][:10],'t':g['date'][11:16],'se':g['league']['season'],'h':T(g['teams']['home']),'a':T(g['teams']['away']),'hs':g['scores']['home']['total'],'as':g['scores']['away']['total']})
    return {'played':[x for x in out if x['hs'] is not None and x['id']!=gid][-8:],'next':[x for x in out if x['hs'] is None and x['d']>'2026-12-01'][:3]}
H={os.path.basename(f)[:-5]:h2h(int(os.path.basename(f)[:-5])) for f in glob.glob(A+'/h2/*.json')}
def odds(f):
    r=J(f)['response']
    if not r: return None
    ml=[];tot=collections.defaultdict(dict);hc=collections.defaultdict(dict)
    for b in r[0]['bookmakers']:
        for bet in b['bets']:
            if bet['name']=='Home/Away':
                v={x['value']:float(x['odd']) for x in bet['values']}
                if 'Home' in v and 'Away' in v: ml.append((v['Home'],v['Away']))
            if bet['name']=='Asian Handicap':
                for x in bet['values']:
                    try: side,line=x['value'].split(' '); hc[(b['name'],float(line))][side]=float(x['odd'])
                    except ValueError: pass
            if bet['name']=='Over/Under':
                for x in bet['values']:
                    side,line=x['value'].split(' '); tot[(b['name'],float(line))][side]=float(x['odd'])
    if not ml: return None
    hm=statistics.median(a for a,_ in ml); am=statistics.median(b for _,b in ml); ph=(1/hm)/((1/hm)+(1/am))
    c=collections.defaultdict(list)
    for (bk,line),v in tot.items():
        if len(v)==2: a,b=list(v.values()); c[line].append(abs(a-b))
    total=min(c.items(),key=lambda kv:(statistics.mean(kv[1]),-len(kv[1])))[0] if c else None
    c2=collections.defaultdict(list)
    for (bk,line),v in hc.items():
        if len(v)==2: a,b=list(v.values()); c2[line].append(abs(a-b))
    spread=min(c2.items(),key=lambda kv:(statistics.mean(kv[1]),-len(kv[1])))[0] if c2 else None
    return {'ph':round(ph*100),'books':len(ml),'total':total,'spread':spread}
O={os.path.basename(f)[:-5]:odds(f) for f in glob.glob(A+'/od/*.json')}
# market movement: first snapshot of the day against the latest one
for d in sorted(glob.glob(A+'/od[0-9]*')):
    for f in glob.glob(d+'/*.json'):
        k=os.path.basename(f)[:-5]; n=odds(f)
        if n and O.get(k):
            first=O[k].get('first',O[k]['ph']); O[k].update(n); O[k]['first']=first; O[k]['move']=n['ph']-first
PAST={}
for s,f in (('2025-26','stand_2025-2026'),('2024-25','stand_2024-2025'),('2023-24','nba_standings')):
    flat=[y for x in J(f'{A}/{f}.json')['response'] for y in x if 'Conference' in (y['group']['name'] or '') and 'Pre' not in (y['stage'] or '')]
    PAST[s]={'W':[],'E':[]}
    for r in sorted(flat,key=lambda r:r['position']): PAST[s]['W' if 'West' in r['group']['name'] else 'E'].append([T(r['team']),r['games']['win']['total'],r['games']['lose']['total']])
# player history, regular season only
REG={'2023-2024':('2023-10-24','2024-04-14'),'2024-2025':('2024-10-22','2025-04-13'),'2025-2026':('2025-10-21','2026-04-12')}
gdate={}
for s,f in (('2023-2024','nba_season'),('2024-2025','season_2024-2025'),('2025-2026','season_2025-2026')):
    cnt=collections.Counter()
    for g in J(f'{A}/{f}.json')['response']:
        d=g['date'][:10]
        if REG[s][0]<=d<=REG[s][1] and g['status']['short'] in('FT','AOT'):
            gdate[g['id']]=s; cnt[g['teams']['home']['id']]+=1; cnt[g['teams']['away']['id']]+=1
    print(s,'games per team',collections.Counter(cnt.values()).most_common(4))
HIST={}; hbad=0
for f in glob.glob(A+'/hist/*.json'):
    pid,s=os.path.basename(f)[:-5].split('_')
    try: d=J(f)
    except Exception: hbad+=1; continue
    if d.get('errors'): hbad+=1; continue
    gp=sec=pts=reb=ast=tpm=0; tm=collections.Counter()
    for x in d['response']:
        if gdate.get(x['game']['id'])!=s: continue
        m=x['minutes'] or '0:00'; mm,ss=(m.split(':')+['0'])[:2]; sc=(int(mm) if mm.isdigit() else 0)*60+(int(ss) if ss.isdigit() else 0)
        if sc==0 and not x['points']: continue
        gp+=1; sec+=sc; pts+=x['points'] or 0; reb+=x['rebounds']['total'] or 0; ast+=x['assists'] or 0; tpm+=x['threepoint_goals']['total'] or 0; tm['bk%d'%x['team']['id']]+=1
    if gp:
        tk=tm.most_common(1)[0][0]
        HIST.setdefault(pid,[]).append([s,tk if tk in teams else None,gp,sec,pts,reb,ast,tpm])
for v in HIST.values(): v.sort()
print('history players',len(HIST),'files with errors',hbad)
if os.path.exists(S+'/name_fix.json'):          # names the provider sends in an order the parser cannot guess
    for k,v in json.load(open(S+'/name_fix.json')).items():
        if int(k) in P: P[int(k)][0],P[int(k)][1]=v
D={'teams':teams,'X':X,'H':HIST,'past':PAST,'conf':conf,'div':div,'order':order,'G':G,'P':P,'B':B,'TB':TB,'h2h':H,'odds':O,'fb':old['fb'],'nfl':old['nfl']}
os.makedirs(S+'/proto',exist_ok=True)
json.dump(D,open(S+'/proto/data.json','w'),ensure_ascii=False,separators=(',',':'))
print('games',len(G),'finished',len(fin_ids),'bytes',os.path.getsize(S+'/proto/data.json'),'odds',O)

import json,subprocess,time,os,sys
B='https://v1.basketball.api-sports.io'; DATE='2026-12-01'
URL=f'{B}/games?league=12&season=2026-2027&date={DATE}&timezone=America/Mexico_City'
def get(u,t=15):
    try: return json.loads(subprocess.run(['curl','-s','--max-time',str(t),u],capture_output=True,text=True).stdout)
    except Exception as e: return {'errors':{'x':str(e)},'response':[]}
sc=open('live/nba_scores.jsonl','a'); stf=open('live/nba_stats.jsonl','a'); stat=lambda s: open('live/nba_status.txt','w').write(s)
t0=time.time(); first_live=None; last_stats=0; calls=0; done=set()
LIVE=lambda s: s not in ('NS','FT','AOT','CANC','POST')
while time.time()-t0<7.6*3600:
    ts=time.time(); d=get(URL); calls+=1
    gs=d.get('response') or []
    if d.get('errors'): sc.write(json.dumps({'ts':ts,'err':d['errors']})+'\n'); sc.flush(); time.sleep(20); continue
    q=lambda s:[s['quarter_1'],s['quarter_2'],s['quarter_3'],s['quarter_4'],s['over_time'],s['total']]
    sc.write(json.dumps({'ts':round(ts,1),'g':[[g['id'],g['status']['short'],g['status']['timer'],q(g['scores']['home']),q(g['scores']['away'])] for g in gs]})+'\n'); sc.flush()
    live=[g['id'] for g in gs if LIVE(g['status']['short'])]
    fin=[g['id'] for g in gs if g['status']['short'] in ('FT','AOT')]
    if live and not first_live: first_live=ts
    want=live+[i for i in fin if i not in done]
    if want and ts-last_stats>=60:
        ids='-'.join(map(str,want)); rec={'ts':round(ts,1),'ids':want}
        for kind in ('players','teams'):
            r=get(f'{B}/games/statistics/{kind}?ids={ids}',25); calls+=1
            if kind=='players': rec['p']=[[x['game']['id'],x['team']['id'],x['player']['id'],x['player']['name'],1 if x['type']=='starters' else 0,x['minutes'],x['points'],x['rebounds']['total'],x['assists'],x['field_goals']['total'],x['field_goals']['attempts'],x['threepoint_goals']['total'],x['threepoint_goals']['attempts'],x['freethrows_goals']['total'],x['freethrows_goals']['attempts']] for x in r.get('response') or []]
            else: rec['t']=[[x['game']['id'],x['team']['id'],x['field_goals']['total'],x['field_goals']['attempts'],x['threepoint_goals']['total'],x['threepoint_goals']['attempts'],x['freethrows_goals']['total'],x['freethrows_goals']['attempts'],x['rebounds']['total'],x['assists'],x['steals'],x['blocks'],x['turnovers'],x['personal_fouls']] for x in r.get('response') or []]
        stf.write(json.dumps(rec)+'\n'); stf.flush(); last_stats=ts
        # a finished game is captured twice more (late corrections), then dropped
        for i in fin:
            n=getattr(sys.modules[__name__],'_fc',{}); n[i]=n.get(i,0)+1; sys.modules[__name__]._fc=n
            if n[i]>=3: done.add(i)
    stat(json.dumps({'ts':ts,'calls':calls,'live':len(live),'fin':len(fin),'n':len(gs),'states':[[g['id'],g['status']['short'],g['status']['timer']] for g in gs]}))
    if gs and len(fin)+sum(1 for g in gs if g['status']['short'] in ('CANC','POST'))==len(gs) and len(done)>=len(fin): break
    step=30 if not live and not first_live else (5 if first_live and ts-first_live<40*60 else 10)
    time.sleep(max(0,step-(time.time()-ts)))
stat(json.dumps({'done':True,'calls':calls,'ts':time.time()}))

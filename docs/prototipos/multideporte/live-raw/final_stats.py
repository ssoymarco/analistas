# Appends one "final" line to live/nba_stats.jsonl with the box score as the provider has it now
# (the provider corrects the numbers after the final whistle, and fills in field goals even later).
# Same row format as rec_nba.py. Run it again later to pick up late corrections; the last line wins.
import json,time,urllib.request,os
B='https://v1.basketball.api-sports.io'; IDS=[519836,519837,519838,519839,519840,519841,519842,519843]
def get(u):
    r=urllib.request.Request(u,headers={'x-apisports-key':'dummy'})
    return json.load(urllib.request.urlopen(r,timeout=30))
ids='-'.join(map(str,IDS)); rec={'ts':round(time.time(),1),'ids':IDS,'final':True}
r=get(f'{B}/games/statistics/players?ids={ids}')
rec['p']=[[x['game']['id'],x['team']['id'],x['player']['id'],x['player']['name'],1 if x['type']=='starters' else 0,x['minutes'],x['points'],x['rebounds']['total'],x['assists'],x['field_goals']['total'],x['field_goals']['attempts'],x['threepoint_goals']['total'],x['threepoint_goals']['attempts'],x['freethrows_goals']['total'],x['freethrows_goals']['attempts']] for x in r.get('response') or []]
r=get(f'{B}/games/statistics/teams?ids={ids}')
rec['t']=[[x['game']['id'],x['team']['id'],x['field_goals']['total'],x['field_goals']['attempts'],x['threepoint_goals']['total'],x['threepoint_goals']['attempts'],x['freethrows_goals']['total'],x['freethrows_goals']['attempts'],x['rebounds']['total'],x['assists'],x['steals'],x['blocks'],x['turnovers'],x['personal_fouls']] for x in r.get('response') or []]
assert len(rec['p'])>100 and len(rec['t'])==16, (len(rec['p']),len(rec['t']))
open(os.path.dirname(os.path.abspath(__file__))+'/live/nba_stats.jsonl','a').write(json.dumps(rec)+'\n')
pts={}
for x in rec['p']: pts[(x[0],x[1])]=pts.get((x[0],x[1]),0)+(x[6] or 0)
print(len(rec['p']),'players; points by game/team',pts)
print('team FG present',{x[0]:x[2] for x in rec['t']})

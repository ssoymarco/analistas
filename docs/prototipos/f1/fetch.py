import json,os,subprocess,sys,time
from concurrent.futures import ThreadPoolExecutor
A=os.path.dirname(os.path.abspath(__file__))+'/api/'; B='https://v1.formula-1.api-sports.io/'
def fn(p): return A+p.replace('/','_').replace('?','_').replace('&','_')+'.json'
def get(p,force=False):
    f=fn(p)
    if os.path.exists(f) and not force: return json.load(open(f))['response']
    for k in range(4):
        out=subprocess.run(['curl','-s','-m','20',B+p],capture_output=True,text=True).stdout
        try: d=json.loads(out)
        except Exception: time.sleep(2); continue
        if d.get('errors'): print('ERR',p,d['errors'],file=sys.stderr); time.sleep(8); continue
        json.dump(d,open(f,'w')); return d['response']
    return None
def many(ps):
    with ThreadPoolExecutor(4) as ex: return list(ex.map(get,ps))
if __name__=='__main__':
    ps=[]
    for season in (2026,2025):
        races=get(f'races?season={season}')
        for r in races:
            if r['status']!='Completed': continue
            if season==2026 or r['type']=='Race': ps.append(f"rankings/races?race={r['id']}")
            if r['type'] in('Race','Sprint'):
                ps+= [f"rankings/startinggrid?race={r['id']}"]
                if season==2026: ps+=[f"rankings/fastestlaps?race={r['id']}",f"pitstops?race={r['id']}"]
    ps+=['teams','circuits','competitions','rankings/drivers?season=2026','rankings/teams?season=2026','rankings/drivers?season=2025','rankings/teams?season=2025']
    print(len(ps),'llamadas'); many(ps)
    ids=set()
    for p in ps:
        if p.startswith('rankings/races'):
            for x in get(p) or []: ids.add(x['driver']['id'])
    for x in get('rankings/drivers?season=2026'): ids.add(x['driver']['id'])
    many([f'drivers?id={i}' for i in ids]); print(len(ids),'pilotos'); print(len(os.listdir(A)),'archivos')

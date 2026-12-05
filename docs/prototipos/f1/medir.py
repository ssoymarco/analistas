# Mide cada cuánto cambia API-Sports F1 durante una sesión. Uso: medir.py <minutos> <carpeta> <id> [id...]
# Consulta cada 10 s; con la variable MEDIR_CADA=<segundos> se espacia (la clasificación cambia cada 40 s o más) para no gastar la cuenta.
import sys,json,time,hashlib,subprocess,os,datetime
mins=float(sys.argv[1]); out=sys.argv[2]; ids=sys.argv[3:]; os.makedirs(out,exist_ok=True)
B='https://v1.formula-1.api-sports.io/'; last={}; log=open(out+'/cambios.log','a'); n=0; calls=0
def get(p):
    global calls; calls+=1
    try: return json.loads(subprocess.run(['curl','-s','-m','8',B+p],capture_output=True,text=True).stdout)
    except Exception as e: return {'response':None,'errors':str(e)}
def resumen(p,r):
    if not r: return 'vacío'
    if p.startswith('races?'): x=r[0]; return f"estado={x['status']} vueltas={x['laps']} vr={x['fastest_lap']} clima={x['weather']}"
    if p.startswith('rankings/races'): return f"{len(r)} filas · "+' '.join(f"{x['position']}.{x['driver']['abbr'] or x['driver']['name'][:3]}({x['time']},v{x['laps']},p{x['pits']})" for x in r[:5])
    if p.startswith('pitstops'): return f"{len(r)} paradas · última {r[-1]['driver']['name']} v{r[-1]['lap']}"
    return f"{len(r)} filas · "+' '.join(f"{x['position']}.{x['driver']['abbr']}({x.get('time')})" for x in r[:3])
end=time.time()+mins*60
while time.time()<end:
    t0=time.time(); ps=[]
    for i in ids:
        ps+=[f'races?id={i}',f'rankings/races?race={i}']
        if n%3==0: ps+=[f'rankings/fastestlaps?race={i}',f'pitstops?race={i}',f'rankings/startinggrid?race={i}']
    for p in ps:
        d=get(p); r=d.get('response'); h=hashlib.md5(json.dumps(r,sort_keys=True).encode()).hexdigest()
        if d.get('errors'): log.write(f"{datetime.datetime.now(datetime.timezone.utc):%H:%M:%S} ERROR {p} {d['errors']}\n"); log.flush(); continue
        if last.get(p)!=h:
            ts=datetime.datetime.now(datetime.timezone.utc)
            if p in last or r: 
                log.write(f"{ts:%H:%M:%S} {'CAMBIO' if p in last else 'inicial'} {p} :: {resumen(p,r)}\n"); log.flush()
                json.dump(r,open(f"{out}/{ts:%d_%H%M%S}_{p.replace('/','_').replace('?','_')}.json",'w'))
            last[p]=h
    n+=1; time.sleep(max(0,float(os.environ.get('MEDIR_CADA','10'))-(time.time()-t0)))
log.write(f"FIN llamadas={calls}\n"); log.close()

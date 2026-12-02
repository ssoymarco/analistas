import json,subprocess,time,datetime,os
def get(u):
    for k in range(4):
        o=subprocess.run(['curl','-s','-m','40','https://api.openf1.org/v1/'+u],capture_output=True,text=True).stdout
        try:
            d=json.loads(o)
            if isinstance(d,list): return d
        except Exception: pass
        time.sleep(3)
    return []
ms=json.load(open('meetings.json'))
for m in ms:
    if 'Testing' in m['meeting_name'] or m.get('is_cancelled'): continue
    f=f"of{m['circuit_key']}.json"
    if os.path.exists(f) and 's1' in json.load(open(f)): continue
    ses=get(f"sessions?meeting_key={m['meeting_key']}"); race=[s for s in ses if s['session_name']=='Race']
    if not race: print('sin carrera',m['meeting_name']); continue
    race=race[0]['session_key']; ok=False
    for lap in (4,3,6,8,10,12):
        laps=[l for l in get(f'laps?session_key={race}&lap_number={lap}') if l.get('duration_sector_1') and l.get('duration_sector_2') and l.get('lap_duration') and l.get('date_start') and not l.get('is_pit_out_lap')]
        if not laps: continue
        l=sorted(laps,key=lambda l:l['lap_duration'])[0]
        a=datetime.datetime.fromisoformat(l['date_start']); b=a+datetime.timedelta(seconds=l['lap_duration'])
        iso=lambda t:t.isoformat().replace('+00:00','')
        loc=get(f"location?session_key={race}&driver_number={l['driver_number']}&date>={iso(a)}&date<{iso(b)}")
        if len(loc)<150: continue
        ts=[(datetime.datetime.fromisoformat(p['date'])-a).total_seconds() for p in loc]; xs=[p['x'] for p in loc]; ys=[p['y'] for p in loc]
        size=max(max(xs)-min(xs),max(ys)-min(ys)) or 1
        if max(t2-t1 for t1,t2 in zip(ts,ts[1:]))>1.5 or ((xs[0]-xs[-1])**2+(ys[0]-ys[-1])**2)**.5/size>0.06: print('  vuelta',lap,'con huecos, pruebo otra'); continue
        json.dump({'x':[p['x'] for p in loc],'y':[p['y'] for p in loc],'t':[(datetime.datetime.fromisoformat(p['date'])-a).total_seconds() for p in loc],'s1':l['duration_sector_1'],'s2':l['duration_sector_2'],'lap':l['lap_duration']},open(f,'w'))
        print(m['circuit_key'],m['circuit_short_name'],'vuelta',lap,'piloto',l['driver_number'],len(loc),'pts'); ok=True; break
    if not ok: print('FALLÓ',m['circuit_key'],m['circuit_short_name'])
    time.sleep(0.5)

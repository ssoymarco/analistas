# Builds proto/live.json from the recording of a live night (api/live/nba_scores.jsonl, nba_stats.jsonl).
# Frames are kept only when a game changes. Clock glitches of the provider are smoothed here:
#   - a break (BT/HT) is accepted only when the quarter clock reads 0, 12 or nothing;
#   - inside a quarter the minute never goes backwards.
import json,os,html,sys,gzip
S=os.path.dirname(os.path.abspath(__file__)); L=S+'/api/live' if os.path.isdir(S+'/api/live') else S+'/live-raw'
_open=open
def open(p,*a):                                   # the recording is stored gzipped in the repository
    return gzip.open(p+'.gz','rt') if not a and not os.path.exists(p) and os.path.exists(p+'.gz') else _open(p,*a)
D=json.load(open(S+'/proto/data.json'))
rows=[json.loads(l) for l in open(L+'/nba_scores.jsonl') if '"g"' in l]
G={r[0]:r for r in D['G']}
live_first=min(r['ts'] for r in rows if any(g[1] not in('NS',) for g in r['g']))
t0=int(live_first)-180
def names(n):
    n=html.unescape(n).strip(); p=n.split(' ')
    if len(p)>1 and len(p[0])==2 and p[0][1]=='.': return n,n
    if len(p)==1: return n,n
    return f'{p[-1][0]}. {" ".join(p[:-1])}', f'{p[-1]} {" ".join(p[:-1])}'
out={'t0':t0,'g':{},'P':{}}
QN={'Q1':1,'Q2':2,'Q3':3,'Q4':4,'OT':5}
bad=0
for r in rows:
    t=int(r['ts'])-t0
    for gid,st,tm,hq,aq in r['g']:
        if gid not in G: continue
        g=out['g'].setdefault(str(gid),{'f':[],'s':[]}); F=g['f']
        tm=int(tm) if tm not in(None,'') and str(tm).isdigit() else None
        h=[v for v in hq[:5] if v is not None]; a=[v for v in aq[:5] if v is not None]
        if hq[5] is not None and sum(h)!=hq[5] or aq[5] is not None and sum(a)!=aq[5]: bad+=1
        if st=='NS': h=a=[]
        prev=F[-1] if F else None
        if prev:
            pst,ptm=prev[1],prev[2]
            if st in('BT','HT') and pst in QN and tm not in(None,0,12): st,tm=pst,ptm          # false break
            if st in QN and pst==st and tm is not None and ptm is not None and tm<ptm: tm=ptm   # clock going backwards
            if st in QN and pst in QN and QN[st]<QN[pst]: st,tm=pst,ptm
        if st=='BT':                                    # which break: after the last quarter seen
            lastq=next((QN[f[1]] for f in reversed(F) if f[1] in QN),1); st='HT' if lastq==2 else 'B%d'%lastq
        fr=[t,st,tm,h,a]
        if not prev or prev[1:]!=fr[1:]:
            if t<0 and prev: F[-1]=fr
            else: F.append(fr)
print('frames',{k:len(v['f']) for k,v in out['g'].items()},'sum mismatches',bad)
# stats snapshots
st_rows=[json.loads(l) for l in open(L+'/nba_stats.jsonl')]
P=D['P']; newp=0
END=int(rows[-1]['ts'])-t0; FIN={}
# A line marked "final" (api/final_stats.py) is the box score as corrected by the provider after the game.
# It was read later than the recording, so it is placed five minutes after the final whistle.
for r in st_rows:
    t=int(r['ts'])-t0
    by={}
    for x in r.get('p') or []: by.setdefault(x[0],[]).append(x)
    tb={}
    for x in r.get('t') or []: tb.setdefault(x[0],[]).append(x)
    for gid,xs in by.items():
        if gid not in G: continue
        home=int(G[gid][3][2:])
        two=tot=0
        for x in xs:
            pts,f,fa,tp,ft=x[6] or 0,x[9] or 0,x[10],x[11] or 0,x[13] or 0
            if not fa: continue
            a2=2*f+3*tp+ft==pts; at=2*f+tp+ft==pts
            two+=a2 and not at; tot+=at and not a2
        mode='tot' if tot>two else 'two'
        has=any(x[10] for x in xs)                      # the game has field goals: a player on 0 attempts is a real 0
        B=[]
        for x in xs:
            _,tid,pid,name,stt,mn,pts,reb,ast,f,fa,tp,tpa,ft,fta=x
            mm,ss=((mn or '0:00').split(':')+['0'])[:2]; sec=(int(mm) if mm.isdigit() else 0)*60+(int(ss) if ss.isdigit() else 0)
            pts=pts or 0
            if sec==0 and not pts: continue
            if str(pid) not in P and str(pid) not in out['P']:
                s,full=names(name); out['P'][str(pid)]=[s,full,'','']; newp+=1
            tp=tp or 0; tpa=tpa or 0; ft=ft or 0; fta=fta or 0
            if has:
                fgm,fga=(f or 0),(fa or 0)
                if mode=='two': fgm+=tp; fga+=tpa
            else:
                tw=(pts-3*tp-ft)/2; fgm=int(tw)+tp if tw==int(tw) and tw>=0 else 0; fga=-1
            B.append([pid,0 if tid==home else 1,stt,sec,pts,reb or 0,ast or 0,fgm,fga,tp,tpa,ft,fta])
        TB=[None,None]
        for x in tb.get(gid,[]):
            _,tid,f,fa,tp,tpa,ft,fta,reb,ast,stl,blk,tov,pf=x
            if f is not None and mode=='two': f+=tp or 0; fa=(fa or 0)+(tpa or 0)
            TB[0 if tid==home else 1]=[f,fa,tp,tpa,ft,fta,reb,ast,stl,blk,tov]
        sn=out['g'][str(gid)]['s']
        if r.get('final'):
            F=out['g'][str(gid)]['f']
            if not F or F[-1][1] not in('FT','AOT'): continue
            if gid in FIN: sn.pop()
            last=sn[-1][0] if sn else 0
            sn.append([max(last,min(END,max(F[-1][0]+300,last+60))),B,TB]); FIN[gid]=1
        elif not sn or sn[-1][1]!=B or sn[-1][2]!=TB: sn.append([max(t,0),B,TB])
out['end']=END
out['done']=all(f['f'] and f['f'][-1][1] in('FT','AOT') for f in out['g'].values())
json.dump(out,open(S+'/proto/live.json','w'),separators=(',',':'),ensure_ascii=False)
print('snapshots',{k:len(v['s']) for k,v in out['g'].items()},'new players',newp,'end',out['end'],'done',out['done'],'bytes',os.path.getsize(S+'/proto/live.json'))
for k,v in out['g'].items(): print(k,v['f'][-1], [ (s[0],len(s[1])) for s in v['s'][-2:]], v['s'][-1][2] if v['s'] else None)

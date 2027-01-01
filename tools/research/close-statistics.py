import csv,glob,json,os,sys,statistics as st
from collections import defaultdict
S=os.path.dirname(os.path.abspath(__file__)); f=lambda x: (lambda a:float(a[0])/float(a[1]) if len(a)>1 else float(a[0]))(x.split('/'))
def measure(notes,bar,t,H):
    top={}
    for on,d,m,s,tie in notes:
        if s==1 and not tie and (on not in top or m>top[on][1]): top[on]=(d,m)
    T=sorted(top); before=[o for o in T if t-bar<=o<t]; body=[o for o in T if o<t-bar]
    if not before or len(body)<4: return None
    arr=[o for o in T if abs(o-t)<.01]; nxt=[o for o in T if o>t+.01]
    durs=[round(b-a,3) for a,b in zip(before,before[1:]+[t])]
    span=t-bar-min(T); r={}
    r['mel notes in last bar']=len(before); r['density vs piece']=len(before)/max(.1,len(body)/(span/bar))
    r['distinct lengths']=len(set(durs)); r['shortest (q)']=min(durs); r['last note (q)']=durs[-1]
    r['uneven %']=100*(len(set(durs))>1)
    r['melody late/absent on arrival %']=100*(not arr)
    r['gap to next note / bar']=((nxt[0]-t)/bar if nxt else None)
    if arr:
        r['anticipates %']=100*(top[before[-1]][1]==top[arr[0]][1]); r['step into %']=100*(abs(top[before[-1]][1]-top[arr[0]][1]) in (1,2)); r['leap in last bar >=5st %']=100*any(abs(top[a][1]-top[b][1])>=5 for a,b in zip(before,before[1:]))
    r['LH attacks bar before']=len({o for o,d,m,s,tie in notes if s==2 and not tie and t-bar<=o<t}); r['LH attacks bar after']=len({o for o,d,m,s,tie in notes if s==2 and not tie and t<=o<t+bar}) if nxt else None
    h=[x for x in H if x[0]<t-.01][-4:]; ds=[x[1] for x in h]
    r['chords in last bar']=len([x for x in H if t-bar-.01<=x[0]<t-.01]); r['last chord / bar']=ds[-1]/bar if ds else None; r['equal last 3 chords %']=100*(len(ds)>2 and len(set(round(x,2) for x in ds[-3:]))==1)
    return r
res={}
def add(name,r):
    if r:
        for k,v in r.items():
            if v is not None: res.setdefault(name,defaultdict(list))[k].append(v)
for c in sys.argv[2].split(','):
    for hf in glob.glob(f'{S}/corpora/{c}/harmonies/*.tsv'):
        b=os.path.basename(hf); nf=f'{S}/corpora/{c}/notes/'+b.replace('harmonies','notes')
        if not os.path.exists(nf): continue
        N=[];
        for r in csv.DictReader(open(nf),delimiter='\t'):
            try: N.append((f(r['quarterbeats']),float(r['duration_qb']),int(r['midi']),int(r['staff']),r['tied'] in('0','-1')))
            except (ValueError,KeyError): pass
            if r.get('gracenote'): N.pop() if N else None
        rows=[r for r in csv.DictReader(open(hf),delimiter='\t') if r['quarterbeats']]
        H=[]; 
        for r in rows:
            try: H.append((f(r['quarterbeats']),float(r['duration_qb']),r['chord'],r['timesig'],r['cadence']))
            except ValueError: pass
        for h in H:
            if h[4]=='PAC': add(c,measure(N,4*f(h[3]),h[0],H))
O=json.load(open(sys.argv[1]))
for g,L in O.items():
    for x in L:
        for t in x['cads']: add('OURS '+g,measure([tuple(n) for n in x['notes']],x['bar'],t,x['H']))
keys=list(next(iter(res.values())))
names=list(res); print(' '*34+''.join(n.replace('_',' ')[:15].rjust(17) for n in names)); print('cadences'.ljust(34)+''.join(str(len(res[n][keys[0]])).rjust(17) for n in names))
for k in keys: print(k.ljust(34)+''.join((f"{st.mean(res[n][k]):.2f}" if res[n][k] else '-').rjust(17) for n in names))

"""영상 회화 자료 만들기 — VOA Let's Learn English 82편을 대화 장면으로 자른다.

  python3 -I scripts/scenes/build.py <app-data-with-times.json> <episodes-by-conversation.json>

입력(대사·시간·표현·낱말, 편마다 목적·한국어 이름)은 커서 저장소에 없고 프로젝트 파일 voa-lets-learn/에 있다.
- 장면: 말이 2.6초 넘게 비거나 해설(Professor Bot)이 끼면 끊는다 → 짧은 토막은 9초 안의 이웃에 붙이고, 62초가 넘으면 가운데 가까운 가장 큰 틈에서 나눈다.
- 두 사람 이상·네 줄·12초가 안 되면 버린다(그런 장면이 셋이 안 되는 편만 혼잣말도 남긴다).
- 표현은 그 말이 든 첫 장면에 한 번만, 다른 편에 같은 말이 있으면 그 줄을 "다른 장면에서"로.
나옴: public/scenes/<편>.json · src/lib/scenes/episodes.json. 그림(public/scenes/s)은 stills.py. 영어 이름은 titles-en.json.
"""
import json, os, re, sys
from collections import Counter

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
D = json.load(open(sys.argv[1]))
BOT=re.compile(r'Professor Bot|Announcer|Credits')
norm=lambda s:re.sub(r"[^a-z0-9' ]+",' ',s.lower().replace('’',"'")).split()
def scenes(e,gap=2.6,lo=12,hi=62):
    rows=[r for r in e['rows'] if 'en' in r]
    out=[];cur=[]
    def close():
        nonlocal cur
        if cur: out.append(cur)
        cur=[]
    last=None
    for r in rows:
        if BOT.search(r['who'] or ''): close(); last=None; continue
        if r.get('s') is None:
            if cur: cur.append(r)
            continue
        if cur and last is not None and (r['s']-last>gap): close()
        cur.append(r); last=max(last or 0,r['e'])
    close()
    T=lambda s:[r for r in s if r.get('s') is not None]
    st=lambda s:T(s)[0]['s']; en=lambda s:max(r['e'] for r in T(s))
    out=[s for s in out if T(s)]
    # 짧은 조각은 가까운 쪽(8초 안)에 붙인다
    ch=True
    while ch:
        ch=False
        for i,s in enumerate(out):
            if en(s)-st(s)>=lo and len(T(s))>=4: continue
            c=[]
            if i>0: c.append((st(s)-en(out[i-1]),i-1))
            if i+1<len(out): c.append((st(out[i+1])-en(s),i))
            c=[x for x in c if x[0]<9 and en(out[x[1]+1])-st(out[x[1]])<=hi+15]
            if c:
                j=min(c)[1]; out[j:j+2]=[out[j]+out[j+1]]; ch=True; break
    # 긴 것은 가장 큰 틈에서 나눈다
    res=[]
    def split(s):
        t=T(s)
        if en(s)-st(s)<=hi: res.append(s); return
        best=max(((t[i+1]['s']-t[i]['e'])-abs((t[i+1]['s']-st(s))/(en(s)-st(s))-.5)*2.5,i) for i in range(2,len(t)-3))[1] if len(t)>7 else None
        if best is None: res.append(s); return
        k=s.index(t[best+1]); split(s[:k]); split(s[k:])
    for s in out: split(s)
    return [(s,st(s),en(s)) for s in res]
C={c['id']:c for c in json.load(open(sys.argv[2]))}
out=[];lost=0
for e in D:
    raw=scenes(e); good=[]
    def timed(s): return [r for r in s if r.get('s') is not None and r['e']-r['s']>=.15]
    def ok(s,a,b,single): 
        T=timed(s); return len(T)>=4 and b-a>=(10 if single else 12) and (single or len({r['who'] for r in T})>1)
    good=[x for x in raw if ok(*x,False)]
    if len(good)<3: good=[x for x in raw if ok(*x,True)]
    if not good: print('none',e['id']); continue
    used=set();S=[]
    vids={v['q']:v['url'] for v in e['video']}
    for s,a,b in good:
        others=[r for x in raw for r in timed(x[0]) if r not in s]+[r for r in e['rows'] if 'en' in r and r.get('s') is not None and r not in s]
        pe=max([r['e'] for r in others if r['e']<=a+.05],default=0); ns=min([r['s'] for r in others if r['s']>=b-.05],default=1e9)
        A=max(0,a-.35,min(pe,a)); B=min(b+.5,max(ns,b))
        lines=[]
        for r in s:
            t=r.get('s') is not None and r['e']-r['s']>=.15
            l={'w':r['who'],'t':r['en'].strip()}
            if t: l['s']=round(r['s'],2); l['e']=round(r['e'],2)
            lines.append(l)
        ex=[]
        for i,x in enumerate(e['expr']):
            if i in used: continue
            k=' '.join(norm(x['en']))
            for j,l in enumerate(lines):
                if 's' in l and f' {k} ' in f" {' '.join(norm(l['t']))} ":
                    # 화면 글자 그대로의 자리
                    pat=r"[^A-Za-z0-9'’]+".join(re.escape(w).replace("'","['’]") for w in k.split())
                    m=re.search(r'(?<![A-Za-z])'+pat+r'(?![A-Za-z])',l['t'],re.I)
                    if m: ex.append({'l':j,'a':m.start(),'b':m.end(),'ko':x['ko'],'k':k}); used.add(i); break
        S.append({'a':round(A,2),'b':round(B,2),'lines':lines,'x':sorted(ex,key=lambda x:(x['l'],x['a']))})
    lost+=len(e['expr'])-len(used)
    q=['480p','360p','720p','270p']
    out.append({'id':e['id'],'title':e['title'],'purpose':C[e['id']]['purpose'],'ko':C[e['id']]['scene'],'video':[vids[k] for k in q if k in vids][:1][0],'scenes':S})
# 겹치는 표현이 한 장면 안에서 같은 자리면 긴 것만
for e in out:
    for s in e['scenes']:
        s['x']=[x for x in s['x'] if not any(y is not x and y['l']==x['l'] and y['a']<=x['a'] and y['b']>=x['b'] and (y['b']-y['a'])>(x['b']-x['a']) for y in s['x'])]
# 다른 편에서 같은 말이 나오는 줄
idx=[(e['id'],si,li,' '+' '.join(norm(l['t']))+' ') for e in out for si,s in enumerate(e['scenes']) for li,l in enumerate(s['lines']) if 's' in l and l['e']-l['s']>.6]
n=0
for e in out:
    for s in e['scenes']:
        for x in s['x']:
            if len(x['k'].split())<2: continue
            c=[(len(t),i,si,li) for i,si,li,t in idx if i!=e['id'] and f" {x['k']} " in t and len(t.split())>=len(x['k'].split())+1]
            if c: 
                c.sort(key=lambda z:abs(z[0]-40)); x['o']=list(c[0][1:]); n+=1
T=json.load(open(ROOT+'/scripts/scenes/titles-en.json'));V={e['id']:e['vocab'] for e in D}
P={'생활':'daily','사람 사귀기':'people','비즈니스':'work','여행':'travel','면접':'interview'}
idx=[]
for e in out:
    sc=[]
    for s in e['scenes']:
        L=[]
        for l in s['lines']:
            n=dict(l); n['t']=n['t'].replace('’',"'").replace('‘',"'"); t=' '+' '.join(norm(l['t']))+' '
            v=[[x['en'],x['ko']] for x in V[e['id']] if f" {' '.join(norm(x['en']))} " in t][:4]
            if v and 's' in l: n['v']=v
            L.append(n)
        sc.append({'a':s['a'],'b':s['b'],'lines':L,'x':[{k:v for k,v in x.items() if k!='k'} for x in s['x']]})
    json.dump({'id':e['id'],'video':e['video'].replace('voa-video-ns.akamaized.net','voa-video.voanews.eu'),'scenes':sc},open(ROOT+f"/public/scenes/{e['id']}.json",'w'),ensure_ascii=False,separators=(',',':'))
    idx.append({'id':e['id'],'purpose':P[e['purpose']],'ko':e['ko'],'en':T[e['id']],'scenes':len(sc)})
open(ROOT+'/src/lib/scenes/episodes.json','w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in idx)+'\n]\n')

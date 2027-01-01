"""영상 학습 자료 만들기 — VOA Let's Learn English 82편을 대화 장면으로 자른다.

  python3 -I scripts/scenes/build.py <app-data-with-times.json>

입력(대사·시간·표현·낱말)은 커서 저장소에 없고 프로젝트 파일 voa-lets-learn/에 있다.
- 장면: 말이 2.6초 넘게 비거나 해설(Professor Bot)이 끼면 끊는다 → 짧은 토막은 9초 안의 이웃에 붙이고, 62초가 넘으면 가운데 가까운 가장 큰 틈에서 나눈다.
- 두 사람 이상·네 줄·12초가 안 되면 버린다(그런 장면이 셋이 안 되는 편만 혼잣말도 남긴다).
- 표현은 그 편에서 그 말이 처음 나오는 줄에 한 번만.
- 영상 하나: 이어지는 장면을 1분 안팎으로 묶는다(사용자 2026-12-31 "한편당 1분내외"). 장면 사이가 조용하면 그대로 이어 틀고, 해설이 끼면 건너뛴다(p = 트는 구간들).
- 한국어 해석과 표현 설명은 ko/*.txt — "#편" 아래 그 편의 줄 번호대로 "번호 해석"(-는 대화가 아니라 뺄 줄), "x번호 언제 쓰는 말인지".
나옴: public/scenes/<편>-<번호>.json · src/lib/scenes/clips.json. 그림(public/scenes/s)은 stills.py. 분야·묶음과 제목(그 영상에 나오는 말, 영어 그대로)은 list.json. 이어서 할 통화 상황은 talk.txt — 다시 만든 뒤에는 talk.py와 yt.py도 돌린다.
"""
import glob, json, os, re, sys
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
    out.append({'id':e['id'],'title':e['title'],'video':[vids[k] for k in q if k in vids][:1][0],'scenes':S})
# 겹치는 표현이 한 장면 안에서 같은 자리면 긴 것만
for e in out:
    for s in e['scenes']:
        s['x']=[x for x in s['x'] if not any(y is not x and y['l']==x['l'] and y['a']<=x['a'] and y['b']>=x['b'] and (y['b']-y['a'])>(x['b']-x['a']) for y in s['x'])]
def korean():
    got={}
    for path in sorted(glob.glob(ROOT+'/scripts/scenes/ko/*.txt')):
        for row in open(path).read().splitlines():
            if row.startswith('#'): here=got[row[1:].strip()]=({},{}); continue
            if row: 
                m=re.match(r'(x?)(\d+) (.+)$',row); here[1 if m[1] else 0][int(m[2])]=m[3]
    return got
def cut(D):
    """장면 길이들 → 1분에 가장 가깝게 이어 묶은 [앞, 뒤) 자리들."""
    best=[0];back=[0]
    for j in range(1,len(D)+1):
        t=lambda i:sum(D[i:j])
        c,i=min((best[i]+((t(i)-60)/20)**2+(4 if t(i)<30 else 0)+max(0,t(i)-78)*.2,i) for i in range(j))
        best.append(c); back.append(i)
    out=[];j=len(D)
    while j: out.append((back[j],j)); j=back[j]
    return out[::-1]
KO=korean();LIST=json.load(open(ROOT+'/scripts/scenes/list.json'))
T={i:(p,g,says) for p,gs in LIST.items() for g,es in gs.items() for i,says in es.items()}
ORDER=[i for gs in LIST.values() for es in gs.values() for i in es]
V={e['id']:e['vocab'] for e in D};ROWS={e['id']:[r for r in e['rows'] if 'en' in r and r.get('s') is not None] for e in D}
# em-는 minute.py가 만드는 관용 표현 영상 — 건드리지 않는다.
INDEX=ROOT+'/src/lib/scenes/clips.json'
for old in glob.glob(ROOT+'/public/scenes/[0-9]*.json'): os.remove(old)
index=[];minute=[c for c in json.load(open(INDEX)) if c['id'].startswith('em-')]
for e in sorted(out,key=lambda e:ORDER.index(e['id'])):
    lines_ko,notes=KO[e['id']];n=m=0
    for s in e['scenes']:
        for l in s['lines']: n+=1; l['k']=lines_ko.pop(n)
        for x in s['x']: m+=1; x['n']=notes.pop(m)
    assert not lines_ko and not notes,(e['id'],'해석이 줄 수와 안 맞음')
    p,g,says=T[e['id']];cuts=cut([s['b']-s['a'] for s in e['scenes']])
    assert len(cuts)==len(says),(e['id'],'제목 수가 안 맞음',len(cuts))
    for c,((i,j),say) in enumerate(zip(cuts,says)):
        L=[];X=[];P=[]
        for s in e['scenes'][i:j]:
            at={k:len(L)+q for q,k in enumerate(k for k,l in enumerate(s['lines']) if l['k']!='-')}
            kept=[s['lines'][k] for k in at]
            if not any('s' in l for l in kept): continue
            a,b=s['a'],s['b']
            if len(at)<len(s['lines']): b=min(b,max(l['e'] for l in kept if 's' in l)+.5)
            talk=P and any(r['s']<a-.3 and r['e']>P[-1][1]+.3 for r in ROWS[e['id']])
            if P and not talk and a-P[-1][1]<=8: P[-1][1]=round(b,2)
            else: P.append([a,round(b,2)])
            for l in kept:
                n2=dict(l); n2['t']=n2['t'].replace('’',"'").replace('‘',"'"); t=' '+' '.join(norm(l['t']))+' '
                v=[[x['en'],x['ko']] for x in V[e['id']] if f" {' '.join(norm(x['en']))} " in t][:4]
                if v and 's' in l: n2['v']=v
                L.append(n2)
            X+=[{'l':at[x['l']],'a':x['a'],'b':x['b'],'ko':x['ko'],'n':x['n']} for x in s['x']]
        id=f"{e['id']}-{c+1}"
        json.dump({'id':id,'video':e['video'].replace('voa-video-ns.akamaized.net','voa-video.voanews.eu'),'p':P,'lines':L,'x':X},open(ROOT+f'/public/scenes/{id}.json','w'),ensure_ascii=False,separators=(',',':'))
        index.append({'id':id,'purpose':p,'group':g,'say':say})
open(INDEX,'w').write('[\n'+',\n'.join(json.dumps(x,ensure_ascii=False) for x in index+minute)+'\n]\n')

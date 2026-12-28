"""공식 OSM 응답의 좌표와 브라우저가 만든 경로를 게임 충돌 코드와 별도로 대조한다."""
from world import BASE,TEST,OUT,read,save,bounds,dist,inside,math,hashlib
from collections import Counter

data=read(BASE/'projected900.json')
source=read(BASE/'overpass-900.json')
audit=read(TEST/'outer-audit.json')
core=read(OUT/'town.json')
land=read(OUT/'outer.json')
paths=read(TEST/'segments900.json')
walk=read(TEST/'walking900.json')
assert not walk['errors'] and len(paths)==walk['summary']['distinctSegments']
assert hashlib.sha256((BASE/'overpass-900.json').read_bytes()).hexdigest()==land['sources']['sha256']
geo={(v['id'],v.get('member')):v for v in data['shapes']}
features=core['features']+land['features']
byid={e['id']:e for e in features}
changes={(v['id'],v['index']):v for v in audit['corrected']}
geo_count=0
holes=0
maximum=0
used=set()
for f in features:
    raw=geo[(f['id'],f.get('member'))]
    assert len(f['xy'])==len(raw['raw'])
    for j,(p,q) in enumerate(zip(f['xy'],raw['raw'])):
        geo_count+=1
        k=(f['id'],j)
        if k in changes:
            assert p==changes[k]['game']
            p=changes[k]['source']
            used.add(k)
        maximum=max(maximum,math.dist(p,q))
    assert len(f.get('holes',[]))==len(raw['holes'])
    for ring,original in zip(f.get('holes',[]),raw['holes']):
        assert len(ring)==len(original)-1
        holes+=len(ring)
        for p,q in zip(ring,original):
            maximum=max(maximum,math.dist(p,q))
assert used==set(changes) and maximum<.00071


def box(pts,r):
    x,z,a,b=bounds(pts)
    return x-r,z-r,a+r,b+r


def intersects(a,b):
    return a[0]<=b[2] and a[1]<=b[3] and a[2]>=b[0] and a[3]>=b[1]


def segments(pts,closed=False):
    return zip(pts,pts[1:]+(pts[:1] if closed else []))


def side(a,b,p):
    return (b[0]-a[0])*(p[1]-a[1])-(p[0]-a[0])*(b[1]-a[1])


def separation(a,b,u,v):
    if side(a,b,u)*side(a,b,v)<0 and side(u,v,a)*side(u,v,b)<0:return 0
    return min(dist(u,v,a),dist(u,v,b),dist(a,b,u),dist(a,b,v))


def sampled(a,b,step=.04):
    n=max(1,math.ceil(math.dist(a,b)/step))
    for k in range(n+1):
        yield (a[0]+(b[0]-a[0])*k/n,a[1]+(b[1]-a[1])*k/n)


# 횡단선, 보도교, 야당과선교 하부의 산책로는 원문 중심선까지의 거리로 별도 검증한다.
all_lines=[]
allowed=[]
for f in features:
    layer=f['layer']
    width=f.get('width',0)/2
    raw=geo[(f['id'],f.get('member'))]
    xy=raw['raw']
    if f.get('tunnel') or f.get('base'):continue
    if layer=='path':
        if f.get('restricted'):continue
        reason='보도교' if f.get('bridge') else '횡단선' if f.get('crossing') not in [None,'unmarked'] else None
        if f['id'] in [768068062,879946507]:reason='교량 하부'
        if reason:
            for a,b in segments(xy):
                allowed.append((box([a,b],width),a,b,width,reason,f['id']))
        continue
    if layer=='campus' and f['id']==641490972:continue
    if layer=='parcel' and f['kind']!='construction':continue
    if f['kind']=='turning_circle':layer='회차부';xy=xy[:1]*2
    if layer not in ['회차부','road','building','rail','wall','parking','parcel','water','campus']:continue
    for a,b in segments(xy,f['closed']):
        all_lines.append((box([a,b],width+.23),a,b,width,layer,f['id']))

checked=Counter()
permitted=Counter()
fail=[]
examples={}
for a,b in paths:
    cover=box([a,b],0)
    for rect,u,v,r,kind,ref in all_lines:
        if not intersects(cover,rect):continue
        checked[kind]+=1
        if separation(a,b,u,v)>r+.22:continue
        permits=[(c,d,w,reason,key) for rect,c,d,w,reason,key in allowed if intersects(cover,rect)
                 and (kind=='water' and reason=='보도교' or kind=='road' and (reason!='교량 하부' or ref==402146075))]
        for p in sampled(a,b,.025):
            if dist(u,v,p)>r+.22:continue
            match=next(((reason,key) for c,d,w,reason,key in permits if dist(c,d,p)<=w-.219),None)
            if match is None:
                fail.append([a,b,p,kind,ref])
                break
            reason,key=match
            permitted[reason]+=1
            examples.setdefault((ref,key,reason),p)

# 교량과 하천을 분리한 개별 교차점 확인. 추정 수면과 동쪽 산책로 사이의 가장 작은 폭을 남긴다.
stream=byid[469324159]
bank=byid[1204323836]
edge=min(min(dist(u,v,p) for u,v in segments(stream['xy'])) for a,b in segments(bank['xy'])
         for p in sampled(a,b,.1) if math.hypot(*p)<900)-(stream['width']+bank['width'])/2
assert edge>.25
fresh=read(OUT/'links.json')['trails']
clear=[]
for t in fresh:
    minimum=float('inf');closest=None
    for a,b in segments(t['xy']):
        region=box([a,b],14)
        for rect,u,v,r,kind,ref in all_lines:
            if not intersects(region,rect):continue
            gap=separation(a,b,u,v)-r-t['width']/2
            if gap<minimum:minimum=gap;closest=ref
    if minimum<.14:fail.append([t['id'],closest,minimum])
    clear.append(dict(name=t['note'],id=t['id'],minimumGap=round(minimum,4) if math.isfinite(minimum) else None,reference=closest))

summary=dict(gameFeatures=len(features),exteriorPairs=geo_count,holePairs=holes,maximumRounding=maximum,
             shiftedPairs=len(changes),eastBankGap=round(edge,4),routeSegments=len(paths),testedByLayer=checked,
             sanctionedContacts=permitted,failures=len(fail))
result=dict(summary=summary,crossings=[dict(blockedId=r,pathId=k,kind=reason,sample=p)
                                    for (r,k,reason),p in examples.items()],
            supplements=clear,errors=fail)
save(TEST/'reference900.json',result,2)
print(summary,fail[:3])
assert not fail

"""Chromium에서 저장한 길찾기 결과와 미터 단위 지도 원본을 별도로 겹쳐 본다."""
from pathlib import Path
import hashlib
import json
import math

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
OUTPUT = ROOT / 'evidence/town'
PLAYER = .22


def read(file):
    return json.loads(file.read_text(encoding='utf-8'))


def edges(xy, closed=False):
    yield from zip(xy, xy[1:] + ([xy[0]] if closed else []))


def dist(p,a,b):
    u,v = b[0]-a[0],b[1]-a[1]
    t = max(0,min(1,((p[0]-a[0])*u + (p[1]-a[1])*v)/max(u*u + v*v,1e-22)))
    return math.hypot(a[0]+t*u-p[0],a[1]+t*v-p[1])


def side(a,b,c):
    return (b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0])


def gap(a,b,c,d):
    if side(a,b,c)*side(a,b,d)<0 and side(c,d,a)*side(c,d,b)<0:
        return 0
    return min(dist(a,c,d),dist(b,c,d),dist(c,a,b),dist(d,a,b))


def contains(xy,p):
    return sum(1 for a,b in edges(xy,True) if (a[1]>p[1]) != (b[1]>p[1]) and
               p[0]<a[0]+(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])) % 2 == 1


def position(p):
    return (p['x'],p['z'])


data = read(ROOT/'public/map/town.json')
raw = read(BASE/'projected.json')
reference = {f['id']:f['raw'] for f in raw['items']}
assert hashlib.sha256((BASE/'overpass-source.json').read_bytes()).hexdigest() == data['sources']['sha256']
assert all(f['id'] in reference for f in data['features'])
walking = read(OUTPUT/'walking.json')
render = read(OUTPUT/'field/render.json')['views']
assert not walking['errors'] and len(walking['reports']) == 90
points = {r['from']:position(render[r['from']]['point']) for r in walking['reports']}
assert len(points) == 10
assert len({(r['from'],r['to']) for r in walking['reports']}) == len(points)*(len(points)-1)
lines = {'road':[], 'building':[], 'fence':[]}
buildings = []
checked = 0
for f in data['features']:
    k = f['id']
    src = reference[k]
    end = src[:-1] if f['closed'] else src
    assert len(end)==len(f['xy']) and all(math.dist(a,b)<.00071 for a,b in zip(end,f['xy']))
    checked += len(end)
    if f['layer']=='road':
        lines['road'].extend((a,b,f['width']*.5,k) for a,b in edges(src))
    if f['kind']=='turning_circle':
        lines['road'].append((src[0],src[0],f['width']*.5,k))
    if f['layer']=='building' and not f['base']:
        lines['building'].extend((a,b,0,k) for a,b in edges(src))
        buildings.append(src[:-1])

campus=reference[641490972]
for i,(a,b) in enumerate(edges(campus)):
    # 실제 외곽을 따르고 게임의 교문 개구부만 자른다.
    if i==3:
        b=(51.06,6.46)
    if i==4:
        a=(51.06,1.44)
    lines['fence'].append((a,b,.14,i))
for p in points.values():
    assert not any(contains(xy,p) for xy in buildings)

# 방향만 반대인 중복 구간도 원래 경로 수에 포함한다.
cache={}
def clearance(a,b):
    pair=tuple(sorted((a,b)))
    if pair not in cache:
        cache[pair]={layer:min((gap(a,b,c,d)-thickness-PLAYER,k) for c,d,thickness,k in segments)
                     for layer,segments in lines.items()}
    return cache[pair]


rows=[]
for r in walking['reports']:
    path=[points[r['from']]]+[position(p) for p in r['raw']]
    assert math.dist(path[-1],points[r['to']]) < 1e-6
    assert max(math.hypot(*p) for p in path)+PLAYER<=300
    checks=[clearance(a,b) for a,b in edges(path)]
    closest={}
    for layer in lines:
        d,ref=min(c[layer] for c in checks)
        assert d>0, (r['from'],r['to'],layer,ref,d)
        closest[layer]=dict(metres=round(d,4),id=ref)
    # 다각형을 벗어나거나 들어가는 모든 선은 가상 교문을 지나야 한다.
    crossings=sum(gap(a,b,c,d)==0 for a,b in edges(path) for c,d in edges(campus))
    expected=int(contains(campus[:-1],path[0])!=contains(campus[:-1],path[-1]))
    assert crossings==expected,(r['from'],r['to'],crossings,expected)
    rows.append(dict(start=r['from'],target=r['to'],gate=crossings,clearance=closest))

totals=dict(source=data['sources'],coordinatePairs=checked,pairedRoutes=len(rows),
            distinctSegments=len(cache),gatePasses=sum(r['gate'] for r in rows),
            minimumGap={k:min(r['clearance'][k]['metres'] for r in rows) for k in lines},
            bodyRadius=PLAYER,
            note='게임 캐릭터 외곽에서 추정 차도 폭·원본 건물선·게임 울타리까지의 최소값. 실제 여유 폭 아님.',
            reports=rows)
(OUTPUT/'road-audit.json').write_text(json.dumps(totals,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
print({k:v for k,v in totals.items() if k not in ['source','reports','note']})

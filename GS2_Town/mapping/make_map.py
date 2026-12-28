"""동봉 참고점과 저장된 Overpass JSON만으로 미터 좌표와 검수도를 재생성한다."""
from pathlib import Path
import json
import math
import collections
import hashlib

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'mapping'
OUT = ROOT / 'public/map'
TEST = ROOT / 'evidence/town'
for folder in OUT, TEST:
    folder.mkdir(exist_ok=True, parents=True)


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def write(path, data, compact=False):
    body=json.dumps(data, ensure_ascii=False, separators=(',', ':') if compact else None,
                    indent=None if compact else 2)+'\n'
    if not path.exists() or path.read_text(encoding='utf-8')!=body:
        path.write_text(body,encoding='utf-8')


def local(lon, lat):
    return [(lon - 126.75402) * 88179.68, (37.70792 - lat) * 110990.96]


def contains(points, p):
    x, z = p
    result = False
    for (a, b), (c, d) in zip(points, [points[-1]] + points[:-1]):
        if (b > z) != (d > z) and x < a + (c - a) * (z - b) / (d - b):
            result = not result
    return result


def distance(p, a, b):
    u, v = (b[0] - a[0]), (b[1] - a[1])
    h = max(0, min(1, ((p[0] - a[0]) * u + (p[1] - a[1]) * v) / max(1e-20, u*u + v*v)))
    return math.hypot(a[0] + h*u - p[0], a[1] + h*v - p[1])


def nearest(points, closed):
    if len(points) == 1:
        return math.hypot(*points[0])
    if closed and contains(points, [0, 0]):
        return 0
    return min(distance([0, 0], a, b) for a, b in zip(points, points[1:]))


def polygon_area(p):
    return abs(sum(a[0]*b[1] - a[1]*b[0] for a, b in zip(p, p[1:] + [p[0]])) / 2)


def rectangle(x, z, width, height):
    w, h = width / 2, height / 2
    return [[x-w,z-h], [x+w,z-h], [x+w,z+h], [x-w,z+h]]


def extent(path):
    return [round(f(q[i] for q in path), 3) for f in [min, max] for i in [0, 1]]


def closest(poly, line):
    def side(a,b,c):
        return (b[0]-a[0])*(c[1]-a[1]) - (b[1]-a[1])*(c[0]-a[0])
    nearest = math.inf
    for a,b in zip(poly, poly[1:]+[poly[0]]):
        for c,d in zip(line,line[1:]):
            if side(a,b,c)*side(a,b,d) < 0 and side(c,d,a)*side(c,d,b) < 0:
                return 0
            nearest = min(nearest, distance(a,c,d),distance(b,c,d),distance(c,a,b),distance(d,a,b))
    if contains(poly,line[0]) or (line[0] == line[-1] and contains(line,poly[0])):
        return 0
    return nearest


osm = read(BASE / 'overpass-source.json')
meta = read(BASE / 'overpass-source.meta.json')
refs = read(BASE / 'Unjeong_300m.geojson')['features']
assert meta['status'] == 200 and osm['elements'] and not osm.get('remark')
assert refs[0]['geometry']['type'] == 'Polygon' and len(refs) == 14
anchors = {k['properties']['id']: dict(k['properties'], raw=local(*k['geometry']['coordinates'])) for k in refs[1:]}
items = []
runtime = []
max_error = 0
footprints = set()
for elem in osm['elements']:
    kind = elem['type']
    assert kind in ('node', 'way'), '관계형 도형은 안마당과 외곽을 구분해 검수 후 반영해야 함'
    tags = elem['tags']
    geom = elem['geometry'] if kind == 'way' else [elem]
    assert kind == 'node' or len(geom) == len(elem['nodes']) and len(geom) > 1
    points = [local(f['lon'], f['lat']) for f in geom]
    closed = len(points) >= 4 and points[0] == points[-1]
    r = nearest(points, closed)
    t = dict(id=elem['id'], kind=kind, tags=tags, raw=points, distance=r, inside=r <= 300)
    items.append(t)
    game = [[round(x,3),round(z,3)] for x,z in points]
    max_error = max(max_error, max(math.dist(a,b) for a,b in zip(points,game)))
    info = dict(id=t['id'], xy=game[:-1] if closed else game, closed=closed, bounds=extent(points), inside=t['inside'])
    if 'building' in tags:
        assert closed and not 'building:part' in tags
        unique = frozenset(tuple(p) for p in game)
        assert unique not in footprints
        footprints.add(unique)
        typ = tags['building']
        floors = int(tags.get('building:levels',0))
        h = float(tags.get('height',0))
        source = 'height' if h else ('levels' if floors else 'estimate')
        if not h:
            floors = floors or ({'school':4, 'kindergarten':2, 'commercial':2}.get(typ, 2))
            if t['id'] == 878663716:
                floors = 5
            h = floors * (3.9 if typ == 'school' else 3.6)
        floors = floors or round(h/2.85)
        info.update(layer='building', kind=typ, levels=floors, height=h,
                    base=int(tags.get('building:min_level',0)), source=source,
                    number=tags.get('name','') if typ=='apartments' else '')
    elif 'highway' in tags:
        typ = tags['highway']
        width = {'footway':2.6,'cycleway':2.8,'tertiary':11,'service':4.5,'residential':6.3,
                 'trunk':10.2,'trunk_link':5.2,'primary_link':4.8,'construction':6,'turning_circle':16}.get(typ,0)
        if tags.get('oneway') == 'yes' and typ == 'residential':
            width = 4.5
        if 'width' in tags:
            width = float(tags['width'])
        if typ in ('bus_stop','turning_circle','crossing'):
            info.update(layer='node',kind=typ,width=width,name=tags.get('name',''))
        else:
            info.update(layer='path' if typ in ('footway','cycleway') else 'road',
                        kind=typ,width=width,sidewalk=tags.get('sidewalk','') == 'both',
                        lanes=tags.get('lanes',''),name=tags.get('name',''))
    elif 'leisure' in tags:
        info.update(layer=tags['leisure'],kind=tags.get('sport',tags.get('surface','')))
    elif tags.get('amenity') == 'school':
        info.update(layer='campus',kind=tags.get('name',''))
    elif 'natural' in tags:
        info.update(layer='green',kind=tags['natural'])
    elif 'landuse' in tags:
        info.update(layer='parcel',kind=tags['landuse'])
    else:
        continue
    # 외곽 35m의 도로·지형도 포함한다. 건물은 교차한 외곽 전체를 사용한다.
    if r <= 335:
        runtime.append(info)

# 면적은 등록 정보를 유지하고 모서리는 보행로·주차장과 아파트 외곽에 맞춘다.
# 지도 대표점이 실제 놀이터 중심, 기구 위치를 보장하지 않는다는 점을 별도로 표시한다.
pads = []
for pid,x,z,w,area,reason in [
    ('P0',14.8,5.8,14,112,'학교 대표점 부근의 교사동 내부에서 모래 운동장 북서쪽으로 옮김'),
    ('P1',-108,-26.7,16,200.1,'등록점이 단지 보행로와 겹쳐 715동과 716동 사이 동쪽 공지에 배치'),
    ('P2',-79.0,-73.13,55.0,696.25,'717동 경계 쪽에서 716동 북쪽의 긴 공지로 옮겨 보행로 모서리를 비움'),
    ('P3',-141.4,12.99,27.5,696.67,'등록점 부근의 빈 공간과 713동·714동 사이 간격을 유지'),
    ('P4',-135.25,-86.2,26.5,489.49,'711동 안의 등록점에서 동쪽 공지로 이동해 주차로와 711동 모서리를 피함')
]:
    if pid == 'P2':
        shape = rectangle(x,z,w,(area + 14.4)/w)
        a,b = shape[0]
        shape = [[a,b+3.6],[a+8,b]] + shape[1:]
    elif pid == 'P4':
        shape = rectangle(x,z,w,20)
        a,b = shape[-1]
        shape = shape[:-1] + [[a+9,b],[a,b-2*(530-area)/9]]
    else:
        shape = rectangle(x,z,w,area/w)
    assert abs(polygon_area(shape)-area) < 1e-5
    safety = {}
    for layer in ('building','road','path'):
        options = []
        for rec in runtime:
            if rec['layer'] == layer:
                line = rec['xy'] + ([rec['xy'][0]] if rec['closed'] else [])
                options.append((closest(shape,line)-rec.get('width',0)/2, rec['id']))
        dist, near = min(options)
        safety[layer] = dict(distance=round(dist,3),id=near)
        assert dist >= 0, (pid,layer,dist,near)
    anchor = anchors[pid]
    floor = {'P0':'sand','P1':'tangerine','P2':'sky','P3':'mint','P4':'apricot'}[pid]
    pads.append(dict(id=pid,name=anchor['name'],x=x,z=z,area=area,xy=shape,
                     raw=[round(k,3) for k in anchor['raw']],move=round(math.dist(anchor['raw'],[x,z]),2),
                     reason=reason, floor=floor, safety=safety, bounds=extent(shape)))
    print(pid, 'm²',area, 'm',pads[-1]['move'], str(safety))

# 실제 길에 이어 가상 보행 회랑을 연결한다. 현장 통행 정보로 사용할 수 없다.
links = [
    (3.35,[[29,-5],[29,0.7],[32,3.9],[50,4],[55.7,4]]),
    (2.25,[[29,0.7],[19,0.7],[19,2.45]]),
    (2.75,[[55.7,4],[57.3,-2],[59.5,-11],[59.8,-45],[58.6,-56.6]]),
    (2.95,[[55.7,4],[56.5,8.6],[61.7,14],[64.8,16]]),
    (1.8,[[64.7,27],[61,27]]),
    (2.15,[[33,59.1],[33,69.5]]),
    (2.15,[[-8,58.2],[-8,69.5]]),
    (2.6,[[-62,57.1],[-62,26],[-66,22],[-127.65,22]]),
    (2.5,[[-62,26],[-62,-22],[-65.6,-26.7],[-100,-26.7]]),
    (2.2,[[-62,-22],[-62,-57.1],[-65.4,-63.8],[-65.4,-67.2]]),
    (2.25,[[-121.9,-27],[-116,-27]]),
    (2.15,[[-137.8,-8.1],[-137.8,.8]]),
    (2.1,[[-127.6,-73.1],[-130,-76.7]]),
    (2.1,[[-89,-82.7],[-89,-80.1]]),
    (2.35,[[-50.3,-80.9],[-48,-75]]),
    (2.45,[[-223,19.9],[-219,24]]),
]
trails = [dict(id='G'+str(i),width=w,xy=xy,bounds=extent(xy)) for i,(w,xy) in enumerate(links)]
for l in trails:
    for rec in runtime:
        if rec['layer'] == 'building':
            assert closest(rec['xy'],l['xy']) >= l['width']/2 or l['id']=='G0', (l['id'],rec['id'])
        if rec['layer']=='road':
            for a,b in zip(l['xy'],l['xy'][1:]):
                for j in range(21):
                    p = [a[0]+j*(b[0]-a[0])/20,a[1]+j*(b[1]-a[1])/20]
                    assert min(distance(p,c,d) for c,d in zip(rec['xy'],rec['xy'][1:])) >= (l['width']+rec['width'])/2, (l['id'],rec['id'])
    assert min(math.dist(p,[66.7,3.7]) for p in l['xy']) >= 8+l['width']/2

# 재배포용 도형에는 상호·전화·개인 주소를 포함하지 않는다.
sources = dict(attribution='© OpenStreetMap contributors · ODbL',copyright='https://www.openstreetmap.org/copyright',
               timestamp=meta['osm3s']['timestamp_osm_base'], data='https://overpass-api.de/api/interpreter',
               sha256=hashlib.sha256((BASE/'overpass-source.json').read_bytes()).hexdigest(),
               center=[126.75402,37.70792],factors=[88179.68,-110990.96],units='m',radius=300)
write(BASE/'projected.json',dict(sources=sources,items=items,anchors=anchors),True)
write(OUT/'town.json',dict(sources=sources,features=runtime,pads=pads,trails=trails),True)

def summary(arr):
    return dict(count=len(arr),layers=dict(collections.Counter(i['layer'] for i in arr)),
                heights=dict(collections.Counter(i['source'] for i in arr if 'source' in i)),
                apartments=sum(i['kind']=='apartments' for i in arr),
                roads=dict(collections.Counter(i['kind'] for i in arr if i['layer']=='road')),
                paths=dict(collections.Counter(i['kind'] for i in arr if i['layer']=='path')))

audit = dict(sources=sources, original=len(items), types=dict(collections.Counter(i['kind'] for i in items)),
             original_buildings=len(footprints), max_point_error_m=max_error, runtime=summary(runtime),
             intersect300=summary([i for i in runtime if i['inside']]),
             pads=pads, trails=trails)
write(TEST/'map-audit.json',audit)
print(audit['intersect300'], 'max error', max_error, 'm')
from plan import draw
draw(TEST, items, runtime, pads, trails, anchors, sources)

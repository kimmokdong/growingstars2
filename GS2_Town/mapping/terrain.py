"""공개 표면고도 두 벌을 공원·구릉의 상대 높이로 압축한다. 원본 지형이나 시설을 새로 만들지 않는다."""
from pathlib import Path
import gzip, json, sys
import numpy as np
from PIL import Image

root = Path(__file__).resolve().parent.parent
out = root / 'evidence/map-pilot'
sys.path.insert(0, str(out/'deps'))
import shapely as geom

# 맵 원점과 축은 world.local과 같다. 30m급 관측치를 부드럽게 연결하기 위한 8m 계산 격자.
step = 8
z, x = np.mgrid[-1904:592:step, -1008:1200:step]
lat = 37.70792-z/110990.96
lon = 126.75402+x/88179.68
row, col = (38-lat)*3600, (lon-126)*3600
copyright = 'produced using Copernicus WorldDEM-30 © DLR e.V. 2010-2014 and © Airbus Defence and Space GmbH 2014-2018 provided under COPERNICUS by the European Union and ESA; all rights reserved.'
sources = ['https://copernicus-dem-30m.s3.amazonaws.com/Copernicus_DSM_COG_10_N37_00_E126_00_DEM/Copernicus_DSM_COG_10_N37_00_E126_00_DEM.tif','https://s3.amazonaws.com/elevation-tiles-prod/skadi/N37/N37E126.hgt.gz']
im = Image.open(out/'copernicus-37-126.tif')
assert im.size == (3600,3600) and tuple(im.tag_v2[33922][3:5]) == (126.,38.)
dsm = np.asarray(im)
reference = np.frombuffer(gzip.open(out/'N37E126.hgt.gz','rb').read(),dtype='>i2').reshape((3601,3601))

def sample(m):
    # 3×3 중앙값을 섞어 실측상 안테나, 수관과 건물의 고립된 높이 신호를 줄인다.
    i,j = row.astype(int),col.astype(int)
    def smoothed(i,j):
        return .35*m[i,j]+.65*np.median([m[i+a,j+b] for a in (-1,0,1) for b in (-1,0,1)], axis=0)
    a,b = row-i,col-j
    return (1-a)*((1-b)*smoothed(i,j)+b*smoothed(i,j+1))+a*((1-b)*smoothed(i+1,j)+b*smoothed(i+1,j+1))

def ease(t):
    a = np.clip(t,0,1)
    return a*a*(3-2*a)

a,b = sample(dsm),sample(reference)
assert np.isfinite(a+b).all() and (np.abs(a-b)<100).all()
# 같은 고도계가 아니므로 표고를 평균해 쓰지 않는다. 두 번째 자료는 국소 대비가 엇갈릴 때만 억제에 쓴다.
# 이름, 중심, 영향 반경, 각 자료의 접근부 기준, 상대 높이 압축률. 경계와 도로를 기준으로 정한 게임 수치.
regions = [
 ('새암공원 남쪽 시비길',-565,-65,124,197,25,26,.73),
 ('새암공원 북쪽 숲길',-578,-373,115,172,30,34,.73),
 ('한빛공원',-500,-580,148,132,29,32,.81),
 ('오름공원',-166,-602,175,122,26,30,.69),
 ('호수공원 서쪽 구릉',-402,-1125,222,182,23,24,.70),
 ('유비파크 북쪽',211,-1704,244,123,19,20,.75),
 ('유비파크 서쪽',117,-1444,149,172,15,24,.56),
 ('남쪽 숲 동편',330,386,167,184,23,24,.65),
 ('남쪽 구릉',-24,330,208,214,22,23,.68),
 ('남서쪽 녹지',-449,352,207,160,17,19,.58),
 ('이마트 북쪽 녹지',-802,-400,113,130,29,30,.61)
]
rise = np.zeros_like(a)
masks = []
for name,u,v,rx,rz,lo,ref,k in regions:
    r = np.hypot((x-u)/rx,(z-v)/rz)
    envelope = ease((1-r)/.62)
    contrast = np.maximum(0,a-lo)
    signal = np.minimum(contrast,np.maximum(0,b-ref)+5)
    rise = np.maximum(rise,envelope*signal*k)
    masks.append(r<1)

def read(path):
    return json.loads(path.read_text(encoding='utf-8'))
world = read(out/'world.json')
features = sum([read(root/'public/map'/n)['features'] for n in ['town.json','outer.json']],[]) + world['extras']
# 경사면의 삼각형 어느 부분도 건물, 운동장, 수면, 과선교에 들어가지 않도록 한 셀 대각선 이상 비운다.
blocks = []
roads = []
for f in features:
    kind,pts = f['layer'],f['xy']
    if kind in ('building','pitch','campus','lake','playground','parking') and len(pts)>2:
        if kind=='building' and f['id'] in world['omitted']:continue
        blocks.append(geom.Polygon(pts).buffer(0))
    if kind=='node' and f.get('kind')=='crossing':
        blocks.append(geom.Point(pts[0]).buffer(2.4))
    if kind in ('water','rail','road') and len(pts)>1 and not f.get('tunnel'):
        line = geom.LineString(pts).buffer(f.get('width',0)/2+2.4)
        if kind=='road' and not f.get('bridge'):roads.append(line)
        else:blocks.append(line)
for u,v,r in [(-553,-151,12),(-129,-639,12),(137,69,13),(561,-187,13),(0,0,81)]:
    blocks.append(geom.Point(u,v).buffer(r))
extent = geom.Polygon(world['boundary'])
def clearance(shapes):
    tree = geom.STRtree(shapes)
    q = geom.points(x,z)
    return geom.distance(q,tree.geometries[tree.nearest(q.ravel()).reshape(q.shape)])

limit = np.clip((clearance(blocks)-12)*.163,0,30)
# 간선도로 위에는 급한 둔덕을 만들지 않는다. 외곽 완충 구간에서 원래 평지와 연결한다.
limit = np.minimum(limit, np.maximum(0,clearance(roads)-10)*.148)
limit = np.minimum(limit,np.maximum(0,geom.distance(geom.points(x,z),extent.boundary)-4)*.14)
limit[~geom.contains_xy(extent,x,z)] = 0
rise = np.minimum(rise,limit)
def around(m):
    return [np.roll(m,(i,j),(0,1)) for i,j in [(0,1),(1,0),(0,-1),(-1,0)]]
for i in range(14):
    # 급경사는 8방향에서 제한한다. 경사 경계에서 골이 패이지 않도록 값을 부드럽게 잇는다.
    rise = np.minimum(rise,np.minimum.reduce(around(rise))+1.31)
    for du in (-1,1):
        for dv in (-1,1):rise=np.minimum(rise,np.roll(rise,(du,dv),(0,1))+1.85)
    if i>=10:rise=np.minimum(limit,(4*rise+sum(around(rise)))/8)
# 시비와 정자는 기단이 기울지 않게 작은 수평 단을 둔다.
for u,v,r in [(-586,-58,17),(-520,-540,16),(-61,-664,14)]:
    d=np.hypot(x-u,z-v)
    w=ease((r+16-d)/16)
    rise=np.minimum(limit,rise*(1-w)+w*rise[d<=r].min())
# 기단을 편 뒤에 생길 수 있는 턱도 같은 경사 제한으로 정리한다.
for _ in range(4):
    rise=np.minimum(rise,np.minimum.reduce(around(rise))+1.31)
for mask in masks:
    if rise[mask].max()<1:rise[mask]=0
rise=np.where(rise<.04,0,rise)
cm=np.rint(rise*100).astype(int)
# 바닥이 평평한 셀은 생략한다. 렌더러와 캐릭터가 같은 꼭짓점에서 보간한다.
result = {'step':step,'west':int(x.min()),'north':int(z.min()),'columns':x.shape[1],'rows':x.shape[0],
          'samples':[[int(i),int(cm.flat[i])] for i in np.flatnonzero(cm)],'credit':copyright,'sources':sources}
stats=[]
for region,mask in zip(regions,masks):
    peak=np.argmax(cm*mask)
    if not cm.flat[peak]:continue
    stats.append(dict(name=region[0],x=int(x.flat[peak]),z=int(z.flat[peak]),height=int(cm.flat[peak])/100,
                      surface=round(float(a.flat[peak]),1),reference=round(float(b.flat[peak]),1)))
assert not np.any(cm[limit==0])
(root/'src/town/relief.json').write_text(json.dumps(result,ensure_ascii=False,separators=(',',':'))+'\n',encoding='utf-8')
(out/'terrain-peaks.json').write_text(json.dumps(stats,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
for s in stats:print(*s.values())

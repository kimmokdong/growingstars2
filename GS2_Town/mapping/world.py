"""GS2_Town 전용. 저장한 OSM 응답을 미터 좌표로 바꾸고 300m 원형을 손대지 않은 채 확장한다."""
from pathlib import Path
import json
import math
import collections
import hashlib

BASE = Path(__file__).resolve().parent
ROOT = BASE.parent
OUT = ROOT / 'public/map'
TEST = ROOT / 'evidence/town'
for path in OUT, TEST:
    path.mkdir(parents=True,exist_ok=True)
R = 900
BUFFER = 45


def read(f):
    return json.loads(f.read_text(encoding='utf-8'))


def save(f,data,indent=None):
    f.write_text(json.dumps(data,ensure_ascii=False,indent=indent,separators=(',',':') if not indent else None)+'\n',encoding='utf-8')


def local(p):
    return ((p['lon']-126.75402)*88179.68,(37.70792-p['lat'])*110990.96)


def inside(xy,p=(0,0)):
    return sum(1 for a,b in zip(xy,xy[1:]+[xy[0]]) if (a[1]>p[1]) != (b[1]>p[1]) and
               p[0]<a[0]+(p[1]-a[1])*(b[0]-a[0])/(b[1]-a[1]))%2==1


def dist(a,b,p=(0,0)):
    x,z=b[0]-a[0],b[1]-a[1]
    t=max(0,min(1,((p[0]-a[0])*x+(p[1]-a[1])*z)/max(1e-25,x*x+z*z)))
    return math.hypot(a[0]+t*x-p[0],a[1]+t*z-p[1])


def nearest(xy,closed):
    if len(xy)==1:return math.hypot(*xy[0])
    if closed and inside(xy):return 0
    return min(dist(a,b) for a,b in zip(xy,xy[1:]+([xy[0]] if closed else [])))


def bounds(xy):
    return [fn(p[i] for p in xy) for fn in [min,max] for i in range(2)]


def rounded(xy):
    return [[round(x,3),round(z,3)] for x,z in xy]


def ring_join(chains):
    # 두 열린 way가 역방향으로 만나는 경우도 폐곡선으로 합친다.
    pending=chains[:]
    rings=[]
    while pending:
        chain=pending.pop()[:]
        while chain[0]!=chain[-1]:
            found=False
            for j,q in enumerate(pending):
                if q[0]==chain[-1] or q[-1]==chain[-1]:
                    chain+=((q if q[0]==chain[-1] else q[::-1])[1:])
                    pending.pop(j)
                    found=True
                    break
            if not found:raise ValueError('연결되지 않은 relation 구성원')
        rings.append(chain)
    return rings


def decode(e):
    if e['type']=='node':return [([local(e)],[],None)]
    if e['type']=='way':
        assert len(e['nodes'])==len(e['geometry']) and all(e['geometry'])
        return [([local(p) for p in e['geometry']],[],None)]
    if e['tags']['type']!='multipolygon':return []
    pieces=collections.defaultdict(list)
    for m in e['members']:
        if m['type']!='way':continue
        assert m.get('geometry') and all(m['geometry'])
        pieces[m['role']].append([local(p) for p in m['geometry']])
    outer=ring_join(pieces['outer'])
    inner=ring_join(pieces['inner'])
    refs={tuple(local(p) for p in m['geometry']):m['ref'] for m in e['members'] if m.get('geometry')}
    result=[(xy,[q for q in inner if inside(xy,q[0])],refs.get(tuple(xy))) for xy in outer]
    assert sum(len(slot[1]) for slot in result)==len(inner)
    return result


def classify(e,member,tags):
    t=e['tags']
    if 'building' in t:
        kind=t['building']
        service=t.get('amenity','')
        if service=='library':kind='library'
        if service=='place_of_worship':kind='church'
        levels=int(t.get('building:levels',0))
        h=float(t.get('height',0))
        source='height' if h else ('levels' if levels else 'estimate')
        if t.get('building:part')=='no' and member:
            part=tags.get(member,{})
            part_levels=int(part.get('building:levels',0))
            if levels and part_levels and part_levels!=levels:
                h=round(h*part_levels/levels,2) if h else h
                levels=part_levels
                source='part'
        if not h:
            levels=levels or {'school':4,'kindergarten':2,'commercial':3,'public':3,'hospital':4,
                              'apartments':15,'library':3,'church':4,'warehouse':1,'industrial':1}.get(kind,2)
            h=round(levels*({'apartments':2.85,'school':3.9,'library':4.1,'train_station':6,'warehouse':5.3}.get(kind,3.6)),2)
        levels=levels or round(h/2.85)
        return dict(layer='building',kind=kind,levels=levels,height=h,base=int(t.get('building:min_level',0)),source=source,
                    name=t.get('name','') if kind in ('library','school','train_station') else '',
                    number=t.get('name','') if kind=='apartments' else '')
    if t.get('waterway')=='stream':
        return dict(layer='water',kind='stream',name=t.get('name',''),width=14.2 if t.get('name')=='소리천' else 5.4)
    if t.get('railway')=='rail':
        return dict(layer='rail',kind='rail',name=t.get('name',''),width=3.12)
    if 'highway' in t:
        kind=t['highway']
        if e['type']=='node':
            if kind not in ('bus_stop','crossing','traffic_signals','turning_circle'):return
            return dict(layer='node',kind=kind,width=16 if kind=='turning_circle' else 0,
                        name=t.get('name','') if kind=='bus_stop' else '',crossing=t.get('crossing',''))
        oneway=t.get('oneway')=='yes'
        width={'footway':2.6,'cycleway':2.8,'steps':2.8,'path':1.95,'pedestrian':3.5,
               'tertiary':6.3 if oneway else 11,'service':4.5,'residential':4.5 if oneway else 6.3,
               'trunk':10.2,'trunk_link':5.2,'primary_link':4.8,'construction':6,
               'secondary':7.2 if oneway else 11.7,'primary':12.4 if oneway else 18.3,
               'unclassified':5.4,'tertiary_link':4.8,'secondary_link':5.1}.get(kind)
        if width is None:return
        width=float(t.get('width',0)) or width
        trail=kind in ('footway','cycleway','steps','path','pedestrian')
        crossing=t.get('crossing','') or ('designated' if t.get('footway')=='crossing' else '')
        if crossing:width=max(3.1,width)
        info=dict(layer='path' if trail else 'road',kind=kind,width=width,sidewalk=t.get('sidewalk')=='both',
                  name=t.get('name',t.get('bridge:name','')),lanes=t.get('lanes',''))
        if crossing:info.update(crossing=crossing)
        if t.get('bridge')=='yes':info.update(bridge=True)
        if t.get('tunnel')=='yes' or t.get('layer')=='-1':info.update(tunnel=True)
        if t.get('access') in ('private','no'):info.update(restricted=True)
        return info
    if t.get('leisure') in ('park','playground','pitch','track'):
        return dict(layer=t['leisure'] if t['leisure']!='track' else 'pitch',kind=t.get('sport',t.get('surface','')),
                    name=t.get('name','') if t['leisure']=='park' else '')
    if t.get('amenity')=='school':return dict(layer='campus',kind=t.get('name',''))
    if t.get('natural')=='wood' or t.get('landuse') in ('forest','grass'):
        return dict(layer='green',kind=t.get('natural',t.get('landuse')))
    if t.get('landuse'):
        return dict(layer='parcel',kind=t['landuse'],name=t.get('name','') if t['landuse']=='residential' else '')
    if t.get('amenity')=='parking' and t.get('parking') not in ('underground','multi-storey') and t.get('layer')!='-1' and e['type']!='node':
        return dict(layer='parking',kind=t.get('parking','surface'))
    if t.get('barrier') in ('wall','gate'):return dict(layer='wall',kind=t['barrier'],width=.3)


def summarize(items):
    return dict(count=len(items),types=dict(collections.Counter(i['layer'] for i in items)),
                buildingHeights=dict(collections.Counter(i['source'] for i in items if i['layer']=='building')),
                apartments=sum(1 for i in items if i['kind']=='apartments'),
                pathTypes=dict(collections.Counter(i['kind'] for i in items if i['layer']=='path')),
                crossingWalks=sum(1 for i in items if i['layer']=='path' and i.get('crossing')),
                overpasses=sum(1 for i in items if i['layer']=='path' and i.get('bridge')),
                parks=[i.get('name') for i in items if i['layer']=='park'])


def convert():
    raw=read(BASE/'overpass-900.json')
    meta=read(BASE/'overpass-900.meta.json')
    assert meta['status']==200 and raw['elements'] and not raw.get('remark')
    assert raw['osm3s']['timestamp_osm_base']==meta['osm3s']['timestamp_osm_base']
    lookup={(e['type'],e['id']):e for e in raw['elements']}
    saved=read(BASE/'overpass-source.json')['elements']
    assert all(lookup[e['type'],e['id']]==e for e in saved), '기존 원문과 달라진 도형은 먼저 비교할 것'
    core=read(OUT/'town.json')
    taken={f['id'] for f in core['features']}
    tags={e['id']:e['tags'] for e in raw['elements'] if e['type']=='way'}
    output=[]; projection=[]; skipped=[]; waters={}; footprints={}
    error=0
    for e in raw['elements']:
        outlines=decode(e)
        for xy,holes,member in outlines:
            closed=len(xy)>3 and xy[0]==xy[-1]
            if closed:xy=xy[:-1]
            d=nearest(xy,closed)
            f=classify(e,member,tags)
            projection.append(dict(id=e['id'],member=member,osm=e['type'],raw=xy,holes=holes,closed=closed,
                                   distance=d,layer=f['layer'] if f else None))
            if not f or e['id'] in taken or d>R+BUFFER:continue
            pts=rounded(xy)
            error=max(error,max(math.dist(x,y) for x,y in zip(xy,pts)))
            if f['layer']=='building':
                assert closed and len(xy)>=3
                key=frozenset(xy)
                if key in footprints:
                    skipped.append([e['id'],footprints[key],'building'])
                    continue
                footprints[key]=e['id']
            if f['layer']=='water':
                key=frozenset(xy)
                if key in waters:
                    skipped.append([e['id'],waters[key],'stream'])
                    continue
                waters[key]=e['id']
            if f['layer'] in ('green','parcel','parking','pitch','campus','playground','park') and not closed:continue
            f.update(id=e['id'],xy=pts,bounds=bounds(pts),closed=closed,inside=d<=R)
            if member:f.update(member=member)
            if holes:f['holes']=[rounded(h[:-1]) for h in holes]
            output.append(f)
    # 소리천은 폭 정보가 없는 단일 선이다. 추정 수면에 잠기는 동쪽 제방 길의 외곽만 이동한다.
    # 원문과 투영값은 별도 파일에 그대로 두고 게임 내 이동량을 모두 기록한다.
    corrected=[]
    stream=next(f['xy'] for f in output if f['id']==469324159)
    path=next(f for f in output if f['id']==1204323836)
    bank=[]
    for i,(x,z) in enumerate(path['xy']):
        if z< -700:bank.append([x,z]);continue
        a,b=next((a,b) for a,b in zip(stream,stream[1:]) if b[1]<=z<=a[1])
        edge=a[0]+(b[0]-a[0])*(z-a[1])/(b[1]-a[1])+10.43
        u=round(max(x,edge),3)
        if u>x:corrected.append(dict(id=path['id'],index=i,source=[x,z],game=[u,z],east=round(u-x,3)))
        bank.append([u,z])
    path.update(xy=bank,bounds=bounds(bank))
    sources=dict(attribution='© OpenStreetMap contributors · ODbL',copyright='https://www.openstreetmap.org/copyright',
                 license='https://opendatacommons.org/licenses/odbl/1-0/',timestamp=meta['osm3s']['timestamp_osm_base'],
                 data=meta['source'],sha256=hashlib.sha256((BASE/'overpass-900.json').read_bytes()).hexdigest(),
                 center=[126.75402,37.70792],factors=[88179.68,-110990.96],radius=R,units='m')
    base=core['features']
    coverage=base+[f for f in output if f['inside']]
    audit=dict(sources=sources,query='mapping/Unjeong_900m.overpassql',retained=len(taken),verifiedOld=len(saved),
               input=len(raw['elements']),inputTypes=dict(collections.Counter(e['type'] for e in raw['elements'])),
               sourceBuildings=sum(1 for e in raw['elements'] if 'building' in e['tags']),maxRounding=error,duplicates=skipped,corrected=corrected,
               radius300=summarize([f for f in base if f['inside']]),radius900=summarize(coverage),
               loaded=summarize(base+output),new=summarize(output))
    save(BASE/'projected900.json',dict(sources=sources,shapes=projection))
    save(OUT/'outer.json',dict(sources=sources,features=output))
    save(TEST/'outer-audit.json',audit,2)
    print(audit['radius900'], '\n새 도형',len(output),'겹침 제외',skipped)
    return base,output


if __name__=='__main__':
    convert()

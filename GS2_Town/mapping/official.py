"""교사용 지도에만 브이월드 외곽과 건축물대장 정보를 적용한다."""
import math
import re
from collections import defaultdict

from blocks import (BASE, EDITOR_VERSION, EDITOR_SHOP_KINDS, area, assemble, assign_shops, center, enrich,
                    in_area, inside, read, recommend, short)


USES = {
    '단독주택':'house', '제1종근린생활시설':'commercial', '제2종근린생활시설':'commercial',
    '근린생활시설':'commercial', '판매시설':'retail', '종교시설':'church', '공장':'industrial',
    '창고시설':'warehouse', '업무시설':'office', '자동차관련시설':'car', '위험물저장및처리시설':'car'
}


def overlap(a,b):
    """외접 사각형의 교집합에서 24×24칸의 중심을 표본으로 삼는다."""
    x,z,right,bottom = a['bounds']
    u,v,end,base = b['bounds']
    left,top = max(x,u),max(z,v)
    width,depth = min(right,end)-left,min(bottom,base)-top
    if width<=0 or depth<=0:
        return 0
    hits=0
    for i in range(24):
        px=left+(i+.5)*width/24
        for j in range(24):
            p=px,top+(j+.5)*depth/24
            if inside(a,p) and inside(b,p):
                hits+=1
    return min(a['area'],b['area'],width*depth*hits/576)


def match_buildings(old,rows):
    """채택한 도형과 짝, 짝 없이 겹침으로 대체된 기존 건물을 구한다."""
    pairs=[]
    overlaps=defaultdict(list)
    for b in old:
        for r in rows:
            common=overlap(b,r)
            if not common:
                continue
            overlaps[b['id']].append((r['id'],common))
            iou=common/(b['area']+r['area']-common)
            # 모양 차이가 커도 용도가 같고 브이월드 건물의 중심이 기존 도형 안이면 같은 건물로 본다.
            if iou>=.3 or r['registered'] and USES.get(r['use'])==b['kind'] and inside(b,center(r)):
                pairs.append((iou,b,r))
    accepted={r['id'] for r in rows if r['registered']}
    matched={}
    used=set()
    for iou,b,r in sorted(pairs,key=lambda pair:pair[0],reverse=True):
        if b['id'] in used or r['id'] in matched:
            continue
        if not r['registered'] and iou<.5:
            continue
        matched[r['id']]=b
        used.add(b['id'])
        accepted.add(r['id'])
    replaced={b['id'] for b in old if b['id'] not in used and
              sum(size for key,size in overlaps[b['id']] if key in accepted)>=.3*b['area']}
    return accepted,matched,replaced


def kind_for(row,old,levels):
    kind=old.get('kind','yes')
    use,name=row['use'],row['name']
    if kind in ('school','kindergarten','library','train_station') or not use:
        return kind
    if use=='공동주택':
        return 'apartments' if levels>=5 else 'residential'
    if use=='교육연구시설':
        for word,key in [('유치원','kindergarten'),('학교','school'),('도서관','library')]:
            if word in name:
                return key
        return 'education'
    if use=='노유자시설' and ('어린이집' in name or '유치원' in name):
        return 'kindergarten'
    return USES.get(use,'public')


def clean_name(name,number):
    name=name.strip()
    if number:
        name=re.sub(rf'\s+{number}동$','',name)
    simple=short(name)
    if not any(c.isalnum() for c in simple) or simple in (number,number+'동'):
        return ''
    if re.fullmatch(r'\d+동|(.{2,})\1+',simple):
        return ''
    return name


def building(row,old,source):
    levels,height=row['levels'],row['height']
    if 1<=levels<=130:
        floor_source='건축물대장'
    elif old.get('floorSource')=='지도':
        levels,floor_source=old['levels'],'지도'
    else:
        levels=max(1,min(130,round(height/3.6))) if 2<=height<=250 else old.get('levels',1)
        floor_source='추정'
    kind=kind_for(row,old,levels)
    if 2<=height<=250 and 2*levels<=height<=(15 if levels==1 else 10*levels):
        height_source='건축물대장'
    elif old.get('heightSource')=='지도':
        height,height_source=old['height'],'지도'
    else:
        height=round(levels*(2.85 if kind=='apartments' else 3.6),2)
        height_source='추정'
    dong=row['dong']
    # 공장·상가와 단층 부속 건물의 번호는 아파트 동처럼 보이므로 쓰지 않는다.
    number=''
    if kind=='apartments' or kind=='residential' and levels>1:
        number=dong.removesuffix('동') if re.fullmatch(r'\d+동?',dong) else old.get('number','')
    name=old.get('name','') if old.get('kind')=='apartments' else ''
    name=clean_name(name or row['name'] or old.get('name',''),number)
    note=' · '.join(filter(None,[source['title'],source['date'],row['lot'],row['use']]))
    b=dict(id=row['id'],osm=old.get('osm',0),osmType=old.get('osmType',''),kind=kind,number=number,
           xy=row['xy'],holes=[],bounds=row['bounds'],pos=center(row),area=round(row['area']),
           inside=True,name=name,mapName=row['name'],
           district=old.get('district',''),parcelAddress=old.get('parcelAddress',''),
           address=old.get('address') or row['lot'],lot=row['lot'],use=row['use'],registered=row['registered'],
           levels=levels,floorSource=floor_source,height=height,heightSource=height_source,
           year=row['approved'][:4],sourceNote=note,sourceKey='vworldURL',
           shops=[],status='todo',note='',front=-1)
    for key in ('alternateAddress','publicName'):
        if key in old:
            b[key]=old[key]
    if old:
        b['osmId']=old['id']
    return b


def area_base():
    projected=read(BASE/'area-map.json')
    boundary=read(BASE/'area.json')
    tags={(kind,int(ref)):t for kind,group in projected['tags'].items() for ref,t in group.items()}
    result=assemble(projected['features'],tags,boundary)
    result.update(area=boundary,date=projected['date'])
    return enrich(result)


def match_source(old):
    source=read(BASE/'buildings-vworld.json')
    rows=source['rows']
    for r in rows:
        xs,zs=zip(*r['xy'])
        r['bounds']=[min(xs),min(zs),max(xs),max(zs)]
        r['area']=abs(area(r['xy']))
    return source,match_buildings(old['buildings'],rows)


def official(old=None):
    if old is None:
        old=area_base()
    source,(accepted,matched,replaced)=match_source(old)
    rows=source['rows']
    buildings=[building(r,matched.get(r['id'],{}),source) for r in rows if r['id'] in accepted]
    omitted=replaced | {b['id'] for b in matched.values()}
    for b in old['buildings']:
        if b['id'] not in omitted:
            retained=dict(b,shops=[])
            retained.pop('candidates',None)
            # 공개 지도는 오피스텔도 apartments로 적는다. 동 번호와 단지가 모두 없으면 가게가 드는 업무시설로 본다.
            if b['kind']=='train_station' and not b['name']:
                retained.update(name='야당역')
            if b['kind']=='apartments' and not b['number'] and not b['district']:
                retained.update(kind='office',sourceNote='OpenStreetMap · 동 번호와 단지가 없어 오피스텔로 분류')
            buildings.append(retained)
    boundary=old['area']
    buildings=[b for b in buildings if in_area(b['pos'],boundary)]
    buildings.sort(key=lambda b:math.hypot(*b['pos']))
    parks=[]
    for layer,xy,_,_,_,*rest in old['paths']:
        if layer=='park':
            xs,zs=zip(*xy)
            parks.append(dict(xy=xy,bounds=[min(xs),min(zs),max(xs),max(zs)],holes=rest[0] if rest else []))
    landmarks=[]
    parcels=[p for p in old['paths'] if p[0]=='parcel' and p[4]=='residential' and p[3]]
    pending=assign_shops(buildings,read(BASE/'shops-area.json'),EDITOR_SHOP_KINDS,boundary,landmarks,parks,parcels)
    result=dict(old,schema=EDITOR_VERSION,buildings=buildings,pending=pending,landmarks=landmarks,
                kinds=dict(old['kinds'],education='교육시설',office='업무시설',car='자동차·주유 시설'),
                placeSources=dict(old['placeSources'],vworldURL=source['source']))
    return recommend(result)

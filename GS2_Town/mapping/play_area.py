"""점선 안의 3D 자료만 만든다. 교사 메모, 학급 상태, 좌표 원자료는 전송하지 않는다."""
import math
import re
from collections import Counter
from shapely import Polygon, Point, LineString, STRtree

# 어린이가 이름과 외관을 쉽게 연결할 수 있는 업종을 먼저 고른다.
KINDS = 'stationery book bakery snack market pharmacy academy fruit cafe glasses flowers dining laundry salon estate'.split()
SKIP = re.compile('업소명없음|상호없음|혼술|술바|술집|마약혼밥|태닝|저스트탠|룸살롱|와인바|칵테일|주점|호프|포차|맥주|주류|담배|유흥|성인|노래방|마사지|사우나|코코$|복권|버블티룸|이자카야|소주|와인|당구|모텔')
PRIORITY = re.compile('문구|떡볶이|아이스크림|김밥|수영장|동물병원|어린이|미술|태권도|음악|완구|도넛|약국|편의점|베이커리|서점')


def stores(b, aliases):
    found, used = [], set()
    for s in b.get('shops', []):
        if s.get('choice') == 'hide':
            continue
        raw = s['name'].strip()
        label = s.get('display') or aliases.get(raw) or raw
        kind = s.get('kind', 'other')
        manual = s.get('choice') == 'show'
        if SKIP.search(raw+' '+label+' '+s.get('detail', '')) or raw == '코코' or label == '코코 완구':
            continue
        if not manual and kind not in KINDS:
            continue
        label = re.sub(r'\s*(?:파주)?(?:운정|야당역?|한빛|동패)\d*점$', '', label).strip() or raw
        label = label.replace(';', ' · ')
        if not label or label in used:
            continue
        used.add(label)
        rank = (0 if manual else 1 if PRIORITY.search(raw+s.get('detail', '')) else 2 if s.get('suggested') else 3,
                KINDS.index(kind) if kind in KINDS else 99)
        found.append((rank, label, kind, str(s.get('floor', ''))))
    found.sort(key=lambda item:item[0])
    lower, upper = [], []
    for rank, label, kind, floor in found:
        if floor.startswith('-') or floor.startswith('B'):
            continue
        if floor.isdecimal() and int(floor)>1 or not floor and kind=='academy' and b.get('levels', 1)>1:
            upper.append(label)
        elif not any(k==kind for _,k in lower) or rank[0]==0:
            lower.append([label,kind])
    return lower[:4], upper[:3]


def build_area(data, rows, records, game, area, full):
    boundary = Polygon(data['area'])
    if not boundary.is_valid or not boundary.contains(Point(0, 0)) or max(map(abs,boundary.bounds)) >= 2040:
        raise ValueError('점선 경계의 좌표 범위가 올바르지 않습니다.')
    rec = {r['id']:r for r in records}
    old = {g['id']:g for g in game}
    used = {(f['layer'],f['id']) for f in full}
    extras, updates, omitted, pending = [], {}, [], []
    # 기존 도로·교문·선로·횡단보도와 같은 OSM 객체는 한 번만 그린다.
    for f in area['features']:
        layer = f['layer']
        if layer=='building' or (layer,f['id']) in used:
            continue
        if layer=='water' and f['id'] in (1156194759,1156194821):
            continue  # 같은 소리천 중심선
        if not boundary.intersects(Polygon.from_bounds(*f['bounds'])) and layer!='node':
            continue
        if layer=='node' and not boundary.contains(Point(f['xy'][0])):
            continue
        if layer in ('road','path','rail','water') and len(f['xy'])<2:
            continue
        extras.append(f)
    roads = [LineString(e['xy']) for e in full+extras if e['layer']=='road' and not e.get('tunnel')]
    rt = STRtree(roads)
    geometry = [Polygon(g['xy'],g.get('holes',[])) for g in game]
    gt = STRtree(geometry)
    # 대표 외벽은 최종 게임 꼭짓점에서 다시 찾는다. 도로·이웃 건물을 향하는 막힌 진열창을 피한다.
    def face(g, p):
        options=[]
        for i,a in enumerate(g['xy']):
            x,z=g['xy'][(i+1)%len(g['xy'])]
            dx,dz=x-a[0],z-a[1]
            w=math.hypot(dx,dz)
            if w<3.6:
                continue
            k=(1 if p.exterior.is_ccw else -1)/w
            nx,nz=dz*k,-dx*k
            mid=Point((x+a[0])/2+2*nx,(z+a[1])/2+2*nz)
            if p.contains(mid) or len(gt.query(mid,predicate='intersects')) or not boundary.covers(mid):
                continue
            d=roads[rt.nearest(mid)].distance(mid)
            options.append((min(w,27)*.32+8*(nx+nz)-min(d,18)*.15,i,w))
        return max(options) if options else None

    refs={}
    def decorate(b,g):
        ident=g['id']
        refs.setdefault(ident,b['id'])
        if ident in updates:
            return
        item={}
        if b.get('levels') and b.get('floorSource')!='추정':
            item['levels']=int(b['levels'])
        if b['kind']=='apartments' and b.get('number'):
            item.update(apartment=True,number=b['number'].rstrip('동'))
        if b['kind'] in ('commercial','retail','office','car') or b.get('shops') and b['kind']=='yes':
            item['commercial']=True
            lower,upper=stores(b,data['aliases'])
            front=face(g,Polygon(g['xy']))
            if front and (lower or upper):
                _,edge,w=front
                item.update(title=b.get('name','')[:16],edge=edge,shops=lower[:max(1,int(w/3.5))],
                            upstairs=upper[:max(1,int(w/5))])
        if item:
            updates[ident]=item

    added=[]
    for j,b in enumerate(rows):
        r=rec[b['id']]
        best=next(iter(r['candidates']),{})
        if r['state']=='제외':
            if b.get('osm') in old and best.get('id')==b['osm'] and best['iou']>.8 and not old[b['osm']].get('base'):
                omitted.append(b['osm'])
            continue
        if best and (r['link']=='직접 연결 가능' or (best['id']==b.get('osm') and best['iou']>=.45 and
                    (best['sameAddress'] or best['sameNumber'] or best['iou']>.96))) and not old[best['id']].get('base'):
            decorate(b,old[best['id']])
            continue
        # 모호한 구도형은 그대로 둔다. 미대응 신규 건물은 원본과의 겹침과 도로 침범을 따로 확인한다.
        p=Polygon(b['xy'],b.get('holes',[]))
        def hold(reason):
            pending.append([b['id'],b.get('name',''),b.get('address',''),reason])
        if any(p.intersection(geometry[k]).area>1 for k in gt.query(p)):
            hold('기존 건물과 중첩 · 원래 게임 윤곽 유지')
            continue
        if (not b.get('registered') and not b.get('osm') and r['state']!='확인됨') or p.area<20 or '부속·공사·지하 태그' in r['cause']:
            hold('용도 또는 존재 여부 보류')
            continue
        if any(p.intersection(q).area>1 for q in added) or len(rt.query(p.buffer(-.25),predicate='intersects')):
            hold('다른 윤곽 또는 도로 침범')
            continue
        levels=max(1,int(b.get('levels') or 1))
        g=dict(id=-100000-j,layer='building',kind=b['kind'],xy=b['xy'],bounds=list(p.bounds),closed=True,
               number=b.get('number','').rstrip('동'),base=0,levels=levels,height=b.get('height') or levels*3.3,
               name=b.get('name',''),source='pilot',width=0)
        if b.get('holes'):
            g['holes']=b['holes']
        extras.append(g)
        added.append(p)
        decorate(b,g)
    stats=dict(boundary=len(data['area']),layers=Counter(f['layer'] for f in extras),added=len(added),
               pending=len(pending),omitted=omitted,linked=len(updates),signs=sum(len(e.get('shops',[]))+len(e.get('upstairs',[])) for e in updates.values()))
    return dict(boundary=data['area'],extras=extras,updates=updates,omitted=omitted),dict(
        stats=stats,held=pending,refs=refs,
        sources=[{k:b[k] for k in ('id','xy','holes','name','number','address','kind') if k in b} for b in rows])

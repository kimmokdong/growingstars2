"""게임용 간판과 교사용 건물 지도의 기초 자료를 같은 좌표에서 만든다."""
import argparse
import hashlib
import json
import math
import re
import subprocess
from collections import Counter
from pathlib import Path
from extract_vworld import gap
import representatives

ROOT = Path(__file__).resolve().parents[1]
BASE = ROOT / 'mapping'
OUTPUT = ROOT.parent / '그로잉스타즈2_건물지도.html'
VERSION = 'gs2.unjeong.buildings.v1'
EDITOR_VERSION = 'gs2.unjeong.buildings.v2'
SHOP_KINDS = ('commercial','retail','yes','train_station')
EDITOR_SHOP_KINDS = SHOP_KINDS+('education','office','car')
PAJU = 'https://www.paju.go.kr/www/www_02/industry/industry_company/industry_company_09/industry_company_09_01.jsp'
KINDS = dict(apartments='아파트', commercial='상가', retail='판매시설', school='학교', kindergarten='유치원',
             library='도서관', church='종교시설', train_station='역', house='주택', residential='주거시설',
             warehouse='창고', industrial='산업시설', public='공공시설', park='공원·놀이터', yes='용도 미확인')
CATEGORIES = [
    ('market', '편의점·마트', '편의점|슈퍼마켓|종합 소매|convenience|supermarket'),
    ('cafe', '카페·아이스크림', '카페|아이스크림|cafe|ice_cream'),
    ('snack', '분식·간식', '분식|토스트|버거|피자|치킨|fast_food'),
    ('bakery', '베이커리', '빵|떡/한과|bakery'),
    ('stationery', '문구·완구', '문구|장난감|stationery|toys'),
    ('flowers', '꽃집', '꽃집|florist'),
    ('fruit', '과일·식료품', '과일|식료품|정육|greengrocer'),
    ('book', '서점·독서실', '서점|독서실|books'),
    ('glasses', '안경점', '안경렌즈|optician'),
    ('laundry', '세탁·수선', '세탁소|수선업|빨래방|laundry|dry_cleaning'),
    ('salon', '미용·뷰티', '미용실|관리실|네일숍|화장품|hairdresser|beauty'),
    ('pharmacy', '약국·의료', '약국|의원|동물병원|pharmacy|clinic|dentist|doctors'),
    ('academy', '학원·운동', '학원|교육기관|수영장|연습장|헬스장|sports_centre|fitness_centre|language_school'),
    ('estate', '부동산', '부동산|estate_agent'),
    ('dining', '음식점', '전문$|중국집|전골|음식점|탕/|일식|구이|냉면|족발|파스타|경양식|국수|마라탕|횟집|식당|한정식|뷔페|restaurant'),
    ('other', '기타', '.*')
]
LABELS = {key:name for key, name, _ in CATEGORIES}
SOURCE = {'public':'상가정보', 'osm':'공개 지도', 'paju':'상가정보·파주시', 'user':'직접 입력'}


def category(kind):
    if '독서실' in kind:
        return 'book'
    return next(k for k, _, pattern in CATEGORIES if re.search(pattern, kind))


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def compact(data):
    return json.dumps(data, ensure_ascii=False, separators=(',', ':')).replace('<',r'\u003c')


POINTS = read(BASE/'shop-picks.json')


def block_title(votes):
    """같은 좌표의 공공자료에서 건물 이름이 여러 번 일치할 때만 후보로 사용한다."""
    results = [(name,n) for name,n in votes.most_common()
        if re.fullmatch(r'[가-힣A-Za-z0-9&· ]{2,21}(프라자|플라자|타워|상가|센터|몰|스퀘어|빌딩|시네마|상가동|메디컬)',name)
        and not re.search('일부|좌측|우측|내부|동패동|야당동',name)]
    if not results:
        return ''
    name,n = results[0]
    return name if n>=3 and n*3>=sum(votes.values())*2 else ''


def save(path, s):
    if not path.exists() or path.read_text(encoding='utf-8') != s:
        path.write_text(s, encoding='utf-8', newline='\n')


def contains(p, xy):
    x,z = p
    hit = False
    for (a,b),(c,d) in zip(xy,[xy[-1]] + xy[:-1]):
        if (b > z) != (d > z) and x < a + (c-a)*(z-b)/(d-b):
            hit = not hit
    return hit


def in_area(p, boundary):
    return contains(p,boundary) or gap(p,boundary) <= 1e-7


def segment_inside(p,q,boundary):
    """오목한 경계에서는 양 끝이 안에 있어도 선분 중간이 밖으로 나갈 수 있다."""
    dx,dz=q[0]-p[0],q[1]-p[1]
    cuts=[0,1]
    for a,b in zip(boundary,boundary[1:]+boundary[:1]):
        u,v=b[0]-a[0],b[1]-a[1]
        det=dx*v-dz*u
        if not det:
            continue
        x,z=a[0]-p[0],a[1]-p[1]
        t,s=(x*v-z*u)/det,(x*dz-z*dx)/det
        if 0<t<1 and 0<=s<=1:
            cuts.append(t)
    cuts.sort()
    return all(in_area((p[0]+dx*(a+b)/2,p[1]+dz*(a+b)/2),boundary)
               for a,b in zip(cuts,cuts[1:]))


def within_area(xy,boundary,closed=False):
    return all(in_area(p,boundary) for p in xy) and all(
        segment_inside(p,q,boundary) for p,q in zip(xy,xy[1:]+(xy[:1] if closed else [])))


def area(xy):
    return sum(a[0]*b[1] - b[0]*a[1] for a,b in zip(xy, xy[1:]+xy[:1]))/2


def inside(row, p):
    a,b,c,d = row['bounds']
    return a <= p[0] <= c and b <= p[1] <= d and contains(p, row['xy']) and not any(
        contains(p,h) for h in row.get('holes',[]))


def center(f):
    a,b,c,d = f['bounds']
    return [round((a+c)/2,2),round((b+d)/2,2)]


def short(s):
    return re.sub(r'[\s\-\(\)·.]','',s.lower().replace('지에스','gs').replace('씨유','cu'))


def edges(b):
    xy=b['xy']
    sign=-1 if area(xy)>0 else 1
    for i,(p,q) in enumerate(zip(xy,xy[1:]+xy[:1])):
        x,z=q[0]-p[0],q[1]-p[1]
        width=math.hypot(x,z)
        if width < 3.42:
            continue
        yield i,width,-sign*z/width,sign*x/width


def assemble(features=None,tags=None,boundary=None):
    town = read(ROOT/'public/map/town.json')
    date=''
    if features is None:
        outer = read(ROOT/'public/map/outer.json')
        date=outer['sources']['timestamp'][:10]
        features=town['features']+outer['features']
        tags = {(e['type'], e['id']):e.get('tags',{}) for suffix in ['900','source']
                for e in read(BASE/f'overpass-{suffix}.json')['elements'] if e.get('tags')}
    def osm_type(f):
        return f.get('osmType','relation' if 'member' in f else 'way')
    def get(f):
        return tags.get((osm_type(f),f['id']),{})
    def name(f):
        t=get(f)
        return t.get('name:ko') or t.get('name') or f.get('name','')
    districts = [f for f in features if f['layer'] in ('parcel','campus')]
    public = read(BASE/('shops-area.json' if boundary else 'shops-sbiz.json'))
    buildings=[]
    for f in features:
        if f['layer']!='building':
            continue
        xy=f['xy']
        ref=f['id']
        k=f['kind']
        num=f['number'].strip()
        if not re.fullmatch(r'\d+(동)?',num):
            num=''
        num=num.removesuffix('동')
        t=get(f)
        group=next((part for part in districts if inside(part,center(f)) and
                    (part['layer']=='campus' or part['kind']=='residential')), None)
        district=name(group) if group else ''
        title=name(f)
        if num and (not title or title.removesuffix('동')==num):
            title=district
        if not title and (k=='school' or k=='kindergarten') and group and group['layer']=='campus':
            title=district
        if k=='commercial' and (not title or title=='상가') and district:
            title=district.split(' ')[0]+' 상가'
        street=' '.join(t.get(n,'') for n in ['addr:street','addr:housenumber']).strip()
        parcelAddress=''
        if group and group['kind']!='construction' and k in ('school','apartments'):
            parcelAddress=' '.join(get(group).get(n,'') for n in ['addr:street','addr:housenumber']).strip()
        kind=osm_type(f)
        uid=f'{kind[0]}{ref}'
        if 'member' in f:
            uid+=f"-w{f['member']}"
        elif 'part' in f:
            uid+=f"-p{f['part']}"
        buildings.append(dict(id=uid,osm=ref,osmType=kind,kind=k,number=num,xy=xy,holes=f.get('holes',[]),
            bounds=f['bounds'],pos=center(f),parcelAddress=parcelAddress,inside=f.get('inside',True),name=title,district=district,address=street,shops=[],
            mapName=name(f),floorSource='지도' if t.get('building:levels') else '추정',
            heightSource='지도' if t.get('height') else '추정',levels=f['levels'],height=f['height'],
            area=round(abs(area(xy))-sum(abs(area(h)) for h in f.get('holes',[]))),
            year=t.get('start_date',''),note='',front=-1,status='todo'))
    assert len({b['id'] for b in buildings})==len(buildings)
    buildings.sort(key=lambda b:math.hypot(*b['pos']))
    pending=[] if boundary is not None else assign_shops(buildings,public,SHOP_KINDS)
    paths=[]
    for f in features:
        if f['layer'] in ('building','node','wall'):
            continue
        path=[f['layer'],f['xy'],f.get('width',0),name(f),f['kind']]
        if boundary is not None and f.get('holes'):
            path.append(f['holes'])
        paths.append(path)
    for f in town['trails']+read(ROOT/'public/map/links.json')['trails']:
        if boundary is not None and not within_area(f['xy'],boundary):
            continue
        paths.append(['path',f['xy'],f.get('width',1.6),'','trail'])
    return dict(schema=VERSION,date=date,
        shopsDate=public['date'],
        source=public['source'],paju=PAJU,kinds=KINDS,categories=LABELS,sources=SOURCE,
        buildings=buildings,paths=paths,pending=pending)


def connect_complex_shops(buildings, pending, parcels):
    """건물 밖이나 아파트 동에 찍힌 좌표만 같은 단지의 상가 외곽까지 거리로 연결한다."""
    linked=Counter()
    for _,xy,_,_,_,*rest in parcels:
        holes=rest[0] if rest else []
        def within(p):
            return in_area(p,xy) and not any(in_area(p,h) for h in holes)
        stores=[b for b in buildings if b['kind'] in ('commercial','retail') and within(b['pos'])]
        if not stores:
            continue
        for pos,q in list(pending.items()):
            if not within(pos) or any(inside(b,pos) for b in buildings if b['kind']!='apartments'):
                continue
            store=min(stores,key=lambda b:(gap(pos,b['xy']),b['id']))
            existing={short(s['name']) for s in store['shops']}
            for shop in q['shops']:
                if short(shop['name']) not in existing:
                    store['shops'].append(shop)
                    linked[store['id']]+=1
            if not store['address']:
                store['address']=q['address']
            del pending[pos]
    for b in buildings:
        count=linked[b['id']]
        if count:
            note=f'단지 안에 찍힌 가게 {count}곳을 단지 상가에 자동 연결했습니다.'
            b['sourceNote']=' · '.join(filter(None,[b.get('sourceNote'),note]))
            b.setdefault('sourceKey','shopsURL')


def assign_shops(buildings,public,shop_kinds,boundary=None,landmarks=None,parks=(),parcels=()):
    """지도마다 외곽과 허용 용도에 맞춰 상가정보와 OSM 점포를 다시 배정한다."""
    osm=read(BASE/('places-area.osm.json' if boundary is not None else 'shops.osm.json'))
    pending={}
    addresses={}
    block_votes={}
    names={}
    for a,z,label,branch,kind,addr,block,dong,floor in public['rows']:
        if boundary is not None and not in_area((a,z),boundary):
            continue
        if block:
            block_votes.setdefault((a,z),Counter())[block.strip()] += 1
        if not label or ('기타' in kind and not re.search('음식|교육|소매',kind)):
            continue
        if category(kind)=='other' and not re.search('소매|영화|수리|수선|사진|주유|세차|정비|중개|반려|목욕',kind):
            continue
        if branch and branch not in label:
            label+=' '+branch
        f = '1' if label=='지에스25운정8단지점' else floor
        item = dict(name=label,kind=category(kind),floor=f,detail=kind,
                    source='paju' if label=='지에스25운정8단지점' else 'public')
        if item['source']=='paju':
            item['name']='GS25 운정8단지점'
        p=a,z
        hits = [b for b in buildings if inside(b,p)]
        if boundary is not None and len(hits)>1:
            # 저층 상가 위에 타워가 겹쳐 그려진 곳은 상가 도형에 연결한다.
            hits = [b for b in hits if b['kind'] in ('commercial','retail')] or hits
        # 정확히 들어맞는 좌표만 건물의 이름과 주소를 판단할 때 쓴다.
        match = hits[0] if len(hits)==1 and hits[0]['kind'] in shop_kinds else None
        if match:
            dest=match['shops']
            if block:
                names.setdefault(match['id'],Counter())[block.strip()] += 1
            if addr:
                addresses.setdefault(match['id'],Counter())[addr]+=1
        else:
            dest=pending.setdefault((a,z),dict(id='q'+str(len(pending)+1),pos=[a,z],address=addr,shops=[]))['shops']
        if all(short(u['name'])!=short(item['name']) for u in dest):
            dest.append(item)
    for pos,q in pending.items():
        title=block_title(block_votes.get(pos,Counter()))
        if title:
            q['block']=title
    for b in buildings:
        if b['id'] in addresses:
            score=addresses[b['id']]
            if len(score)==1:
                b['address']=score.most_common(1)[0][0]
            else:
                b['candidates']=list(score)
        if not b['name'] and b['address'] and b['id'] in names:
            label=block_title(names[b['id']])
            if label:
                b['name']=label
                if 'registered' not in b:
                    b['sourceNote']='소상공인시장진흥공단 상가정보 · 동일 건물의 반복 표기에서 추린 이름 후보'
                    b['sourceKey']='shopsURL'
    if parcels:
        connect_complex_shops(buildings,pending,parcels)
    for row in osm['elements']:
        tags1=row['tags']
        label=(tags1.get('name:ko') or tags1.get('name','')).removeprefix('name=')
        typ=tags1.get('shop') or tags1.get('amenity') or tags1.get('leisure','')
        point=row.get('center',row) if boundary is not None else row
        p=[round((point['lon']-126.75402)*88179.68,2),round((37.70792-point['lat'])*110990.96,2)]
        if not label or (not in_area(p,boundary) if boundary is not None else math.hypot(*p)>900):
            continue
        hits=[b for b in buildings if inside(b,p)]
        if boundary is not None:
            typ=typ or tags1.get('tourism') or tags1.get('office') or tags1.get('building','')
            if place_label(label,typ,p,hits,parks,landmarks):
                continue
        if len(hits)!=1:
            continue
        b=hits[0]
        if typ in ['school','kindergarten','place_of_worship','library','community_centre','sports_centre']:
            if not b['name'] and b['kind']!='apartments':
                b['name']=label
            continue
        if not typ or b['kind'] not in shop_kinds:
            continue
        if any(short(label) in short(u['name']) or short(u['name']) in short(label) for u in b['shops']):
            continue
        b['shops'].append(dict(name=label,kind=category(typ),floor='',detail=LABELS[category(typ)],source='osm'))
    priority=representatives.KIND_ORDER
    for b in buildings:
        b['shops'].sort(key=lambda s:(s['floor'] not in ('1',''),s['floor']!='1',priority.index(s['kind']),s['name']))
    return list(pending.values())


def place_label(label,kind,p,hits,parks,landmarks):
    """공공시설은 빈 건물 이름에, 공원 시설과 건물 밖의 장소는 지도에 표시한다."""
    facility=kind in {'school','kindergarten','place_of_worship','library','community_centre','sports_centre',
                      'townhall','government','museum','fire_station','police','post_office','theatre','cinema',
                      'arts_centre','public','waste_transfer_station','hospital','civic','community_center'}
    park=kind in ('park','fountain','pitch','playground') or any(inside(f,p) for f in parks)
    b=hits[0] if len(hits)==1 else None
    if b and kind=='supermarket' and label=='이마트':
        b['name']=label
    if facility and b and not b['name'] and b['kind']!='apartments':
        b['name']=label
    if park or not b:
        landmarks.append(dict(name=label,pos=p,kind=kind))
        return True
    return facility


def display_title(b):
    return b['name'] or b['address'].split('구 ')[-1] or '동네 상가'


def sign(s):
    if s.get('source')=='user' or s.get('choice')=='show':
        return s['name'].strip()
    if s['name'] in POINTS['aliases']:
        return POINTS['aliases'][s['name']]
    raw = re.sub(r'\s*공인중개사.*$','부동산',s['name']).replace('지에스25','GS25')
    if raw.startswith('GS25'):
        return 'GS25'
    raw=re.sub(r'\s\S*점$','',raw)
    if len(raw)>9:
        raw=re.sub(r'(파주)?(운정|야당|일산|한빛)\S*점?$','',raw)
    if not raw or len(raw)>11:
        raw=LABELS[s['kind']].split('·')[0] if s['kind']!='other' else s['name'].split(' ')[0][:10]
    return raw


def highlight(s):
    """학교 앞에서 익숙한 업종이 우선이다. 편집 지도에서 직접 선택하면 그 값을 쓴다."""
    if s.get('choice') in ('show','hide'):
        return s['choice']=='show'
    typ=s['kind']
    if typ in ['market','snack','bakery','book','stationery','flowers','laundry','glasses']:
        return True
    if typ=='pharmacy':
        return '약국' in s['name']
    if typ=='academy':
        return bool(re.search('태권도|미술|음악|피아노|축구|영어|수학|발레|댄스|체육|합기도|스포츠|싸커|코딩|도서',s['name']))
    if typ=='cafe':
        return bool(re.search('카페|빙수|아이스|젤라|요거트|배스킨|공차|설빙|와플|쥬씨|딸기|주스|디저트|탕후루|쥬스|토스트',s['name']+s.get('detail','').replace('카페','')))
    if typ=='dining':
        return bool(re.search('김밥|우동|짜장|짬뽕|떡볶|버거|만두|돈까스|돈가스|샌드위치|분식|칼국수',s['name']))
    if typ in ['salon','fruit','other']:
        return bool(re.search('자전거|완구|장난감|과일|다이소|서점|문구|인형|오락실|볼링|수영|미용실',s['name']))
    return False


def initial(b):
    """긴 상가는 대표 업종 두세 곳만 남기며, 선택한 상점은 순서를 유지한다."""
    picks=POINTS['picks'].get(str(b['osm']))
    if picks is not None:
        # 공개 후보에 실제로 남은 점포만 사용한다. 다른 건물 또는 새 입점자로 자동 치환하지 않는다.
        return [s for s in b['shops'] if s['name'] in picks]
    selected=[]
    extra=[]
    seen=set()
    for s in b['shops']:
        if not s['name'].strip() or not highlight(s):
            continue
        if re.search('주점|포차|맥주|술집|담배|포커|소주|야시장|가라오케|술한잔',s['name']):
            continue
        typ=s['kind']
        token='태권도' if '태권도' in s['name'] else typ
        if s.get('choice')=='show':
            selected.append(s)
        elif token not in seen:
            extra.append(s)
        seen.add(token)
    if b['osm']==642080908:
        extra=[s for s in extra if s['kind'] in ('market','snack') or re.search('태권도|음악',s['name'])]
    limit=4 if b['osm']==642080908 else (2 if math.hypot(*b['pos'])>330 else 3)
    pick=selected+extra[:max(0,limit-len(selected))]
    return [s for s in b['shops'] if s in pick]


def enrich(result):
    """동 번호를 주소의 건물번호로 오인하지 않고, 단지 주소는 같은 구역 내 아파트에만 적용한다."""
    facts=read(BASE/'places-public.json')
    cross=json.loads(subprocess.run(['node','--input-type=module','-e',
        "import {gameCrossings} from './src/town/crossings.ts'; console.log(JSON.stringify(gameCrossings))"],
        cwd=ROOT,capture_output=True,encoding='utf-8',check=True).stdout)
    result['crossings']=[[q['a'],q['b'],q['width'],q['span']] for q in cross
                         if 'area' not in result or within_area([q['a'],q['b']],result['area'])]
    result['placeSources']={k:facts[k] for k in ('housingURL','schoolURL')}
    result['placeSources']['shopsURL']=result['source']
    for b in result['buildings']:
        region=re.match(r'한[빛울]마을\d+단지',b['district'])
        district=facts['housing'].get(region[0]) if region else None
        school=facts['schools'].get(b['name'])
        if b['kind']=='apartments' and district:
            b['publicName']=district['name']
            if b['name']==b['district'] or (not b['name'] and b['number']):
                b['name']=district['name']
            # 원자료에 물음표가 붙은 주소는 확정값에 넣지 않는다.
            if '?' not in district['address']:
                b['address']=district['address']
            else:
                b['candidates']=[district['address']]
            b['sourceNote']=f"파주시 공동주택현황 · {district['date']} · 단지 전체 {district['blocks']}개 동, {district['range']}층"
            b['sourceKey']='housingURL'
        elif b['kind']=='school' and school:
            b['address']=school['address']
            b['sourceNote']='전국초중등학교위치표준데이터 · '+school['date']+' · 학교 대표 주소'
            b['sourceKey']='schoolURL'
        elif b['kind']=='apartments' and b.get('parcelAddress') and not b['address']:
            b['address']=b['parcelAddress']
            b['sourceNote']='OpenStreetMap · 단지 공통 도로명 주소'
        if b.get('parcelAddress') and b['address'] and b['parcelAddress'] not in b['address'] and b['kind']=='apartments':
            b['alternateAddress']=b['parcelAddress']
    return recommend(result)


def recommend(result):
    """미배정 점포의 식별자는 공유하고, 추천 순서와 간판은 지도별로 정한다."""
    for cluster in result['pending']:
        for shop in cluster['shops']:
            identity=compact([cluster['address'],cluster['pos'],shop['name']])
            shop['ref']='s'+hashlib.sha256(identity.encode()).hexdigest()[:18]
    result['aliases']={}
    preview=result.get('schema')==EDITOR_VERSION
    for b in result['buildings']:
        if preview:
            picks=POINTS['picks'].get(str(b['osm']),[])
            selected=representatives.select(b['shops'],picks,sign,LABELS)
            b['shops']=selected+[s for s in b['shops'] if s not in selected]
        else:
            selected=initial(b)
        for item in b['shops']:
            item['suggested']=item in selected
            if item['suggested']:
                label=preview_sign(item) if preview else sign(item)
                if label!=item['name']:
                    result['aliases'][item['name']]=label
    return result


def chosen(b, schema=VERSION):
    """교사용 지도에서는 직접 지정한 점포부터 네 자리까지 채운다."""
    if schema==EDITOR_VERSION:
        manual=[s for s in b['shops'] if s.get('choice')=='show']
        auto=[s for s in b['shops'] if s.get('suggested') is True and s.get('choice') not in ('show','hide')]
        return (manual+auto)[:4]
    return [s for s in b['shops'] if s['name'].strip() and
            (s.get('choice')=='show' or (s.get('suggested') is True and s.get('choice')!='hide'))]


def preview_sign(s):
    if s.get('display','').strip():
        return s['display'].strip()
    if s.get('choice')=='show' or s.get('source')=='user':
        return sign(s)
    return representatives.sign_name(s,sign,LABELS)


def layouts(data):
    out={}
    preview=data.get('schema')==EDITOR_VERSION
    shop_kinds=EDITOR_SHOP_KINDS if preview else SHOP_KINDS
    for b in data['buildings']:
        if b.get('visible')=='none':  # 교사가 실제로 없다고 표시한 건물
            continue
        shows=[s for s in chosen(b,data.get('schema')) if s['name'].strip()]
        if (not preview and not b.get('osm')) or b['kind'] not in shop_kinds:
            if shows:
                b['waiting']=[s['name'] for s in shows]
            continue
        walls=sorted(edges(b),key=lambda t:t[1]*(1+.31*(t[2]+t[3])),reverse=True)
        if not walls:
            continue
        title=display_title(b)
        if title=='e-mart':
            title='이마트'
        pref=b['front']
        # 주차장·옆 건물·월드 끝에 막힌 면은 실제 걸어서 닿는 쪽으로 정했다. 편집자의 지정이 우선이다.
        if pref<0 and not preview:
            pref=POINTS.get('fronts',{}).get(str(b['osm']),-1)
        if pref>=0:
            walls.sort(key=lambda e:e[0]!=pref)
        if not shows and b['kind'] not in ('commercial','retail'):
            continue
        faces=[]
        corner=b['osm']==642080908 and pref<0
        if not preview and corner:
            # 기본 입면 두 곳은 등굣길 쪽에서 단지 쪽 순서다. 직접 바꾸면 목록 순서를 따른다.
            walls.sort(key=lambda e:[0,2,1,3].index(e[0]))
        if b.get('edited'):
            # 1층 전체 수용량을 넘으면 직접 지정한 가게를 우선 확보한 뒤 사용자 순서로 돌린다.
            capacity=sum(max(1,min(8,round(w/5.25),int(w/3.65))) for _,w,_,_ in walls)
            if corner and walls:
                capacity-=max(0,round(walls[0][1]/5.25)-max(2,(len(shows)+1)//2))
            ids=sorted(range(len(shows)),key=lambda i:shows[i].get('choice')!='show')[:capacity]
            b['waiting']=[s['name'] for i,s in enumerate(shows) if i not in ids]
            shows=[shows[i] for i in sorted(ids)]
        for n,(i,width,nx,nz) in enumerate(walls):
            if not shows:
                break
            if n and not b.get('edited') and (n>=2 or width<6.5 or nx*walls[0][2]+nz*walls[0][3]>.76):
                continue
            limit=max(1,min(8,round(width/5.25),int(width/3.65)))
            if corner and n==0:
                limit=min(limit,max(2,(len(shows)+1)//2))
            cells=[[(preview_sign(s) if preview else sign(s)),s['kind']] for s in shows[:limit]]
            del shows[:limit]
            faces.append(dict(edge=i,stores=cells,upper=[]))
        if shows:
            b.setdefault('waiting',[]).extend(s['name'] for s in shows)
        if faces or (b['name'] and b['kind'] in ('commercial','retail')):
            out[b['id'] if preview else b['osm']]=dict(title=title,faces=faces)
    return out


EDIT_FIELDS={'name','number','kind','address','height','levels','front','note','status','shops','facade','roof','visible','checked'}
def apply_edits(data,diff):
    if diff.get('schema')!=data['schema']:
        raise ValueError('그로잉스타즈2 건물 편집 파일이 아닙니다.')
    table = {b['id']:b for b in data['buildings']}
    for key, patch in diff['edits'].items():
        if 'xy' in patch and data['schema']==EDITOR_VERSION:
            xy=patch['xy']
            if not (isinstance(xy,list) and 3<=len(xy)<=64 and all(isinstance(p,list) and len(p)==2 and
                    all(type(n) in (int,float) and math.isfinite(n) for n in p) for p in xy)
                    and within_area(xy,data['area'],closed=True) and abs(area(xy))>=1):
                raise ValueError('지도 영역(테두리) 안에 건물 도형을 그려 주세요.')
            if key in table:
                b=table[key]
                if b.get('holes'):
                    raise ValueError('중정이 있는 건물은 원래 윤곽을 유지하세요.')
                xs,ys=zip(*xy)
                b.update(xy=xy,bounds=[min(xs),min(ys),max(xs),max(ys)],area=round(abs(area(xy))),front=-1)
                b['pos']=center(b)
        if key not in table:
            if not re.fullmatch(r'u[\w-]{4,60}',key) or not isinstance(patch.get('xy'),list):
                raise ValueError('도형을 찾을 수 없습니다. '+key)
            xy=patch['xy']
            if data['schema']!=EDITOR_VERSION and not (3<=len(xy)<=64 and all(len(p)==2 and math.hypot(*p)<=1050 for p in xy) and abs(area(xy))>=1):
                raise ValueError('추가한 도형을 확인하세요.')
            xs,ys=zip(*xy)
            a=dict(id=key,xy=xy,bounds=[min(xs),min(ys),max(xs),max(ys)],holes=[],name='',osm=0,
                kind='yes',number='',levels=1,height=3.6,area=round(abs(area(xy))),address='',shops=[],
                note='',status='todo',front=-1,year='',district='',mapName='',floorSource='직접 입력',heightSource='직접 입력')
            a['pos']=center(a)
            table[key]=a
            data['buildings'].append(a)
        b=table[key]
        for k,v in patch.items():
            if k not in EDIT_FIELDS:
                continue
            if k=='kind' and v not in data['kinds']:
                raise ValueError('용도 오류')
            if k=='shops':
                if not isinstance(v,list) or any(u['kind'] not in LABELS or
                   not all(isinstance(u.get(j,''),str) for j in ('name','floor','detail','source','display')) for u in v):
                    raise ValueError('상가 목록 오류')
            elif k in ['height','levels','front']:
                if v=='' and k!='front':
                    continue
                if not isinstance(v,(int,float)) or not math.isfinite(v) or not (
                    (k=='height' and 1<=v<=450) or (k=='levels' and int(v)==v and 1<=v<=130) or
                    (k=='front' and int(v)==v and -1<=v<len(b['xy']))):
                    raise ValueError('잘못된 층수, 높이, 출입구 값')
            elif not isinstance(v,str) or len(v)>3000:
                raise ValueError('내용 확인 필요')
            b[k]=v
        b['edited']=True
        if 'levels' in patch and patch['levels']!='':
            b['floorSource']='직접 입력'
        if 'height' in patch and patch['height']!='':
            b['heightSource']='직접 입력'
    return data


def main(args=None):
    from official import official
    parser=argparse.ArgumentParser()
    parser.add_argument('--edits',type=Path,help='편집 지도에서 내려받은 수정본 JSON')
    parser.add_argument('--preview',action='store_true',help='실제 지도나 게임 파일을 바꾸지 않고 반영 미리보기 생성')
    parser.add_argument('--apply',action='store_true',help='검토가 끝난 외관 자료를 게임에 반영')
    opts=parser.parse_args(args)
    if opts.edits:
        if not (opts.preview or opts.apply):
            parser.error('--edits와 함께 --preview 또는 --apply를 선택하세요')
        diff=read(opts.edits)
        if diff.get('schema')==EDITOR_VERSION and opts.apply:
            parser.error('게임의 3D 도형이 아직 옛 지도 기준이라 바로 적용할 수 없습니다')
    base=official() if opts.edits and diff.get('schema')==EDITOR_VERSION else enrich(assemble())
    if opts.edits:
        base=apply_edits(base,diff)
    retail=layouts(base)
    stats=[len(base['buildings']),sum(bool(b['shops']) for b in base['buildings']),
            sum(len(b['shops']) for b in base['buildings']),len(base['pending']),
            sum(len(q['shops']) for q in base['pending']),len(retail),
            sum(len(face['stores']) for v in retail.values() for face in v['faces']),
            sum(len(face['upper']) for v in retail.values() for face in v['faces'])]
    print('건물 / 점포 후보 건물 / 상호 / 위치 확인 지점 / 미배정 상호 / 외관 건물 / 점포 칸 / 윗간판',*stats)
    if opts.preview or opts.edits:
        path=ROOT/'evidence/renewal/facades-preview.json'
        path.parent.mkdir(exist_ok=True,parents=True)
        save(path,compact(dict(schema=base['schema'],buildings=[b for b in base['buildings'] if b.get('edited')],retail=retail))+'\n')
        print('도형·출입구·층·외관 등 검토 자료',path)
        if opts.preview:
            return
    if not opts.edits:
        from environment_editor import template
        html=template()
        assert html.count('__DATA__')==1
        ready=html.replace('__DATA__',compact(official()))
        save(OUTPUT,ready)
        save(ROOT/'public/building-map.html',ready)
        print(OUTPUT)
        return
    complexes={b['osm']:re.sub(r'^(한[빛울]마을)\s*(\d+단지).*',r'\1 \2',b['district'])
              for b in base['buildings'] if b['kind']=='apartments' and b['district'] and b['osm']}
    save(ROOT/'src/town/complex.json',compact(complexes)+'\n')
    save(ROOT/'src/town/retail.json',compact(retail)+'\n')


if __name__=='__main__':
    main()

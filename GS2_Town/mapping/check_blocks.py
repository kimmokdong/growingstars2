"""단독 편집 지도의 입력과 3D 간판 배치를 검사한다. 지도·월드 원본과 검수자의 수정본은 쓰지 않는다."""
from collections import Counter
from contextlib import redirect_stderr
from copy import deepcopy
from io import StringIO
import json
import math
import re
from unittest.mock import patch
import blocks
import representatives
from blocks import (ROOT, BASE, OUTPUT, VERSION, EDITOR_VERSION, POINTS, apply_edits, assemble, chosen, compact,
                    center, edges, enrich, in_area, layouts, read, within_area)
from official import area_base, match_source, official, overlap


def labels(groups, key):
    return [cell[0] for face in groups.get(key, {}).get('faces', []) for cell in face['stores']]


def check_recommendations(data):
    for b in data['buildings']:
        shops=b['shops']
        selected=[s for s in shops if s['suggested']]
        assert len(selected)<=4 and selected==shops[:len(selected)], b['id']
        assert selected==chosen(b,EDITOR_VERSION)
        assert not any(representatives.excluded(s) for s in selected), b['id']
        signs=[blocks.preview_sign(s).replace(' ','').casefold() for s in selected]
        assert len(set(signs))==len(signs), (b['id'],signs)
        if len(shops)==1:
            assert bool(selected)!=representatives.excluded(shops[0])
        if any(not representatives.excluded(s) and representatives.tier(s)<=2 for s in shops):
            assert selected, b['id']
    preview=layouts(deepcopy(data))
    assert all(len(labels(preview,k))<=4 for k in preview)
    assert compact(data)==compact(official()), '교사용 지도 결과가 실행마다 다릅니다.'

    def shop(name,kind='snack',floor='1'):
        return dict(name=name,kind=kind,floor=floor)

    def picks(*items, osm=0):
        b=dict(osm=osm,shops=list(items))
        blocks.recommend(dict(schema=EDITOR_VERSION,buildings=[b],pending=[]))
        return [s['name'] for s in chosen(b,EDITOR_VERSION)]

    assert picks(shop('가분식',floor='2'),shop('나분식',floor=''),shop('다분식'))==['다분식','나분식']
    assert picks(shop('수학학원','academy'),shop('피아노학원','academy','2'),shop('김밥','snack','2'))==['김밥','피아노학원']
    assert picks(shop('가분식'),shop('교촌치킨운정 1호점'))[0]=='교촌치킨운정 1호점'
    assert picks(shop('가분식'),shop('피자먹다운정 1호점','snack',''),osm=468979950)[0]=='피자먹다운정 1호점'
    assert picks(shop('씨유야당유은7차점','market'),shop('CU','market'),shop('비에이치씨 야당역점'))==[
        'CU','비에이치씨 야당역점']
    assert picks(shop('김밥'),shop('가분식'),shop('나분식'),shop('동네빵집','bakery'),
                 shop('문구점','stationery'),shop('카페','cafe'))==['가분식','동네빵집','문구점','카페']
    assert picks(shop('카페','cafe'),shop('치과','pharmacy'),shop('수학학원','academy'))==['카페','치과']
    assert picks(shop('김밥'),shop('떡볶이'),shop('피아노학원','academy'))==['김밥','떡볶이','피아노학원']
    assert picks(shop('한식당','dining'))==['한식당']
    assert not picks(shop('스크린골프','other'))
    assert picks(shop('어묵포차'),shop('술집'),shop('맥주'),shop('네일'),shop('부동산'))==['어묵포차']
    assert [representatives.floor_cost(f) for f in ('1','','2','3','B1')]==[0,1,2,3,3]
    assert blocks.preview_sign(shop('비에이치씨 야당역점'))=='BHC'
    assert blocks.preview_sign(shop('스타벅스 파주운정','cafe'))=='스타벅스'
    assert blocks.preview_sign(shop('동네스타벅스옆가게','other'))=='동네스타벅스옆가게'
    assert blocks.preview_sign(shop('긴이름을가진우리동네작은식당','dining'))=='긴이름을가진우리동네작은식당'
    assert blocks.preview_sign(shop('우리동네김밥집파주운정한빛점','dining'))=='우리동네김밥집'

    auto=[dict(shop(f'추천{i}'),suggested=True) for i in range(4)]
    for n in (0,1,3,4,5):
        direct=[dict(shop(f'직접{i}'),choice='show') for i in range(n)]
        b=dict(id='검사',osm=0,kind='commercial',name='상가',front=-1,xy=[[0,0],[60,0],[60,20],[0,20]],
               shops=auto[:2]+direct+auto[2:])
        expected=(direct+auto)[:4]
        assert chosen(b,EDITOR_VERSION)==expected
        assert labels(layouts(dict(schema=EDITOR_VERSION,buildings=[b])),b['id'])==[s['name'] for s in expected]
        assert len(b['shops'])==n+4
        if direct:
            direct[0]['choice']='hide'
            assert chosen(b,EDITOR_VERSION)==(direct[1:]+auto)[:4]
    assert chosen(dict(shops=[dict(shop(''),choice='show')]+auto),EDITOR_VERSION)[0]['name']==''


def check_complex_shops(data):
    buildings=data['buildings']
    for n in (4,6,7):
        stores=[b for b in buildings if b['kind']=='commercial' and b['name'].startswith(f'한빛마을{n}단지')]
        assert len(stores)==(2 if n==7 else 1)
        assert all(b['shops'] and '단지 상가에 자동 연결' in b['sourceNote'] for b in stores)
    assert any(s['name']=='해솔김밥' for q in data['pending'] for s in q['shops'])
    assert next(b for b in buildings if b['osm']==642080908)['address']=='와석순환로 35'
    assert next(b for b in buildings if b['name']=='한빛마을4단지 상가')['address']=='한빛로 20'
    # 상가의 중심보다 외곽이 가까운 건물을 고르고, 다른 단지나 상가가 없는 곳은 건너뛴다.
    def store(key,x,w):
        return dict(id=key,kind='commercial',pos=[x+w/2,5],xy=[[x,0],[x+w,0],[x+w,10],[x,10]],
                    bounds=[x,0,x+w,10],shops=[],address='원래 주소',name='')
    wide,narrow,other=store('가',0,60),store('나',70,2),store('다',80,5)
    parcels=[['parcel',[[-1,-1],[78,-1],[78,12],[-1,12]],0,'단지','residential']]
    pending={p:dict(address='단지 주소',block='이름 후보',shops=[dict(name=str(p))]) for p in [(63,5),(79,5)]}
    blocks.connect_complex_shops([wide,narrow,other],pending,parcels)
    assert len(wide['shops'])==1 and not narrow['shops'] and not other['shops']
    assert wide['address']=='원래 주소' and not wide['name'] and list(pending)==[(79,5)]


def check_editor(base):
    old=area_base()
    ids={b['id']:b for b in old['buildings']}
    data=official(old)
    buildings=data['buildings']
    boundary=read(BASE/'area.json')
    assert data['area']==boundary and len(boundary)==53
    station,=[b for b in buildings if b['name']=='야당역']
    assert station['kind']=='train_station' and all(in_area(p,boundary) for p in station['xy'])
    assert all(in_area(p,boundary) for f in read(BASE/'area-map.json')['features'] if f['layer']=='rail'
               for p in f['xy'] if -1750<p[1]<500)
    assert all(in_area(b['pos'],boundary) for b in buildings)
    assert sum(b['name'].startswith('이마트') for b in buildings)==1
    apartments=[re.sub(r'\s+','',b['name']+b['district']) for b in buildings if b['kind']=='apartments']
    assert any('한울마을7단지' in name for name in apartments)
    assert not any('한울마을6단지' in name for name in apartments)
    features=read(BASE/'area-map.json')['features']
    park,=[f for f in features if f['osmType']=='relation' and f['id']==7004603]
    assert park['layer']=='park' and park['name']=='운정호수공원'
    assert all(in_area(p,boundary) for p in park['xy'])
    lake,=[f for f in features if f['osmType']=='relation' and f['id']==7002453]
    assert lake['layer']=='lake' and lake['name']=='용정저수지' and lake['holes']
    assert any(p[0]=='lake' and p[1]==lake['xy'] and p[5]==lake['holes'] for p in data['paths'])
    assert {'수변카페','음악분수','유비파크','운정호수공원'} <= {q['name'] for q in data['landmarks']}
    assert all(in_area(q['pos'],boundary) for q in data['landmarks']+data['pending'])
    assert data['schema']==EDITOR_VERSION
    check_recommendations(data)
    check_complex_shops(data)
    near,wide=(read(BASE/n)['rows'] for n in ('shops-sbiz.json','shops-area.json'))
    assert all(in_area(r[:2],boundary) for r in wide)
    assert [r for r in near if in_area(r[:2],boundary)]==[r for r in wide if math.hypot(*r[:2])<=900]
    named={b['name']:b for b in buildings}
    assert all(named[n]['shops'] for n in ('신한프라자','우성메디피아','이마트'))
    html=(BASE/'editor.html').read_text(encoding='utf-8').replace('__DATA__',compact(data)).encode()
    assert html==OUTPUT.read_bytes()==(ROOT/'public/building-map.html').read_bytes()
    assert len({b['id'] for b in buildings})==len(buildings)
    assert data['crossings']==[q for q in base['crossings'] if within_area(q[:2],boundary)]
    assert [p for p in data['paths'] if p[4]=='trail']==[
        p for p in base['paths'] if p[4]=='trail' and within_area(p[1],boundary)]
    assert {'education','office','car'} <= data['kinds'].keys()
    assert not {'education','office','car'} & base['kinds'].keys()
    for osm in (642080883,642080908):
        assert sum(b['osm']==osm for b in buildings)==1
    refs=[s['ref'] for q in data['pending'] for s in q['shops']]
    assert len(set(refs))==len(refs)
    assert all(1<=b['levels']<=130 and 2<=b['height']<=250 for b in buildings)
    assert all(b['status']=='todo' and not b['note'] and b['front']==-1 for b in buildings)

    source,(accepted,pairs,replaced)=match_source(old)
    rows={r['id']:r for r in source['rows']}
    shapes=[b for b in buildings if b['id'] in rows]
    assert {b['id'] for b in shapes}=={k for k in accepted if in_area(center(rows[k]),boundary)}
    assert all(r['id'] in accepted for r in rows.values() if r['registered'])
    retained={b['id'] for b in buildings if b['id'] not in rows}
    matched={b['id'] for b in pairs.values()}
    assert not (matched & retained or replaced & retained or matched & replaced)
    inside_ids={b['id'] for b in old['buildings'] if in_area(b['pos'],boundary)}
    assert (matched | replaced | retained) & inside_ids == inside_ids
    assert retained==inside_ids-matched-replaced
    conflicts=[]
    for b in shapes:
        row=rows[b['id']]
        assert b['xy']==row['xy'] and b['use']==row['use'] and b['lot']==row['lot']
        assert b['registered']==row['registered']
        if not b['osm']:
            assert row['registered']
            continue
        original=ids[b['osmId']]
        assert pairs[b['id']]==original and b['osm']==original['osm'] and b['osmType']==original['osmType']
        common=overlap(original,b)
        same=row['registered'] and b['kind']==original['kind'] and blocks.inside(original,b['pos'])
        assert same or common/(original['area']+b['area']-common) >= (.3 if row['registered'] else .5)
        assert not b['number'] or b['kind']=='apartments' or b['kind']=='residential' and b['levels']>1
        if original['kind']=='apartments' and original['number'] and b['number'] and original['number']!=b['number']:
            conflicts.append((original['id'],original['number'],b['id'],b['number']))
    print('아파트 동 번호 충돌',conflicts)
    assert len(conflicts)<=3
    print('영역 안 공개 지도 건물 짝·대체·유지',len(matched & inside_ids),len(replaced & inside_ids),len(retained))

    for xy in ([[0,502],[10,502],[10,512],[0,512]],
               [[-910,-210],[-881,-225],[-880,-203],[-910,-203]]):
        try:
            apply_edits(data,dict(schema=EDITOR_VERSION,edits={'utest':dict(xy=xy)}))
        except ValueError:
            continue
        raise AssertionError('테두리 밖 도형을 허용했습니다.')
    new=dict(schema=EDITOR_VERSION,area=boundary,buildings=[],kinds=data['kinds'])
    apply_edits(new,dict(schema=EDITOR_VERSION,edits={'utest':dict(xy=[[0,-1400],[10,-1400],[10,-1390],[0,-1390]])}))
    assert len(new['buildings'])==1
    mart=deepcopy(named['이마트'])
    one=dict(schema=EDITOR_VERSION,buildings=[mart],kinds=data['kinds'])
    assert mart['id'] in layouts(one)
    assert not layouts(apply_edits(one,dict(schema=EDITOR_VERSION,edits={mart['id']:dict(visible='none')})))

    try:
        apply_edits(data,dict(schema=VERSION,edits={}))
    except ValueError:
        pass
    else:
        raise AssertionError('이전 지도 수정본을 허용했습니다.')
    error=StringIO()
    with patch('blocks.read',return_value=dict(schema=EDITOR_VERSION,edits={})),redirect_stderr(error):
        try:
            blocks.main(['--edits','수정본.json','--apply'])
        except SystemExit as exc:
            assert exc.code==2
        else:
            raise AssertionError('새 지도 수정본의 게임 적용을 허용했습니다.')
    assert '게임의 3D 도형이 아직 옛 지도 기준이라 바로 적용할 수 없습니다' in error.getvalue()
    print('교사용 지도 건물·대장 연결·확인 도형·공개 지도 보충·배정 상호·미배정 상호',
          len(buildings),sum(b['registered'] for b in shapes),sum(not b['registered'] for b in shapes),
          len(retained),sum(len(b['shops']) for b in buildings),len(refs))
    print('빈칸 이름·용도 미확인·층수·높이·주소',sum(not b['name'] for b in buildings),
          sum(b['kind']=='yes' for b in buildings),sum(not b['levels'] for b in buildings),
          sum(not b['height'] for b in buildings),sum(not b['address'] for b in buildings))
    print('추정 층수·높이',sum(b['floorSource']=='추정' for b in buildings),sum(b['heightSource']=='추정' for b in buildings))


def main():
    base = enrich(assemble())
    buildings = base['buildings']
    ids = {b['id']: b for b in buildings}
    assert len(ids) == len(buildings)
    assert {'r13564421-w1013293597', 'r13564421-w1013293598'} <= ids.keys()
    check_editor(base)
    refs = [s['ref'] for q in base['pending'] for s in q['shops']]
    assert len(set(refs)) == len(refs)
    groups = layouts(base)
    assert compact(groups) == (ROOT/'src/town/retail.json').read_text(encoding='utf-8').strip()
    assert labels(groups, 642080908) == ['GS25', '아브라함가&아달달', '고려운정태권도장', '더클랑음악학원']
    assert [f['edge'] for f in groups[642080908]['faces']] == [0, 2]
    assert not any(f['upper'] for g in groups.values() for f in g['faces'])
    assert '알파 문구' in labels(groups,472299773) and ids['w472299773']['name']=='삼성메디컬프라자'
    assert '미래로문고' in labels(groups,472299771) and ids['w472299771']['name']=='현대프라자'
    assert '코코호도' in labels(groups,472299774) and '씨티타워102' not in labels(groups,472299774)
    assert any(q.get('block')=='한솔프라자' and q['address']=='와석순환로 66' and
               any(s['name']=='문구대장' for s in q['shops']) for q in base['pending'])
    assert not any('문구대장' in labels(groups,k) for k in groups)
    assert set(POINTS['aliases']) <= set(base['aliases'])
    for k,picks in POINTS['picks'].items():
        b=ids['w'+k]
        assert set(picks)=={s['name'] for s in chosen(b)}
        assert len(labels(groups,int(k)))==len(picks)
    # 자동으로 줄였던 이름도 직접 지정하면 편집한 상호를 그대로 보존한다.
    alpha=deepcopy(ids['w472299773'])
    next(s for s in alpha['shops'] if s['name']=='알파파주 제일점')['choice']='show'
    assert '알파파주 제일점' in labels(layouts(dict(buildings=[alpha])),472299773)
    # 자동 선택 한 곳을 빼도 그 자리에 임의의 다른 점포를 채워 넣지 않는다.
    choice = deepcopy(ids['w1365550349'])
    before = [s['name'] for s in chosen(choice)]
    next(s for s in choice['shops'] if s['name']=='싸커스토리')['choice']='hide'
    assert [s['name'] for s in chosen(choice)] == [q for q in before if q!='싸커스토리']
    options = cases = 0
    for original in buildings:
        if not original.get('osm') or original['kind'] not in ['commercial','retail','yes','train_station']:
            continue
        options += 1
        # 모든 벽 방향과 자동 선택을 검사한다. 1층 용량을 넘는 후보 속에 직접 지정한 점포를 추가한다.
        wall_ids = [i for i,*_ in edges(original)]
        for front in [-1, *wall_ids]:
            cases += 1
            b = dict(original, front=front, edited=True)
            b['shops'] = [dict(name=f'검수{j}', kind='cafe', suggested=True) for j in range(70)]
            b['shops'].append(dict(name='시범 문구점',kind='stationery',choice='show'))
            rows = layouts(dict(buildings=[b]))
            shown = labels(rows, b['osm'])
            assert '시범 문구점' in shown, (b['id'], front)
            if front >= 0:
                assert rows[b['osm']]['faces'][0]['edge'] == front
            assert Counter(shown + b.get('waiting',[])) == Counter(s['name'] for s in chosen(b))
            assert all(face['edge'] in wall_ids and 0 < len(face['stores']) <= 8 and not face['upper']
                       for face in rows[b['osm']]['faces'])
    assert options>=170 and cases>=1000
    # 실제 브라우저 테스트에서 내보낸 가상 수정 세트. 생략 가능하며 운영 편집본은 검색하지 않는다.
    fixture = ROOT/'evidence/renewal/editor/test-edits.json'
    if fixture.is_file():
        modified = apply_edits(deepcopy(base),read(fixture))
        changes = [b for b in modified['buildings'] if b.get('edited')]
        assert len(changes) == 3
        assert any(b['number']=='719' and b['front']==4 and b['levels']==17 for b in changes)
        assert any(not b['osm'] and b['name']=='검수용 추가 건물' for b in changes)
        names = labels(layouts(modified),642080908)
        assert '시범 문구점' in names and 'GS25' not in names
    for invalid in [dict(kind=''),dict(front=999),dict(height=-1),dict(levels=2.5),dict(levels=float('nan'))]:
        try:
            apply_edits(dict(schema=VERSION,kinds=base['kinds'],buildings=[deepcopy(ids['w642080908'])]),
                        dict(schema=VERSION, edits={'w642080908':invalid}))
        except ValueError:
            continue
        raise AssertionError(invalid)
    counts = dict(buildings=len(buildings),inside=sum(1 for b in buildings if b['inside']),
                  apartments=sum(1 for b in buildings if b['kind']=='apartments'),
                  addresses=sum(1 for b in buildings if b['address']),pending=len(base['pending']),
                  candidates=sum(len(b['shops']) for b in buildings),unmatched=len(refs),
                  highlights=sum(len(labels(groups,k)) for k in groups),
                  fronts=sum(bool(row['faces']) for row in groups.values()),crossings=len(base['crossings']),
                  lots=options,orientations=cases,fixture=fixture.is_file())
    print(json.dumps(counts,ensure_ascii=False))


if __name__=='__main__':
    main()

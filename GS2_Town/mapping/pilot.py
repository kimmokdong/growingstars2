"""공개 지도와 v2 수정분을 비교해 로컬 검수 지도만 만든다. 운영용 파일에는 쓰지 않는다."""
import argparse
import csv
import json
import math
import re
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
OUT = ROOT/'evidence/map-pilot'
sys.path.insert(0, str(OUT/'deps'))
from shapely import Polygon, Point, STRtree, LineString
from blocks import apply_edits, read, compact, assemble, enrich, EDITOR_VERSION

PILOT = {642080908, 642080899, 642080891, 642080898}
ORIGIN = Point(0, 0)


def polygon(b):
    return Polygon(b['xy'], b.get('holes', []))


def compare(p, q):
    a = p.intersection(q).area
    return dict(area=round(a, 2), iou=round(a/(p.area+q.area-a), 4),
                ratio=round(a/min(p.area, q.area), 4), distance=round(p.centroid.distance(q.centroid), 2))


def save(name, value):
    (OUT/name).write_text(json.dumps(value, ensure_ascii=False, indent=2), encoding='utf-8')


def table(name, fields, rows):
    with (OUT/name).open('w', encoding='utf-8-sig', newline='') as f:
        writer = csv.writer(f)
        writer.writerow(fields.split())
        for row in rows:
            writer.writerow(["'"+v if isinstance(v, str) and v.startswith(('=', '+', '-', '@')) else v for v in row])


def anchor_check(area, game):
    # 같은 OSM 꼭짓점을 기준으로 축과 투영을 검사한다. 서로 다른 측량본의 차이는 별도 집계.
    old = {(f['id'], f['layer']): f for f in game}
    anchors = []
    for f in area['features']:
        g = old.get((f['id'], f['layer']))
        if g and f['layer'] in ('building', 'road') and len(g['xy']) == len(f['xy']):
            err = max(math.dist(a, b) for a, b in zip(f['xy'], g['xy']))
            anchors.append(dict(id=f['id'], layer=f['layer'], point=f['xy'][0], error=round(err, 3)))
    return sorted(anchors, key=lambda r: -r['error'])


def shops(rows, polygons, tree):
    raw = read(HERE/'shops-area.json')['rows']
    points = Counter(tuple(a[:2]) for a in raw)
    addr = Counter(b.get('address') for b in rows if b.get('address'))
    issues = defaultdict(set)
    records = []
    for x, z, name, branch, kind, address, block, dong, floor in raw:
        p = Point(x, z)
        hits = [rows[i] for i in tree.query(p, predicate='intersects')]
        candidates = [b for b in hits if b.get('address') == address and address]
        flags = []
        if not hits: flags.append('도형 밖')
        if len(hits) > 1: flags.append('복수 도형')
        if hits and not candidates: flags.append('주소 대조 필요')
        if addr[address] > 1: flags.append('공통 주소')
        if points[x, z] > 1: flags.append('대표 좌표 공유')
        if any(b['kind'] == 'apartments' for b in hits): flags.append('주거동 좌표')
        if dong and any(b['number'] and dong.rstrip('동') != b['number'] for b in hits): flags.append('동 불일치')
        if not flags and len(candidates) == 1:
            flags.append('주소·내부 일치 후보')
        for b in hits:
            if b['shops']: issues[b['id']].update(flags)
        records.append([name, branch, address, block, dong, floor, x, z, points[x,z],
                        ' '.join(b['id'] for b in hits), ' / '.join(flags)])
    table('shops.csv', '상호 지점 주소 건물명 동 층 X Z 좌표행수 내부도형 판단', records)
    return issues


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--edits', type=Path, default=ROOT.parent/'한빛마을_건물수정본_20261228074101.json')
    args = parser.parse_args()
    OUT.mkdir(parents=True, exist_ok=True)
    html = (ROOT.parent/'그로잉스타즈2_건물지도.html').read_text(encoding='utf-8-sig')
    raw = html.split('id="source">')[1].split('</script>')[0]
    data = json.loads(raw)
    diff = read(args.edits)
    if data['schema'] != EDITOR_VERSION or diff['schema'] != EDITOR_VERSION:
        raise ValueError('v2 수정본만 사용합니다.')
    originals = {b['id']: b for b in data['buildings']}
    # 원본과 수정본을 동시에 보존. 누락된 원본 ID를 새 건물로 해석하지 않는다.
    stale, clean = {}, {}
    for key, v in diff['edits'].items():
        try:
            if key not in originals and not key.startswith('u'):
                raise ValueError('원본 ID 누락')
            if 'xy' in v and not polygon(v).is_valid:
                raise ValueError('잘못된 외곽선')
            if diff.get('baseDate', data['date']) != data['date'] and key in originals:
                raise ValueError('원본 기준일 변경')
            apply_edits(dict(schema=data['schema'], kinds=data['kinds'], area=data['area'],
                             buildings=[dict(originals[key])] if key in originals else []),
                        dict(schema=diff['schema'], edits={key:v}))
            clean[key] = v
        except (ValueError, TypeError, KeyError) as e:
            stale[key] = str(e)
    rows = [dict(b, **clean.get(b['id'], {})) for b in data['buildings']]
    for key, v in clean.items():
        if key not in originals:
            rows.append(dict(dict(id=key, kind='yes', number='', address='', name='', shops=[], osm=0), **v))
    area = read(HERE/'area-map.json')
    vw = read(HERE/'buildings-vworld.json')['rows']
    vby = {b['id']: b for b in vw}
    osm = [b for b in area['features'] if b['layer'] == 'building']
    full = sum([read(ROOT/f'public/map/{f}.json')['features'] for f in ('town','outer')], [])
    game = [b for b in full if b['layer'] == 'building']
    gnames = {b['osm']: b for b in enrich(assemble())['buildings']}
    retail = read(ROOT/'src/town/retail.json')
    border = polygon(dict(xy=data['area']))
    ps, gs, os = [[polygon(b) for b in group] for group in (rows,game,osm)]
    for group in (ps,gs,os):
        if any(not p.is_valid for p in group):
            raise ValueError('도형 유효성 검사 실패. 자동 보정하지 않습니다.')
    pt, gt, ot = STRtree(ps), STRtree(gs), STRtree(os)
    shop_flags = shops(rows, ps, pt)
    pairs, reverse, conflicts, records = {}, defaultdict(list), [], []
    for i, (b,p) in enumerate(zip(rows,ps)):
        hits = []
        for j in gt.query(p, predicate='intersects'):
            g = game[j]
            match = compare(p, gs[j])
            if match['area'] <= 0: continue
            address = gnames.get(g['id'], {}).get('address','')
            number = g.get('number','').rstrip('동')
            match.update(id=g['id'], number=number, address=address,
                         sameAddress=bool(address and address == b.get('address')),
                         sameNumber=bool(number and number == b.get('number','').rstrip('동')))
            hits.append(match)
            if match['iou'] >= .20: reverse[int(j)].append(b['id'])
        pairs[i] = sorted(hits, key=lambda m:-m['iou'])
    for i, (b,p) in enumerate(zip(rows,ps)):
        key = b['id']
        hits = pairs[i]
        best = hits[0] if hits else {}
        group = [h for h in hits if h['iou'] >= .20]
        same = [j for j in pt.query(p, predicate='intersects') if i != j and ps[j].intersection(p).area > .5]
        overlap = [dict(id=rows[j]['id'], **compare(p,ps[j])) for j in same]
        sources = sorted([dict(id=osm[j]['id'], **compare(p,os[j])) for j in ot.query(p,predicate='intersects')
                          if p.intersection(os[j]).area>.1], key=lambda m:-m['iou'])
        outside = p.distance(ORIGIN) > 900
        cross = not border.covers(p) or not outside and any(math.hypot(*a)>900 for a in b['xy'])
        gidx = next((j for j in gt.query(p) if game[j]['id']==best.get('id')), None)
        g = game[gidx] if gidx is not None else {}
        reasons = []
        if overlap and max(m['ratio'] for m in overlap)>.3: reasons.append('다른 채택선과 중첩')
        if not sources and b.get('registered') and p.area<100: reasons.append('대장 단독 소형 시설')
        if not sources and key in vby: reasons.append('OSM 별도 외곽 없음')
        if sources and sources[0]['iou']<.3: reasons.append('원자료 윤곽 불일치')
        if key not in vby and key in originals: reasons.append('OSM 보충')
        if key not in originals: reasons.append('직접 추가')
        if b.get('alternateAddress') or b.get('candidates'): reasons.append('주소 충돌')
        if '자동 연결' in b.get('sourceNote',''): reasons.append('단지 상가로 추정 이동')
        tags = area['tags'].get(b.get('osmType','way'),{}).get(str(b['osm']),{})
        if tags.get('building') in ('construction','roof','ruins','garages','shed','carport') or \
                set(tags)&{'demolished:building','construction','disused:building','abandoned:building'} or \
                tags.get('location')=='underground' or tags.get('layer')=='-1':
            reasons.append('부속·공사·지하 태그')
        if 'building:part' in tags or g.get('base'): reasons.append('부분·상부 구조')
        if g.get('holes') and not b.get('holes'): reasons.append('중정 누락 가능')
        if b.get('number') and best.get('number') and not best['sameNumber']: reasons.append('동 번호 충돌')
        if len(group)>1 or gidx is not None and len(reverse[gidx])>1: reasons.append('복수 대응')
        if best and best['distance']>6: reasons.append('중심 6m 초과')
        if not outside and not hits: reasons.append('게임 대응 없음')
        if b.get('shops') and shop_flags[key]-{'주소·내부 일치 후보'}: reasons.append('점포 위치 확인')
        direct = bool(len(group)==1 and len(reverse[gidx])==1 and best['iou']>=.45 and
                      best['ratio']>=.60 and best['distance']<6 and
                      not set(reasons)&{'동 번호 충돌','부분·상부 구조','중정 누락 가능'} and
                      (g.get('kind')==b['kind'] or best['iou']>.85))
        gone = b.get('visible')=='none'
        state = '제외' if gone else '확인됨' if b.get('status')=='done' else '검토 필요'
        link = '제외' if gone else '영역 밖' if outside else '신규' if not hits else '직접 연결 가능' if direct else '여러 후보·보류'
        score = sum(5 if r in ('다른 채택선과 중첩','동 번호 충돌','단지 상가로 추정 이동','중정 누락 가능','대장 단독 소형 시설','부속·공사·지하 태그') else 2 if r not in ('게임 대응 없음','OSM 보충','OSM 별도 외곽 없음','점포 위치 확인') else 1 for r in reasons)
        src = vby.get(key,{})
        origin = ('대장 연결' if src.get('registered') else 'VWorld·OSM 대조') if src else 'OSM 보충' if key in originals else '직접 추가'
        dong = (src.get('dong') or 'OSM '+str(b.get('osm',''))) if b.get('number') else ''
        if key in clean and 'number' in clean[key]: dong='교사 수정'
        record = dict(id=key,name=b.get('name',''),number=b.get('number',''),address=b.get('address',''),
                      state=state, score=score, cause=reasons, area=round(p.area,2), scope='교사 전용' if outside else '경계' if cross else '공통',
                      link=link, source=origin, dong=dong, candidates=hits, overlap=overlap, osm=sources,
                      shops=sorted(shop_flags[key]), history=list(clean.get(key,{})))
        if direct and not outside and g['id'] in PILOT and g['id']==b['osm']:
            record.update(target=g['id'], old=g['xy'], signs=retail.get(str(g['id']),{}).get('faces',[]))
        records.append(record)
    records.sort(key=lambda r:(r['state']!='검토 필요', -r['score'], r['id']))
    for j,(b,p) in enumerate(zip(game,gs)):
        conflicts.append(dict(id=b['id'], number=b['number'], scope='반경 밖' if p.distance(ORIGIN)>900 else
                  '게임 전용' if not border.intersects(p) else '경계' if not border.covers(p) or any(math.hypot(*a)>900 for a in b['xy']) else '공통',
                  matches=reverse[j], base=b['base'], holes=len(b.get('holes',[]))))
    anchors = anchor_check(area,full)
    summary = dict(sources=len(vw), boundary=len(data['area']), original=len(originals), edits=len(clean), stale=stale,
                   states=Counter(r['state'] for r in records), links=Counter(r['link'] for r in records),
                   scope=Counter(r['scope'] for r in records), game=Counter(r['scope'] for r in conflicts),
                   high=sum(r['score']>=5 and r['state']=='검토 필요' for r in records),
                   flags=Counter(s for r in records for s in r['cause']),
                   pilot=[r['target'] for r in records if 'target' in r],
                   anchors=len(anchors), identical=sum(a['error']<=.01 for a in anchors))
    table('buildings.csv','우선도 판정 구역 대응 건물명 동 주소 면적 원본ID 채택근거 오류후보 게임ID 교차㎡ IoU 포함률 중심차m 점포근거',
          ([r['score'],r['state'],r['scope'],r['link'],r['name'],r['number'],r['address'],r['area'],r['id'],r['source'],
            ' / '.join(r['cause']), *[next(iter(r['candidates']),{}).get(k,'') for k in ('id','area','iou','ratio','distance')],
            ' / '.join(r['shops'])] for r in records))
    save('audit.json',dict(summary=summary,buildings=records,game=conflicts,anchors=anchors,pending=data['pending']))
    print(json.dumps(summary,ensure_ascii=False))
    if set(summary['pilot'])!=PILOT: raise ValueError('표본 도형 대응 실패. audit.json을 확인하세요.')
    from play_area import build_area
    district, report = build_area(data, rows, records, game, area, full)
    (OUT/'world.json').write_text(compact(district),encoding='utf-8')
    save('world-review.json', report)
    print(report['stats'])
    # 교사 자료와 학생에게 넘기는 데이터는 분리한다. 지도 검수 창은 활동 저장을 이용하지 않는다.
    layers = dict(vworld=vw,osm=osm,game=game)
    payload = dict(records=records, layers={k:[{a:b[a] for a in ('id','xy','holes') if a in b} for b in arr]
                                             for k,arr in layers.items()}, diff={**diff,'edits':clean},stale=stale,
                   roads=[b['xy'] for b in full if b['layer'] in ('road','path') and LineString(b['xy']).distance(Point(86,-74))<40])
    from environment_editor import template
    editor = template()
    source = (HERE/'pilot-editor.js').read_text(encoding='utf-8')
    assert editor.count('/* 검수 도구 */') == 1
    editor = editor.replace('__DATA__',raw).replace('/* 검수 도구 */','review='+compact(payload).replace('<',r'\u003c')+'\n'+source)
    (OUT/'editor.html').write_text(editor,encoding='utf-8')


if __name__=='__main__':
    main()

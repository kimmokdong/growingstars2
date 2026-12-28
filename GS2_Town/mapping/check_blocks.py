"""단독 편집 지도의 입력과 3D 간판 배치를 검사한다. 지도·월드 원본과 검수자의 수정본은 쓰지 않는다."""
from collections import Counter
from copy import deepcopy
import json
from blocks import (ROOT, BASE, OUTPUT, VERSION, POINTS, apply_edits, assemble, chosen, compact,
                    edges, enrich, layouts, read)


def labels(groups, key):
    return [cell[0] for face in groups.get(key, {}).get('faces', []) for cell in face['stores']]


def main():
    base = enrich(assemble())
    buildings = base['buildings']
    ids = {b['id']: b for b in buildings}
    assert len(ids) == len(buildings)
    assert {'r13564421-w1013293597', 'r13564421-w1013293598'} <= ids.keys()
    html = (BASE/'editor.html').read_text(encoding='utf-8').replace('__DATA__', compact(base))
    assert html == OUTPUT.read_text(encoding='utf-8') == (ROOT/'public/building-map.html').read_text(encoding='utf-8')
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
            apply_edits({'buildings':[deepcopy(ids['w642080908'])]},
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

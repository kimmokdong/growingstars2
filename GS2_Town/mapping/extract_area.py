"""교사용 지도에 쓸 공개 지도 도형과 태그만 게임 미터 좌표로 변환한다."""
import math
from collections import Counter

from blocks import BASE, compact, read, save
from extract_vworld import contains
from world import bounds, classify, decode, dist, rounded


AREAS = {'building', 'green', 'parcel', 'parking', 'pitch', 'campus', 'playground', 'park', 'lake'}
TAGS = {'name', 'name:ko', 'building:levels', 'height', 'addr:street', 'addr:housenumber', 'start_date'}


def side(u,v,r):
    return (v[0]-u[0])*(r[1]-u[1]) - (v[1]-u[1])*(r[0]-u[0])


def near(xy, closed, holes, boundary, margin=60):
    """긴 도로가 꼭짓점 없이 테두리를 통과하는 경우와 영역을 감싼 면도 포함한다."""
    x, z, right, bottom = bounds(xy)
    if closed and any(x <= a <= right and z <= b <= bottom and contains((a,b),xy)
                      and not any(contains((a,b),h) for h in holes) for a,b in boundary):
        return True
    if any(contains(p, boundary) for p in xy):
        return True
    segments = list(zip(xy, xy[1:] + (xy[:1] if closed else [])))
    for a,b in zip(boundary, boundary[1:]+boundary[:1]):
        if max(a[0],b[0])+margin < x or min(a[0],b[0])-margin > right or \
           max(a[1],b[1])+margin < z or min(a[1],b[1])-margin > bottom:
            continue
        if any(dist(a,b,p) <= margin for p in xy):
            return True
        for p,q in segments:
            if dist(p,q,a) <= margin or dist(p,q,b) <= margin:
                return True
            # 양쪽 선분의 끝이 서로 반대편에 있으면 두 선분이 교차한다.
            if side(a,b,p)*side(a,b,q) < 0 and side(p,q,a)*side(p,q,b) < 0:
                return True
    return False


def project(e, ways, boundary):
    tags = e['tags']
    if not all(isinstance(v,str) for v in tags.values()):
        raise ValueError('태그 형식 오류')
    if e['type'] not in ('way','node','relation') or not isinstance(e['id'],int):
        raise ValueError('요소 형식 오류')
    shapes = decode(e)
    result = []
    for xy,holes,member in shapes:
        closed = len(xy) >= 4 and xy[0] == xy[-1]
        if tags.get('natural') == 'water' and e['type'] != 'node':
            f = dict(layer='lake', kind=tags.get('water','water'), name=tags.get('name',''))
        else:
            f = classify(e,member,ways)
        if not f:
            continue
        if f['layer'] in AREAS and e['type']=='node':
            raise ValueError('면 대신 점으로 기록된 시설')
        if f['layer'] in AREAS and not closed:
            raise ValueError('닫히지 않은 면')
        if not xy or not all(math.isfinite(n) for ring in [xy,*holes] for p in ring for n in p):
            raise ValueError('좌표 오류')
        if closed:
            xy = xy[:-1]
        if not near(xy,closed,holes,boundary):
            continue
        pts = rounded(xy)
        f.update(id=e['id'], osmType=e['type'], xy=pts, bounds=bounds(pts), closed=closed)
        if member:
            f['member'] = member
        elif len(shapes)>1:
            f['part'] = len(result)
        if holes:
            f['holes'] = [rounded(h[:-1]) for h in holes]
        result.append(f)
    return result


def main():
    raw = read(BASE/'overpass-area.json')
    boundary = read(BASE/'area.json')
    ways = {e['id']:e.get('tags',{}) for e in raw['elements'] if e.get('type')=='way' and isinstance(e.get('id'),int)}
    features, skipped = [], []
    tags = {'way':{}, 'relation':{}, 'node':{}}
    for e in raw['elements']:
        try:
            shapes = project(e,ways,boundary)
        except (AssertionError, KeyError, TypeError, ValueError, AttributeError, IndexError, ArithmeticError) as exc:
            skipped.append((e.get('type'),e.get('id'),str(exc)))
            continue
        if not shapes:
            continue
        features.extend(shapes)
        keep = {k:v for k,v in e['tags'].items() if k in TAGS}
        if keep:
            tags[e['type']][e['id']] = keep
    data = dict(date=raw['osm3s']['timestamp_osm_base'][:10], features=features, tags=tags)
    save(BASE/'area-map.json',compact(data)+'\n')
    print('교사용 지도 도형',len(features),dict(Counter(f['layer'] for f in features)))
    print('건너뛴 요소',len(skipped),skipped)


if __name__ == '__main__':
    main()

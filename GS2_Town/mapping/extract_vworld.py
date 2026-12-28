"""브이월드 GIS건물통합정보(경기도, EPSG:5186)에서 운정초 주변 건물만 게임 미터 좌표로 잘라낸다."""
import json, math, struct, sys, zipfile
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

LON, LAT = 126.75402, 37.70792
REACH = 2200
A, F = 6378137.0, 1/298.257222101
E2 = F*(2-F); EP2 = E2/(1-E2)
LON0, LAT0, FE, FN = math.radians(127), math.radians(38), 200000.0, 600000.0


def arc(p):
    e4, e6 = E2*E2, E2**3
    return A*((1-E2/4-3*e4/64-5*e6/256)*p - (3*E2/8+3*e4/32+45*e6/1024)*math.sin(2*p)
              + (15*e4/256+45*e6/1024)*math.sin(4*p) - (35*e6/3072)*math.sin(6*p))


def forward(lon, lat):
    p, l = math.radians(lat), math.radians(lon)
    n = A/math.sqrt(1-E2*math.sin(p)**2); t = math.tan(p)**2; c = EP2*math.cos(p)**2; a = (l-LON0)*math.cos(p)
    return (FE+n*(a+(1-t+c)*a**3/6+(5-18*t+t*t+72*c-58*EP2)*a**5/120),
            FN+arc(p)-arc(LAT0)+n*math.tan(p)*(a*a/2+(5-t+9*c+4*c*c)*a**4/24+(61-58*t+t*t+600*c-330*EP2)*a**6/720))


def inverse(x, y):
    m = arc(LAT0)+y-FN
    mu = m/(A*(1-E2/4-3*E2*E2/64-5*E2**3/256)); e1 = (1-math.sqrt(1-E2))/(1+math.sqrt(1-E2))
    p = (mu+(3*e1/2-27*e1**3/32)*math.sin(2*mu)+(21*e1*e1/16-55*e1**4/32)*math.sin(4*mu)
         + (151*e1**3/96)*math.sin(6*mu)+(1097*e1**4/512)*math.sin(8*mu))
    s = math.sin(p); c = EP2*math.cos(p)**2; t = math.tan(p)**2
    n = A/math.sqrt(1-E2*s*s); r = A*(1-E2)/(1-E2*s*s)**1.5; d = (x-FE)/n
    lat = p-(n*math.tan(p)/r)*(d*d/2-(5+3*t+10*c-4*c*c-9*EP2)*d**4/24+(61+90*t+298*c+45*t*t-252*EP2-3*c*c)*d**6/720)
    lon = LON0+(d-(1+2*t+c)*d**3/6+(5-2*c+28*t-3*c*c+8*EP2+24*t*t)*d**5/120)/math.cos(p)
    return math.degrees(lon), math.degrees(lat)


def local(x, y):
    lon, lat = inverse(x, y)
    return [round((lon-LON)*88179.68, 2), round((LAT-lat)*110990.96, 2)]


def part(args):
    path, stem = args
    cx, cy = forward(LON, LAT)
    z = zipfile.ZipFile(path); shapes = {}
    with z.open(stem+'.shp') as f:
        f.read(100); i = 0
        while head := f.read(8):
            size = struct.unpack('>I', head[4:])[0]*2; body = f.read(size)
            if struct.unpack_from('<i', body)[0] in (5, 15):
                a, b, c, d = struct.unpack_from('<4d', body, 4)
                if a <= cx+REACH and c >= cx-REACH and b <= cy+REACH and d >= cy-REACH:
                    np, nv = struct.unpack_from('<2i', body, 36)
                    starts = [*struct.unpack_from(f'<{np}i', body, 44), nv]
                    v = struct.unpack_from(f'<{2*nv}d', body, 44+4*np)
                    shapes[i] = [[local(v[2*k], v[2*k+1]) for k in range(s, e)] for s, e in zip(starts, starts[1:])]
            i += 1
    out = []
    with z.open(stem+'.dbf') as f:
        h = f.read(32); n, hs, rs = struct.unpack('<IHH', h[4:12]); fs = f.read(hs-32); cols = []; at = 1
        for k in range(0, len(fs)-1, 32):
            if fs[k] == 13: break
            cols.append((fs[k:k+11].split(b'\0')[0].decode(), at, fs[k+16])); at += fs[k+16]
        assert n == i, '도형과 속성의 건수가 다릅니다'
        i = 0
        while block := f.read(rs*4096):
            for j in range(len(block)//rs):
                if i+j in shapes:
                    row = block[j*rs:(j+1)*rs]
                    out.append(dict({k: row[s:s+w].replace(b'\0', b'').decode('cp949', 'replace').strip() for k, s, w in cols}, rings=shapes[i+j]))
            i += len(block)//rs
    return out


def compact(r):
    """대장이 연결된 도형은 registered, 나머지는 다른 지도와 대조할 때만 쓰는 후보로 남긴다."""
    xy = r['rings'][0]
    xy = xy[:-1] if xy[0] == xy[-1] else xy
    return dict(id='v'+r['A1'], xy=xy, registered=bool(r['A9']), use=r['A9'], name=r['A24'], dong=r['A25'],
                lot=r['A4'].split()[-1]+' '+r['A5'], levels=int(float(r['A26'] or 0)),
                height=round(float(r['A16'] or 0), 2), approved=r['A13'])


def contains(p, xy):
    r = False
    for (a, b), (c, d) in zip(xy, xy[-1:]+xy[:-1]):
        if (b > p[1]) != (d > p[1]) and p[0] < a+(c-a)*(p[1]-b)/(d-b):
            r = not r
    return r


def gap(p, xy):
    """점에서 테두리까지의 거리."""
    def one(a, b):
        u, v = b[0]-a[0], b[1]-a[1]
        h = max(0, min(1, ((p[0]-a[0])*u+(p[1]-a[1])*v)/max(1e-9, u*u+v*v)))
        return math.hypot(a[0]+h*u-p[0], a[1]+h*v-p[1])
    return min(one(a, b) for a, b in zip(xy, xy[1:]+xy[:1]))


def nearby(xy, area, margin=60):
    """테두리에 걸친 건물의 짝을 찾도록 60m 바깥까지 남긴다. 최종 포함 여부는 official.py가 정한다."""
    p = sum(q[0] for q in xy)/len(xy), sum(q[1] for q in xy)/len(xy)
    return contains(p, area) or gap(p, area) <= margin


def size(xy):
    return abs(sum(a[0]*b[1]-b[0]*a[1] for a, b in zip(xy, xy[1:]+xy[:1])))/2


if __name__ == '__main__':
    src = sys.argv[1]
    area = json.loads(Path(__file__).with_name('area.json').read_text(encoding='utf-8'))
    lon, lat = inverse(*forward(LON, LAT))
    assert abs(lon-LON) < 1e-9 and abs(lat-LAT) < 1e-9
    stems = sorted(n[:-4] for n in zipfile.ZipFile(src).namelist() if n.endswith('.shp'))
    with ProcessPoolExecutor(3) as pool:
        rows = [compact(r) for some in pool.map(part, [(src, s) for s in stems]) for r in some]
    rows = sorted((r for r in rows if len(r['xy']) >= 3 and size(r['xy']) >= 20 and nearby(r['xy'], area)), key=lambda r: r['id'])
    assert len({r['id'] for r in rows}) == len(rows)
    out = dict(source='https://www.vworld.kr/dtmk/dtmk_ntads_s002.do?svcCde=NA&dsId=18', title='국토교통부 GIS건물통합정보',
               date='2026-12-09', license='CC BY', rows=rows)
    Path(__file__).with_name('buildings-vworld.json').write_text(
        json.dumps(out, ensure_ascii=False, separators=(',', ':'))+'\n', encoding='utf-8', newline='\n')
    print(len(rows), '동', sum(r['registered'] for r in rows), '대장 연결')

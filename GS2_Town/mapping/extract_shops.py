"""공개 상가 ZIP에서 900m 안의 공개 상호와 건물 비교 자료만 남긴다."""
from pathlib import Path
import csv
import io
import json
import math
import sys
import zipfile

BASE = Path(__file__).resolve().parent
SOURCE = "https://www.data.go.kr/data/15083033/fileData.do"


def extract(path):
    shops = []
    with zipfile.ZipFile(path) as z:
        name = next(n for n in z.namelist() if "경기_202609" in n and n.endswith(".csv"))
        with z.open(name) as f:
            r = csv.reader(io.TextIOWrapper(f, encoding="utf-8-sig"))
            keys = next(r)
            x, z = keys.index('경도'), keys.index('위도')
            for row in r:
                try:
                    a, b = (float(row[x])-126.75402)*88179.68, (37.70792-float(row[z]))*110990.96
                except (ValueError, IndexError):
                    continue
                if math.hypot(a, b) > 900:
                    continue
                s = dict(zip(keys, row))
                # 소상공인시장진흥공단 개방 목록 중 학생이 거닐며 볼 수 있는 정보만 사용.
                if any(k in (s['상권업종소분류명']+s['상권업종중분류명']+s['상호명']) for k in
                       ('유흥', '주점', '주류', '모텔', '담배', '복권', '마사지', '노래방', '게임장',
                        '여관', '출장', '스웨디시', '성인', '맥주', '술집', '호프', '도박', '숙박')):
                    continue
                shops.append([round(a,2),round(b,2),s['상호명'],s['지점명'],s['상권업종소분류명'],
                              s['도로명주소'].replace('경기도 파주시 ',''),s['건물명'],s['동정보'],s['층정보']])
    shops.sort()
    print("반경 안 상호", len(shops))
    (BASE/'shops-sbiz.json').write_text(json.dumps(dict(source=SOURCE, date='2026-09-30',
        columns=['x','z','상호','지점','업종','도로명주소','건물명','동','층'],rows=shops),
        ensure_ascii=False, separators=(',',':'))+'\n',encoding='utf-8')


if __name__ == '__main__':
    extract(Path(sys.argv[1]))

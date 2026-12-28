"""공공데이터포털에서 내려받은 학교·공동주택의 공개 항목만 동네 이름과 대조한다."""
import csv
import io
import json
import math
import re
import sys
import zipfile
from pathlib import Path


def rows(raw):
    try:
        s=raw.decode('utf-8-sig')
    except UnicodeDecodeError:
        s=raw.decode('cp949')
    return csv.DictReader(io.StringIO(s))


def collect(flats, schools):
    out={'housingURL':'https://www.data.go.kr/data/15022129/fileData.do',
         'schoolURL':'https://www.data.go.kr/data/15021148/standard.do',
         'housing':{},'schools':{}}
    with zipfile.ZipFile(flats) as z:
        file=next(k for k in z.namelist() if k.endswith('.csv') and '공동주택' in k)
        for q in rows(z.read(file)):
            district=re.match(r'한[빛울]마을\d+단지',q['단지명'])
            if not district:
                continue
            if district[0].startswith('한울') and district[0] not in ('한울마을6단지','한울마을7단지','한울마을4단지'):
                continue
            out['housing'][district[0]]=dict(
                name=q['단지명'],address=q['소재지도로명주소'].removeprefix('경기도 파주시 '),
                date=q['데이터기준일자'],year=q['사용검사일자'][:4],range=q['층수'],blocks=q['동수'])
    for s in rows(schools.read_bytes()):
        if not s['소재지도로명주소'].startswith(('경기도 파주시 ','경기도 고양시 ')):
            continue
        try:
            delta=math.hypot((float(s['경도'])-126.75402)*88179.68,(37.70792-float(s['위도']))*110990.96)
        except ValueError:
            continue
        if delta>1050 or s['운영상태']!='운영':
            continue
        out['schools'][s['학교명']]=dict(address=s['소재지도로명주소'].removeprefix('경기도 파주시 '),
          date=s['데이터기준일자'])
    print(len(out['housing']),'단지',len(out['schools']),'학교')
    Path(__file__).with_name('places-public.json').write_text(
        json.dumps(out,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')


if __name__=='__main__':
    collect(*map(Path,sys.argv[1:]))

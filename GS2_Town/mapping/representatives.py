"""교사용 지도에서 초등학생이 알아보기 쉬운 가게와 간판을 고른다."""
import json
import re
from collections import Counter
from pathlib import Path


BRANDS = [(re.compile(pattern, re.I), label) for label, pattern in
          json.loads(Path(__file__).with_name('familiar.json').read_text(encoding='utf-8')).items()]
KIND_ORDER = ('market', 'snack', 'bakery', 'book', 'stationery', 'flowers', 'cafe', 'laundry',
              'salon', 'fruit', 'pharmacy', 'glasses', 'dining', 'estate', 'academy', 'other')
PENALTY = {1: 0, 2: 2, 3: 5}


def brand(name, kind=None):
    short = re.sub(r'\s+', '', name)
    if short == '코코' and kind not in (None, 'stationery'):
        return ''
    return next((label for pattern, label in BRANDS if pattern.match(short)), '')


def excluded(shop):
    name = re.sub(r'\s+', '', shop['name'])
    detail = shop.get('detail', '')
    if not name or shop['kind'] == 'estate':
        return True
    if '포차' in name and not re.search('떡볶|어묵|분식|김밥', name):
        return True
    if re.search(r'지사|산업|기업사|유통|상사|임대|^씨티타워\d+|^옥련바|^헤즈업', name):
        return True
    return bool(re.search(
        r'술집|주점|술상|혼술|맥주|이자카야|호맥|피맥|소주|와인바|칵테일|대포집|담배|성인|도박|포커|홀덤|'
        r'부동산|중개사|네일|왁싱|에스테틱|속눈썹|피부|골프|스크린|사무소|사무실|주식회사|'
        r'컴퍼니|에스테이트|협동조합|로지스|네트웍스|트레이딩|통합운송|업소명없음|타로|신점', name + detail))


def tier(shop):
    name, kind = shop['name'], shop['kind']
    detail = shop.get('detail', '')
    label = brand(name, kind)
    if re.search('독서실|스터디|학원|교습소|교육기관', name + detail) or kind == 'academy':
        return 2 if re.search('태권도|피아노|음악|미술|수영|발레|축구', name + detail) else 3
    if re.search('만두|중국집|중화요리|짜장|짬뽕|돈[가까]스|돈카츠|우동|국수|소바', name) or \
            re.search('중국집|돈가스|국수|일식 면', detail) or label in ('보배반점', '홍콩반점'):
        return 2
    if re.search('편의점|슈퍼마켓|분식|김밥|떡볶|버거|치킨|통닭|피자|토스트|아이스크림|빙수|와플|요거트|'
                 '빵집|베이커리|도넛|문구|완구|장난감|다이소|인형뽑기|서점|문고', name):
        return 1
    if label in ('배스킨라빈스', '설빙', '요아정', '요거프레소', '와플대학', '명랑핫도그', '코코 완구', '사과당'):
        return 1
    if kind in ('market', 'snack', 'bakery', 'stationery', 'book') and not re.search(
            '안경|오렌즈|샐러드|포케|슬로우캘리|헬키푸키|어반그린스|리토탈시스템|프로피싱', name):
        return 1
    if kind in ('cafe', 'flowers', 'glasses', 'laundry') or label == '오렌즈' or re.search(
            '카페|커피|꽃집|약국|안경|과일|세탁소|사진관|사진촬영|네컷|포토이즘', name + detail):
        return 2
    return 3


def floor_cost(floor):
    value = str(floor or '').strip().removesuffix('층')
    return {'1': 0, '': 1, '미상': 1, '모름': 1, '2': 2}.get(value, 3)


def sign_name(shop, sign, categories):
    name = shop['name'].strip()
    label = brand(name, shop['kind'])
    if label:
        return label
    if name == '코코':
        return name
    old = sign(shop)
    generic = old == categories[shop['kind']].split('·')[0]
    truncated = shop['kind'] == 'other' and len(name) > 11 and old == name.split(' ')[0][:10]
    if not generic and not truncated:
        return old
    # 지점 표기가 뚜렷할 때만 덜어 내고, 긴 상호는 뜻이 잘리지 않도록 그대로 둔다.
    raw = re.sub(r'\s*\([^()]+점\)$|\s+\S+점$|\s+(파주|운정|야당|한빛|일산)\S*$', '', name)
    raw = re.sub(r'(.{2,}?)(?:파주(?:운정)?|운정|야당|일산|한빛)(?:역|동패|한빛|호수공원|\d+단지)?점?$', r'\1', raw)
    return raw if 2 <= len(raw) <= 11 else name


def select(shops, picks, sign, categories):
    """종류가 다른 가게부터 담고, 남는 자리는 익숙한 가게로 채운다."""
    if len(shops) <= 1:
        return [s for s in shops if not excluded(s)]
    ranked = []
    for shop in shops:
        if excluded(shop):
            continue
        level = tier(shop)
        score = PENALTY[level] + floor_cost(shop.get('floor'))
        score -= 0.5 if brand(shop['name'], shop['kind']) else 0
        score -= 1 if shop['name'] in picks else 0
        ranked.append((score, KIND_ORDER.index(shop['kind']), shop['name'], level, shop))
    ranked.sort(key=lambda row: row[:3])
    result, names, counts = [], set(), Counter()
    for limit, maximum, levels in [(1, 4, (1, 2)), (2, 4, (1, 2)), (1, 2, (3,))]:
        for _, _, _, level, shop in ranked:
            if len(result) >= maximum:
                break
            if level not in levels or counts[shop['kind']] >= limit:
                continue
            label = re.sub(r'\s+', '', sign_name(shop, sign, categories)).casefold()
            if label in names:
                continue
            result.append(shop)
            names.add(label)
            counts[shop['kind']] += 1
    # 같은 종류에서 두 번째로 뽑힌 가게도 1층이나 층 미상의 1단계라면 대표 자리를 먼저 채운다.
    first = [s for _, _, _, level, s in ranked
             if level == 1 and floor_cost(s.get('floor')) <= 1 and s in result][:2]
    return first + [s for s in result if s not in first]

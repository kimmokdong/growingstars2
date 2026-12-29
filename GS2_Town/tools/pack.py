"""실행에 필요한 파일만 추려 한글 파일명과 함께 보존한다. 다른 프로젝트는 읽지 않는다."""
from hashlib import sha256
from pathlib import Path, PurePosixPath
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote
from posixpath import join, normpath
from zipfile import ZipFile, ZIP_DEFLATED
import json
import re
import sys

GAME = Path(__file__).resolve().parents[1]
ROOT = GAME.parent
NAME = GAME.name
BASE = ROOT / '보존본'
BASE.mkdir(exist_ok=True)
DIST = GAME / 'dist'
release = json.loads((DIST / 'release.json').read_text(encoding='utf-8'))
tag = '300m' if NAME == 'GS2_Demo01' else '운정'
build = release['hash']
kind = '소스와검수' if '--proof' in sys.argv else '실행'
archive = BASE / f'그로잉스타즈2_{tag}_{kind}_{build}.zip'
files = set()
# 학교 PC는 설치 권한이 없어도 HTML 두 장만 복사해 시험할 수 있다.
devices = []
if '--devices' in sys.argv and kind == '실행':
    for role in ('성능측정', '결과비교'):
        item = (GAME/'evidence'/'renewal'/'devices'/f'학교기기_한빛마을_{role}.html').resolve(strict=True)
        assert item.is_relative_to(GAME) and item.stat().st_size > 10000
        devices.append(item)

def include(file):
    file = file.resolve(strict=True)
    if not file.is_relative_to(ROOT) or not file.is_file():
        raise ValueError(file)
    files.add(file)

def tree(folder, skip=()):
    for p in sorted((GAME / folder).rglob('*')):
        if not p.is_file() or '__pycache__' in p.parts or any(s in p.as_posix() for s in skip):
            continue
        # 같은 폴더에서 여러 번 검사한다. 이번 빌드 이전의 임시 화면은 검수 자료에 넣지 않는다.
        if folder == 'evidence/verified' and p.stat().st_mtime_ns < issued:
            continue
        include(p)

issued = (DIST / 'release.json').stat().st_mtime_ns
for item in release['files']:
    src = DIST / item['name']
    assert src.resolve().is_relative_to(DIST) and sha256(src.read_bytes()).hexdigest() == item['sha256'], src
    include(src)
include(DIST / 'release.json')
tree('server')
for name in ['walk', 'map', 'campuses', 'crossings', 'railDeck', 'waterBridges', 'surfaces', 'mapPatch', 'pilotDistrict', 'lakePlan', 'daylight']:
    include(GAME / 'src/town' / (name + '.ts'))
tree('src/field/shared')
include(GAME / 'src/river/species.ts')
entry = '그로잉스타즈2_실행.cmd'
launcher = ROOT / entry
if tag == '300m' and (ROOT / '그로잉스타즈2_300m_실행.cmd').exists():
    launcher = ROOT / '그로잉스타즈2_300m_실행.cmd'
assert NAME.encode() in launcher.read_bytes()
# 별도 편집 중인 루트 HTML은 건드리지 않는다. 압축본의 바로 열기용 지도도 검증한 빌드에서 가져온다.
editor = DIST / 'building-map.html' if tag == '운정' else None
if editor:
    assert editor in files and editor.read_bytes() == (GAME / 'public/building-map.html').read_bytes()

if kind == '소스와검수':
    proof = json.loads((GAME / 'evidence/verified/results.json').read_text(encoding='utf-8'))
    assert proof['passed'] and proof['build'] == build, '전체 검증을 먼저 마쳐야 합니다.'
    for result in ['portable', 'report-check', 'inspection']:
        current = json.loads((GAME / ('evidence/' + result + '.json')).read_text(encoding='utf-8'))
        assert current['build'] == build and current['ok'], result
    if tag == '300m':
        for alias in ['그로잉스타즈2_300m_실행.cmd','300m_시연_안내.md']:
            include(ROOT / alias)
    for folder in ['src', 'public', 'mapping', 'test', 'school', 'town', 'tools']:
        tree(folder)
    # 식물 원본은 본게임 빌드에 필요하다. 실행판에는 dist에 담긴 부위와 사진만 들어간다.
    if (GAME / 'tools/plantAssets.ts').is_file():
        for folder in ['../plant-lab/src', '../plant-lab/assets']:
            tree(folder)
        for file in ['CREDITS.txt', 'tools/shots.json']:
            include(ROOT / 'plant-lab' / file)
    for file in ['README.md', 'package.json', 'package-lock.json', 'index.html', 'vite.config.ts', 'tsconfig.json']:
        include(GAME / file)
    for file in ['PROGRESS.md','아침에_먼저_보기.md','00_START_HERE.md','GS2_01_GamePlan.md','GS2_02_Codex_Prompt.md','GS2_03_Acceptance.md','05_Final_Plan.md','map/04_Map_Brief.md','map/Unjeong_300m.geojson','map/Unjeong_300m.overpassql','학교기기_확장판_성능측정.html','학교기기_측정결과_모아보기.html']:
        if (ROOT / file).is_file():
            include(ROOT / file)
    for folder in ['avatar', 'avatar-polish', 'creatures', 'town', 'rehearsal', 'verified', 'schoolday', 'seating/walk', 'hardware',
                   'clips', 'slow-device', 'slow-tuned', 'specimen', 'gallery-art', 'miniature', 'battle-end',
                   'profile', 'tv-art', 'print', 'stamps', 'devices', 'cohorts']:
        tree('evidence/' + folder, ['/four-sites-dev/','/issue','/failure','-failure','-failed','/stopped.json','-issue.', '/interim-',
                                    '/schoolday/initial/', '/snapshot/', '/town/draft/', '/battle-end/arenas/',
                                    '/battle-end/facing/', '/battle-end/final-source/'])
    tree('output/pdf')
    # 검수 화면에서 가리키는 영상과 원본, 외형 렌더 및 지연 진단을 추린다.
    for folder in ['arenas', 'river', 'gallery', 'greeting']:
        for video in (GAME / 'evidence' / folder).glob('*.mp4'):
            include(video)
            include(video.with_suffix('.json'))
    for photo in json.loads((GAME / 'evidence/portrait/camera.json').read_text(encoding='utf-8')):
        include(GAME / 'evidence/portrait' / (photo['name'] + '.jpg'))
    for sample in (GAME / 'evidence/encounters').glob('cover-*'):
        if sample.is_file():
            include(sample)
    include(GAME / 'evidence/duplicate/before/duplicate.json')
    for path in ['index.html','report-top.png','report-comparison.png','report-phone.png','report-private.png','report-public.png','report-film-phone.png','build.json',
                 'report-check.json','report-files.json','portable.json','inspection.json']:
        if (GAME / 'evidence' / path).exists():
            include(GAME / 'evidence' / path)
    for path in json.loads((GAME / 'evidence/report-files.json').read_text(encoding='utf-8')):
        leaf = (GAME / 'evidence' / path).resolve()
        assert leaf.is_relative_to(GAME) or leaf in {ROOT/'학교기기_확장판_성능측정.html', ROOT/'학교기기_측정결과_모아보기.html'}
        include(leaf)

notice = f'''그로잉스타즈 2 · {tag} · 로컬 실행판 · {build}

1. 압축을 폴더에 모두 풉니다. Windows와 Node.js 22.18 이상이 필요합니다.
2. 그로잉스타즈2_실행.cmd를 더블클릭하고 실행 창을 열어 둡니다.
3. 교실 TV에서 전체 화면, 학생 창에서 처음 등교 또는 체험 이어하기를 고릅니다. 교사 창에서 방송을 보낸 뒤 자유 활동을 엽니다.
4. E로 책상을 꾸미고 오늘의 교실에서 임무를 고릅니다. 별빛 타자를 연습하거나 정원 길 찾기를 선택하세요.
5. Space를 길게 눌러 걷고 문과 현관에서 E를 누르세요. 꽃밭에서 봄이에게 E로 말을 걸고 한 번 더 눌러 물을 줍니다.
6. M → 셔틀에서 산책 수첩의 명소를 고릅니다. 정류장까지 가서 E로 셔틀을 타고 도착한 명소에서 E로 관찰합니다.
7. 호수공원에는 여섯 개의 산책 도장이 있습니다. 억새 물결과 고래 물놀이터는 호수 동쪽 정류장에서 출발합니다.
8. Home으로 귀환해 오늘의 교실 → 하루 기록에서 수첩을 펼치고 일기를 보냅니다. 교사는 질문을 바꾸고 일기에 답장할 수 있습니다.
9. 교사의 ‘교실로 모이기’는 정리 시간 10초 후 학생을 자리에 돌려보냅니다.

운동장 밖은 하나의 필드입니다. 가까운 채집물과 학용품은 E로 살펴보세요. 상점은 풍경으로만 등장합니다.
차도 옆에서 횡단보도 안내가 뜨면 E를 누르고 Space를 길게 눌러 건넙니다. 실제 통학로 안내에는 쓰지 마세요.
연필 공격 J · 방향 회피 K · 별빛 비법 U · 가방 B · 학생증 I · 귀환 Home
저장 학급은 이 PC의 {NAME}/data/stars/에 기록됩니다. 옮길 때는 서버 종료 후 해당 폴더 전체를 복사하세요.
이 실행본에는 학급 저장 기록이 들어 있지 않습니다. 로그인 없이 역할을 바꾸는 가상 학급이므로 실제 학생 정보를 사용하지 마세요.
실행 도구 하단의 900m 시연반은 종료 시 초기화됩니다.
기본 주소는 http://127.0.0.1:5302/ 입니다. 포트가 다르면 실행 창에 표시된 주소를 사용하세요. 다른 PC에서는 접속할 수 없습니다.
학생 게임  http://127.0.0.1:5302/student?room=stars
교사 관리  http://127.0.0.1:5302/teacher?room=stars
교실 TV    http://127.0.0.1:5302/tv?room=stars
건물 지도  http://127.0.0.1:5302/building-map.html 또는 동봉한 그로잉스타즈2_건물지도.html
편집한 지도는 연 브라우저와 주소에 저장됩니다. ‘수정본 내보내기’로 JSON을 따로 보관하세요. 게임은 자동으로 바뀌지 않습니다.
지도 자료는 OpenStreetMap, 소상공인시장진흥공단, 파주시와 전국초중등학교위치표준데이터를 참고했습니다.
사용한 라이브러리와 자연물 고지는 {NAME}/dist/licenses/에 있습니다.
지도 도형 © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)
건물·기구와 보행은 게임용으로 추정·보완했습니다. 실제 현장의 통행 안내가 아닙니다.
'''

if devices:
    notice += """
학교 기기에서 미리 확인하기
1. 학교기기 폴더의 성능측정 HTML을 기기에서 Chrome으로 엽니다. 로컬 실행 도구가 필요 없습니다.
2. 자동 측정을 마치고 TXT를 저장합니다. 기기 이름에는 학생의 실명이나 학번을 쓰지 마세요.
3. 결과비교 HTML에서 저장한 파일을 함께 불러옵니다. 이 파일들은 서버로 전송되지 않습니다.
4. 8단지 상가와 문구점 거리의 24명 장면은 자유 미리보기입니다. 자동 측정 여섯 장면과 구분해서 보세요.
"""

# 자료 화면은 압축을 풀어 오프라인으로 본다. 링크 하나라도 빠지면 보존 파일을 만들지 않는다.
class References(HTMLParser):
    def __init__(self):
        super().__init__()
        self.local = set()

    def handle_starttag(self, tag, attrs):
        for key, value in attrs:
            if key not in {'src','href','poster','data-full'} or not value:
                continue
            parsed = urlsplit(value)
            if parsed.scheme or parsed.netloc or not parsed.path or parsed.path.startswith('/'):
                continue
            self.local.add(unquote(parsed.path))

if kind == '소스와검수':
    contents = {p.relative_to(ROOT).as_posix(): p for p in files}
    # 개발 PC에만 있는 비교판과 자기 자신을 가리키는 ZIP 링크는 보존본의 안내에서 뺀다.
    guide_file = ROOT / '아침에_먼저_보기.md'
    guide_text = guide_file.read_text(encoding='utf-8-sig')
    guide_lines = []
    for row in guide_text.splitlines():
        if row.startswith('[기본 300m판]'):
            row = '이 묶음에는 운정 본게임과 검수 자료가 들어 있습니다. 300m 초기판은 개발 PC에 별도 보존했습니다.'
        if row.startswith('[실행 파일 묶음]'):
            row = '[열한 곳의 탐험 엽서](GS2_Town/evidence/stamps/after.jpg)'
        guide_lines.append(row)
    guide_bytes = ('\n'.join(guide_lines)+'\n').encode('utf-8')
    assert build in guide_text and '(GS2_Town/evidence/index.html)' in guide_text
    doc_links = 0
    for document in ['아침에_먼저_보기.md', NAME + '/README.md', NAME + '/mapping/README.md',
                     NAME + '/evidence/devices/README.md', NAME + '/evidence/hardware/README.md']:
        raw = guide_bytes.decode('utf-8') if document == guide_file.name else contents[document].read_text(encoding='utf-8-sig')
        for ref in re.findall(r'\]\(([^)\n]+)\)',raw):
            url = urlsplit(ref.strip('<>'))
            if url.scheme or url.netloc or not url.path:
                continue
            key = normpath(join(str(PurePosixPath(document).parent),unquote(url.path)))
            if url.path.endswith('/'):
                assert any(p.startswith(key + '/') for p in contents), (document,key)
            else:
                assert key in contents or key == entry, (document, key)
            doc_links += 1
    print('안내 문서 5개 · 내부 연결',doc_links,'개 확인')
    pending = [NAME + '/evidence/index.html']
    visited = set()
    broken = set()
    links = 0
    while pending:
        current = pending.pop()
        if current in visited:
            continue
        visited.add(current)
        reader = References()
        reader.feed(contents[current].read_text(encoding='utf-8'))
        for ref in reader.local:
            key = normpath(join(str(PurePosixPath(current).parent),ref))
            if key not in contents or not contents[key].stat().st_size:
                broken.add(key)
            elif key.endswith('.html'):
                pending.append(key)
            links += 1
    assert not broken, '누락된 연결 ' + repr(sorted(broken))
    print('검수 화면', len(visited), '개 · 링크', links, '개 확인')
    assert not any('/snapshot/' in key or '/candidates/' in key for key in contents)
assert len(files) == len({p.relative_to(ROOT).as_posix().casefold() for p in files})
if '--preflight' in sys.argv:
    extras = [editor] if editor else []
    print('예상 파일',len(files)+len(devices)+len(extras)+2,'개 · 압축 전',sum(p.stat().st_size for p in [*files, *devices, *extras]),'바이트')
    sys.exit(0)
if archive.exists():
    raise FileExistsError('이미 보존된 파일은 덮어쓰지 않습니다. ' + str(archive))
with ZipFile(archive, 'x', compression=ZIP_DEFLATED, compresslevel=5) as z:
    z.write(launcher, entry)
    if editor:
        z.write(editor, '그로잉스타즈2_건물지도.html')
    for item in devices:
        z.write(item, '학교기기/' + item.name)
    z.writestr('실행안내.txt', notice.replace('\n','\r\n').encode('utf-8-sig'))
    for item in sorted(files):
        if kind == '소스와검수' and item == guide_file:
            z.writestr(item.name,guide_bytes)
        else:
            z.write(item, item.relative_to(ROOT).as_posix())
with ZipFile(archive) as z:
    assert not z.testzip()
    assert len(z.namelist()) == len(set(z.namelist()))
    if '--unpack-test' in sys.argv and kind == '실행':
        out = GAME / 'evidence' / 'portable' / build
        assert not out.exists()
        for p in z.namelist():
            assert (out/p).resolve().is_relative_to(out)
        z.extractall(out)
print(archive.name, len(z.namelist()), '개', archive.stat().st_size, '바이트')

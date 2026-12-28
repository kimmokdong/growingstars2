"""실행에 필요한 파일만 추려 한글 파일명과 함께 보존한다. 다른 프로젝트는 읽지 않는다."""
from hashlib import sha256
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
import json
import sys

GAME = Path(__file__).resolve().parents[1]
ROOT = GAME.parent
NAME = GAME.name
BASE = ROOT / '보존본'
BASE.mkdir(exist_ok=True)
DIST = GAME / 'dist'
release = json.loads((DIST / 'release.json').read_text(encoding='utf-8'))
tag = '300m' if NAME == 'GS2_Demo01' else '확장'
build = release['hash']
kind = '소스와검수' if '--proof' in sys.argv else '실행'
archive = BASE / f'그로잉스타즈2_{tag}_{kind}_{build}.zip'
files = set()

def include(file):
    file = file.resolve(strict=True)
    if not file.is_relative_to(ROOT) or not file.is_file():
        raise ValueError(file)
    files.add(file)

def tree(folder, skip=()):
    for p in sorted((GAME / folder).rglob('*')):
        if not p.is_file() or '__pycache__' in p.parts or any(s in p.as_posix() for s in skip):
            continue
        include(p)

for item in release['files']:
    src = DIST / item['name']
    assert src.resolve().is_relative_to(DIST) and sha256(src.read_bytes()).hexdigest() == item['sha256'], src
    include(src)
include(DIST / 'release.json')
tree('server')
entry = '그로잉스타즈2_실행.cmd'
launcher = ROOT / entry
if tag == '300m' and (ROOT / '그로잉스타즈2_300m_실행.cmd').exists():
    launcher = ROOT / '그로잉스타즈2_300m_실행.cmd'
assert NAME.encode() in launcher.read_bytes()

if kind == '소스와검수':
    proof = json.loads((GAME / 'evidence/verified/results.json').read_text(encoding='utf-8'))
    assert proof['passed'] and proof['build'] == build, '전체 검증을 먼저 마쳐야 합니다.'
    if tag == '300m':
        for alias in ['그로잉스타즈2_300m_실행.cmd','300m_시연_안내.md']:
            include(ROOT / alias)
    for folder in ['src', 'public', 'mapping', 'test', 'school', 'town', 'tools']:
        tree(folder)
    for file in ['README.md', 'package.json', 'package-lock.json', 'index.html', 'vite.config.ts', 'tsconfig.json']:
        include(GAME / file)
    for file in ['PROGRESS.md','아침에_먼저_보기.md','00_START_HERE.md','GS2_01_GamePlan.md','GS2_02_Codex_Prompt.md','GS2_03_Acceptance.md','05_Final_Plan.md','map/04_Map_Brief.md','학교기기_24명_성능측정.html']:
        if (ROOT / file).is_file():
            include(ROOT / file)
    for folder in ['avatar', 'school', 'town', 'rehearsal', 'verified', 'seating', 'hardware', 'clips']:
        tree('evidence/' + folder, ['/four-sites-dev/','/issue.png','/failure','-failure-'])
    for path in ['index.html','report-top.png','report-comparison.png','build.json','report-check.json','report-files.json','portable.json','first-link.json']:
        if (GAME / 'evidence' / path).exists():
            include(GAME / 'evidence' / path)
    for path in json.loads((GAME / 'evidence/report-files.json').read_text(encoding='utf-8')):
        leaf = (GAME / 'evidence' / path).resolve()
        assert leaf.is_relative_to(GAME)
        include(leaf)

notice = f'''그로잉스타즈 2 · {tag} 시연 · {build}

1. 압축을 폴더에 모두 풉니다. Windows와 Node.js 22.12 이상이 필요합니다.
2. 그로잉스타즈2_실행.cmd를 더블클릭하고 실행 창을 열어 둡니다.
3. 교실 TV에서 전체 화면, 학생 창에서 처음 등교 또는 체험 이어하기를 선택합니다.
4. M으로 곤충 관찰을 고르고 Space를 누른 채 걷습니다. 문과 현관에서 E를 누르세요.
5. 꽃밭에서 E로 시작합니다. 나비가 꽃에 내려앉으면 살금살금 다가가 멈춘 뒤 E로 포충망을 휘두릅니다.
6. 내 자리로 돌아와 E로 책상을 열고 나비 장식을 올린 다음 반에 공유하세요.

연필 공격 J · 방향 회피 K · 별빛 비법 U · 가방 B · 학생증 I · 귀환 Home
모든 기록은 이 PC의 가상 학급 메모리에만 남습니다. 실제 학생 정보를 사용하지 마세요.
게임 구동에 필요한 브라우저 주소가 실행 창에 표시됩니다. 다른 PC에서는 접속할 수 없습니다.
사용한 라이브러리와 자연물 고지는 {NAME}/dist/licenses/에 있습니다.
지도 도형 © OpenStreetMap contributors, ODbL (https://www.openstreetmap.org/copyright)
건물·기구와 보행은 게임용으로 추정·보완했습니다. 실제 현장의 통행 안내가 아닙니다.
'''

if archive.exists():
    raise FileExistsError('이미 보존된 파일은 덮어쓰지 않습니다. ' + str(archive))
with ZipFile(archive, 'x', compression=ZIP_DEFLATED, compresslevel=5) as z:
    z.write(launcher, entry)
    z.writestr('실행안내.txt', notice.replace('\n','\r\n').encode('utf-8-sig'))
    for item in sorted(files):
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
print(archive.name, len(files)+2, '개', archive.stat().st_size, '바이트')

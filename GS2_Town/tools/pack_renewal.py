"""900m 월드 제작본을 복원할 수 있도록 소스·지도 자료·선별 검수를 함께 보존한다.

python tools/pack_renewal.py --dry-run      파일 쓰기와 빌드 없이 목록과 보류 사유 확인
python tools/pack_renewal.py                현재 배포판의 제작본을 한 번만 생성
python tools/pack_renewal.py --unpack-test  새 보존본 생성과 격리 복원 빌드까지 함께 실행
"""
import argparse
from collections import Counter
from hashlib import sha256
from html.parser import HTMLParser
import json
import os
from pathlib import Path, PurePosixPath
from posixpath import dirname, join, normpath
import re
import shutil
import stat
import subprocess
import sys
from unicodedata import normalize
from urllib.parse import unquote, urlsplit
from zipfile import ZIP_DEFLATED, ZipFile

GAME = Path(__file__).resolve().parents[1]
ROOT = GAME.parent
NAME = 'GS2_Town'
QA = NAME + '/evidence/renewal/'
FACE = NAME + '/evidence/face-refine/'
INDEX = QA + 'index.html'
RESULTS = QA + 'final/verified/results.json'
MAP = '그로잉스타즈2_건물지도.html'
MANIFEST = 'manifest.json'
NOTICE = '복원안내.txt'

# 루트와 편집 자료는 명시한 파일만 읽는다. 사용자 내보내기와 다운로드 폴더는 탐색하지 않는다.
ROOT_FILES = (
    MAP, 'PROGRESS.md', '아침에_먼저_보기.md', '그로잉스타즈2_실행.cmd',
    '00_START_HERE.md', '05_Final_Plan.md', 'GS2_01_GamePlan.md', 'GS2_02_Codex_Prompt.md',
    'GS2_03_Acceptance.md', 'map/04_Map_Brief.md', 'map/Unjeong_300m.geojson',
    'map/Unjeong_300m.overpassql',
)
CONFIG = ('index.html', 'README.md', 'package.json', 'package-lock.json', 'tsconfig.json', 'vite.config.ts')
SOURCE = {'src', 'test', 'server', 'tools', 'public', 'town', 'school'}
MAPPING = {
    'Unjeong_300m.geojson', 'Unjeong_300m.overpassql', 'Unjeong_900m.overpassql',
    'overpass-source.json', 'overpass-source.meta.json', 'overpass-900.json', 'overpass-900.meta.json',
    'projected.json', 'projected900.json', 'shops.overpassql', 'shops.osm.json', 'shops-sbiz.json',
    'shop-picks.json', 'places-public.json', 'public-inputs.json', 'README.md', 'editor.html',
}
CROSSINGS = {'east-crossings.json', 'east-extra-crossings.json', 'west-crossings.json'}
SKIP_DIRS = {
    'node_modules', 'dist', '__pycache__', 'snapshot', 'candidates', 'restore', 'portable-check',
    'private', 'secrets', 'userdata', 'profiles', 'downloads', 'temp', 'tmp', 'backups', 'edits',
}
SKIP_FILES = {
    'facades-preview.json', 'test-edits.json', 'edits.json', 'edit.json', 'sample.html',
    'cookies.json', 'storage-state.json', 'storage.json', 'credentials.json', 'secrets.json',
}
CODE_EXT = {'.ts', '.tsx', '.js', '.mjs', '.cjs', '.css', '.html', '.md', '.py', '.json', '.txt',
            '.svg', '.glb', '.webp', '.png', '.jpg', '.jpeg', '.woff2', '.geojson', '.overpassql'}
PROOF_EXT = {'.png', '.jpg', '.jpeg', '.webp', '.svg', '.html', '.css', '.json', '.txt', '.md',
             '.pdf', '.mp4', '.webm', '.gif', '.woff2'}
RESERVED = re.compile(r'^(?:NUL|CON|AUX|PRN|COM[1-9¹²³]|LPT[1-9¹²³])(?:\.|$)', re.I)


def check(ok, message):
    if not ok:
        raise ValueError(message)


def valid_name(key):
    # ZIP과 Windows에서 같은 경로로 해석되는 정상적인 상대 이름만 사용한다.
    check(isinstance(key, str) and key and not re.search(r'[\\:<>"|?*\x00-\x1f]', key), f'잘못된 경로 {key!r}')
    for part in key.split('/'):
        check(part and not part.endswith(('.', ' ')) and not RESERVED.match(part), f'잘못된 경로 {key!r}')
    return key


def local(base, key):
    path = base
    for part in valid_name(key).split('/'):
        path = path / part
        try:
            info = path.lstat()
        except FileNotFoundError:
            continue
        check(not stat.S_ISLNK(info.st_mode) and
              not getattr(info, 'st_file_attributes', 0) & stat.FILE_ATTRIBUTE_REPARSE_POINT,
              f'링크나 정션을 통과할 수 없습니다. {path}')
    return path


def unique(names):
    names = list(names)
    check(len(names) == len({normalize('NFC', valid_name(k)).casefold() for k in names}),
          '중복되거나 Windows에서 충돌하는 파일명이 있습니다.')


def excluded(key):
    parts = key.casefold().split('/')
    name = parts[-1]
    return (any(s.startswith('.') or s in SKIP_DIRS for s in parts) or name in SKIP_FILES
            or name.endswith(('.pyc', '.pyo', '.zip', '.csv', '.bak', '.tmp', '.log', '-edits.json'))
            or name.startswith(('synthetic-', 'facades-preview', 'private-', 'secret-', 'user-edits')))


def digest(data):
    return sha256(data).hexdigest()


def encoded(obj):
    return (json.dumps(obj, ensure_ascii=False, indent=2) + '\n').encode('utf-8')


def read_release(game):
    raw = local(game, 'dist/release.json').read_bytes()
    release = json.loads(raw)
    files, tag = release['files'], release['hash']
    check(re.fullmatch(r'[0-9a-f]{14}', tag) and files, '배포 목록 또는 해시가 잘못되었습니다.')
    serialized = json.dumps(files, ensure_ascii=False, separators=(',', ':')).encode('utf-8')
    check(digest(serialized)[:14] == tag, '배포 목록이 tools/build.mjs의 해시와 다릅니다.')
    unique(row['name'] for row in files)
    for row in files:
        path = local(game, 'dist/' + valid_name(row['name']))
        check(path.is_file() and path.stat().st_size == row['bytes'] and digest(path.read_bytes()) == row['sha256'],
              f'배포 파일 불일치 {path}')
    return release, digest(raw)


def relative_link(page, ref):
    url = urlsplit(ref.strip())
    if url.scheme or url.netloc or not url.path or url.path.startswith('/'):
        return None
    path = unquote(url.path, errors='strict')
    return valid_name(normpath(join(dirname(page), path)))


class References(HTMLParser):
    """로컬 상대 경로만 수집한다. HTML이나 스크립트를 실행하지 않는다."""
    def __init__(self):
        super().__init__()
        self.refs = set()
        self.styling = False

    def handle_starttag(self, tag, attrs):
        self.styling = tag == 'style'
        for key, value in attrs:
            if not value:
                continue
            if key in {'src', 'href', 'poster', 'data-full', 'data-src', 'data-href', 'data-poster',
                       'data-image', 'data-file', 'data-thumb'} or tag == 'object' and key == 'data':
                self.refs.add(value)
            elif key == 'srcset' and 'data:' not in value:
                self.refs.update(s.strip().split()[0] for s in value.split(',') if s.strip())
            elif key == 'style':
                self.css(value)

    def handle_endtag(self, tag):
        if tag == 'style':
            self.styling = False

    def handle_data(self, data):
        if self.styling:
            self.css(data)

    def css(self, data):
        self.refs.update(re.findall(r"""url\(\s*['"]?([^)'"]+)['"]?\s*\)""", data, re.I))


class Plan:
    def __init__(self, release, release_sha):
        self.release = release
        self.release_sha = release_sha
        self.tag = release['hash']
        self.files = {}
        self.pending = []
        self.links = set()
        self.pages = set()

    def add(self, key, missing_ok=False):
        if key in self.files:
            return
        check(not excluded(key), f'제외 대상에 연결되었습니다. {key}')
        path = local(ROOT, key)
        if missing_ok and not path.is_file():
            self.pending.append('생성 대기 ' + key)
            return
        check(path.is_file(), '필수 파일 없음 ' + key)
        self.files[key] = path.read_bytes()

    def source(self):
        for path in ROOT_FILES:
            self.add(path)
        for file in CONFIG:
            self.add(NAME + '/' + file)
        for base in ('', NAME + '/'):
            for name in ('LICENSE', 'LICENSE.txt', 'LICENSE.md'):
                if local(ROOT, base + name).is_file():
                    self.add(base + name)
        for folder in sorted(SOURCE):
            self.tree(NAME + '/' + folder)
        for name in sorted(MAPPING):
            self.add(NAME + '/mapping/' + name)
        for item in local(GAME, 'mapping').iterdir():
            if item.suffix == '.py' or item.name.endswith('.schema.json'):
                self.add(NAME + '/mapping/' + item.name)
        for key in ('tools/build.mjs', 'tools/pack_renewal.py', 'server/main.mjs', 'src/town/retail.json',
                    'src/town/complex.json', 'public/map/outer.json', 'public/map/town.json',
                    'public/map/links.json', 'public/licenses/libraries.txt', 'public/licenses/nature.txt',
                    'public/licenses/places.txt', 'public/building-map.html'):
            check(NAME + '/' + key in self.files, '구성 누락 ' + key)
        check(self.files[MAP] == self.files[NAME + '/public/building-map.html'], '편집 지도 두 사본이 다릅니다.')
        # 사용자가 내보낸 수정본을 찾지 않고 원본 HTML에 내장된 공개 자료만 확인한다.
        source = re.search(rb'<script type="application/json" id="source">(.*?)</script>', self.files[MAP], re.S)
        check(source, '건물 지도의 편집 기초 자료를 찾지 못했습니다.')
        embedded = json.loads(source[1])
        check(embedded.get('schema') and embedded.get('buildings') and 'edits' not in embedded,
              '편집 원본의 스키마와 건물 목록을 확인하세요.')
        self.editor = dict(path=MAP, template=NAME + '/mapping/editor.html', schema=embedded['schema'],
                           sourceSha256=digest(source[1]), buildings=len(embedded['buildings']))
        hashes = {row['name']: row['sha256'] for row in self.release['files']}
        prefix = NAME + '/public/'
        for key, data in self.files.items():
            if key.startswith(prefix) and hashes.get(key[len(prefix):]) != digest(data):
                self.pending.append('배포본 갱신 대기 ' + key)

    def tree(self, key):
        for child in sorted(local(ROOT, key).iterdir()):
            name = key + '/' + child.name
            if excluded(name):
                continue
            path = local(ROOT, name)
            if path.is_dir():
                self.tree(name)
            elif path.suffix.lower() in CODE_EXT:
                self.add(name)
            else:
                raise ValueError('보존 여부를 확인할 확장자 ' + name)

    def compare(self):
        # 비교판은 JS에서 12개 탭의 이미지 주소를 조합한다. 실제 표시 열을 모두 보존한다.
        page = FACE + 'compare.html'
        self.add(page)
        tabs = re.search(r'const pages\s*=\s*\{([^}]+)\}', self.files[page].decode('utf-8-sig'))
        check(tabs, '얼굴 비교 화면의 탭 목록을 찾지 못했습니다.')
        names = re.findall(r'(\w+)\s*:', tabs[1])
        check({'hero', 'profiles', 'hud', 'class', 'id', 'field'} <= set(names), '얼굴 비교 탭 구성이 달라졌습니다.')
        for name in names:
            dirs = ('old-game', 'new-game') if name in ('class', 'id', 'field') else ('after', 'reference')
            if 'after' in dirs and name != 'hud':
                dirs += ('before',)
            for folder in dirs:
                key = FACE + folder + '/' + name + '.png'
                self.add(key)
                self.links.add((page, key))
        for path in ('check.mjs', 'before-compare.png', 'after-compare.png', 'before/counts.json',
                     'after/counts.json', 'reference/counts.json', 'old-game/world.json', 'new-game/world.json',
                     'old-game/browser.json', 'new-game/browser.json'):
            self.add(FACE + path)

    def linked(self, page, target):
        if target not in self.files:
            check(target.startswith((QA, FACE, NAME + '/output/pdf/')) and
                  (PurePosixPath(target).suffix.lower() in PROOF_EXT or target == QA + 'review.js'), f'선별 범위 밖 연결 {page} → {target}')
            self.add(target, missing_ok=True)
        if target in self.files:
            check(self.files[target], '빈 검수 자료 ' + target)
            self.links.add((page, target))

    def evidence(self):
        self.compare()
        for name in sorted(CROSSINGS):
            self.add(QA + name)
        for file in local(ROOT, QA.rstrip('/')).glob('*.json'):
            # 별도 수정본은 조사 데이터로 간주하지 않는다.
            if not excluded(file.name) and (file.name.startswith(('east-', 'west-', 'portable.', 'report-', 'index-'))
                                           or re.fullmatch(r'[a-f0-9]{14}\.json', file.name)):
                self.add(QA + file.name)
        self.add(RESULTS, missing_ok=True)
        if RESULTS in self.files:
            result = json.loads(self.files[RESULTS])
            if not (result.get('passed') is True and result.get('build') == self.tag and result.get('tests')
                    and all(test.get('exit') == 0 for test in result['tests'])):
                self.pending.append('현 배포판 전체 검증 대기 ' + RESULTS)
        # 보존본에서도 브라우저 검수·24명 시험·영상의 버전을 따로 확인할 수 있게 한다.
        for name in ('final/street-tour.mp4', 'final/street-tour.json', 'final/pages24/results.json',
                     'final/tour-activity/results.json', 'review-check/result.json', 'portable.json',
                     'hardware/sample.txt', 'hardware/stores.json', 'editor84/signs/results.json',
                     'final/dodge-battle/results.json', 'final/dodge-arena1/results.json'):
            self.add(QA + name, missing_ok=True)
        for name, field in (('portable.json', 'ok'), ('final/pages24/results.json', 'passed'),
                            ('final/tour-activity/results.json', 'passed'), ('final/street-tour.json', 'passed'),
                            ('hardware/stores.json', 'passed'), ('editor84/signs/results.json', 'passed'),
                            ('review-check/result.json', 'pass')):
            if QA + name not in self.files:
                continue
            proof = json.loads(self.files[QA + name])
            if proof.get(field) is not True or proof.get('build') != self.tag:
                self.pending.append('현재 빌드의 검증 기록 대기 ' + name)
            if name == 'final/street-tour.json' and QA + 'final/street-tour.mp4' in self.files:
                check(digest(self.files[QA + 'final/street-tour.mp4']) == proof['sha256'], '녹화본과 검사 기록 불일치')
        # 녹화 중간 파일이나 사용자 데이터를 통째로 담지 않는다.
        for suffix in ('class-24', 'seated', 'late', 'teacher', 'tv', 'notice', 'returned'):
            self.add(QA + 'final/pages24/' + suffix + '.png', missing_ok=True)
        self.add(INDEX, missing_ok=True)
        # 안내 문서는 원문을 유지하고 이번 변경에 대한 사진 링크를 따라간다.
        for doc in ('PROGRESS.md', '아침에_먼저_보기.md', NAME + '/README.md', NAME + '/mapping/README.md'):
            for ref in re.findall(r'\]\(([^)\n]+)\)', self.files[doc].decode('utf-8-sig')):
                path = relative_link(doc, ref.strip('<>'))
                if path and path.startswith((QA, FACE)) and PurePosixPath(path).suffix.lower() in PROOF_EXT:
                    self.linked(doc, path)
        queue = [key for key in self.files if key.startswith((QA, FACE)) and key.endswith('.html')]
        while queue:
            page = queue.pop()
            if page in self.pages:
                continue
            self.pages.add(page)
            scan = References()
            text = self.files[page].decode('utf-8-sig')
            if page.endswith('.css'):
                scan.css(text)
            else:
                scan.feed(text)
                scan.close()
            for ref in sorted(scan.refs):
                path = relative_link(page, ref)
                if path:
                    self.linked(page, path)
                    if path in self.files and path.endswith(('.html', '.css')) and path.startswith((QA, FACE)):
                        queue.append(path)

    def document(self):
        self.files[NOTICE] = (f"""그로잉스타즈 2 · 900m 월드 제작본 · {self.tag}

압축을 빈 폴더에 모두 풀고 GS2_Town에서 원래 사용한 Node.js 버전으로 npm ci 후 npm run build를 실행하세요.
dist/release.json의 hash 값이 {self.tag}인지 확인하세요. manifest.json에 배포 파일과 보존 파일의 크기 및 SHA-256이 있습니다.
재빌드가 끝나면 루트의 그로잉스타즈2_실행.cmd 또는 GS2_Town에서 npm start로 시작합니다.

검수 화면은 GS2_Town/evidence/renewal/index.html과 GS2_Town/evidence/face-refine/compare.html입니다.
‘산책 영상’으로 8개 구간을 골라 재생하세요. MP4에는 음악이나 녹음이 없습니다.
24명 부하는 한 PC에서 확인했습니다. 학교 기기별 측정과 기록 비교는 GS2_Town/evidence/renewal/devices에서 실행합니다.
동네 조사 원본과 편집기 구성은 GS2_Town/mapping/README.md, 게임용 자료는 GS2_Town/public/map을 확인하세요.
지도 편집용 파일은 {MAP}입니다. 개인이 브라우저에 저장한 수정본과 합성 시험 수정본은 포함하지 않았습니다.
원본 대용량 CSV·ZIP 대신 공개 항목만 추출한 JSON을 동봉합니다. 과거 진행 기록의 별도 보존본과 외부 링크는 이 묶음에서 제외했습니다.
""").replace('\n', '\r\n').encode('utf-8-sig')
        rows = [dict(name=k, bytes=len(v), sha256=digest(v)) for k, v in sorted(self.files.items())]
        public_data = [r['name'] for r in rows if r['name'].startswith(
            ('map/', NAME + '/mapping/', NAME + '/public/map/', NAME + '/public/licenses/', NAME + '/src/town/'))
            and r['name'].endswith(('.json', '.geojson', '.overpassql', '.txt'))]
        tests = json.loads(self.files.get(RESULTS, b'{}'))
        self.files[MANIFEST] = encoded(dict(
            schema='gs2.renewal-source.v1', build=self.tag, node=tests.get('node'),
            releaseSha256=self.release_sha, release=self.release['files'], files=rows,
            data=dict(inputs=public_data, editor=self.editor,
                      crossingFixtures=sorted(k for k in self.files if k.startswith((QA + 'east-', QA + 'west-')))),
            verification=dict(index=INDEX, result=RESULTS, compare=FACE + 'compare.html', links=len(self.links))))
        unique(self.files)


def restore_path(plan):
    for part in ('evidence', 'evidence/renewal', 'evidence/renewal/restore'):
        check(not local(GAME, part + '/node_modules').exists(), '복원 경로에 별도 의존성이 있습니다. ' + part)
    folder = local(GAME, 'evidence/renewal/restore/' + plan.tag)
    check(not folder.exists(), '기존 복원 폴더를 사용하지 않습니다. ' + str(folder))
    check(local(GAME, 'node_modules/vite/package.json').is_file(), '본체에 설치된 Vite를 찾을 수 없습니다.')
    return folder


def verify_archive(archive, plan, unpack):
    # 지금 만든 항목과 경로, 바이트가 일치하는 경우에만 새 폴더에 기록한다. extractall은 사용하지 않는다.
    folder = restore_path(plan) if unpack else None
    with ZipFile(archive, 'r') as packed:
        unique(packed.namelist())
        check(set(packed.namelist()) == set(plan.files), '보존본 목록이 원본과 다릅니다.')
        if folder:
            folder.mkdir(parents=True, exist_ok=False)
            check(folder.resolve(strict=True) == folder, '복원 폴더 경로 변경 감지')
        for entry in packed.infolist():
            key = entry.filename
            check(entry.file_size == len(plan.files[key]), '보존 크기 불일치 ' + key)
            data = packed.read(entry)
            check(data == plan.files[key], '보존 파일 불일치 ' + key)
            if folder:
                target = local(folder, key)
                target.parent.mkdir(parents=True, exist_ok=True)
                with target.open('xb') as out:
                    out.write(data)
    if not folder:
        return
    project = local(folder, NAME)
    check(project.resolve(strict=True) == project and project != GAME and not local(project, 'dist').exists(),
          '빌드 대상이 신규 복원본이 아닙니다.')
    # Vite 7은 가까운 node_modules 안에 설정 모듈을 임시로 쓴다. 빈 디렉터리만 복원본에 두면
    # 패키지는 상위의 기존 설치에서 읽고 .vite-temp는 이 복원본 안에 쓴다.
    local(project, 'node_modules').mkdir()
    temp = local(project, 'tmp')
    temp.mkdir()
    env = os.environ.copy()
    for key in ('NODE_OPTIONS', 'NODE_COMPILE_CACHE', 'NODE_PATH', 'NODE_ENV', 'VITE_CJS_TRACE'):
        env.pop(key, None)
    env.update(TMP=str(temp), TEMP=str(temp), TMPDIR=str(temp), NODE_DISABLE_COMPILE_CACHE='1')
    node = shutil.which('node')
    check(node, 'Node.js를 찾을 수 없습니다.')
    subprocess.run([node, 'tools/build.mjs'], cwd=project, env=env, check=True)
    rebuilt, sha = read_release(project)
    if rebuilt != plan.release or sha != plan.release_sha:
        expected = {q['name']: q['sha256'] for q in plan.release['files']}
        actual = {q['name']: q['sha256'] for q in rebuilt['files']}
        changed = sorted(k for k in expected.keys() | actual.keys() if expected.get(k) != actual.get(k))
        raise ValueError(f"복원 빌드가 다릅니다. {plan.tag} → {rebuilt['hash']} · 차이 {changed[:15]}")
    check(digest(local(GAME, 'dist/release.json').read_bytes()) == plan.release_sha, '본체 배포 목록 변경 감지')
    print('복원본 일치', plan.tag, '· 배포 파일', len(rebuilt['files']), '개 ·', project)


def main():
    if not sys.stdout.isatty():
        sys.stdout.reconfigure(encoding='utf-8')
    cli = argparse.ArgumentParser(description='그로잉스타즈 2 · 900m 월드 제작본 보존')
    cli.add_argument('--dry-run', action='store_true', help='쓰기와 빌드 없이 포함 목록 및 보류 사유 확인')
    cli.add_argument('--unpack-test', action='store_true', help='생성 후 신규 폴더에 복원하고 배포 SHA-256 재검증')
    args = cli.parse_args()
    check(GAME.name == NAME, 'GS2_Town 전용 도구입니다.')
    plan = Plan(*read_release(GAME))
    archive = local(ROOT, f'보존본/그로잉스타즈2_900m_월드제작_{plan.tag}.zip')
    plan.source()
    plan.evidence()
    plan.document()
    if archive.exists():
        plan.pending.append('기존 보존본은 덮어쓰지 않습니다. ' + archive.name)
    if args.unpack_test:
        restore_path(plan)
    check(digest(local(GAME, 'dist/release.json').read_bytes()) == plan.release_sha, '검사 중 본체 배포 목록 변경')
    total = sum(map(len, plan.files.values()))
    groups = Counter(key.split('/')[1] if key.startswith(NAME + '/') and key.count('/') > 1 else '루트·설정'
                     for key in plan.files)
    print('미리보기' if args.dry_run else '보존 대상', archive.relative_to(ROOT))
    print('편집 원본', plan.editor['schema'], '· 건물', plan.editor['buildings'], '개')
    print(f"배포 {len(plan.release['files'])}개 SHA-256 확인 · {len(plan.files)}개 · 압축 전 {total / 1048576:.2f} MiB")
    print('묶음', ' · '.join(f'{k} {v}' for k, v in sorted(groups.items())))
    print('검수 화면', len(plan.pages), '개 · 내부 참조', len(plan.links), '건 · 경로 시험', ', '.join(sorted(CROSSINGS)))
    if plan.pending:
        print('보류', len(plan.pending), '건')
        for reason in plan.pending[:12]:
            print('-', reason)
    if args.dry_run:
        print('미리보기 완료 · 파일 생성과 복원 빌드를 실행하지 않았습니다.')
        return
    check(not plan.pending, '보류 항목을 확인한 뒤 다시 실행하세요.')
    archive.parent.mkdir(exist_ok=True)
    with ZipFile(archive, 'x', compression=ZIP_DEFLATED, compresslevel=5) as packed:
        for name, data in sorted(plan.files.items()):
            packed.writestr(name, data)
    verify_archive(archive, plan, args.unpack_test)
    print('보존본 확인', archive.name, '·', archive.stat().st_size, '바이트')


if __name__ == '__main__':
    main()

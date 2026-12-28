"""작은 실행용 묶음과 소스 검수용 묶음이 동일한 게임을 담았는지 확인한다."""
import json
import re
from hashlib import sha256
from pathlib import Path, PurePosixPath
from zipfile import ZipFile
from posixpath import normpath, join
from html.parser import HTMLParser
from urllib.parse import urlsplit, unquote

game = Path(__file__).resolve().parents[1]
folder = game.parent / '보존본'
rel = json.loads((game / 'dist/release.json').read_text(encoding='utf-8'))
tag = '300m' if game.name == 'GS2_Demo01' else '900m'
def archive(kind):
    return folder / f'그로잉스타즈2_{tag}_{kind}_{rel["hash"]}.zip'

class Pointers(HTMLParser):
    def __init__(self):
        super().__init__()
        self.links = set()

    def handle_starttag(self, name, pairs):
        for key, value in pairs:
            if key not in ['src', 'href', 'poster', 'data-full'] or not value:
                continue
            u = urlsplit(value)
            if u.scheme or u.netloc or not u.path or u.path.startswith('/'):
                continue
            self.links.add(unquote(u.path))

result = dict(build=rel['hash'], checked=0, files=[])
with ZipFile(archive('실행')) as play, ZipFile(archive('소스와검수')) as proof:
    names = set(proof.namelist())
    for z in [play, proof]:
        items = z.namelist()
        assert len(items) == len({p.casefold() for p in items})
        assert all('..' not in PurePosixPath(p).parts and not p.startswith('/') and ':' not in p for p in items)
        result['files'].append(dict(name=Path(z.filename).name, entries=len(items), size=Path(z.filename).stat().st_size))
    for p in play.namelist():
        assert p in names and play.read(p) == proof.read(p), p
        result['checked'] += 1
    for f in rel['files']:
        key=game.name + '/dist/' + f['name']
        assert sha256(play.read(key)).hexdigest() == f['sha256']
    assert not any('node_modules/' in p for p in names)
    assert not any('evidence/' in p or '/test/' in p for p in play.namelist())
    root = game.name + '/evidence/'
    summary = json.loads(proof.read(root+'verified/results.json'))
    assert summary['passed'] and summary['build'] == rel['hash']
    assert all(q['exit'] == 0 for q in summary['tests'])
    for q in summary['tests']:
        assert root+'verified/'+q['label']+'.txt' in names
    assert not any('-failure' in k or 'stopped.json' in k for k in names if k.startswith(root+'verified/'))
    assert sha256(proof.read(game.name+'/output/pdf/등교와_반_전시.pdf')).hexdigest()==json.loads(proof.read(root+'inspection.json'))['paper']
    for label in ['report-check','portable','inspection']:
        check = json.loads(proof.read(root + label + '.json'))
        assert check['build'] == rel['hash'] and check['ok'], label
    assert {'학교기기_확장판_성능측정.html','학교기기_측정결과_모아보기.html'} <= names
    assert not any('/candidates/' in name or '/snapshot/' in name for name in names)
    for item in ['src/game.ts','server/main.mjs','package-lock.json','dist/release.json']:
        assert game.name + '/' + item in names
    guide = proof.read('아침에_먼저_보기.md').decode('utf-8-sig')
    assert rel['hash'] in guide and '](보존본/' not in guide
    for page in ['아침에_먼저_보기.md', game.name+'/README.md', game.name+'/mapping/README.md',
                 root+'hardware/README.md', root+'devices/README.md']:
        for ref in re.findall(r'\]\(([^)\n]+)\)',proof.read(page).decode('utf-8-sig')):
            url = urlsplit(ref.strip('<>'))
            if url.scheme or url.netloc or not url.path:
                continue
            key = normpath(join(str(PurePosixPath(page).parent),unquote(url.path)))
            if url.path.endswith('/'):
                assert any(p.startswith(key+'/') for p in names), (page,key)
            else:
                assert key in names and proof.getinfo(key).file_size > 0, (page,key)
            result['checked'] += 1
    walk = [root+'index.html']
    seen = set()
    while walk:
        current = walk.pop()
        if current in seen:
            continue
        page = Pointers()
        page.feed(proof.read(current).decode('utf-8'))
        seen.add(current)
        for ref in page.links:
            key = normpath(join(str(PurePosixPath(current).parent),ref))
            assert key in names and proof.getinfo(key).file_size, key
            if key.endswith('.html') and key not in seen:
                walk.append(key)
            result['checked'] += 1
result['ok'] = True
out = json.dumps(result, ensure_ascii=False, indent=2)
(game / 'evidence/package-check.json').write_text(out,encoding='utf-8')
print(out)

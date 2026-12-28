"""기존 건물 원본과 교사 수정 이력은 그대로 두고 환경 편집 레이어를 내장한다."""
from pathlib import Path

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent

def template():
    source = (HERE/'editor.html').read_text(encoding='utf-8')
    script = (HERE/'environment-editor.js').read_text(encoding='utf-8')
    plan = (ROOT/'src/town/environment.json').read_text(encoding='utf-8').strip()
    assert source.count('/* 환경 배치 */') == script.count('__ENVIRONMENT__') == 1
    return source.replace('/* 환경 배치 */', script.replace('__ENVIRONMENT__', plan.replace('<', r'\u003c')))

if __name__ == '__main__':
    for dest in [ROOT.parent/'그로잉스타즈2_건물지도.html', ROOT/'public/building-map.html', ROOT/'evidence/map-pilot/editor.html']:
        if not dest.exists():
            continue
        previous = dest.read_text(encoding='utf-8-sig')
        raw = previous.split('id="source">',1)[1].split('</script>',1)[0]
        page = template().replace('__DATA__',raw)
        if dest.name == 'editor.html':
            info = previous.split('let review=null\nreview=',1)[1].split('\n',1)[0]
            tool = (HERE/'pilot-editor.js').read_text(encoding='utf-8')
            page = page.replace('/* 검수 도구 */','review='+info+'\n'+tool)
        dest.write_text(page,encoding='utf-8',newline='\n')

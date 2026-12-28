"""최적화 전후의 원본 스크린샷에서 정적인 배경만 표본 비교한다. PNG에는 쓰지 않는다."""
from pathlib import Path
import json

import numpy as np
from PIL import Image

evidence = Path(__file__).resolve().parents[1] / 'evidence'
first = evidence / 'slow-device'
cut = evidence / 'slow-tuned'
warm = cut / 'warm'

# 1366×768 플레이 화면. HUD와 친구 등 움직이는 부분은 가능한 한 피한다.
areas = {
    'class': {
        '창밖 수목': (258, 58, 434, 291),
        '창과 화분': (368, 205, 528, 437),
        '칠판': (940, 199, 1238, 409),
    },
    'park': {
        '초목': (236, 48, 436, 184),
        '쉼터 외벽': (472, 42, 892, 155),
        '벤치와 수풀': (1002, 120, 1167, 354),
        '사과나무': (969, 363, 1141, 604),
        '잔디와 길': (68, 222, 356, 609),
    },
    'yard': {
        '벚나무와 화단': (261, 37, 472, 355),
        '학교 현관': (503, 35, 870, 296),
        '창과 꽃밭': (909, 322, 1202, 531),
        '바닥 타일': (58, 372, 546, 517),
    },
}


def pixels(directory, scene):
    with Image.open(directory / f'full-{scene}.png') as im:
        assert im.size == (1366, 768)
        return np.asarray(im, dtype=np.int16)[:, :, :3]


def compare(before, after, scene):
    a = pixels(before, scene)
    b = pixels(after, scene)
    boxes = areas[scene]
    # 공원에서는 키를 떼는 시각 차이만큼 카메라가 이동한다. 모든 사물에 같은 정수 이동량을 적용한다.
    shift = (0, 0)
    if scene == 'park':
        ii, jj = np.concatenate([np.mgrid[y:v:13, x:u:13].reshape(2, -1)
                                 for x, y, u, v in boxes.values()], axis=1)
        sample = a[ii, jj]
        shift = min(((x, y) for x in range(-32, 33) for y in range(-32, 33)),
                    key=lambda d: np.abs(sample - b[ii+d[1], jj+d[0]]).mean())
    dx, dy = shift
    stats = {}
    for label, (x, y, u, v) in boxes.items():
        diff = np.abs(a[y:v, x:u] - b[y+dy:v+dy, x+dx:u+dx])
        stats[label] = dict(pixels=int(diff.shape[0]*diff.shape[1]), mean=round(float(diff.mean()), 3),
                            p95=float(np.percentile(diff, 95)),
                            over32pct=round(float((diff.max(axis=2)>32).mean()*100), 3))
    return dict(offset=shift, areas=stats)


results = {}
for label, source, target in [('first-cut', first, cut), ('cut-warm', cut, warm), ('first-warm', first, warm)]:
    for scene in areas:
        if all((base / f'full-{scene}.png').is_file() for base in [source, target]):
            pair = f'{label}-{scene}'
            results[pair] = item = compare(source, target, scene)
            print(pair, item['offset'], 'MAE', [s['mean'] for s in item['areas'].values()])
(cut / 'image-samples.json').write_text(json.dumps(results, ensure_ascii=False, indent=2)+'\n', encoding='utf8')

# 고정된 카메라로 받은 전체 장면은 위치 보정 없이 모든 픽셀에서 비교한다.
checks = cut / 'views' / 'checks.json'
if checks.exists():
    original = json.loads(checks.read_text(encoding='utf8'))
    pixels_by_view = {}
    for name in original['scenes']:
        with Image.open(checks.parent / 'before' / f'{name}.png') as old, \
                Image.open(checks.parent / 'after' / f'{name}.png') as new:
            assert old.size == new.size == (1366, 768)
            delta = np.abs(np.asarray(old, dtype=np.int16) - np.asarray(new, dtype=np.int16))
            channels = delta.max(axis=2)
            pixels_by_view[name] = dict(total=channels.size, changed=int((channels>0).sum()),
                                         over8=int((channels>8).sum()), max=int(channels.max()),
                                         mean=round(float(delta.mean()), 7))
    (checks.parent / 'pixels.json').write_text(
        json.dumps(pixels_by_view, ensure_ascii=False, indent=2)+'\n', encoding='utf8')
    print('고정 시점 표본 변화', {k:v['changed'] for k,v in pixels_by_view.items()})

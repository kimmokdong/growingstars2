"""로컬 파일만으로 볼 수 있는 전후 장면·원본 도형·보행 근거 페이지를 출력한다."""
from pathlib import Path
import json

OUT = Path(__file__).resolve().parents[1] / 'evidence/town'


def read(path):
    return json.loads((OUT/path).read_text(encoding='utf8'))


before, after = read('before/render.json'), read('after/render.json')
walk, checks = read('walking.json'), read('road-audit.json')
audit, catalog = read('map-audit.json'), read('assets.json')
assert not (before['issues'] or after['issues'] or walk['errors'] or catalog['errors'] or catalog['issues'])
views = [
    ('entrance','학교 현관'),('schoolFront','현관 계단'),('schoolSide','벽돌과 창틀'),
    ('school','교사동 전면'),('roof','옥상'),('gate','교문'),('apartment','아파트 저층'),
    ('homeDoor','공동현관'),('tower','아파트 창호'),('Hanbit','한빛마을'),
    ('Unjeong','운정중'),('shops','동서대로'),('shopCorner','상가 모퉁이'),
    ('life','산책길 꽃밭'),('cross','숲길')
]
names = dict(gate='교문',life='꽃밭',quest='잔디 코스',battle='숲 가장자리',
             P0='모래',P1='두 친구',P2='하늘길',P3='바람',P4='오름')
play = [
    '모래 바닥과 두 가지 기구, 낮은 미끄럼틀과 아치형 오름대',
    '작은 조합놀이대와 동물 흔들기구 두 대',
    '공중 매달림 장치와 흔들기구 네 대, 그네와 조합놀이대',
    '두 지붕이 이어진 조합놀이대와 그네, 넓은 빈 바닥',
    '그물 오름대와 그네, 흔들기구 두 대와 조합놀이대'
]
metrics = []
for key,name in views:
    b,a = before['views'][key],after['views'][key]
    assert (OUT/f'before/{key}.png').exists() and (OUT/f'after/{key}.png').exists()
    assert b['point']['x']==a['point']['x'] and b['point']['z']==a['point']['z']
    metrics.append([key,name,f"{b['calls']} → {a['calls']}",f"{b['triangles']:,} → {a['triangles']:,}"])
routes = {}
origin = after['views']['entrance']['point']
for r in walk['reports']:
    if r['from']!='entrance':
        continue
    # 평면도 오른쪽 상세 패널의 좌표계와 같다.
    points = ' '.join(f"{(p['x']+48)*3.57+470:.2f},{(p['z']+10)*3.57+375:.2f}" for p in [origin]+r['raw'])
    routes[r['to']]=[names[r['to']],points,r['length'],r['bends']]
items = []
for i,pad in enumerate(audit['pads']):
    k = pad['id']
    items.append([k,names[k],pad['area'],f"{pad['move']:.2f}",play[i],pad['reason'],pad['name']])
gaps = checks['minimumGap']
values = {
    'views':metrics, 'routes':routes, 'pads':items, 'version':after['browser'],
    'time':str(before['views']['entrance']['constructionMs'])+' → '+str(after['views']['entrance']['constructionMs']),
    'samples':f"{sum(r['samples'] for r in walk['reports']):,}",
    'recheck':f"{sum(r['samples'] for r in walk['follow']):,}",
    'space':f"{sum(r['tested'] for r in walk['spaces'].values()):,}",
    'vertices':f"{checks['coordinatePairs']:,}",'turn':checks['gatePasses'],
    'roads':gaps['road'],'buildings':gaps['building'],'fences':gaps['fence'],
    'assets':len(catalog['result']),'renders':sum(len(t['pixels']) for t in catalog['result'])
}
article=r"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>운정초에서 한빛마을까지 · 300m 공간 검수</title>
<style>
*{box-sizing:border-box}
:root{color:#193b36;background:#faf9f4;font:16px/1.7 "Malgun Gothic",system-ui,sans-serif;word-break:keep-all}
body{margin:0}main{width:min(1150px,92vw);margin:auto}
header,section,footer{padding:36px 0;border-bottom:1px solid #c9d4cd}
h1,h2,h3{margin:0 0 .4em;letter-spacing:-.04em;line-height:1.3}
h1{font-size:clamp(30px,5vw,58px)}h2{font-size:clamp(24px,3.4vw,36px)}h3{font-size:22px}
p{margin:8px 0 16px}a{color:#136653;text-underline-offset:4px}
small,.note{color:#4c665e;font-size:14px}
nav,.tabs,.list{display:flex;gap:8px 18px;align-items:center;flex-wrap:wrap}
.tabs{gap:7px;margin:14px 0}
button,select{font:inherit;font-weight:600;color:#174839;border:1px solid #a7c4b3;background:white;border-radius:9px;padding:7px 13px;cursor:pointer}
button:hover,select:hover{border-color:#15543b;background:#f2f8ed}
button[aria-pressed=true]{background:#145442;color:white}button:focus-visible,a:focus-visible,input:focus-visible{outline:3px solid #ca6a18}
img{display:block;width:100%;border-radius:12px}figure{margin:0}figcaption{font-size:14px;margin:5px 0;color:#4b635e}
strong{color:#114f45}.mark{font-size:14px;font-weight:bold;letter-spacing:.075em;color:#39745e;margin-bottom:8px}
.split{display:grid;grid-template-columns:1fr 1fr;gap:17px}
#stage{overflow:hidden;position:relative;border-radius:14px;background:#d6e6de;aspect-ratio:1366/768;--pos:32%}
#stage img,#stage input{position:absolute;inset:0;border-radius:0;height:100%}
#new{clip-path:inset(0 0 0 var(--pos))}
#stage:after{content:"";position:absolute;top:0;left:var(--pos);height:100%;border-left:3px solid white;box-shadow:1px 0 3px #0005;pointer-events:none}
#stage span{position:absolute;top:15px;left:15px;color:white;background:#203d38ea;padding:4px 13px;font-size:14px;border-radius:8px;pointer-events:none}
#stage span+span{left:auto;right:15px;background:#12664aea}
#stage input{appearance:none;background:transparent;cursor:ew-resize;width:100%;margin:0;z-index:1}
input::-webkit-slider-thumb{appearance:none;width:29px;height:44px;border-radius:15px;border:3px solid white;background:#12593e;box-shadow:0 2px 6px #203d38aa}
#stage input:focus-visible{outline-offset:-4px}
#detail{display:block;width:100%;background:#e9ede1;border-radius:12px}
.stats{display:flex;flex-wrap:wrap;gap:8px 30px;margin:10px 0}
.stats div{display:grid;color:#526960;font-size:14px}.stats b{font-size:22px;color:#1b4237;font-variant-numeric:tabular-nums}
.flex{display:grid;grid-template-columns:1.18fr 1fr;align-items:center;gap:28px;margin-top:15px}
#routeStat{padding:12px 0;font-size:19px;font-weight:700}
@media(max-width:720px){header,section,footer{padding:24px 0}.split,.flex{grid-template-columns:1fr}.stats{gap:8px 15px}
button,select{font-size:14px;padding:7px 10px}.stats b{font-size:18px}.tabs{gap:5px}#stage span{font-size:11px;top:8px;left:8px}}
</style>
</head>
<body>
<main>
<header>
<div class="mark">그로잉스타즈 2　/　운정초 반경 300m</div>
<h1>운정초에서 한빛마을까지</h1>
<p>공개 지도상의 건물과 길을 그대로 투영한 뒤, 학교와 놀이터 주변에 게임용 보행 공간을 보탰습니다. 현실의 통행 가능 여부와 출입구 위치는 현장 확인이 필요합니다.</p>
<nav><a href="#quality">건물 전후 비교</a><a href="#routes">게임 속 경로</a><a href="#places">놀이터 다섯 곳</a><a href="#sources">검수 근거</a><a href="assets.png">모델 전체 보기</a></nav>
</header>
<section id="quality">
<div class="mark">01　같은 각도에서 찍은 15개 장면</div>
<h2>건물의 창과 벽을 살펴보세요</h2>
<p>창틀과 창턱에 단차를 주고 벽돌 줄눈, 유리의 반사색과 커튼, 아파트 층별 칸막이, 상가 차양과 옥상 무늬를 추가했습니다. 나뭇잎 끝도 다듬었습니다.</p>
<div class="tabs" id="scenes" role="group" aria-label="촬영 위치"></div>
<div id="stage"><img id="old" src="before/entrance.png" alt="개선 전"><img id="new" src="after/entrance.png" alt="개선 후">
<span>이전</span><span>개선 후</span><input type="range" id="slide" value="32" min="0" max="100" aria-label="이전 화면이 차지하는 비율"></div>
<div class="note">가운데 선을 좌우로 드래그하거나 Tab으로 이동한 뒤 ← → 키를 누르세요.</div>
<div class="stats" aria-live="polite"><div>그리기 호출 수<b id="calls"></b></div><div>삼각형 수<b id="tris"></b></div><div>야외 최초 구성 시간<b>@@time@@ ms</b></div></div>
<div class="list"><a id="oldFile" href="before/entrance.png">이전 원본</a><a id="newFile" href="after/entrance.png">개선 후 원본</a><a href="before/render.json">이전 측정값</a><a href="after/render.json">개선 후 측정값</a></div>
<p class="note">별도 Chrome @@version@@ · 1366×768 · 1회 측정. 최초 구성 시간은 지도와 조경을 만드는 함수의 실측이며 첫 렌더링 시간은 제외합니다. 인물 포함 장면에는 아바타 변경도 반영됩니다. 전경은 검수를 위해 넓게 렌더링했습니다. 학교 크롬북의 실제 FPS는 이 검사에서 측정하지 않았습니다.</p>
</section>
<section id="routes">
<div class="mark">02　게임 내 이동만 표시합니다</div>
<h2>학교 현관에서 어디까지 걸어갈까요?</h2>
<div class="flex">
<div>
<svg id="detail" viewBox="0 0 940 750" role="img" aria-label="현관에서 관찰 지점까지의 게임용 보행 경로">
<image href="plane.png" x="-1180" y="-140" width="2160" height="1340"/>
<g fill="none" stroke-linecap="round" stroke-linejoin="round"><polyline id="under" stroke="white" stroke-width="12"/><polyline id="route" stroke="#164cbb" stroke-width="6"/></g>
<circle id="start" r="10" fill="#164cbb" stroke="white" stroke-width="4"/><circle id="end" r="12" fill="#da4a1c" stroke="white" stroke-width="4"/>
</svg>
<small>파란 선은 게임이 계산한 경로입니다. 빨간 빈 원과 가는 빨간 선은 등록점과 중심 보정량입니다.</small>
</div>
<div>
<div class="tabs" id="targets" role="group" aria-label="도착 지점"></div>
<div id="routeStat" aria-live="polite"></div>
<p>10개 지점 사이의 방향별 경로 90건에서 캐릭터 반경 22cm를 적용했습니다. 최대 7cm 간격으로 @@samples@@개 위치, 도중 재탐색 @@recheck@@건, 활동 지면 @@space@@개 위치를 확인했습니다.</p>
<p>별도 계산으로도 교내외 경로 @@turn@@건은 모두 게임용 교문을 한 번씩 지났습니다. 캐릭터 외곽에서 추정 차도 경계까지 최소 @@roads@@m, 건물선까지 @@buildings@@m, 울타리까지 @@fences@@m 남았습니다.</p>
<div class="list"><a href="walking.json">보행 원본</a><a href="road-audit.json">선분 재검사</a><a href="plane.png">평면도 원본</a></div>
</div></div>
</section>
<section id="places">
<div class="mark">03　시설 등록점과 게임 배치</div>
<h2>놀이터 다섯 곳을 구별하는 단서</h2>
<div class="tabs" id="placesList" role="group" aria-label="놀이터 선택"></div>
<div class="split">
<figure><a id="wideLink" href="P0-all.png"><img id="wide" src="P0-all.png" alt="놀이터 전경"></a><figcaption>기구와 빈 공간의 배치</figcaption></figure>
<figure><a id="nearLink" href="P0.png"><img id="near" src="P0.png" alt="게임 카메라"></a><figcaption>관찰 지점에서 본 장면</figcaption></figure>
</div>
<h3 id="placeName"></h3>
<p id="placeInfo" aria-live="polite"></p>
<p class="note">등록점과 출력 면적을 기준으로 만든 게임용 모형입니다. 기구의 현재 외형과 방향, 실제 출입 가능 여부는 미확인입니다. OSM의 별도 놀이터 윤곽 3개는 일대일 대응이 불확실해 배경으로만 표현했습니다.</p>
</section>
<section id="sources">
<div class="mark">04　자료와 한계</div>
<h2>확인한 지형과 게임을 위해 보탠 요소</h2>
<a href="plane.png"><img loading="lazy" src="plane-small.png" alt="원본과 게임 건물선을 겹친 평면도, 놀이터의 등록점과 보정 내역"></a>
<p><strong>원본 확인</strong>　수집 도형 268개 중 반경 300m와 겹치는 도형 122개를 확인했습니다. 건물 42채와 차도 53개, 보행로 7개, 자전거길 1개를 포함합니다. 바깥 여유 구간을 포함해 게임 좌표 @@vertices@@쌍을 원문과 대조했습니다.</p>
<p><strong>자료 기반 추정</strong>　건물 높이는 28채가 지도상 높이, 3채가 층수 환산, 11채가 유형별 추정입니다. 폭이 없는 도로는 종류별로 설정했습니다.</p>
<p><strong>게임 연출</strong>　교문과 현관, 가상 연결로 16개, 놀이터의 모양과 기구 색, 활동 공간, 건물 입면과 상점 간판, 수목 배치는 게임용입니다.</p>
<p><strong>미확인</strong>　단지 출입 상태, 현재 기구 배치와 정확한 높낮이, 정류장 방향의 대응은 현장 검증을 하지 않았습니다. 개인의 위치를 사용하지 않으며 실제 통학 안내에 사용할 수 없습니다.</p>
<div class="split">
<figure><a href="bird.png"><img loading="lazy" src="bird.png" alt="300m 반경이 표시된 수직 전경"></a><figcaption>수직 전경과 보행 범위</figcaption></figure>
<figure><a href="skyline.png"><img loading="lazy" src="skyline.png" alt="아파트와 학교가 보이는 전체 전경"></a><figcaption>학교와 아파트의 높이 차이</figcaption></figure>
</div>
<p>카탈로그 @@assets@@종은 각 네 방향의 화면 @@renders@@개를 렌더링하고 바닥 원점과 해제 후 메모리를 검사했습니다.</p>
<nav><a href="assets.png">전체 모델</a><a href="assets.json">모델별 기록</a><a href="render.json">전체 장면 수치</a><a href="map-audit.json">도형 기록</a><a href="../../mapping/README.md">출처와 재현 방법</a></nav>
</section>
<footer><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a>　2026.12.27 UTC　/　조경 모델 dogfooter · kArchive　/　나머지 건축·시설 자체 제작</footer>
</main>
<script>
const byId=id=>document.getElementById(id)
const views=@@views@@,routes=@@routes@@,pads=@@pads@@
function group(id,items,select,initial=0){
  const root=byId(id)
  items.forEach((name,i)=>{
    const b=document.createElement('button')
    b.textContent=name
    b.onclick=()=>{for(const sibling of root.children)sibling.setAttribute('aria-pressed',sibling===b?'true':'false')
      select(i)}
    root.appendChild(b)
  })
  root.children[initial].click()
}
function imagePair(id,link,file,label){
  const target=byId(id)
  target.src=file
  target.alt=label
  byId(link).href=file
}
group('scenes',views.map(v=>v[1]),i=>{
  const [key,label,calls,triangles]=views[i]
  imagePair('old','oldFile','before/'+key+'.png',label+' 이전')
  imagePair('new','newFile','after/'+key+'.png',label+' 개선 후')
  byId('calls').textContent=calls
  byId('tris').textContent=triangles
})
byId('slide').oninput=e=>byId('stage').style.setProperty('--pos',e.target.value+'%')
const points=Object.keys(routes)
group('targets',points.map(k=>(k.startsWith('P')?k+' ':'')+routes[k][0]),i=>{
  const [label,pointsText,length,bends]=routes[points[i]]
  byId('routeStat').textContent='현관 → '+label+'　'+length.toFixed(2)+'m · '+bends+'회 회전'
  for(const id of ['route','under'])byId(id).setAttribute('points',pointsText)
  const coords=pointsText.split(' ')
  for(const [id,p] of [['start',coords[0]],['end',coords.at(-1)]]){
    const [x,y]=p.split(',')
    byId(id).setAttribute('cx',x)
    byId(id).setAttribute('cy',y)
  }
},points.indexOf('P2'))
group('placesList',pads.map(p=>p[0]+' '+p[1]),i=>{
  const [id,name,area,shift,clue,reason,registered]=pads[i]
  imagePair('wide','wideLink',id+'-all.png',name+' 전경')
  imagePair('near','nearLink',id+'.png',name+' 관찰 지점')
  byId('placeName').textContent=registered+'　'+area+'㎡'
  byId('placeInfo').textContent=clue+' · 등록점에서 중심 '+shift+'m 조정 · '+reason
})
</script>
</body>
</html>"""
for key,value in values.items():
    article=article.replace('@@'+key+'@@', json.dumps(value,ensure_ascii=False) if type(value) in (list,dict) else str(value))
assert '@@' not in article
(OUT/'index.html').write_text(article+'\n',encoding='utf-8')

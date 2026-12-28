"""웹 서버 없이 열리는 동네 검수 페이지를 만든다. 숫자와 경로는 해당 회차의 검사 결과를 읽는다."""
from pathlib import Path
import json

OUT = Path(__file__).resolve().parents[1] / 'evidence/town'


def read(path):
    return json.loads((OUT/path).read_text(encoding='utf8'))


field = read('field/render.json')
walk, school = read('walking900.json'), read('walking.json')
audit, verified = read('outer-audit.json'), read('reference900.json')
variants = [read(p+'/detail.json') for p in ('plain', 'refined')]
stats = [read(p+'.json') for p in ('speed-baseline', 'speed')]
garden, campus = read('seasons/check.json'), read('seasons/campus-check.json')
catalog, atlas = read('assets.json'), read('atlas-check.json')
assert all(not d['errors'] for d in [field,walk,school,verified,garden,campus,catalog,atlas,*variants,*stats])
assert not (field['issues'] or catalog['issues'] or atlas['failed'])
assert garden['distinct'] and garden['identical']
assert all(campus[k]['equal'] and campus[k]['different'] and campus[k]['released'] for k in ('class','hall'))
places = {k:f['point'] for k,f in field['views'].items() if f.get('point',{}).get('id')==k}
assert len(places)==walk['summary']['points']
routes = {r['to']:r for r in walk['recommended']}
for r in school['reports']:
    if r['from']!='entrance':
        continue
    home = places['entrance']
    coords = [[home['x'],home['z']]]+[[v['x'],v['z']] for v in r['raw']]
    routes[r['to']] = dict(points=coords, distance=r['length'], trailLength=0, **{'from':r['from']})
illustrations = [
    ('oak','잎과 사과'),('cherry','벚나무'),('stone','수변 바위'),('park','정자와 수관'),
    ('library','도서관 현관'),('book','책 조형물'),('station','야당역'),('apartment','아파트'),
    ('street','상점'),('school','학교'),('avenue','가로수'),('garden','화단'),('deck','데크')
]
art = []
for id,title in illustrations:
    a,b = [v['shots'][id] for v in variants]
    art.append([id,title,a['calls'],b['calls'],a['triangles'],b['triangles']])
summary = walk['summary']
speeds = []
for a,b in zip(*(v['active'] for v in stats)):
    assert (a['from'],a['to'])==(b['from'],b['to'])
    speeds.append([places[b['from']]['name'],places[b['to']]['name'],a['submitMs']['median'],
                   b['submitMs']['median'],b['submitMs']['p95'],b['fps'],round(b['calls']['mean'],1),round(b['triangles']['mean'])])
assert set(routes)==set(atlas['regions'])
panel = dict(places=places, routes=routes, regions=atlas['regions'], art=art, speeds=speeds)
tokens = dict(radius=audit['radius900']['count'], buildings=audit['radius900']['types']['building'],
              stops=summary['points'], paths=summary['connected'], gaps=summary['blockedPairs'],
              edges=verified['summary']['routeSegments'], exits=summary['exits'], views=len(field['views']),
              samples=summary['probes'], items=len(catalog['result']), polygons=sum(stats[1]['plants'].values()),
              maxload=stats[1]['traversal']['maxLoaded'], total=stats[1]['active'][0]['detail']['total'],
              fast=stats[1]['traversal']['updateMs']['p95'])
html = r"""<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>운정초에서 소리천까지 · 그로잉스타즈 2 동네 답사</title>
<style>
*{box-sizing:border-box}
:root{--ink:#203f35;--muted:#556c61;--bg:#f4f5eb;--wash:#e4ecdd;--green:#10594a;--border:#d0dacd;--gold:#efbd62}
body{margin:0;background:var(--bg);font:15px/1.65 "Malgun Gothic",system-ui,sans-serif;color:var(--ink);word-break:keep-all;overflow-wrap:anywhere}
a{color:var(--green);text-underline-offset:4px;text-decoration-thickness:1px}
a:hover{color:#8c5124}
a:not(.button):focus-visible,button:focus-visible,input:focus-visible{outline:3px solid #bd6912;outline-offset:3px}
h1,h2,h3,p,figure{margin:0}
h1,h2,h3{font-weight:780;line-height:1.3;letter-spacing:-.05em}
h1{font-size:clamp(27px,2.65vw,43px)}
h2{font-size:clamp(22px,2.2vw,32px)}
h3{font-size:20px}
p{color:var(--muted)}
header{background:var(--green);color:white}
header>div,main,footer{width:min(1240px,92%);margin:auto}
header>div{display:flex;align-items:center;justify-content:space-between;gap:18px;min-height:63px}
header a{color:white;text-decoration:none;font-weight:700}
header a:hover{color:var(--gold)}
.logo{display:inline-flex;align-items:center;gap:10px;white-space:nowrap;font-weight:bold;letter-spacing:.01em}
.logo svg{width:33px;height:33px;flex:none}
nav,.controls,.links,.status{display:flex;align-items:center;flex-wrap:wrap;gap:7px}
nav{gap:22px}
.intro,.subhead,.status{display:flex;justify-content:space-between;align-items:center;gap:14px}
.intro,.subhead{flex-wrap:wrap;margin-bottom:17px}
.intro p,.subhead p{margin-top:6px}
.eyebrow{display:inline-block;font-weight:800;margin-bottom:6px;font-size:13px;color:#447662;letter-spacing:.07em}
section{margin:0 0 40px;padding-top:28px;border-top:1px solid var(--border)}
section:first-child{border:none}
.controls{margin-bottom:10px}
button{font:inherit;font-size:14px;font-weight:700;background:transparent;color:var(--green);padding:7px 13px;border-radius:26px;border:1px solid #bdcdc0;cursor:pointer;text-align:center}
button:hover{background:#e1ebdf}
button[aria-pressed=true]{color:white;background:var(--green);border-color:var(--green)}
.controls button small{font:inherit;margin-right:6px;opacity:.8;font-variant-numeric:tabular-nums}
aside{background:var(--wash);padding:11px 18px;border-radius:12px;font-size:14px;color:var(--muted)}
aside strong{font-size:21px;color:var(--green);margin-right:5px}
aside span+span{margin-left:14px}
#explore{display:grid;grid-template-columns:minmax(0,2.16fr) minmax(280px,1fr);gap:20px;align-items:start;margin-top:18px}
.picture,.atlas,#stage,.duo figure,.survey figure{position:relative;overflow:hidden;border-radius:16px;background:#dfe9d1}
img{width:100%;height:auto;display:block;aspect-ratio:1366/768;object-fit:cover}
.caption{position:absolute;left:16px;top:16px;background:#fcfff3ee;color:var(--green);padding:6px 13px;border-radius:20px;font-weight:700;font-size:13px}
.round{border-radius:20px}
.status{margin-top:11px}
.status p{font-size:14px}
.status a{font-weight:700;font-size:14px}
.link-row{font-size:13px;color:var(--muted);display:flex;flex-wrap:wrap;gap:9px 18px;margin-top:12px}
.atlas{aspect-ratio:1;border:1px solid var(--border)}
.atlas svg{width:100%;height:100%;display:block}
.atlas button{position:absolute;left:10px;bottom:10px;background:#fffdf4de;border:1px solid #638069;color:var(--green);font-size:13px;padding:5px 11px}
.legend{font-size:13px;color:var(--muted);display:flex;gap:9px;align-items:center;flex-wrap:wrap;margin-top:9px}
.legend span{white-space:nowrap}
.legend span:before{display:inline-block;content:"";border-radius:50%;width:10px;height:10px;margin-right:6px;background:var(--c,#204563)}
.legend span:last-child:before{width:20px;border-radius:0;height:2px;border-bottom:3px dashed #bf4c1e;background:none;vertical-align:middle}
#stopNote{margin-top:6px;font-weight:700;color:var(--ink)}
.caption.right{left:auto;right:16px}
.duo{display:grid;grid-template-columns:1fr 1fr;gap:14px;margin:16px 0 10px}
#stage{margin-top:15px;--pos:38%;width:100%;aspect-ratio:1366/768;max-height:none}
#stage img{position:absolute;inset:0}
#stage img:first-child{clip-path:inset(0 calc(100% - var(--pos)) 0 0);z-index:1}
#stage .caption{z-index:3}
#stage:after{content:"";position:absolute;top:0;bottom:0;width:3px;background:white;left:var(--pos);z-index:2;box-shadow:0 0 5px #143c2a69}
.slider{display:grid;grid-template-columns:auto 1fr auto;gap:16px;align-items:center;margin:10px 0;font-weight:700}
input{width:100%;accent-color:var(--green);height:23px;cursor:ew-resize}
.check{background:#fffef8;border:1px solid var(--border);padding:13px 18px;border-radius:12px}
.check b{color:var(--ink)}
.survey{display:grid;grid-template-columns:repeat(4,1fr);gap:12px}
.survey a{text-decoration:none;font-weight:700}
.survey span{display:block;padding:5px}
.survey img{border-radius:10px}
.table{overflow-x:auto;margin:14px 0 13px}
table{border-collapse:collapse;white-space:nowrap;font-variant-numeric:tabular-nums;width:100%;font-size:14px;text-align:right}
th,td{padding:9px 13px;border-bottom:1px solid var(--border)}
th{background:var(--wash)}
th:first-child,td:first-child{text-align:left}
td:nth-child(3){font-weight:700;color:var(--green)}
.links{gap:9px 20px;margin:14px 0 8px;font-weight:700}
footer{padding:5px 0 35px;font-size:14px}
@media(min-width:971px) and (max-height:810px) {
 header>div{min-height:54px}
 section:first-child{padding-top:17px}
 .intro{margin-bottom:10px}
 #explore{margin-top:12px}
 #walk button{padding:5px 12px}
 #walk .controls{margin-bottom:7px}
 #walk .eyebrow{display:none}
 #walk h1{font-size:30px}
 #explore>div:first-child{max-width:clamp(96%,calc((100vh - 340px) * 1.78),100%)}
 #explore{grid-template-columns:minmax(0,1.93fr) minmax(280px,1fr)}
}
@media(max-width:970px){
 #explore{grid-template-columns:minmax(0,1.72fr) minmax(245px,1fr)}
 .survey{grid-template-columns:repeat(3,1fr)}
 header>div{flex-wrap:wrap;padding:12px 0;gap:7px}
 nav{gap:6px 16px;font-size:14px}
 aside{padding:6px 12px}
 .status{flex-wrap:wrap}
}
@media(max-width:770px){
 #explore{grid-template-columns:1fr;gap:14px}
 #explore>div:last-child{display:grid;grid-template-columns:1fr 1fr;gap:8px 12px;align-items:center}
 .atlas{grid-row:1/4}
 .survey{grid-template-columns:repeat(2,1fr)}
 button{padding:6px 10px}
 section{margin-bottom:24px;padding-top:20px}
 .caption{top:9px;left:9px;font-size:12px;padding:3px 8px}
 .caption.right{right:9px}
}
@media(max-width:530px){
 body{font-size:14px}
 #explore>div:last-child{display:block}
 .duo{grid-template-columns:1fr;gap:10px}
 .intro,.subhead{gap:9px}
 button{font-size:13px}
 .controls{gap:5px}
 aside{font-size:13px}
 aside strong{font-size:17px}
 aside span+span{margin-left:6px}
 .survey{gap:8px}
 .legend{gap:10px}
 nav{font-size:13px;gap:5px 12px}
}
</style>
</head>
<body>
<header><div>
<div class="logo"><svg aria-hidden="true" viewBox="0 0 40 40"><path d="M20 34C9 34 2 20 5 14q18 0 15 20" fill="#9fdc92"/><path d="M20 34Q15 8 36 8q5 19-16 26" fill="#f1f7c7"/><path d="m14 2 2.4 4.8 5.4.7-3.9 3.8.9 5.2-4.8-2.6-4.8 2.6.9-5.2-3.9-3.8 5.4-.7Z" fill="#ffcd65"/></svg>그로잉스타즈 2 · 동네 답사</div>
<nav><a href="#walk">탐험</a><a href="#play">놀이터</a><a href="#compare">재질 비교</a><a href="#seasons">사계절</a><a href="#records">검사 기록</a></nav>
</div></header>
<main>
<section id="walk">
<div class="intro">
<div><span class="eyebrow">운정초 반경 900m · 3D 동네 검수</span>
<h1>운정초에서 소리천까지</h1>
<p>장소를 고르면 게임 장면과 걸어가는 길이 함께 바뀝니다. 실제 통학이나 낚시 안내로 사용할 수 없습니다.</p></div>
<aside><span><strong>900</strong>m 반경</span><span><strong>@@stops@@</strong>지점</span><span><strong>@@paths@@</strong>도보 연결</span></aside>
</div>
<div class="controls" id="tabs" aria-label="지점 종류"></div>
<div class="controls" id="targets" aria-label="지점 선택"></div>
<div id="explore">
<div>
<div class="picture"><img id="photo" alt=""><span class="caption" id="photoLabel"></span></div>
<div class="status"><h3 id="place"></h3><button id="toggle"></button></div>
<p id="description"></p>
<div class="link-row"><a href="field/whole.png">3D 수직 전경</a><a href="grid900.png">원본·보정 경로 대조</a><a href="atlas.png">게임 지도 원본</a><a href="../../mapping/README.md">자료와 추정 구분</a></div>
</div>
<div>
<div class="atlas">
<svg viewBox="-950 -950 1900 1900" role="img" aria-label="북쪽이 위인 게임 도보 경로 지도">
<image id="background" x="-950" y="-950" width="1900" height="1900" href="atlas.png"/>
<polyline id="glow" fill="none" stroke="white" stroke-width="7" stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
<polyline id="route" fill="none" stroke="#204563" stroke-width="3.5" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>
<polyline id="trail" fill="none" stroke="#bf4c1e" stroke-width="3" stroke-dasharray="5 4" vector-effect="non-scaling-stroke"/>
<circle id="start" fill="#204563" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/>
<circle id="end" fill="#ce522c" stroke="#fff" stroke-width="2" vector-effect="non-scaling-stroke"/>
</svg>
<button id="zoom">전체 지도</button>
</div>
<div class="legend"><span>출발점</span><span style="--c:#ce522c">도착점</span><span>마지막 단서</span></div>
<p id="stopNote"></p>
<div class="link-row"><a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors · ODbL</a></div>
</div>
</div>
</section>
<section id="play">
<div class="subhead"><div><span class="eyebrow">01 · 학교와 한빛마을</span><h2>다섯 놀이터의 크기와 기구</h2>
<p>등록 면적을 바탕으로 만든 게임용 바닥에 놀이기구를 배치했습니다.</p></div><a href="plane.png">등록점과 보정량을 평면도에서 보기</a></div>
<div class="controls" id="placesList"></div>
<div class="duo" id="places">
<figure><img alt=""><span class="caption">가까이</span></figure><figure><img alt=""><span class="caption">전체 배치</span></figure>
</div>
<p class="check" id="playDesc"></p>
</section>
<section id="compare">
<div class="subhead"><div><span class="eyebrow">02 · 가까이서 보기</span><h2>넓은 잎, 줄기와 바위의 결</h2>
<p>같은 구도에서 촬영한 두 장입니다. 아래 손잡이를 움직여 수관과 건물의 차이를 살펴보세요.</p></div><a href="assets.png">재사용 모델 @@items@@종</a></div>
<div class="controls" id="scenes"></div>
<div id="stage"><img alt=""><img alt=""><span class="caption">개선 전</span><span class="caption right">개선 후</span></div>
<div class="slider"><span>개선 후</span><input type="range" min="0" max="100" value="38" id="slide" aria-label="이전 화면이 차지하는 비율"><span>개선 전</span></div>
<p class="check" id="cost"></p>
</section>
<section id="seasons">
<div class="subhead"><div><span class="eyebrow">03 · 같은 장소의 사계절</span><h2>화단과 창밖 풍경</h2>
<p>교실과 복도는 창밖 정원만 분리해서 촬영했습니다. 계절을 바꾼 뒤 봄으로 되돌린 화면도 비교했습니다.</p></div></div>
<div class="controls" id="seasonPlaces"></div>
<div class="duo" id="quarters">
<figure><img alt=""><span class="caption">봄</span></figure><figure><img alt=""><span class="caption">여름</span></figure>
<figure><img alt=""><span class="caption">가을</span></figure><figure><img alt=""><span class="caption">겨울</span></figure>
</div>
<div class="links"><a href="seasons/check.json">야외 색과 복귀 검사</a><a href="seasons/campus-check.json">정원 로드 전 변경과 해제 검사</a></div>
</section>
<section id="records">
<div class="subhead"><div><span class="eyebrow">04 · 도형과 검사 자료</span><h2>길이 겹치는 지점</h2>
<p>공개 지도 선을 기준으로 보행교와 횡단선, 교량 아래 통로를 나눴습니다. 사진을 누르면 크게 볼 수 있습니다.</p></div></div>
<div class="survey" id="photos"></div>
<p class="check">반경 900m에 걸친 지도 항목 <b>@@radius@@개</b> 중 건물과 건물 부분은 <b>@@buildings@@개</b>입니다. 기준점 사이의 경로 <b>@@paths@@개</b>를 따라 반경 22cm의 몸체로 총 @@samples@@회 위치를 검사했습니다. <b>@@edges@@개</b> 고유 구간을 원본 도형과 대조했고, 활동 반경 안에서 <b>@@exits@@회</b> 다시 출발했습니다. 남쪽 구간으로 걸어가는 경로 <b>@@gaps@@개</b>는 양방향을 합친 차단 수입니다. 게임용 정류장에서 다른 구역으로 이동합니다.</p>
<div class="links"><a href="walking900.json">보행 경로</a><a href="reference900.json">충돌 대조</a><a href="outer-audit.json">도형 집계</a><a href="atlas-check.json">지도 축척 검사</a><a href="road-audit.json">학교 주변 도로</a><a href="field/render.json">3D 시점 @@views@@개</a></div>
</section>
<section>
<div class="subhead"><div><span class="eyebrow">05 · 별도 Chrome 실측</span><h2>한 명이 걸을 때의 렌더링 비용</h2>
<p>1366×768 · Radeon RX 6750 XT · 45°/48° 직교 시점 · 구간마다 준비 9프레임 후 48프레임 측정</p></div></div>
<p>각 경로의 시작 부분을 짧게 걸었습니다. 제출 시간은 캐릭터와 동네를 갱신하고 그리기 명령을 보낼 때까지 CPU가 쓴 시간입니다. 전체 구간 평균과 95백분위는 반올림했습니다.</p>
<div class="table"><table>
<thead><tr><th>이동 방향</th><th>이전 중앙값</th><th>최종 중앙값</th><th>최종 95백분위</th><th>초당 프레임</th><th>평균 호출</th><th>평균 삼각형</th></tr></thead>
<tbody id="metrics"></tbody>
</table></div>
<p class="check">전체 조경 배치 @@polygons@@개를 나눠서 그립니다. 별도 장거리 이동 검사 중 상세 외벽은 총 @@total@@구역 중 최대 @@maxload@@구역까지 유지했고, 갱신 시간의 95백분위는 @@fast@@ms였습니다. 초기 측정과 최종 측정 사이에 화면 밖 물체 관리와 모델 세부 작업을 함께 반영했습니다. 실제 크롬북, 24인 접속, 전투 효과, 게임 UI는 이 검사에 포함되지 않았습니다.</p>
<div class="links"><a href="speed-baseline.json">이전 비용</a><a href="speed.json">최종 비용</a><a href="plain/detail.json">재질 개선 전</a><a href="refined/detail.json">재질 개선 후</a><a href="assets.json">모델별 출처</a></div>
</section>
</main>
<footer>
<b>지도 데이터</b>　<a href="https://www.openstreetmap.org/copyright">© OpenStreetMap contributors</a> · <a href="https://opendatacommons.org/licenses/odbl/1-0/">ODbL 1.0</a>
<div class="links"><a href="../../mapping/Unjeong_900m.overpassql">질의</a><a href="../../mapping/overpass-900.json">원문</a><a href="../../mapping/overpass-900.meta.json">시각과 기록</a><a href="../../public/map/town.json">학교 도형</a><a href="../../public/map/outer.json">확장 도형</a><a href="../../public/map/links.json">가상 연결로</a></div>
<p>공개 지도 자료와 게임을 위해 보정한 도형은 위 지도 데이터 라이선스로 제공합니다. 건축 마감과 조경, 놀이기구의 외형과 배치는 게임의 창작·추정입니다.</p>
</footer>
<script>
const data=@@data@@
const $=id=>document.getElementById(id)
const fmt=n=>n.toLocaleString('ko-KR')
const places=data.places
function controls(group,items,initial,action){
  const el=$(group)
  el.replaceChildren()
  const buttons=items.map(([id,label])=>{
    const b=document.createElement('button')
    b.type='button';b.textContent=label;b.dataset.id=id
    b.onclick=()=>{
      for(const e of el.children)e.setAttribute('aria-pressed',String(e===b))
      action(id)
    }
    el.append(b)
    return b
  })
  buttons.find(b=>b.dataset.id===initial).click()
}
function image(img,url,text){
  img.alt=text
  img.src=url+'.png'
}
const notes={
 P5:'새암공원에 시비를 놓고 작은 꽃밭으로 둘렀습니다. 시구는 게임용으로 썼습니다.',
 P6:'한빛공원 안에 가상의 팔각 정자를 세웠습니다. 분홍 벚나무를 찾아보세요.',
 P7:'오름공원 두 구역 중 한 곳에 색색의 바람개비를 두었습니다.',
 P8:'소리천을 가로지르는 보행교의 중심선을 따랐습니다. 아치와 난간은 게임용 외관입니다.',
 P9:'고양시 덕이도서관의 건물선을 사용했습니다. 펼친 책 모양 조형물과 출입구는 창작했습니다.',
 P10:'덕이근린공원 축구장에 골대와 필드 라인을 놓았습니다.',
 P11:'야당역 건물과 역 위치를 바탕으로 파란 지붕과 서쪽 입구를 만들었습니다.',
 water:'나무 데크와 낚시 체험은 게임 전용입니다. 물가의 실제 출입·낚시 허용 여부는 확인하지 않았습니다.',
 life:'학교 안 꽃밭과 채집을 위한 반경 4m의 활동 구역입니다.',
 quest:'잔디 미션용 12×12m 공간입니다.',
 battle:'학교 주변 숲을 활용한 반경 6m의 연습 구역입니다.'
}
const groups=[
 ['cards','새 풍경 7곳',['P5','P6','P7','P8','P9','P10','P11'],'P8'],
 ['activity','물가와 연습장',['water','arena1','arena2','arena3','arena4','arena5'],'water'],
 ['home','학교와 아파트',['gate','P0','P1','P2','P3','P4','life','quest','battle'],'P2']
]
let current='P8',wide=true,overall=false
function picture(){
  const id=current, card=id.startsWith('P')&&Number(id.slice(1))>=5
  const photo=wide?(card?'field/card-'+id:id.startsWith('P')?id+'-all':'field/'+id):'field/'+id
  const switchable=id.startsWith('P')
  const label=wide&&switchable?(card?'풍경 시점':'놀이터 전경'):'도보 시점'
  image($('photo'),photo,places[id].name+' · '+label)
  $('photoLabel').textContent=label
  $('toggle').hidden=!switchable
  $('toggle').textContent=wide?'걸을 때 보기':card?'풍경 보기':'전체 배치 보기'
}
function route(){
  const r=data.routes[current], p=places[current], end=[p.x,p.z]
  const pts=r.points, last=pts.at(-1)
  const all=[...pts,end]
  const [vx,vz,side]=overall?[-950,-950,1900]:data.regions[current].viewBox
  const bg=$('background')
  for(const [key,v] of Object.entries({x:vx,y:vz,width:side,height:side,href:overall?'atlas.png':'atlas/'+current+'.png'}))bg.setAttribute(key,v)
  document.querySelector('.atlas svg').setAttribute('viewBox',[vx,vz,side,side].join(' '))
  $('zoom').textContent=overall?'경로 확대':'전체 지도'
  $('route').setAttribute('points',pts.join(' '))
  $('glow').setAttribute('points',all.join(' '))
  $('trail').setAttribute('points',r.trailLength?[last,end].join(' '):'')
  for(const [name,pos] of [['start',pts[0]],['end',end]]){
    const dot=$(name);dot.setAttribute('cx',pos[0]);dot.setAttribute('cy',pos[1]);dot.setAttribute('r',side*.018)
  }
  $('stopNote').textContent=places[r.from].name+(r.from.startsWith('bus')?' 정류장':'')+' 출발 · '+r.distance.toFixed(1)+'m'+(r.trailLength?' + 단서 16m':'')
}
function show(id){
  current=id
  picture();route()
  $('place').textContent=places[id].name
  $('description').textContent=notes[id]||(id.startsWith('arena')?'게임용 연습장으로 비워 둔 반경 6m의 풀밭입니다. 이 장면은 전투 시작 전 배치입니다.':'등록 시설과 아파트 위치를 대조해서 놓은 게임용 놀이터입니다.')
}
$('zoom').onclick=()=>{overall=!overall;route()}
$('toggle').onclick=()=>{wide=!wide;picture()}
controls('tabs',groups,'cards',id=>{
  const [,,ids,first]=groups.find(row=>row[0]===id)
  controls('targets',ids.map(k=>[k,(k.startsWith('P')?k+'  ':'')+places[k].name]),first,show)
})
const pads=[
 ['P0','운동장','112㎡ · 모래 바닥, 무지개 오름대와 미끄럼틀 · 교사동 안 대표점에서 21.89m 이동'],
 ['P1','707동 앞','200.1㎡ · 두 동물 흔들기구와 작은 놀이대 · 보행로에서 동쪽으로 11.98m 이동'],
 ['P2','705동 옆','696.25㎡ · 그네와 공중놀이기구 · 717동 건물선을 피해 28.11m 이동'],
 ['P3','708동 앞','696.67㎡ · 민트색 바닥과 두 지붕 놀이대 · 713동과 714동 사이에 놓고 0.01m 보정'],
 ['P4','716동 앞','489.49㎡ · 그물 오름대와 그네 · 711동에서 동쪽으로 17.55m 이동']
]
controls('placesList',pads.map(([id,where])=>[id,id+' '+where]),'P2',id=>{
  const [a,b]=$('places').querySelectorAll('img')
  image(a,id,places[id].name+' 가까이');image(b,id+'-all',places[id].name+' 전경')
  $('playDesc').textContent=places[id].name+' · '+pads.find(row=>row[0]===id)[2]
})
controls('scenes',data.art,'oak',id=>{
  const [a,b]=$('stage').querySelectorAll('img')
  const [,name,oldCalls,calls,before,after]=data.art.find(x=>x[0]===id)
  image(a,'plain/'+id,name+' 개선 전');image(b,'refined/'+id,name+' 개선 후')
  $('cost').textContent=name+' · 그리기 호출 '+oldCalls+' → '+calls+'회 · 삼각형 '+fmt(before)+' → '+fmt(after)+'개'
})
$('slide').oninput=e=>$('stage').style.setProperty('--pos',e.target.value+'%')
controls('seasonPlaces',[['P6','한빛공원'],['P7','오름공원'],['water','소리천'],['arena2','새암 숲터'],['life','꽃밭'],['gate','교문'],['class','교실 정원'],['hall','복도 정원']],'P6',id=>{
  const name=places[id]?.name||(id==='class'?'교실 정원':'복도 정원')
  const seasons=['spring','summer','autumn','winter']
  Array.from($('quarters').querySelectorAll('img')).forEach((img,n)=>image(img,'seasons/'+id+'-'+seasons[n],name+' '+['봄','여름','가을','겨울'][n]))
})
for(const [k,label] of [['bridge','소리천 보행교'],['crossing','횡단선'],['under','교량 아래 입구'],['tunnel','교량 하부 통로'],['rail','야당역 서편'],['west','새암공원'],['north','오름공원'],['south','덕이도서관']]){
  const a=document.createElement('a'),img=document.createElement('img'),s=document.createElement('span')
  image(img,'field/'+k,label);a.href=img.src;s.textContent=label;a.append(img,s);$('photos').append(a)
}
for(const [a,b,c,d,e,f,g,h] of data.speeds){
  const row=$('metrics').insertRow()
  for(const v of [a+' → '+b,c+'ms',d+'ms',e+'ms',f,g,fmt(h)])row.insertCell().textContent=v
}
</script>
</body></html>
"""
for key,val in tokens.items():
    html=html.replace('@@'+key+'@@',format(val,','))
html=html.replace('@@data@@',json.dumps(panel,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c'))
assert '@@' not in html
(OUT/'index.html').write_text(html,encoding='utf8')
print(f"동네 답사 · 경로 {len(routes)}개, 전후 {len(art)}쌍, 3D 검수 {len(field['views'])}장")

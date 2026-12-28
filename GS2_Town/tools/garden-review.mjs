// 게임 안에서 찍은 장면과 검수 기록을 묶는다. 브라우저에 저장한 지도나 학생 정보는 읽지 않는다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import assert from 'node:assert/strict'
const dir='evidence/map-pilot/gardens/'
const read=path=>JSON.parse(readFileSync(dir+path+'.json','utf8'))
const survey=read('../detail26/checks'),walk=read('walk'),{items,types}=read('../../../src/town/environment')
assert.ok(survey.server.ok&&survey.routes.every(v=>v.ok)&&survey.collisions.every(v=>v.ok)&&!survey.errors.length)
assert.ok(walk.results.length===6&&walk.results.every(v=>v.completed)&&!walk.errors.length&&existsSync(dir+'walk.mp4'))
const scenes=[
 ['rose','envRose','장미원','꽃시계 네 방향에 놓인 장미 아치 사이로 걸어 보세요.'],
 ['cherry','envBlossom','벚꽃길','바람에 날리는 꽃잎을 따라 왕벚나무 사이를 걸어요.'],
 ['lake','envWaterGarden','연꽃 쉼터','장미원에서 물가로 내려가면 수련과 물억새가 보여요.'],
 ['plaza','envPlaza','야당역 광장','시계탑 앞에서 만나 파라솔 아래를 지나가요.'],
 ['street','envArcade','야당역 노천 거리','가판대와 자전거 옆으로 이어지는 상가를 구경해요.'],
 ['avenue','envAvenue','이마트 가로 정원','가게 앞에서 동네 산책로로 이어지는 길이에요.'],
 ['route-shop7','envDok','한빛마을 7단지','정문 상가의 도깨비냉장고 앞에서 출발해요.'],
 ['../detail26/after-entry','envEntry','한빛마을 8단지','경비실에서 정문을 지나 단지 안으로 들어가요.'],
 ['../detail26/after-gate','envDoor','운정초','교문 안쪽 운동장과 텃밭을 찾아가 보세요.']
]
for(const [img] of scenes)assert.ok(existsSync(dir+img+'.jpg'))
const measured=survey.frames.filter(v=>/^env(Rose|Blossom|Plaza)-/.test(v.key))
const fps=[...new Set(measured.map(v=>v.fps))].sort((a,b)=>a-b)
const fmt=n=>n.toLocaleString('ko-KR')
const html=`<!doctype html><html lang="ko"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>운정 산책 지도 · 그로잉스타즈 2</title>
<style>
*{box-sizing:border-box}body{margin:auto;padding:22px clamp(14px,3vw,38px) 64px;max-width:1320px;background:#f9f8ef;color:#1c4038;font:16px/1.6 "Malgun Gothic",sans-serif;word-break:keep-all}
header,nav,.links{display:flex;align-items:center;flex-wrap:wrap;gap:8px}header{justify-content:space-between;padding-bottom:18px}
header b{font-size:18px;letter-spacing:-.06em}a{color:#116457;font-weight:700;text-underline-offset:4px}nav a,.links a{font-size:14px;text-decoration:none;border-radius:12px;background:#e1ecde;padding:9px 14px}
a:hover,a:focus-visible{color:#ab3e55}nav a:first-child,.links a:first-child{background:#176552;color:#fff}nav a:hover,.links a:hover{background:#ffdb7c;color:#163931}
h1,h2,h3,p{margin:0}h1,h2,h3{letter-spacing:-.06em;line-height:1.32}h1{font-size:clamp(32px,4.4vw,62px);margin:12px 0 16px}h2{font-size:26px;margin:40px 0 16px}h3{font-size:21px}p{margin:8px 0 16px;color:#486459}small{font-weight:bold;color:#9e3d53}
img,video{display:block;width:100%;aspect-ratio:1366/768;border-radius:18px}img{object-fit:cover}video{background:#14372c}section{display:grid;gap:22px;grid-template-columns:repeat(3,1fr)}
article{display:flex;flex-direction:column;min-width:0}article h3{margin-top:12px}article p{font-size:15px}article .links{margin-top:auto}
.hero{display:grid;grid-template-columns:1.75fr 1fr;background:#e6efdf;border-radius:23px;overflow:hidden;align-items:center}.hero img{height:100%;border-radius:0}.hero div{padding:clamp(18px,3vw,40px)}.hero .links{padding:0}
.pair{grid-template-columns:repeat(2,1fr)}footer{border-top:1px solid #d6ddcf;margin-top:40px;padding-top:14px;font-size:14px}
@media(max-width:930px){section{grid-template-columns:repeat(2,1fr)}.hero{grid-template-columns:1fr}.hero img{height:auto}}
@media(max-width:620px){section,.pair{grid-template-columns:1fr}nav a{padding:8px 10px}header b{width:100%}}
</style></head><body>
<header><b>그로잉스타즈 2　·　운정 산책 지도</b><nav><a href="/pilot8?layer=environment&place=envRose">환경 배치 편집</a><a href="/test/avatar-preview.html">캐릭터 꾸미기</a><a href="#walk">플레이 영상</a></nav></header>
<div class="hero"><img src="rose.jpg" alt="호숫가 장미 아치 사이로 보이는 해 모양 광장"><div><small>운정호수공원　/　게임 속 정원</small><h1>장미원에서<br>시작하는 산책</h1><p>호수 모양은 그대로 두고 꽃이 가득한 산책길을 상상해 만들었어요.</p><div class="links"><a href="/pilot8?play=envRose">걸어서 출발</a><a href="/pilot8?play=envRose-sky">하늘에서 보기</a></div></div></div>
<h2>어디부터 걸어 볼까요?</h2><section>${scenes.map(([img,key,name,desc],i)=>`<article><a href="/pilot8?play=${key}"><img alt="${name}" src="${i?img:'roseWalk'}.jpg"></a><h3>${name}</h3><p>${desc}</p><div class="links"><a href="/pilot8?play=${key}">걷기</a><a href="/pilot8?play=${key}-sky">자유 카메라</a></div></article>`).join('')}</section>
<h2 id="walk">여섯 구간 보행 영상</h2><p>각 구간의 출발점으로 이동한 뒤 키보드 입력으로 걸었습니다. 장미원, 벚꽃길, 분수, 야당역 광장, 상가 골목, 7단지 순서입니다.</p>
<video controls playsinline preload="metadata" poster="route-spring.jpg" src="walk.mp4"></video>
<h2>내가 바꾼 장소를 3D로 확인하기</h2><p><a href="/pilot8?layer=environment&place=envRose">건물지도에서 환경 배치 열기</a>　·　${Object.keys(types).length}종 ${fmt(items.length)}개 중 하나를 선택하거나 새로 배치해 보세요. 아래는 화분을 옮기고 15° 돌려 확인한 예시입니다. 환경 수정본은 건물 검수와 별도로 저장합니다.</p>
<section class="pair"><img src="edit-item.jpg" alt="건물지도 수국 화분 선택"><img src="preview-edit.jpg" alt="3D에서 확인한 수국 화분"></section>
<h2>오늘의 내 모습</h2><p><a href="/test/avatar-preview.html">꾸미기 체험 열기</a>　·　체험 화면은 저장되지 않아요. 게임에서는 자유 활동 중 내 학생증(P)에서 외모 바꾸기를 선택하세요.</p>
<section class="pair"><img src="hair.jpg" alt="헤어 선택"><img src="shoes.jpg" alt="레인 부츠 색 선택"></section>
<footer>로컬 검수판　·　${survey.routes.length}개 경로 ${fmt(survey.routes.reduce((n,r)=>n+r.checks,0))}지점 통과　·　장미원, 벚꽃길, 야당역 광장 두 시점에서 ${fps.length===1?fps[0]:fps[0]+'~'+fps.at(-1)}fps<br>
${survey.viewport.width} × ${survey.viewport.height} Chrome, ${measured[0].gpu.split(',')[1].split(' (')[0]} 실측입니다. 학교 크롬북은 측정하지 않았습니다.　
<a href="../detail26/checks.json">검사 기록</a>　<a href="walk.json">보행 기록</a></footer>
</body></html>`
writeFileSync(dir+'index.html',html)

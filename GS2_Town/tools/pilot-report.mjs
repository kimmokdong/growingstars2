// 브라우저 실측 파일과 실행 화면을 그대로 연결한다. 외부 리소스가 없는 로컬 보고서다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
const out='evidence/map-pilot/'
const read=k=>JSON.parse(readFileSync(out+k+'.json','utf8'))
const {summary:s,buildings}=read('audit')
const {original:a,pilot:b,browser,viewport}=read('performance')
const walk=read('walk'),extra=read('corners'),it=read('integration'),env=read('outside')
const mode=read('menu')
const map='http://127.0.0.1:5838/pilot8'
const checks=buildings.filter(r=>r.state==='검토 필요'&&r.score>=5)
const esc=t=>String(t).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
const num=n=>n.toLocaleString('ko-KR')
const fixed=n=>n.toFixed(1)
const base=it.baseline8
const labels=base.front.faces[0].stores.map(q=>q[0])
const img=(k,title)=>{
 if(!existsSync(out+k+'.png'))throw Error(k)
 return `<figure><a href="${k}.png" target="_blank"><img loading="lazy" alt="${esc(title)}" src="${k}.png"></a><figcaption>${esc(title)}</figcaption></figure>`
}
const pair=(...args)=>`<div class="grid">${args.map(([k,t])=>img(k,t)).join('')}</div>`
const video=(k,poster,desc)=>`<figure><video controls muted playsinline preload="metadata" poster="${poster}.png" src="${k}.mp4"></video><figcaption>${desc}　<a href="${k}.mp4">영상 열기 ↗</a></figcaption></figure>`
if(!it.passed||mode.records.length!==3||mode.errors.length||walk.blocked.length||extra.blocked.length||env.delta)throw Error('검증 결과를 확인하세요.')
const page=`<!doctype html>
<html lang="ko"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>한빛마을 8단지 | 그로잉스타즈 2</title>
<style>
*{box-sizing:border-box}html{scroll-behavior:smooth}body{margin:0;background:#f4f5ee;color:#203b36;font:16px/1.65 "Malgun Gothic",system-ui,sans-serif;word-break:keep-all}a{color:#066c67;text-underline-offset:4px;font-weight:700}main,nav{width:min(1220px,94%);margin:auto}header{background:#123f3c;color:white}nav{display:flex;align-items:center;gap:22px;padding:16px 0;flex-wrap:wrap}nav a{color:#fff;text-decoration:none}nav b{color:#fee292;margin-right:auto}section{padding:42px 0;border-bottom:1px solid #d3dfd8}h1,h2,h3,p,figure{margin:0}h1{font-size:clamp(32px,4vw,54px);line-height:1.24;letter-spacing:-.06em}h2{font-size:clamp(24px,3vw,34px);letter-spacing:-.05em}p{max-width:920px;margin:10px 0 22px}small{color:#677772;font-weight:700}h3{margin:24px 0 10px}figure{background:white;border:1px solid #dbe5db;border-radius:15px;overflow:hidden;min-width:0}img,video{display:block;width:100%;height:auto}img{cursor:zoom-in}figcaption{font-size:14px;padding:11px 15px}.grid,.three,.lead{display:grid;gap:16px;grid-template-columns:1fr 1fr;margin:15px 0}.three{grid-template-columns:repeat(3,1fr)}.lead{grid-template-columns:4fr 5fr;gap:30px;align-items:center;margin:0}.cta{display:inline-block;padding:12px 18px;border-radius:12px;background:#096955;color:white;text-decoration:none}.cta+ a{margin-left:12px}.notice{background:#fff0c6;border-radius:12px;padding:14px 18px;margin:18px 0}.scroll{overflow:auto;max-height:590px;border-radius:12px;border:1px solid #cddbd0;background:white;margin:12px 0}table{width:100%;border-collapse:collapse;white-space:nowrap;font-size:14px;font-variant-numeric:tabular-nums}th{background:#22695e;color:white;position:sticky;top:0}td,th{padding:10px 14px;text-align:left}tr+tr td{border-top:1px solid #e9ede9}tr:hover td{background:#e8f6ee}input{font:inherit;padding:9px 13px;border:1px solid #8ca599;border-radius:10px;width:min(100%,440px)}.files{display:flex;gap:17px;flex-wrap:wrap;margin:15px 0}summary{font-weight:bold;cursor:pointer;padding:8px 0}footer{padding:28px 0 60px;color:#526c65;font-size:14px}@media(max-width:760px){.grid,.lead,.three{grid-template-columns:1fr}nav{gap:12px;font-size:14px}nav b{width:100%}section{padding:27px 0}body{font-size:15px}}
</style></head><body>
<header><nav><b>그로잉스타즈 2　 /　 운정초</b><a href="#shop">상점가</a><a href="#play">보행 영상</a><a href="#plan">평면도</a><a href="#issues">검수 목록</a><a href="#speed">성능</a></nav></header>
<main><section class="lead"><div><small>2026. 12. 28　·　로컬 시범판</small><h1>한빛마을 8단지<br>상가에서 815동까지</h1>
<p>가게마다 다른 지붕을 따라 걷다가 아파트 뒤로 돌아가 보세요. 캐릭터를 가리는 동의 옥상이 내려오고, 앞길로 나오면 원래 높이로 돌아옵니다.</p>
<a class="cta" href="${map}" target="_blank">검수 지도 열기 ↗</a><a href="#play">영상 보기 ↓</a>
<p><small>지도에서 ‘8단지 3D 플레이’를 누른 뒤 체험을 이어가세요. 지도는 로컬 서버 실행 중에 열립니다.</small></p></div>${img('street-8','B안 · 한 건물의 외곽 안에 네 점포를 연결했습니다.')}</section>
<section id="shop"><small>01　거리와 점포</small><h2>같은 위치에서 본 상점가</h2><p>첫 줄은 실제 학생 화면, 둘째 줄은 같은 게임을 조금 멀리서 본 검수 카메라입니다. 이미지를 누르면 원본 크기로 볼 수 있습니다.</p>
${pair(['store-original','기존 학생판 · 두 층의 긴 상가'],['store-8','시범 학생판 · 업종별 입면과 앞길'],['street-original','기존 상가 · 앞뒤 두 면에 점포 분산'],['street-8','시범 상가 · 동쪽 보행로를 향한 4칸'])}
<h3>남쪽 모퉁이에서 북쪽으로</h3>
${pair(...labels.map((n,i)=>['shop-8-'+i,n+' · '+['도복과 띠 장식','행사 진열대와 유리문','줄무늬 차양과 주문대','건반 모양 박공'][i]]))}
<div class="notice">와석순환로 35의 상가정보 8행은 같은 좌표를 사용합니다. 현재 영업 여부와 실제 입점 순서, 층·호수는 미확인입니다. 첫 점포는 교사 지정, 나머지는 추천 순서입니다.</div></section>
<section id="play"><small>02　플레이와 가림</small><h2>앞길에서 뒤쪽 쉼터까지</h2>
<p>첫 영상은 연속 왕복입니다. 둘째 영상은 세 곳의 출발점으로 이동한 뒤 각각 방향키로 걷고 멈췄다가 돌아옵니다. 녹화는 실제 학생판에서 자동 키 입력으로 진행했습니다.</p>
<div class="grid">${video('walk','apt-front','815동 왕복 · '+fixed(walk.ms/1000)+'초 · '+num(walk.frames.length)+'회 위치 검사')}${video('corners','bent','814동 꺾인 벽 · 두 동 겹침 · 상가 위 타워 · '+num(extra.frames.length)+'회')}</div>
${pair(['apt-front','815동 앞 · 원래 높이와 출입구'],['apt-back','쉼터 · 거리에 맞춰 닫힌 지붕이 내려온 상태'])}
<h3>모퉁이에서 가림 처리만 바꾸면</h3><div class="three">${img('corner-original','기존 · 부분적으로 비치는 외벽')}${img('corner-nohole','타원 제거만 끔 · 부분 전환이 남음')}${img('corner-closed','기존 외곽 + 닫힌 옥상')}</div>
<p>같은 위치에서 타원 처리만 꺼도 건물별 부분 소거가 남았습니다. 시범판은 창과 간판을 포함한 동 전체에 같은 높이를 적용합니다. 캐릭터가 가까우면 0.34m 기단까지 낮추며 보행 경계는 그대로입니다.</p>
<h3>같은 단지의 A · B · C 비교</h3><div class="three">${img('style-A','A · 최대 10층')}${img('style-B','B · 5~7층과 자동 전환')}${img('style-C','C · 최대 4층과 높은 박공')}</div>
<details><summary>학생판 전환 메뉴와 고정 위치 확인</summary>${pair(['controls','B → A → C · 동일 위치 복귀 확인'],['behind-8','815동 뒤 · 낮은 옥상'])}</details></section>
<section id="plan"><small>03　지도와 연결</small><h2>교사 지도와 게임의 차이</h2><p>교사 원본 547건에 최신 수정 50건을 적용하면 직접 그린 1건을 포함해 548건입니다. 8단지에서는 교사 수정본의 점포 선택과 기존 게임의 외곽선 차이를 구분해서 보세요.</p>
${pair(['plan-before','교사 평면도 · 수정본 적용 전'],['plan-after','수정 50건 적용 후 · 같은 중심과 축척'],['plan-overlay','청록 점선은 기존 게임, 채운 면은 교사 윤곽'],['editor-change','시험 복사본 · 상가를 동쪽으로 65cm 옮기고 점포 순서 변경'])}
<h3>실제 교사 수정 사례 · 야당동 1026</h3>
${pair(['parcel-before','기존 · 대장에 연결된 37㎡ 도형'],['parcel-after','수정본 · 교사가 제외해 복구 표시만 남음'])}
<p>와석순환로 35 상가에서 서쪽으로 약 40m 떨어진 도형입니다. 교사 수정본의 제외 판단을 보존했습니다. 관리동·지하 시설인지 또는 현장에서 사라진 것인지는 별도 확인이 필요합니다.</p>
<div class="scroll"><table><thead><tr><th>대상</th><th>자료 층수 / 높이</th><th>B안</th><th>교차 면적</th><th>IoU</th><th>작은 쪽 포함</th><th>중심 차이</th></tr></thead><tbody>
${base.buildings.map(q=>{const r=buildings.find(r=>r.target===q.id),v=r.candidates[0];return `<tr><td><a href="${map}?building=${r.id}">${q.number?q.number+'동':'상가'}</a></td><td>${q.real.levels}층 / ${q.real.height}m</td><td>${q.levels}층</td><td>${v.area}㎡</td><td>${v.iou}</td><td>${fixed(v.ratio*100)}%</td><td>${v.distance}m</td></tr>`}).join('')}</tbody></table></div>
<h3>수정 → 제외 → JSON 복구</h3><p>아래 세 장의 ‘검수 가게’는 저장 검사용 임시 이름입니다. 상가 제외 후 중심을 지나갈 수 있었고 복원 시 다시 막혔습니다. 서버와 브라우저 모두 중심과 가장자리 판정이 일치했습니다.</p><div class="three">${img('changed','점포 순서·위치·표시명 수정')}${img('omitted','해당 건물과 간판, 충돌 제외')}${img('restored','수정본 재수입 후 같은 화면 복구')}</div>
<p>건물 안쪽 ${num(base.wallTests)}개 표본 중 통과 가능 지점 0개. 학교에서 점포 4곳과 놀이터·쉼터·동 사이·816동 앞까지 ${base.routes.length}개 편도 경로를 5cm 이하 간격으로 ${num(base.routes.reduce((n,r)=>n+r.count,0))}회 확인했습니다. 장애물 통과와 횡단 구간 밖 차도 진입은 각각 0건이었습니다.</p></section>
<section id="issues"><small>04　오류 후보</small><h2>먼저 확인할 건물 ${checks.length}곳</h2>
<p>교사 판정은 확인됨 ${s.states['확인됨']}건, 제외 ${s.states['제외']}건, 검토 필요 ${s.states['검토 필요']}건입니다. 중첩·소형 시설·추정 점포 이동 등 위험 신호를 합산해 5점 이상을 추렸습니다. 점수는 검토 순서이며 철거 여부나 오류 확률을 뜻하지 않습니다.</p>
<div class="files"><a href="buildings.csv">전체 건물 CSV</a><a href="shops.csv">점포 좌표 2,105행 CSV</a><a href="audit.json">교차 면적·대응 후보 JSON</a></div>
<input id="find" type="search" aria-label="우선 검토 목록 검색" placeholder="주소, 건물명, 의심 사유로 검색">　<span id="count"></span>
<div class="scroll"><table><thead><tr><th>점수</th><th>건물 열기 ↗</th><th>판단 근거</th><th>지도 대응</th></tr></thead><tbody id="list">
${checks.map(r=>`<tr><td>${r.score}</td><td><a target="_blank" href="${map}?building=${encodeURIComponent(r.id)}">${esc(r.address||r.name||r.id)} ${esc(r.number)}</a></td><td>${esc(r.cause.join(' · '))}</td><td>${esc(r.link)}</td></tr>`).join('')}
</tbody></table></div><p>경의로 1010·1012·1030은 상가와 상부 주거동이 겹칠 수 있습니다. 두 면을 함께 확인하세요. 지도에 한쪽만 보이는 소규모 시설은 출입구·관리동·부속 시설인지 먼저 확인하세요. 점포는 건물 선택 후 네이버 지도와 카카오맵에서 개별 검수할 수 있습니다.</p></section>
<section id="speed"><small>05　실행 환경</small><h2>PC 성능 비교</h2><p>Chrome ${browser} · Radeon RX 6750 XT · ${viewport.width}×${viewport.height} · 학생 1명. 각 판에서 세 경로를 정해진 좌표로 두 번 재생했습니다. 실제 키 입력 영상과 별도 측정입니다.</p>
<div class="scroll"><table><thead><tr><th>구분</th><th>측정 프레임</th><th>평균 fps</th><th>느린 1% fps</th><th>95% 이내</th><th>99% 이내</th><th>33.34ms 초과</th><th>평균 그리기</th><th>평균 삼각형</th></tr></thead><tbody>
${[a,b].map((q,i)=>`<tr><td>${i?'시범 B':'기존'}</td><td>${num(q.frames)}</td><td>${fixed(q.fps)}</td><td>${fixed(q.slow1)}</td><td>${q.p95}ms</td><td>${q.p99}ms</td><td>${q.over33}</td><td>${fixed(q.calls)}</td><td>${num(Math.round(q.triangles))}</td></tr>`).join('')}
</tbody></table></div><div class="notice">학교 크롬북에서의 30fps는 목표입니다. 실제 기기와 다인 교실 환경은 측정하지 않았습니다. 두 판 모두 PC 화면 갱신 한도 근처에 있어 저사양 성능 차이를 판단하기 어렵습니다.</div>
<div class="files">${[['performance','성능 요약'],['frames','원시 프레임'],['walk','815동 이동'],['corners','겹침 구간 이동'],['integration','편집·경로 검사'],['menu','메뉴 전환'],['outside','구역 밖 충돌']].map(([k,n])=>`<a href="${k}.json">${n}</a>`).join('')}</div></section>
<footer>그로잉스타즈 2 · 로컬 검수용 게임 지도　 /　 <a href="https://www.openstreetmap.org/copyright/ko">© OpenStreetMap 기여자, ODbL</a> · 브이월드 건물 자료 · 소상공인시장진흥공단 2026년 9월 상가정보<br>게임용 재구성 자료입니다. 실제 통학이나 길 안내에는 사용할 수 없습니다.</footer></main>
<script>const input=document.querySelector('#find'),rows=[...document.querySelectorAll('#list tr')]
function filter(){const q=input.value.trim().toLowerCase();let n=0;for(const r of rows){r.hidden=!r.textContent.toLowerCase().includes(q);if(!r.hidden)n++}document.querySelector('#count').textContent=n+'곳'}input.oninput=filter;filter()</script>
</body></html>`
writeFileSync(out+'index.html',page)
console.log('화면과 검수 목록',out+'index.html')

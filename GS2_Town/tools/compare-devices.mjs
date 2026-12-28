import {readFile,writeFile} from 'node:fs/promises'
// 게임이나 기존 측정 파일을 덮어쓰지 않는다. 오프라인 판에는 폰트와 로고만 직접 넣는다.
const resource=name=>readFile(new URL('../'+name,import.meta.url))
const face=await resource('node_modules/@fontsource/jua/files/jua-korean-400-normal.woff2')
const license=String(await resource('node_modules/@fontsource/jua/LICENSE'))
const mark=await resource('public/mark.svg')
const street=process.argv.includes('--neighborhood')
const release=String(await resource(street?'evidence/renewal/devices/학교기기_한빛마을_성능측정.html':'../학교기기_확장판_성능측정.html')).match(/name="app-revision" content="([a-f0-9]{14})"/)?.[1]
if(!release)throw Error('동네 900m 측정판 번호를 확인해 주세요.')
const target=new URL(street?'../evidence/renewal/devices/학교기기_한빛마을_결과비교.html':'../../학교기기_측정결과_모아보기.html',import.meta.url)
const template=String.raw`<!doctype html>
<html lang="ko">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; font-src data:; img-src data:; connect-src 'none'; base-uri 'none'; object-src 'none'; frame-src 'none'; form-action 'none'">
<meta name="measurement-revision" content="%%RELEASE%%">
<title>학교 기기 측정 결과 모아보기 · 그로잉스타즈 2</title>
<link rel="icon" href="data:image/svg+xml;base64,%%MARK%%">
<style>
@font-face{font-family:Jua;src:url(data:font/woff2;base64,%%FONT%%) format('woff2');font-display:swap}
:root{--ink:#153f38;--dim:#4b6861;--green:#126849;--jade:#228365;--butter:#ffdc70;--line:#dce6dd;--paper:#fffef8;--light:#e4f3e9;--rust:#9d4321;--blue:#3669a2;--type:Jua,"Malgun Gothic",system-ui,sans-serif;font:17px/1.46 var(--type);background:#eef5e9;color:var(--ink);font-variant-numeric:tabular-nums}
*{box-sizing:border-box}
[hidden]{display:none!important}body{margin:0;word-break:keep-all;overflow-wrap:anywhere;background:radial-gradient(ellipse at 86% -95%,#fff5c2 0,transparent 62%);min-height:100vh}
main{width:min(1120px,94%);margin:auto;padding:22px 0 26px}
button,select{font:inherit;color:inherit;background:#fffef9;border:1px solid #c9dbcd;border-radius:12px;min-height:44px;padding:8px 16px;cursor:pointer;white-space:nowrap}
button:hover,select:hover{filter:brightness(.97)}button:active{transform:translateY(2px)}
button:focus-visible,select:focus-visible,summary:focus-visible,[tabindex]:focus-visible{outline:3px solid #2186ba;outline-offset:3px}
.primary{background:var(--butter);color:#47340c;box-shadow:0 3px #dfac41;border:0}
button.main{background:var(--green);border-color:var(--green);color:white}
h1,h2,h3,b,th,strong{font-weight:400}h1,h2,h3,p{margin:0}
h1,h2,h3{line-height:1.25;letter-spacing:-.02em}
h1{font-size:1.65rem}h2{font-size:1.33rem}h3{font-size:1.05rem}
small,.sub,.note{color:var(--dim);font-size:.86rem}
header,.line,.actions,.groupControls,.readout,.pair{display:flex;align-items:center;gap:11px}
header,.line{justify-content:space-between}
header{padding-bottom:19px;gap:16px}
header img{width:52px;height:52px}header .brand{display:flex;align-items:center;gap:13px}
.overline{color:var(--green);font-size:.85rem;line-height:1.3;letter-spacing:.02em}
.lock{color:#2a614b;display:inline-flex;align-items:center;gap:6px;font-size:.86rem}
.lock svg{width:18px;height:18px}
body.ready .lock{display:none}
#empty,.paper{background:var(--paper);border:1px solid #d4e2d2;box-shadow:0 4px 0 #31624609;border-radius:21px}
#empty{overflow:hidden}
.intro{background:#104e41;color:#ffffef;position:relative;display:grid;grid-template-columns:1.04fr 1fr;padding:35px 41px 38px;align-items:center;gap:38px;isolation:isolate}
.intro:after{content:"";height:7px;background:#dcb576;border-bottom:3px solid #bd8e55;position:absolute;bottom:0;left:0;right:0}
.intro>svg{position:absolute;inset:0;width:100%;height:100%;z-index:-1;pointer-events:none}
.intro h2{font-size:clamp(1.9rem,3vw,2.45rem);margin:9px 0 12px;line-height:1.27}
.intro h2 strong{color:#ffe084}
.intro p{color:#dbf2e8;max-width:430px;line-height:1.63}
.eyebrow{font-size:.87rem;letter-spacing:.05em;color:#ffde84}
#drop{border-radius:19px;background:#fffef5;outline:2px dashed #b6ceba;outline-offset:-10px;color:var(--ink);padding:20px 12px 25px;text-align:center;display:flex;flex-direction:column;align-items:center;gap:7px;box-shadow:0 6px 0 #0d352847}
#drop>svg{height:94px;max-width:100%}#drop button{min-width:206px;font-size:1.13rem;margin:0 0 5px;padding:9px 22px}
#drop p{color:#426555;font-size:.93rem;line-height:1.37}#drop small{font-size:.81rem}
#empty .steps{display:grid;grid-template-columns:repeat(3,1fr);padding:25px 25px 27px}
.steps article{padding:0 18px}.steps article+article{border-left:1px solid var(--line)}
.steps h3{display:flex;align-items:center;gap:9px;margin-bottom:7px}
.steps h3 i{font-style:normal;background:#e0efe4;color:#236045;width:26px;height:26px;border-radius:50%;display:grid;place-items:center;font-size:.86rem}
.steps p{font-size:.91rem;color:#46665c;line-height:1.55}
#drag{position:fixed;inset:15px;background:#155543ef;border:4px dashed #d2ebd5;color:white;display:grid;place-items:center;z-index:5;font-size:1.6rem;text-align:center;border-radius:24px;pointer-events:none;padding:15px}
#signal:not(:empty){font-size:.91rem;margin:0 0 13px}
#issues{background:#fff3de;border:1px solid #eac98d;color:#803d22;border-radius:14px;padding:12px 17px;margin:0 0 14px}
summary{cursor:pointer}#issues ul{margin:6px 0;padding-left:20px;max-height:210px;overflow:auto;font-size:.9rem}
.paper{padding:19px 22px;margin-bottom:15px}
#conditions{background:#144f41;color:#fffef2;display:grid;grid-template-columns:1fr auto;align-items:center;gap:13px;border:0}
#conditions small{display:block;color:#dcf3e4}
#conditions select{width:100%;max-width:100%;min-width:0;font-size:.94rem;color:var(--ink);text-overflow:ellipsis}
#conditions .groupControls{max-width:100%;min-width:0}
.groupControls label{white-space:nowrap}
#groupTitle{color:#ffedaf;font-size:1.23rem}#groupNote{font-size:.91rem;line-height:1.4}
#revision{font:600 13px/1.4 ui-monospace,monospace;color:#fcf8d8}
#conditions.single{grid-template-columns:1fr}
#legend{display:flex;flex-wrap:wrap;gap:6px 14px;color:var(--dim);font-size:.84rem}
#legend i{display:inline-block;width:10px;height:10px;margin-right:5px;border-radius:3px}
.good{background:#268464}.low{background:#dc783e}.late{background:#7564b8}.again{background:#bbc9c8}
#chart{margin:13px 0 5px}
.chartLine{display:grid;align-items:center;column-gap:14px;grid-template-columns:minmax(135px,1.45fr) minmax(145px,2.45fr) .8fr .83fr .9fr 1fr;border-top:1px solid var(--line);padding:9px 0;text-align:right}
.chartLine>span:first-child,.chartLine>.strip{text-align:left}
.chartLine.head{font-size:.82rem;color:var(--dim);padding:0 0 6px;border:0}
.chartLine.head span:nth-child(2){text-align:left}
.strip{display:flex;border-radius:5px;overflow:hidden;height:13px;background:#ebefea}.strip i{height:100%;display:block}
.stripWrap{display:grid;gap:3px;text-align:left}.stripWrap small{font-size:.76rem;line-height:1.2}
.metric{font-size:1.06rem}.metric small{margin-left:3px;font-size:.8em}
.caption{display:none}.badge{display:inline-block;border-radius:8px;line-height:1.3;padding:4px 8px;font-size:.8rem;background:var(--light);color:var(--green)}
.badge.caution{background:#ffedd8;color:#8e421d}.badge.blue{color:#315c91;background:#e6f0fa}.badge.hold{background:#e9eeeb;color:#455f58}
#story{background:#edf5e8;padding:12px 16px;border-radius:13px;line-height:1.45;margin:8px 0 10px;font-size:.95rem}
#story strong{display:block;color:#165a42}
#story p{font-size:.88rem;margin-top:3px;color:#3d6355}
#classPair{display:flex;flex-wrap:wrap;align-items:center;gap:4px 9px;font-size:.95rem}
#classPair b{font-size:1.2rem;color:#17694c;white-space:nowrap}
#chartNote{margin:8px 0;color:var(--dim);font-size:.82rem}
.pick{display:flex;align-items:center;gap:10px;flex-wrap:wrap}
.pick select{padding:6px 14px;min-height:39px}
#detailsHead{margin-bottom:8px}
#detailsTable{margin:12px 0 8px}
table{border-collapse:collapse;text-align:right;width:100%}
th{color:var(--dim);font-size:.82rem;line-height:1.35}th,td{padding:8px 6px}td{border-top:1px solid var(--line);font-size:.93rem}
table :is(td,th):first-child{text-align:left;padding-left:0}table :is(td,th):last-child{padding-right:0}
td small{display:block;font-size:.84em}
td em{font-size:.82rem;font-style:normal;color:#90511c}
#detailNote{margin-top:6px}
#all{margin-bottom:13px}#all summary{font-size:1.04rem}
#all table{margin-top:9px}
#all button{padding:4px 8px;min-height:34px;background:#eef5eb;color:#17684f}
#all .active{background:#eaf4ea}
.warn{color:#a34919}.purple{color:#6550a6}
footer{font-size:.82rem;color:#48675d;line-height:1.62;display:flex;align-items:flex-start;justify-content:space-between;gap:14px;padding:15px 3px 5px}
footer details{min-width:max-content}footer pre{font:12px/1.5 monospace;white-space:pre-wrap;width:min(460px,82vw);max-height:230px;overflow:auto}
#scope{display:block}
#scope b{color:#315548}
@media(max-width:930px){
 :root{font-size:16px}.intro{gap:21px;padding:28px 25px 32px}#conditions{grid-template-columns:1fr}#conditions .groupControls select{max-width:580px}.line{flex-wrap:wrap}
 .chartLine{column-gap:9px;grid-template-columns:135px minmax(110px,1.8fr) .9fr .9fr 1fr .9fr}
 .steps article{padding:0 11px}#empty .steps{padding:21px 10px}header img{width:42px;height:42px}
 .paper{padding:16px}td{padding:8px 3px}
}
@media(max-width:720px){
 main{width:min(95%,580px);padding-top:15px}h1{font-size:1.32rem}.lock{display:none}header{flex-wrap:wrap;gap:12px;padding-bottom:13px}header img{width:41px;height:41px}
 .intro{grid-template-columns:1fr;padding:24px 18px 30px;gap:20px}.intro h2{font-size:1.8rem}.intro h2 br{display:none}
 #drop>svg{height:73px}
 #empty .steps{grid-template-columns:1fr;gap:14px;padding:20px}.steps article{padding:0}.steps article+article{border:0}
 .actions{gap:8px;flex-wrap:wrap}.actions button{min-height:39px;font-size:.94rem;padding:7px 13px}
 .chartLine.head{display:none}.chartLine{grid-template-columns:1fr 1fr 1fr 1fr;gap:7px 5px;font-size:.89rem;text-align:left}
 .chartLine>span:first-child,.stripWrap{grid-column:1/-1}.chartLine>span:first-child{font-size:1.03rem}
 .metric{font-size:.95rem}.caption{display:block;font-size:.76rem;color:var(--dim)}.strip{height:10px}
 #chartNote{font-size:.8rem}
 .paper{border-radius:16px;padding:13px}#story{padding:11px}#legend{font-size:.79rem}
 #detailsTable thead,#all thead{display:none}#detailsTable tr,#all tr{display:grid;grid-template-columns:1fr 1fr 1fr;gap:5px 11px;text-align:left;border-top:1px solid var(--line);padding:9px 0}
 #detailsTable td,#all td{border:0;padding:0;text-align:left;font-size:.91rem}
 #detailsTable td:before,#all td:before{display:block;font-size:.74rem;color:var(--dim);content:attr(data-label)}
 #detailsTable td:first-child,#all td:first-child{grid-column:span 2;font-size:1rem}
 #detailsTable td:first-child:before,#all td:first-child:before{display:none}
 #detailsTable td:nth-child(6){grid-column:span 2}
 footer{display:block}footer details{margin-top:7px}
}
@media print{
 @page{size:A4 portrait;margin:12mm}
 :root{font-size:12px;background:#fff}body{background:none;print-color-adjust:exact;-webkit-print-color-adjust:exact}
 main{width:100%;max-width:none;padding:0}
 .actions,.groupControls,.lock,#issues,footer details,#empty,#drag,.noPrint{display:none!important}
 header img{width:35px;height:35px}header{padding-bottom:8px}
 .paper{padding:10px 12px;border-radius:9px;margin-bottom:9px;box-shadow:none;break-inside:avoid}
 #conditions{background:#f1f4ee;color:#143f33;border:1px solid #9ab5a5;display:block}
 #conditions #groupTitle,#conditions small,#revision{color:#143f33}
 #chart .chartLine{display:grid;grid-template-columns:1.45fr 2fr .83fr .84fr .94fr 1.07fr;gap:6px;padding:6px 0;text-align:right}
 #chart .chartLine>span:first-child,#chart .stripWrap{grid-column:auto;text-align:left;font-size:1rem}
 #detailsHead .pick,#all .sub{display:none}
 #all:not([hidden]){break-before:page}
 #chart .caption{display:none}
 #detailsTable thead,#all thead{display:table-header-group}#detailsTable tr,#all tr{display:table-row}#detailsTable td,#all td{display:table-cell;text-align:right;padding:5px 2px;font-size:.95rem;border-top:1px solid var(--line)}
 #detailsTable td:first-child,#all td:first-child{text-align:left}
 #detailsTable td:before,#all td:before{display:none}tr{break-inside:avoid}
 #all{break-inside:auto}#all summary{list-style:none}#all button{padding:0;min-height:0;border:0;background:transparent}
 #story{padding:7px 9px}
}
</style>
</head>
<body>
<main>
<header>
 <div class="brand"><img src="data:image/svg+xml;base64,%%MARK%%" alt=""><div><div class="overline">그로잉스타즈 2　·　동네 900m</div><h1>학교 기기 측정 결과 모아보기</h1></div></div>
 <div class="lock"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M7 10V7a5 5 0 0 1 10 0v3m-5 4v4"/></svg>이 창에서만 확인</div>
 <div id="commands" class="actions" hidden><button id="replace">자료 교체</button><button id="clear">초기화</button><button class="main" id="print">이 묶음 인쇄</button></div>
</header>
<input id="files" type="file" accept=".txt,text/plain" multiple hidden autocomplete="off">
<div id="signal" role="status" aria-live="polite"></div>
<details id="issues" hidden><summary id="issueTitle"></summary><ul id="reasons"></ul><small>번호는 파일을 불러온 순서입니다. 내용이 완전히 같은 기록은 처음 한 건만 반영합니다.</small></details>
<section id="empty">
 <div class="intro">
   <svg viewBox="0 0 1100 310" preserveAspectRatio="none" aria-hidden="true">
    <path d="M0 0H380Q302 37 193 40T0 119Z" fill="#18614c"/>
    <path d="M0 310V265Q108 230 221 279T487 279Q635 216 699 310Z" fill="#1b614a"/>
    <path d="M25 122l4 11 10 4-10 4-4 11-4-11-10-4 10-4zM432 22l3 11 11 3-11 3-3 11-3-11-11-3 11-3zM489 239l4 11 11 4-11 4-4 11-4-11-11-4 11-4z" fill="#ffeb9c" opacity=".64"/>
    <path d="M380 283Q440 263 460 201T578 152" stroke="#a1d4a4" stroke-width="2" fill="none" stroke-linecap="round" stroke-dasharray="4 12" opacity=".53"/>
   </svg>
   <div><div class="eyebrow">선생님을 위한 수업 준비</div>
     <h2>한 교실에 <strong>24명</strong>이 모이면<br> 어떤 장면이 느려질까요?</h2>
     <p>기기마다 저장한 결과를 함께 열어 보세요. 같은 조건끼리 묶어 교실과 동네 다섯 장면에서 화면이 얼마나 부드러운지 보여 줍니다.</p>
   </div>
   <div id="drop">
    <svg viewBox="0 0 210 109" aria-hidden="true">
     <ellipse cx="107" cy="99" rx="76" ry="7" fill="#dbe9dc"/>
     <path d="M37 81V35q0-8 8-8h37l12 12h61q8 0 8 8v40q0 9-9 9H46q-9 0-9-9Z" fill="#e9a749" stroke="#935f28" stroke-width="2.4"/>
     <rect x="52" y="17" width="86" height="66" rx="6" transform="rotate(-9 88 52)" fill="#cae9ea" stroke="#327865" stroke-width="2.5"/>
     <g transform="rotate(7 120 54)"><rect x="78" y="8" width="78" height="75" rx="7" fill="#fffff9" stroke="#337560" stroke-width="2.5"/>
     <path d="M89 19h25M89 25h35" stroke="#82bca8" stroke-width="3" stroke-linecap="round"/>
     <rect x="92" y="38" width="12" height="20" rx="3" fill="#84bd85"/><rect x="110" y="32" width="12" height="26" rx="3" fill="#efa252"/><rect x="128" y="23" width="12" height="35" rx="3" fill="#359178"/></g>
     <path d="M37 88 29 61q-2-7 6-7h134q8 0 5 8l-10 28q-2 7-10 7H48q-8 0-11-9Z" fill="#ffd36b" stroke="#935f28" stroke-width="2.6"/>
     <path d="M39 61h122" stroke="#ffe9ae" stroke-width="4" stroke-linecap="round"/>
     <path d="m101 65 4 8 9 2-7 6 2 9-8-4-8 4 2-9-7-6 9-2z" fill="#fffae5" stroke="#ce963b" stroke-width="1.5"/>
     <path d="M181 10l3 11 10 3-10 3-3 11-3-11-10-3 10-3ZM22 27l2 6 6 2-6 2-2 6-2-6-6-2 6-2Z" fill="#e9ac40"/>
    </svg>
    <button class="primary" id="open">결과 파일 선택</button>
    <p>여기에 파일을 끌어 놓아도 됩니다.</p>
    <small>확장판 TXT · 한 개 또는 여러 개 선택</small>
   </div>
 </div>
 <div class="steps">
  <article><h3><i>1</i>측정판에서 저장</h3><p>학교 기기에서 확장판 자동 측정을 마치고 <b>결과 파일 저장</b>을 누르세요.</p></article>
  <article><h3><i>2</i>조건 맞추기</h3><p>측정판과 화면 크기, 자리 배치, 계절이 같아야 장면별 차이를 읽기 쉽습니다.</p></article>
  <article><h3><i>3</i>두 기준 확인</h3><p>평균 <b>30fps 이상</b>과 95% 프레임 간격 <b>34ms 이내</b>를 함께 봅니다.</p></article>
 </div>
</section>
<div id="results" hidden>
 <section class="paper" id="conditions">
  <div><h2 id="groupTitle"></h2><div id="groupNote"></div><small>측정판 <span id="revision"></span> <span id="current"></span></small></div>
  <div class="groupControls"><label for="group">조건</label><select id="group" autocomplete="off"></select></div>
 </section>
 <section class="paper" aria-labelledby="chartTitle">
  <div class="line"><h2 id="chartTitle">24명이 보이는 장면별 결과</h2>
   <div id="legend"><span><i class="good"></i>두 기준 충족</span><span><i class="low"></i>평균 30fps 미만</span><span><i class="late"></i>간격 34ms 초과</span><span><i class="again"></i>확인 필요</span></div>
  </div>
  <div id="chart"></div>
  <div id="chartNote">평균 fps와 95% 간격은 각 기록의 중앙값입니다. 24명이 다 보이지 않은 기록은 해당 장면의 중앙값과 판정에서 뺍니다. 충족 비율의 분모는 판정할 수 있는 기록 수입니다.</div>
  <div id="classPair"></div>
  <div id="story"></div>
  <div class="sub">평균 30fps 이상이고 95%의 프레임 간격이 34ms 이내면 두 기준을 충족합니다. 두 기준을 모두 벗어나면 막대에서 평균 미달로 한 번만 셉니다.</div>
 </section>
 <section class="paper" aria-labelledby="detailsTitle">
  <div class="line" id="detailsHead"><h2 id="detailsTitle">기록 한 건 살펴보기</h2>
   <div class="pick"><label for="item">불러온 순서</label><select id="item" autocomplete="off"></select></div>
  </div>
  <div id="detailsMeta" class="sub"></div>
  <table id="detailsTable" aria-label="선택한 기록의 장면별 수치"></table>
  <div id="detailNote" class="sub"></div>
 </section>
 <details class="paper" id="all"><summary id="allTitle"></summary>
   <p class="sub">번호를 누르면 위에서 원본 수치를 확인할 수 있습니다. 번호는 기기 식별자가 아니며 불러올 때마다 새로 붙습니다.</p>
   <table id="listTable" aria-label="같은 조건의 기록을 불러온 순서대로 보기"></table>
 </details>
</div>
<footer><div id="scope"><b>오프라인 전용</b>　파일 이름과 경로를 읽지 않고, 측정값은 이 창을 닫거나 초기화하면 사라집니다.
 <br>가상 학생의 3D 화면을 장면마다 8초씩 측정한 자료입니다. 준비 2초와 실제 동시 접속·통신·전투·메뉴는 제외됩니다.</div>
 <details><summary>글꼴 정보</summary><pre>%%LICENSE%%</pre></details></footer>
<div id="drag" hidden>놓으면 선택한 결과로 교체합니다</div>
</main>
<script>
'use strict'
const $=id=>document.getElementById(id)
const release=document.querySelector('meta[name=measurement-revision]').content
const names=['5명 교실','24명 교실','24명 운동장 달리기','24명 한빛공원 모임','24명 소리천 보행교','24명 덕이동 건물 사이']
const labels=names.map((v,i)=>i>1?v.slice(4):v)
const summary=[
 '24명 장면 모두 평균 30fps 이상이고 95% 프레임 간격이 34ms 이내였습니다.',
 '일부 장면에서 평균 30fps에 미치지 못했습니다. 다른 탭을 닫거나 창을 줄여 비교해 보세요.',
 '24명 장면 모두 평균 30fps 이상입니다. 일부 구간에서 95% 프레임 간격이 34ms를 넘었습니다.',
 '일부 화면에 학생 중심점이 모두 들어오지 않았어요. 가로 화면으로 바꿔 다시 비교해 보세요.'
]
const num=n=>String(n).padStart(2,'0')+'번'
const fail=(ok,reason)=>{if(!ok)throw new Error(reason)}
const fmt=n=>n===null?'—':n.toFixed(1)
const linePattern=/^(\d{1,6}\.\d)fps \/ 95% 간격 (\d{1,8}\.\d)ms \/ 33\.5ms 초과 (\d{1,3}\.\d)% \/ 내부 해상도 ([1-9]\d{0,4})×([1-9]\d{0,4})(?: ~ ([1-9]\d{0,4})×([1-9]\d{0,4}))? \/ 조정 (\d{1,7})회 \/ 화면 안 최소 (\d{1,2})명 \/ 평균 그리기 (\d{1,7}\.\d)회 \/ 평균 삼각형 ([1-9]\d{0,10})개 \/ 이동 (\d{1,5}\.\d)m \/ ([1-9]\d{0,7})프레임 \/ (\d{1,6}\.\d{3})초$/
function parse(raw,no){
 const lines=raw.split('\n')
 fail(lines[0]==='그로잉스타즈 2 · 동네 900m · 오프라인 학교 기기 측정','동네 900m 확장판의 결과가 아닙니다.')
 fail(lines.length===13&&lines[4]==='구간별 준비 2초 제외 · 실제 동시 접속, 통신, 전투 및 게임 메뉴 제외'&&
   lines[5]==='95% 간격은 95백분위 프레임 시간입니다. 화면 안 인원은 중심점 기준이며 물체 가림은 고려하지 않습니다.'&&
   lines[12]==='지도 © OpenStreetMap contributors · ODbL 1.0 · 조경 dogfooter','저장 형식이 다르거나 기록이 잘렸습니다.')
 const revision=lines[1].match(/^측정판 ([a-f0-9]{14})$/)?.[1]
 const info=lines[2].match(/^(짝꿍 자리|4인 모둠|개별 자리|ㄷ자 자리) · (봄|여름|가을|겨울) · 화면 ([1-9]\d{0,4})×([1-9]\d{0,4}) · 장면당 8초 · 24명 중 화면 안 최소 (\d{1,2})명$/)
 const note=summary.indexOf(lines[3])
 fail(revision&&info&&note>=0,'측정판, 자리, 계절, 화면 또는 결과 문구가 올바르지 않습니다.')
 const [,layout,season,w,h,min]=info
 const width=Number(w),height=Number(h),screen=w+'×'+h
 const rows=names.map((name,i)=>{
   const line=lines[6+i]
   fail(line.startsWith(name+' / '),'필수 장면이 누락되었거나 순서가 다릅니다.')
   const found=line.slice(name.length+3).match(linePattern)
   const reason=name+'의 수치 또는 단위를 확인하세요.'
   fail(found,reason)
   const [fps,p95,slow,x,y,b,d,adjust,visible,calls,tri,distance,frames,sec]=found.slice(1).map(v=>v===undefined?0:Number(v))
   const tooMany=frames-Math.ceil(.95*frames)
   const slowFrames=Math.round(slow*frames/100)
   const correctRatio=(u,v)=>Math.abs(u/width-v/height)<=1/width+1/height &&
     (u+1)/width>=.65&&(v+1)/height>=.65&&u/width<=1.35&&v/height<=1.35
   fail(fps>0&&p95>0&&sec>=8&&calls>0&&slow<=100&&visible<=(i===0?5:24)&&
     (i<2?distance===0:distance>0)&&correctRatio(x,y)&&adjust<frames&&
     (adjust>0?b>x&&d>y&&correctRatio(b,d):b===0&&d===0),reason)
   // 초·fps·지연 비율·95백분위의 원래 반올림 폭을 허용한다.
   const minRate=frames/(sec+.0005),maxRate=frames/(sec-.0005)
   fail(maxRate>=fps-.050001&&minRate<fps+.050001&&
      (p95-.050001)*(tooMany+1)<=sec*1000+.5&&
      Math.abs(slowFrames*100/frames-slow)<=.050001&&
      slowFrames*33.5<sec*1000+.501&&
      (p95===33.5||(p95>33.5)===(slowFrames>tooMany)),reason)
   const res=x+'×'+y+(b?' ~ '+b+'×'+d:'')
   return {fps,p95,slow,visible,adjust,res,smaller:x*y<width*height,
     missing:visible<(i?24:5),
     low:fps<30||maxRate<30?true:fps>30||minRate>=30?false:null,
     late:p95>34?true:p95<34?false:null}
 })
 const all=rows.slice(1)
 const hidden=Math.min(...all.map(r=>r.visible))
 const bad='화면 인원 또는 기준 판정이 장면 값과 맞지 않습니다.'
 fail(hidden===Number(min)&&(note===3)===(hidden!==24),bad)
 // 저장할 때 30.0fps·34.0ms로 표시된 값은 반올림 전 결과가 다를 수 있다.
 // 원문 요약이 확정하는 경우만 판정을 보충하고 나머지는 보류한다.
 const resolve=(field,over)=>{
   const maybe=all.filter(r=>r[field]===null)
   const known=all.some(r=>r[field]===true)
   if(over){
      fail(known||maybe.length>0,bad)
      if(!known&&maybe.length===1)maybe[0][field]=true
   }else{
      fail(!known,bad)
      for(const r of maybe)r[field]=false
   }
 }
 if(note!==3)resolve('low',note===1)
 if(note===0||note===2)resolve('late',note===2)
 for(const [i,row] of rows.entries()){
   row.kind=row.missing?'missing':!i?'reference':row.low?'low':row.late?'late':
     row.low===null||row.late===null?'unknown':'good'
 }
 return {no,revision,layout,season,screen,key:[revision,screen,layout,season].join('|'),rows,note}
}
function el(tag,text,cls){
 const item=document.createElement(tag)
 if(text!=null)item.textContent=text
 if(cls)item.className=cls
 return item
}
function median(rows,fn){
 if(!rows.length)return null
 const x=rows.map(fn).sort((a,b)=>a-b)
 const j=Math.floor(x.length/2)
 return x.length%2?x[j]:(x[j]+x[j-1])/2
}
function count(list,test){return list.reduce((n,r)=>n+Number(!!test(r)),0)}
const textKind={missing:'화면 인원 부족',reference:'비교용',unknown:'경계값 확인',good:'두 기준 충족',low:'평균 미달',late:'간격 초과'}
const titleFor=r=>r.screen+' · '+r.layout+' · '+r.season
const samePair=r=>!r.rows[0].missing&&!r.rows[1].missing
const paired=r=>fmt(r.rows[0].fps)+' → '+fmt(r.rows[1].fps)
const grouped=()=>groups[Number($('group').value)||0]
let groups=[],ticket=0
function table(id,headers,list){
 const table=$(id)
 const head=el('thead'),row=el('tr'),body=el('tbody')
 for(const name of headers){const th=el('th',name);th.scope='col';row.append(th)}
 head.append(row)
 for(const values of list){
  const tr=el('tr')
  values.forEach((value,i)=>{
    const td=el('td')
    td.dataset.label=headers[i]
    td.append(value)
    tr.append(td)
  })
  body.append(tr)
 }
 table.replaceChildren(head,body)
}
function selectOne(){
 const set=grouped(),entry=set[Number($('item').value)||0]
 const {no,rows}=entry
 $('detailsMeta').textContent='자료 '+num(no)+'　·　화면 '+entry.screen+'　·　교실 5명 → 24명　'+
   (samePair(entry)?paired(entry)+'fps':'화면 안 인원을 확인해 주세요.')
 const note=rows.slice(1).some(r=>r.missing)?'화면 밖에 캐릭터가 있습니다. 가로로 넓게 열어 다시 측정하세요. ':
   rows.slice(1).some(r=>r.kind==='unknown')?'기준에 걸친 수치는 저장할 때 반올림됐습니다. 원본의 전체 판정도 확인하세요. ':''
 const kind=r=>el('span',r.low&&r.late&&r.kind==='low'?'두 기준 미충족':textKind[r.kind],
   'badge '+(r.kind==='low'||r.kind==='late'?'caution':r.kind==='reference'?'blue':r.kind==='good'?'':'hold'))
 table('detailsTable',['장면','기준 판정','평균 fps','95% 간격','화면 안 최소','내부 해상도','측정 중 조정'],rows.map((r,i)=>{
   const status=el('span',r.adjust?r.adjust+'회':'없음',r.adjust?'warn':'')
   const res=el('span',r.res)
   if(r.smaller)res.append(el('small','화면보다 작게 그림'))
   return [labels[i],kind(r),el('span',fmt(r.fps),r.low?'warn':''),el('span',fmt(r.p95)+'ms',r.late?'purple':''),
     el('span',r.visible+'명',r.missing?'warn':''),res,status]
 }))
 $('detailNote').textContent=note+'화면 안 인원은 캐릭터 중심점으로 셉니다. 해상도는 측정 중 최소~최대이며, 조정이 없어도 처음부터 창과 다른 크기로 그렸을 수 있습니다.'
 $('detailNote').append(el('div','원본 안내　'+summary[entry.note]))
 for(const tr of $('listTable').querySelectorAll('tbody tr'))tr.classList.toggle('active',tr.sectionRowIndex===Number($('item').value))
}
function summaryRows(set){
 return labels.slice(1).map((name,index)=>{
   const rows=set.map(r=>r.rows[index+1])
   const visible=rows.filter(r=>!r.missing)
   const missing=rows.length-visible.length
   const good=count(rows,r=>r.kind==='good')
   const low=count(rows,r=>r.kind==='low')
   const late=count(rows,r=>r.kind==='late')
   const again=rows.length-good-low-late
   return {name,rows,visible,missing,low,late,good,again,
      adjusted:count(rows,r=>r.adjust>0),small:count(rows,r=>r.smaller),
      fps:median(visible,r=>r.fps),p95:median(visible,r=>r.p95)}
 })
}
function drawChart(set,stats){
 const chart=$('chart'),head=el('div',null,'chartLine head')
 for(const name of ['장면','전체 기록 분포','두 기준 충족','평균 fps','95% 간격','조정 발생'])head.append(el('span',name))
 chart.replaceChildren(head)
 for(const f of stats){
   const row=el('div',null,'chartLine')
   const key=el('span',f.name)
   if(f.missing)key.append(el('small','　인원 부족 '+f.missing+'건'))
   const strip=el('div',null,'strip')
   const distribution='두 기준 충족 '+f.good+'건, 평균 미달 '+f.low+'건, 간격 초과만 '+f.late+'건, 확인 필요 '+f.again+'건'
   strip.title=distribution;strip.setAttribute('aria-label',distribution);strip.setAttribute('role','img')
   const wrap=el('div',null,'stripWrap')
   wrap.append(strip)
   const why=[f.low?'평균 미달 '+f.low:'',f.late?'간격 초과 '+f.late:'',f.again?'확인 '+f.again:''].filter(Boolean)
   if(why.length)wrap.append(el('small',why.join(' · ')))
   for(const kind of ['good','low','late','again']){
      const bar=el('i',null,kind)
      bar.style.width=(f[kind]*100/set.length)+'%'
      strip.append(bar)
   }
   const metric=(label,value,cls='')=>{
     const cell=el('span',null,'metric '+cls)
     cell.append(el('span',label,'caption'),value)
     return cell
   }
   const completed=f.good+f.low+f.late
   row.append(key,wrap,metric('두 기준 충족',completed?f.good+' / '+completed:'—'),
      metric('평균 fps',fmt(f.fps),f.fps!==null&&f.fps<30?'warn':''),
      metric('95% 간격',f.p95===null?'—':fmt(f.p95)+'ms',f.p95>34?'purple':''),
      metric('조정 발생',f.adjusted+'건',f.adjusted?'warn':''))
   chart.append(row)
 }
}
function advice(set,stats){
 const pairs=set.filter(samePair)
 const pair=$('classPair')
 pair.replaceChildren(el('span','교실 5명 → 24명'))
 if(!pairs.length)pair.append(el('span','인원이 모두 보이는 화면에서 다시 측정해 주세요.'))
 else{
   const before=median(pairs,r=>r.rows[0].fps),after=median(pairs,r=>r.rows[1].fps)
   const diff=median(pairs,r=>r.rows[1].fps-r.rows[0].fps)
   pair.append(el('b',fmt(before)+' → '+fmt(after)+'fps'),el('span','· '+pairs.length+'건의 변화 중앙값 '+(diff>0?'+':'')+fmt(diff)+'fps','sub'))
 }
 const issues=stats.filter(s=>s.low+s.late)
 const maximum=Math.max(...stats.map(s=>s.low+s.late))
 const names=issues.filter(s=>s.low+s.late===maximum).map(s=>s.name)
 const story=$('story')
 const missing=stats.some(s=>s.missing)
 const uncertain=stats.some(s=>s.again>s.missing)
 const verdict=issues.length?(names.length===5?'다섯 장면 모두':names.join(', ')+'에서')+' 기준을 벗어난 기록이 '+maximum+'건'+(names.length>1?'씩':'')+' 있습니다.':
   missing||uncertain?'화면 안 인원이나 경계값을 다시 확인해 주세요.':'이 조건의 '+set.length+'건 모두 24명 장면 다섯 곳에서 두 기준을 충족했습니다.'
 story.replaceChildren(el('strong',verdict))
 const explain=[]
 if(missing)explain.push('인원이 잘린 자료는 가로 화면으로 다시 측정하세요.')
 if(uncertain)explain.push('반올림된 경계값은 원본의 전체 판정만 확인할 수 있습니다.')
 if(issues.some(s=>s.low)){
   const mixed=pairs.some(r=>r.rows[0].fps>=30&&r.rows[1].low)
   explain.push((mixed?'5명에서 24명으로 늘리며 평균이 30fps 아래로 내려간 기록이 있습니다. ':'')+'다른 탭을 닫고 같은 조건으로 재측정한 뒤, 필요하면 창을 줄여 비교하세요.')
 }
 if(issues.some(s=>s.late))explain.push('평균이 충분해도 화면 전환이 고르지 않은 기록이 있습니다. 다른 작업을 멈추고 같은 장면을 다시 확인하세요.')
 const change=count(set,r=>r.rows.slice(1).some(v=>v.adjust))
 const small=count(set,r=>r.rows.slice(1).some(v=>v.smaller))
 if(change||small){
    explain.push('24명 측정 중 해상도 조정 '+change+'건, 화면보다 작게 그린 기록 '+small+'건. 같은 fps라도 내부 해상도를 함께 보세요.')
 }else if(!issues.length&&!missing&&!uncertain)explain.push('24명 장면에서 해상도 조정은 없었습니다. 수업 전에는 실제 접속과 조작도 따로 확인하세요.')
 for(const text of explain)story.append(el('p',text))
}
function showGroup(){
 const set=grouped(),r=set[0],i=Number($('group').value)
 $('conditions').classList.toggle('single',groups.length===1)
 $('group').parentElement.hidden=groups.length===1
 $('groupTitle').textContent='이 묶음 '+set.length+'건　·　'+titleFor(r)
 $('groupNote').textContent=groups.length===1?'같은 측정 조건의 기록입니다.':'묶음 '+(i+1)+' / '+groups.length+'　·　다른 조건의 결과는 따로 표시합니다.'
 $('revision').textContent=r.revision
 $('current').textContent=r.revision===release?' · 이 도구를 만들 때의 측정판과 같음':' · 이 도구를 만들 때의 측정판 '+release+'와 다름'
 const stats=summaryRows(set)
 drawChart(set,stats)
 advice(set,stats)
 $('item').replaceChildren()
 const items=set.map((item,j)=>{
   $('item').add(new Option(num(item.no),String(j)))
   const pick=el('button',num(item.no))
   pick.onclick=()=>{$('item').value=String(j);selectOne();$('item').focus();$('detailsHead').scrollIntoView({block:'start'})}
   const rows=item.rows.slice(1)
   const changes=rows.reduce((n,v)=>n+v.adjust,0)
   const misses=count(rows,r=>r.missing)
   const fast=count(rows,r=>r.low&&!r.missing)
   const slow=count(rows,r=>r.late&&!r.missing)
   const doubt=count(rows,r=>r.kind==='unknown')
   return [pick,samePair(item)?paired(item)+'fps':'인원 확인',
    fast+'장면',slow+'장면',changes+'회',
    misses||doubt?[misses?'인원 '+misses:'',doubt?'경계값 '+doubt:''].filter(Boolean).join(' · '):'—']
 })
 table('listTable',['기록','교실 5명 → 24명','평균 미달','간격 초과','24명 해상도 조정','확인 필요'],items)
 $('all').open=false
 $('allTitle').textContent='같은 조건의 기록 '+set.length+'건 펼쳐보기'
 $('all').hidden=set.length<2
 $('item').value='0'
 selectOne()
}
function reset(){
 ++ticket;groups=[]
 $('files').value=''
 for(const id of ['signal','issueTitle','reasons','group','item','detailsTable','listTable','chart','classPair','story','groupTitle','groupNote','revision','current','detailsMeta','detailNote','allTitle'])$(id).replaceChildren()
 $('issues').hidden=$('commands').hidden=$('results').hidden=$('drag').hidden=true
 $('issues').open=$('all').open=false
 $('empty').hidden=false
 document.body.classList.remove('ready')
 document.body.removeAttribute('data-done')
}
async function readAll(files){
 if(!files.length)return
 reset()
 const task=ticket
 const data=new Map(),seen=new Map(),dropped=[]
 const start=files.length
 $('commands').hidden=false
 $('print').hidden=true
 document.body.classList.add('ready')
 const decoder=new TextDecoder('utf-8',{fatal:true})
 const invalid='텍스트를 읽을 수 없습니다. 원본 TXT를 다시 저장하세요.'
 for(let i=0;i<files.length;i++){
  const no=i+1
  $('signal').textContent='기록을 확인하고 있습니다. '+no+' / '+start
  let raw
  try{
    if(!files[i].size||files[i].size>16384){
      dropped.push(num(no)+'　비어 있거나 측정 기록의 범위를 벗어난 크기입니다.');continue
    }
    const bytes=await files[i].arrayBuffer()
    if(task!==ticket)return
    raw=decoder.decode(bytes).replace(/\r\n?/g,'\n').trim()
  }catch{if(task!==ticket)return;dropped.push(num(no)+'　'+invalid);continue}
  if(seen.has(raw)){dropped.push(num(no)+'　'+num(seen.get(raw))+'과 내용이 같아 제외했습니다.');continue}
  try{
    const parsed=parse(raw,no)
    seen.set(raw,no)
    if(!data.has(parsed.key))data.set(parsed.key,[])
    data.get(parsed.key).push(parsed)
  }catch(e){
    dropped.push(num(no)+'　'+(e.constructor===Error?e.message:invalid))
  }
 }
 if(task!==ticket)return
 const valid=seen.size
 seen.clear()
 groups=Array.from(data.values())
 $('issues').hidden=dropped.length===0
 $('issues').open=dropped.length>0
 $('issueTitle').textContent='비교에서 제외한 기록 '+dropped.length+'건'
 for(const line of dropped)$('reasons').append(el('li',line))
 $('signal').textContent='선택 '+start+'건　·　반영 '+valid+'건　·　제외 '+dropped.length+'건'
 $('empty').hidden=valid>0
 $('print').hidden=$('results').hidden=!valid
 if(valid){
   const revisions=new Set(groups.map(set=>set[0].revision))
   $('signal').textContent+='　·　측정판 '+revisions.size+'종　·　조건 '+groups.length+'묶음'
   groups.forEach((set,i)=>$('group').add(new Option((i+1)+'　'+set.length+'건 · '+titleFor(set[0])+' · '+set[0].revision,String(i))))
   $('group').value='0'
   showGroup()
 }
 document.body.dataset.done=String(valid)
 window.scrollTo(0,0)
}
$('group').onchange=showGroup
$('item').onchange=selectOne
$('clear').onclick=()=>{reset();$('open').focus()}
$('open').onclick=$('replace').onclick=()=>$('files').click()
$('files').onchange=()=>readAll(Array.from($('files').files))
const dragged=e=>e.dataTransfer?.types.includes('Files')
addEventListener('dragover',e=>{
  e.preventDefault()
  if(dragged(e)){$('drag').hidden=false;e.dataTransfer.dropEffect='copy'}
})
addEventListener('dragleave',e=>{if(!e.relatedTarget)$('drag').hidden=true})
addEventListener('drop',e=>{
 e.preventDefault()
 $('drag').hidden=true
 if(e.dataTransfer)readAll(Array.from(e.dataTransfer.files))
})
let expanded=false
addEventListener('beforeprint',()=>{expanded=$('all').open;$('all').open=true})
addEventListener('afterprint',()=>{$('all').open=expanded})
$('print').onclick=()=>window.print()
addEventListener('pagehide',reset)
</script>
</body>
</html>`
const html=template.replaceAll('%%MARK%%',mark.toString('base64'))
 .replace('%%FONT%%',face.toString('base64'))
 .replace('%%LICENSE%%',()=>license.replaceAll('&','&amp;').replaceAll('<','&lt;'))
 .replace('%%RELEASE%%',release)
if(/%%[A-Z]+%%/.test(html))throw Error('채우지 못한 표시가 있습니다.')
await writeFile(target,html+'\n','utf8')
console.log('학교 기기 측정 결과 모아보기',Buffer.byteLength(html)+1,'바이트 · 참고 측정판',release)

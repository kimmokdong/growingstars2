// 학생 두 장과 교사용 한 장을 같은 문서로 만든다. 그림은 본편의 3D 도감에서 가져온다.
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdir} from 'node:fs/promises'
import {resolve} from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
import {chromium} from 'playwright'

process.chdir(fileURLToPath(new URL('..',import.meta.url)))
const dir='output/pdf'
const name=dir+'/등교와_반_전시'
const release=JSON.parse(await readFile('dist/release.json','utf8'))
const data=async(file,type)=>{
 const bytes=await readFile('dist/'+file)
 assert.equal(createHash('sha256').update(bytes).digest('hex'),release.files.find(x=>x.name===file)?.sha256,file)
 return 'data:'+type+';base64,'+bytes.toString('base64')
}
const font=await data(release.files.find(f=>/jua-korean.*woff2$/.test(f.name)).name,'font/woff2')
const picture=async(s)=>data('catalog/'+s+'.webp','image/webp')
const [fly,fish,owl]=await Promise.all(['action-net-butterfly','fish-koi','creature-owl'].map(picture))
const badge=`<svg viewBox="0 0 40 40" aria-hidden="true"><rect x="1" y="1" width="38" height="38" rx="11" fill="#126956"/><path d="M20 14C12 14 8 8 8 6c8 0 12 2 12 8m1 0c0-6 4-8 12-8-1 5-5 8-12 8" fill="white"/><path d="m20 10 4 8 9 1-7 6 2 9-8-5-8 5 2-9-7-6 9-1Z" fill="#ffcf63" stroke="white" stroke-width="1.7" stroke-linejoin="round"/></svg>`
const head=(subtitle)=>`<div class="brand">${badge}<b>그로잉스타즈 2</b><span>운정초 동네</span><strong>${subtitle}</strong></div>`
const student=`<article>
${head('학생용　·　처음 등교')}
<header><h1>꽃밭에서 만난 나비, 내 책상에 놓아 볼까?</h1><img src="${fly}" alt="배추흰나비"></header>
<div class="split">
<section>
<ol>
<li><h2>내 모습으로 등교해요</h2><p><strong>처음 등교</strong>를 고르고 얼굴과 옷을 골라요.<br>준비가 끝나면 <strong>이 모습으로 등교</strong>를 눌러요.</p></li>
<li><h2>꽃밭으로 길을 찾아요</h2><p><kbd>M</kbd>에서 <strong>곤충 관찰</strong>을 골라요. <kbd>Space</kbd>를 꾹 누르면 길을 따라가요. 문 앞에서는 <kbd>E</kbd>로 나간 뒤 다시 <kbd>Space</kbd>를 눌러요.</p></li>
<li><h2>멈춘 다음, 잠자리채를 살짝!</h2><p>꽃밭에서 <kbd>2</kbd>로 잠자리채를 들어요. 나비가 앉으면 <kbd>Shift</kbd>와 방향키로 살살 다가가요. ‘지금!’이 보이면 <kbd>J</kbd>를 눌러요.</p></li>
</ol>
</section>
<section>
<ol start="4">
<li><h2>내 책상에만 둘 수도 있어요</h2><p><kbd>B</kbd> 가방의 <strong>기념품</strong>에서 잡은 곤충을 종별로 확인해요. 가방을 닫고 <kbd>Home</kbd>으로 돌아가 책상 앞에서 <kbd>E</kbd>를 눌러 같은 나비를 골라요.</p></li>
<li><h2>친구에게도 보여 주고 싶다면</h2><p><strong>반에 공유</strong>를 고르면 교실 TV에 작품이 떠요.<br>키보드로는 <kbd>Tab</kbd>으로 고르고 <kbd>Enter</kbd>로 정해요.</p></li>
</ol>
<div class="tiny"><div><h3>다음에는 어디로 갈까?</h3><p><b>소리천 낚시</b>　입질이 오면 <kbd>E</kbd>를 눌러요. 초록색일 때만 꾹 눌러 감아요.</p><p><b>방해꾼 전투</b>　<kbd>J</kbd> 공격　<kbd>K</kbd> 회피　<kbd>U</kbd> 비법</p></div><img src="${fish}" alt="잉어"></div>
</section>
</div>
<footer><b>키보드</b>　방향키로 걷고 <kbd>Esc</kbd>로 창을 닫아요. <kbd>G</kbd> 인사　<kbd>I</kbd> 학생증과 기념사진　<kbd>B</kbd> 가방<br><b>태블릿</b>　왼쪽 스틱으로 걷고 오른쪽 버튼으로 행동해요. <strong>길 따라 걷기</strong>는 길게 누르세요.</footer>
</article>`
const teacher=`<article class="teacher">
${head('교사용　·　가상 학급 시연')}
<header><h1>첫 등교부터 수업 복귀까지</h1><img src="${owl}" alt="책장 올빼미"></header>
<p class="intro">약 15분 동안 한별로 활동하며 같은 사건을 학생, 교사, 교실 TV에서 확인합니다.</p>
<section class="start"><h3>시작 전</h3><p>Windows에서 <b>그로잉스타즈2_실행.cmd</b>를 더블클릭하고 실행 창을 열어 두세요. 실행 도구에서 세 화면을 같은 학급으로 열고, TV를 두 번째 모니터로 옮겨 <strong>전체 화면</strong>을 누릅니다. 모니터 하나라면 탭을 오가며 확인합니다.</p></section>
<table><colgroup><col style="width:26mm"><col style="width:82mm"><col></colgroup>
<thead><tr><th>경과 시간</th><th>직접 할 일</th><th>함께 확인할 변화</th></tr></thead><tbody>
<tr><td>0~3분</td><td>교사와 TV를 먼저 엽니다. 학생 창에서 <b>처음 등교</b>를 눌러 외형을 정합니다.</td><td>등교 전에도 TV에 시계와 예시 일정이 뜹니다. 등교하면 교사 좌석도에 한별이 보입니다.</td></tr>
<tr><td>3~5분</td><td>교사 창에서 “오늘은 꽃밭에 가 볼까요?”를 <b>방송 보내기</b>로 전송합니다. 방송을 내리고 <b>자유 활동</b>을 15분으로 엽니다.</td><td>방송은 학생과 TV 양쪽에 나타납니다. 한별의 역할 확인 상태는 학생 본인과 교사만 봅니다.</td></tr>
<tr><td>5~8분</td><td>학생용 안내의 2~4번을 따라 나비를 잡아 책상에 놓습니다. <b>반에 공유</b>는 잠시 기다리세요.</td><td>교사 기록에는 채집 완료가 보입니다. 아직 TV의 반 전시 수는 그대로입니다.</td></tr>
<tr><td>8~10분</td><td>이제 <b>반에 공유</b>를 누릅니다. 교사의 <b>자리 교환</b>에서 두 자리를 고르고 미리 본 뒤 적용하세요.</td><td>전시가 한 점 늘고 책상 소품은 한별과 함께 움직입니다. 같은 종류를 다시 공개해도 중복 집계되지 않습니다.</td></tr>
<tr><td>10~13분</td><td><kbd>M</kbd>으로 <b>동네 탐험</b>을 고릅니다. 안내가 끊긴 곳에서 단서를 찾아 <kbd>E</kbd>로 엽서를 만듭니다.</td><td><kbd>Esc</kbd>로 결과창을 닫고 <kbd>I</kbd>에서 탐험 기록을 확인합니다. 직접 찍는 기념사진은 본인 기기에만 저장됩니다.</td></tr>
<tr><td>13~15분</td><td>학생이 밖에 있을 때 교사 창에서 <b>교실로 모이기</b>를 누릅니다. 수업으로 돌아오면 자유 활동을 다시 열어 봅니다.</td><td>정리 시간 10초 동안 새 활동이 잠깁니다. 자리로 복귀하면 TV가 수업 화면으로 바뀌고, 다시 열면 이동할 수 있습니다.</td></tr>
</tbody></table>
<div class="checks"><h3>진행이 멈췄을 때</h3>
<p><b>입력</b>　창 안을 한 번 누르고 <kbd>Esc</kbd>로 메뉴를 닫으세요. 같은 학생이 두 창에 있다면 먼저 연 창을 사용하세요.</p>
<p><b>연결</b>　실행 창의 포트 번호가 세 주소에서 같은지 보세요. 연결 후 <strong>기록 다시 보내기</strong>가 뜨면 <kbd>E</kbd>로 재시도합니다.</p></div>
<div class="memo"><h3>첫 체험 메모</h3><p>설명이 필요했던 순간</p><p>아이들이 한 번 더 해 보고 싶어 할 활동과 이유</p></div>
<footer><b>시연용</b>　실제 학생 정보는 입력하지 마세요. 서버를 닫으면 가상 학급의 진행 기록이 사라집니다.</footer>
</article>`
const html=`<!DOCTYPE html>
<html lang="ko"><meta charset="utf-8"><title>그로잉스타즈 2 · 등교와 반 전시</title>
<style>
@font-face{font-family:GS;src:url('${font}') format('woff2')}@page{size:210mm 297mm;margin:0}
*{box-sizing:border-box}html{-webkit-print-color-adjust:exact;print-color-adjust:exact}
body{margin:0;color:#193731;font:10.5pt/1.52 "Malgun Gothic",sans-serif;letter-spacing:-.045em;word-break:keep-all;line-break:strict;background:#eef1e9}main{width:210mm;margin:auto}
.page{height:296.8mm;background:white;position:relative;break-after:page}.page:last-child{break-after:auto}
article{width:100%;height:50%;padding:9.7mm 12mm 8.6mm;display:flex;flex-direction:column;position:relative}
.brand,.split,.tiny,header,footer{display:flex;align-items:center}
.brand svg{width:7.8mm;height:7.8mm;margin-right:2mm}
.brand{color:#124a3a;white-space:nowrap;gap:.3mm}
.brand b{font:14pt/1 GS,sans-serif;letter-spacing:0}.brand span{border-left:1px solid #a1b5ac;padding-left:3mm;margin-left:2mm;font-size:9.8pt;font-weight:600}
.brand strong{margin-left:auto;font-size:10pt}
.cut{position:absolute;left:6mm;right:6mm;top:50%;border-top:.25mm dashed #9daea4;text-align:center;line-height:0}
.cut span{display:inline-block;font:8pt/1.4 "Malgun Gothic";color:#5b6e60;background:white;padding:0 3mm;transform:translateY(-55%)}
h1,h2,h3,p,ol{margin:0;padding:0}h1,h2,h3{font-family:GS,sans-serif;font-weight:400;line-height:1.15;letter-spacing:-.018em}h1{font-size:22.4pt}h2{font-size:14.3pt}h3{font-size:13.5pt;color:#18614d}
header{position:relative;padding:4mm 0 3mm;border-bottom:.8mm solid #146954}
header img{position:absolute;width:26mm;height:15.5mm;object-fit:contain;right:5mm;bottom:.7mm}
.split{align-items:flex-start;padding-top:5mm;gap:5mm}.split section{width:50%}.split section+section{border-left:.25mm solid #d4dbcf;padding-left:5mm}
ol{list-style:none;counter-reset:step}ol[start]{counter-reset:step 3}li{position:relative;padding-left:8.6mm;counter-increment:step} li+li{margin-top:4.3mm}
li:before{content:counter(step);position:absolute;left:0;top:-.25mm;display:grid;place-items:center;width:6.4mm;height:6.4mm;border:.38mm solid #146954;color:#146954;border-radius:50%;font:800 11pt/1 Arial}
li p{margin-top:1.2mm}strong,b{font-weight:800;color:#104d3f}
kbd{display:inline-block;border:1px solid #77998d;border-bottom-width:1.8px;padding:0 1mm .2mm;min-width:4.5mm;text-align:center;border-radius:1mm;font:700 9.1pt/1.16 Arial;color:#142f28;background:#fff;letter-spacing:.01em;white-space:nowrap}
.tiny{position:relative;margin-top:4.4mm;border-top:.34mm dashed #78a295;padding-top:3mm;font-size:9.8pt}.tiny h3{font-size:12.9pt;margin-bottom:1.15mm}.tiny p{margin-top:.8mm}.tiny p:first-of-type{padding-right:17mm}
.tiny img{position:absolute;width:20mm;right:-2mm;top:2mm}
footer{margin-top:auto;display:block;font-size:9.8pt;border-radius:2mm;border:.25mm solid #c2d5c5;background:#edf6ee;padding:2.2mm 3mm}
article:not(.teacher) footer{line-height:1.87}.teacher{height:100%;padding:12mm;line-height:1.55}
.teacher header{padding-bottom:2mm;border:0}.teacher h1{font-size:27pt}.teacher header img{width:30mm;height:23mm;bottom:-6mm}
.intro{font-weight:600;margin:0 0 4.3mm;font-size:10.8pt}
.start{border-top:.65mm solid #146954;padding-top:3.4mm;display:flex;gap:4mm;margin-bottom:4mm}
.start h3{width:20mm;flex:none}
table{border-collapse:collapse;width:100%;table-layout:fixed;line-height:1.48}
td,th{text-align:left;vertical-align:top;border-bottom:.24mm solid #b7c8c1;padding:2.5mm 3.3mm}th{background:#e1eee7;color:#164a3c;border-block:.35mm solid #71978a;padding-block:2.1mm}td:first-child{font-weight:800;color:#18614d;white-space:nowrap}td:nth-child(3){border-left:.24mm solid #d4dbcf}
.checks,.memo{margin-top:5.3mm}.checks p{margin-top:1.15mm}.memo p{height:9.8mm;border-bottom:.23mm solid #91aaa1;font-size:9.6pt;color:#406054;padding-top:1.6mm}
nav{padding:15px;text-align:center;font-size:14px;font-weight:700}nav button{font:inherit;color:white;border:0;background:#135b47;border-radius:8px;padding:8px 16px;margin-left:8px;cursor:pointer}
@media screen{.page{margin-bottom:18px;box-shadow:0 2px 22px #123b2820}}
@media print{nav,.no-print{display:none}body{background:#fff}}
</style>
<nav>1쪽은 학생 두 장, 2쪽은 교사 한 장입니다. <button onclick="window.print()">인쇄</button></nav>
<main><div class="page">${student}${student}<div class="cut"><span>가운데를 잘라 나눠 주세요</span></div></div><div class="page">${teacher}</div></main></html>`
await mkdir(dir,{recursive:true})
await writeFile(name+'.html',html)
const browser=await chromium.launch({channel:'chrome',headless:true})
const result={build:release.hash,ok:false,errors:[]}
try{
 const p=await browser.newPage({viewport:{width:1000,height:1270}})
 p.on('pageerror',err=>result.errors.push(err.message))
 p.on('request',r=>{if(!/^(file|data):/.test(r.url()))result.errors.push(r.url())})
 await p.emulateMedia({media:'print'})
 await p.goto(pathToFileURL(resolve(name+'.html')).href)
 const rows=await p.evaluate(async()=>{
   await document.fonts.ready
   await Promise.all([...document.images].map(i=>i.decode()))
   const rc=n=>n.getBoundingClientRect()
   return [...document.querySelectorAll('article')].map(a=>{
     const foot=a.querySelector('footer'),prev=foot.previousElementSibling
     const overflow=[...a.querySelectorAll('li,h1,h2,h3,p,th,td,footer')].filter(n=>n.scrollWidth>n.clientWidth+1).map(n=>n.innerText)
     const imgs=[...a.querySelectorAll('img')].map(i=>i.naturalWidth)
     const header=a.querySelector('header'),hero=header.querySelector('img')
     return {height:Math.round(rc(a).height),gap:Math.round(rc(foot).top-rc(prev).bottom),
       padding:Math.round(rc(a).bottom-rc(foot).bottom),titleClearance:Math.round(rc(hero).left-rc(header.querySelector('h1')).right),
       pictureClearance:Math.round(rc(hero).top-rc(a.querySelector('.brand strong')).bottom),
       overflow,imgs,gs:document.fonts.check('22pt GS','우리')}
   })
 })
 result.rows=rows
 console.log('인쇄 전 점검',rows)
 const pdf=await p.pdf({path:name+'.pdf',format:'A4',printBackground:true,preferCSSPageSize:true,tagged:true})
 result.bytes=pdf.length
 result.sha256=createHash('sha256').update(pdf).digest('hex')
 assert.deepEqual(result.errors,[])
 assert.equal(rows.length,3)
 for(const r of rows)assert.ok(r.gs&&r.gap>=7&&r.padding>=27&&r.titleClearance>=0&&r.pictureClearance>=0&&r.overflow.length===0&&r.imgs.every(n=>n>600))
 result.ok=true
}finally{await browser.close();await writeFile(dir+'/check.json',JSON.stringify(result,null,2)+'\n')}

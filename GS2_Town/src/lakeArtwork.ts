// 호수공원 산책 수첩의 목판화풍 엽서. 480×240 원화 좌표로 그리고 도상은 한 장 안에서 재사용한다.
type Season='spring'|'summer'|'autumn'|'winter'
type Light='day'|'sunset'|'night'|'rain'|'snow'
const leaves={
  spring:['#214e50','#397965','#76a764','#bad579','#ffd1c0','#e97273'],
  summer:['#173e47','#24766a','#469969','#accc62','#ffd062','#f47b53'],
  autumn:['#463642','#8a5036','#c67432','#f4b347','#ffdc89','#d34937'],
  winter:['#22425a','#467183','#8ab2b6','#d5e9de','#fff9e5','#d95851']
}
const skies={
  day:['#64bed8','#ffefd0','#a4e1d5','#36869b','#fffcda'],
  sunset:['#a97195','#ffbe75','#ffc184','#945d85','#fff4b9'],
  night:['#122752','#5a759c','#416e8c','#122e53','#ffecab'],
  rain:['#557991','#d7e3de','#99c6c0','#365c76','#fffdda'],
  snow:['#93b5cc','#fff4e7','#badbe5','#557e9f','#fffdf5']
}
const cream='#fff1cf',white='#fffcf2',navy='#20394b',teal='#127b7c',red='#db4938',pink='#f98e8e',gold='#ffb839',ochre='#c58044',brown='#814531'
const ribbon=[red,gold,teal,pink,'#5a80c0',cream]
const list=(n:number,draw:(i:number)=>string)=>Array.from({length:n},(_,i)=>draw(i)).join('')
const scatter=(j:number,max:number)=>Math.floor((1+Math.sin(j*41.7)*873.46%1)*max)%max
const path=(d:string,c:string)=>`<path fill="${c}" d="${d}"/>`
const line=(d:string,c:string,w=1)=>`<path fill="none" stroke="${c}" stroke-width="${w}" d="${d}"/>`
const oval=(x:number,y:number,rx:number,ry:number,c:string)=>`<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${c}"/>`
const dot=(x:number,y:number,r:number,c:string)=>oval(x,y,r,r,c)
const rect=(x:number,y:number,w:number,h:number,c:string)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${c}"/>`
const group=(at:string,body:string)=>`<g transform="${at}">${body}</g>`
const alpha=(a:number,body:string)=>`<g opacity="${a}">${body}</g>`
const use=(name:string,x:number,y:number,k=1,deg=0)=>`<use href="#@${name}" transform="translate(${x} ${y}) rotate(${deg}) scale(${k})"/>`
const glyph=(name:string,body:string)=>`<g id="@${name}">${body}</g>`
const ramp=(name:string,top:string,bottom:string)=>`<linearGradient id="@${name}" x2="0" y2="1"><stop stop-color="${top}"/><stop offset="1" stop-color="${bottom}"/></linearGradient>`

function inks(s:Season,l:Light){
  const [deep,dark,leaf,lime,bloom,berry]=leaves[s]
  const [zenith,air,water,pool,sun]=skies[l]
  return {deep,dark,leaf,lime,bloom,berry,zenith,air,water,pool,sun,light:l,winter:s==='winter'||l==='snow'}
}
type Ink=ReturnType<typeof inks>

function plates(i:Ink){
  const {deep,dark,leaf,lime,bloom,berry}=i
  const flower=path('M0-1C-9-8-1-14 2-7C7-12 11-4 6-2C14 2 6 8 3 5C3 13-5 11-5 5C-13 7-13-3-6-3C-11-8-4-10 0-1Z','currentColor')+dot(0,0,3.7,ochre)+dot(-.6,-.8,2.5,gold)
  const tuft=path('M-1 2Q-10-12-20-12Q-17-4-2 1Q-8-15-5-22L1-1Q4-14 17-19Q13-5 1 2Z',dark)+path('M-1 1Q-4-16 2-19Q3-6-1 1M3 0Q11-10 18-8Q11-1 3 0',leaf)
  const branch=line('M0 0L-1-43M0-14L-9-27M0-25L7-38',deep,2.5)
  const tree=path('M0-6C-19-4-25-23-16-35C-16-56 8-61 12-40C29-24 17-5 0-6',dark)
    +path('M-15-19C-26-34-11-55 0-54Q14-51 12-35Q4-39 5-25Q-3-37-15-19',leaf)
    +path('M-15-35Q-10-55 2-52L-2-46L4-48L-4-40L-5-44Z',lime)+branch
    +list(9,j=>dot(j*17%24-11,-26-j*13%21,j%3+1,j%2?lime:bloom))
  const rose=path('M-4 4Q-17 7-18-4L-4-2Q-11-11-8-16Q2-14 2-6Q11-16 17-12Q16-2 7-1Q20-2 19 5Q9 11 4 5Q3 15-5 16Z',dark)
    +path('M-10 1Q-13-5-6-7Q-3-14 3-10Q11-12 10-5Q15-2 10 4Q10 10 3 10Q-2 14-6 9Q-13 8-10 1','currentColor')
    +path('M-9-2Q-7 5 1 6Q-8 5-9-2M-7-4Q-4-11 3-6Q-4-7-7-4M6-6Q12 3 1 5Q9 1 6-6',cream)
    +line('M-5-1C1 6 7-3 1-4C-3-5-5 1 0 1L2 0','#a92e42',1.6)
  const flecks=(c:string)=>path(list(60,j=>`M${(j*13+j*j*7)%47} ${(j*29+j*j*2)%41}l${j%3+1} .3-.7 .6Z`),c)
  return '<defs>'+ramp('sky',i.zenith,i.air)+ramp('lake',i.water,i.pool)+ramp('field',lime,dark)+ramp('shade',leaf,deep)
    +glyph('tree',tree+(i.winter?path('M-16-34Q-14-60 5-52Q14-46 13-39Q4-43-1-40Q-4-43-9-37Z',white):''))+glyph('tuft',tuft)
    +[cream,berry,gold,bloom].map((c,j)=>glyph('f'+j,`<g color="${c}">${flower}</g>`)).join('')
    +['#e13950','#ff836d','#ffbba2'].map((c,j)=>glyph('r'+j,`<g color="${c}">${rose}</g>`)).join('')
    +glyph('star',path('M0-6L1-1L5 0L1 1L0 6L-1 1L-5 0L-1-1Z',i.sun))
    +'<radialGradient id="@glow"><stop stop-color="#fffed2"/><stop offset=".3" stop-color="#ffbf4c" stop-opacity=".63"/><stop offset="1" stop-color="#ff9d32" stop-opacity="0"/></radialGradient>'
    +glyph('cloud',path('M0 0Q7-7 23-6Q29-20 44-15Q63-40 83-13Q97-18 105-6Q126-8 135-1L86 1L75-1L24 2Z',cream))
    +`<pattern id="@paper" patternUnits="userSpaceOnUse" width="47" height="41">${alpha(.15,flecks(white))}${alpha(.09,group('rotate(180 23 20)',flecks(navy)))}</pattern>`
    +'</defs>'
}

// 물 너머 낮은 산과 아파트 실루엣, 바람에 잘게 흩어진 해의 반사광.
function shore(i:Ink,y:number,sx:number,sy:number){
  const {deep,dark,air,sun,light}=i
  const night=light==='night',over=light==='rain'||light==='snow'
  const disk=night?path('M-5-16A17 17 0 1 0 16 5A16 16 0 0 1-5-16Z',sun):dot(0,0,light==='sunset'?27:18,sun)
  let sky=rect(0,0,480,240,'url(#@sky)')
  if(!over)sky+=group(`translate(${sx} ${sy})`,alpha(.09,dot(0,0,48,sun))+alpha(.15,dot(0,0,33,sun))+disk)
  if(night)sky+=list(32,j=>use('star',scatter(j,480),scatter(j+71,y),.2+j%4*.1))
  sky+=alpha(night?.11:over?.3:.59,use('cloud',-25,y-47,1.14)+use('cloud',231,33,.56)+use('cloud',360,y-50,1.08)+use('cloud',64,24,.55))
  sky+=group(`translate(0 ${y})`,alpha(.24,path('M0-27L58-46L95-36L136-42L192-22L265-42L315-28L387-49L442-33L480-40V0H0Z',deep))
    +alpha(.32,path('M0-36Q52-30 100-17Q170-45 221-21Q299-42 336-21Q405-37 480-24V0H0Z',dark))
    +alpha(y<100?.25:.52,list(24,j=>{
      const x=j<13?j*9+20:287+(j-13)*11,h=11+(j*13)%22
      return rect(x,-h,8,h,j%3?air:dark)+rect(x+6,-h,2,h,deep)+line(`M${x+2} -${h-4}h2m-2 4h2m-2 4h2`,night?gold:dark,1.1)
    }))
    +alpha(.7,path('M0-12Q65-20 120-11T238-12T352-8T480-14V1H0Z',dark)+list(33,j=>use('tree',j*15,-4,.14+scatter(j,10)*.018))))
  return sky+rect(0,y,480,240-y,'url(#@lake)')+alpha(.48,line(`M0 ${y+.5}h480`,cream,1.5)
    +line(list(45,j=>`M${j*107%480} ${y+3+j*19%(239-y)}h${5+j%7*3}`),white,1.1)
    +line(list(15,j=>`M${sx-20+(17*j)%28} ${y+2+4*j}h${8+j%4*6}`),sun,2))
}

function grove(x:number,y:number,n:number,gap:number,k:number){
  return list(n,j=>use('tree',x+j*gap,y+j%3*3,Number((k*(.6+scatter(j,12)*.058)).toFixed(2)),j%2?5:-4))
}
function bed(x:number,y:number,w:number,n:number,k:number){
  return list(n,j=>{
    const a=Math.round(x+(j+.35)*w/n),b=y+(j*11)%13,s=k*(.6+(j*13)%5*.14)
    return use('tuft',a,b,s,j%2?7:-8)+use('f'+(j%4),a+2,b-Math.round(13*s),s*.58,j*31%80)
  })
}
function birds(x:number,y:number,k=1){
  return group(`translate(${x} ${y}) scale(${k})`,line('M0 5Q8 1 14 9Q15 1 25 0M33-7Q39-10 43-4Q46-11 52-10M49 12Q55 10 59 15Q62 9 67 10',navy,1.9))
}

function wind(i:Ink){
  const sail=rect(-2,-77,4,78,brown)+path('M0-26L-17-22L-20-75H0Z',cream)+line('M0-26L-17-22L-20-75H1M-9-73L-8-24M-19-64H0M-18-54H0M-18-44H0M-17-34H0',ochre,1.8)+rect(-2,-78,3,69,navy)
  const mill=path('M115 175L130 72H170L186 175Z',cream)+path('M154 175Q171 132 154 72H170L186 175Z','#e2b27d')
    +path('M122 73L150 37L178 73Z',red)+path('M150 37L178 73H158Z','#a03d38')
    +rect(122,71,56,5,navy)+dot(150,37,3,gold)+path('M138 176V152A12 12 0 0 1 162 152V176Z',teal)
    +line('M150 145V174M136 175H164',navy,2)+dot(154,159,2,gold)
    +list(3,j=>group(`translate(${130+j*20} 106)`,rect(-5,-6,10,13,navy)+line('M0-6V7M-5 0H5',i.sun,1.25)+rect(-7,7,14,2,red)))
    +rect(114,129,72,6,brown)+line('M114 119H186M114 128H186M118 136L125 145M182 136L175 145',navy,2)
    +list(10,j=>rect(114+j*8,118,1.4,12,brown))
    +group('translate(150 84)',list(4,j=>group(`rotate(${33+j*90})`,sail))+dot(0,0,9,navy)+dot(0,0,5,gold)+dot(-1,-1,2,cream))
  const kite=group('translate(341 58) rotate(18)',path('M-18-22H18V22H-18ZM-6 0A6 6 0 1 0 6 0A6 6 0 1 0-6 0',cream)
    +path('M-18-22H18V-14H-18ZM-18-14L-5-4L-18 10Z',red)+path('M18-14L5-4L18 10ZM-18 22L-5 11L5 11L18 22Z',teal)
    +line('M-18-22H18V22H-18ZM0-22V-6M0 6V22M-18-14Q0-25 18-14',brown,1.3)+dot(0,-12,3,gold))
  const pin=group('translate(0 0)',rect(-1,0,2,53,brown)+list(4,j=>group(`rotate(${j*90+21})`,path('M0 0Q-16-6-15-18Q-6-19 4-12Q-4-10 0 0',ribbon[j])+path('M-15-18Q-5-16 0 0L-9-9Z',cream)))+dot(0,0,3.3,gold))
  return shore(i,126,256,57)+birds(57,58,.6)+grove(-8,154,6,21,1.26)+grove(392,159,6,21,.82)
    +path('M0 142Q96 172 204 158Q344 136 480 152V240H0Z',i.leaf)
    +path('M0 161Q124 139 225 166Q357 211 480 158V240H0Z','url(#@field)')
    +path('M143 172C245 181 241 208 155 241H279C355 194 192 178 159 171Z','#f2c985')
    +line('M150 174C244 183 268 207 181 240',cream,3)
    +mill+bed(0,179,126,14,.82)+bed(169,178,53,6,.58)
    +(i.winter?line('M129 64L150 37L171 63M115 118H185',white,4):'')
    +list(15,j=>line(`M${40+j*17%150} ${185+j*29%46}l4-1`,i.lime,1.7))
    +line('M270 164Q326 131 341 58',brown,1)
    +line('M336 78C351 111 410 70 436 112',red,2)
    +path('M354 88L351 80L365 96L363 87Z M393 91L389 81L403 98L401 90Z',gold)
    +kite+path('M425 42L435 29L451 36L439 52Z',red)+path('M425 42L435 29L439 52Z',gold)+line('M439 52Q453 60 465 53',teal,2)
    +group('translate(264 171)',oval(0,5,11,2,i.dark)+line('M-2-2L-5 4M1-1L5 4',navy,3)+path('M-4-12L3-13L6 0H-6Z',red)+line('M2-11L9-8L10-12',ochre,2.4)+dot(-2,-16,5,navy)+oval(-2,-19,8,2,gold)+dot(-2,-21,4,gold))
    +list(5,j=>group(`translate(${[304,337,384,421,463][j]} ${[158,171,181,151,169][j]}) scale(${[.42,.68,1,.57,.78][j]})`,pin))
    +path('M0 195Q90 190 159 240H0ZM268 240Q359 194 480 193V240Z',i.deep)
    +bed(0,224,132,9,1.54)+bed(307,225,179,12,1.46)
}

function butterfly(i:Ink){
  const wing=path('M-1 6C-20-54-92-79-101-58C-107-36-90-2-69 9C-116 26-61 90-32 62Q-7 44-1 6Z',navy)
    +path('M-8 4C-24-41-73-57-89-54Q-87-14-53 3Q-26 10-8 4',gold)
    +path('M-9 1Q-46-20-71-46Q-36-35-9 1M-11 7Q-50-4-83-39Q-69 4-11 7',red)
    +path('M-8 14Q-96-3-65 39Q-41 77-8 14Z',teal)
    +path('M-10 14Q-54 15-65 26Q-38 32-10 14M-11 18L-51 45Q-36 56-11 18',i.lime)
    +line('M-5 6Q-31-23-89-54M-8 7L-57 1M-8 12L-69 26M-6 12L-48 51',navy,2)
    +dot(-66,-26,12,navy)+use('f0',-66,-26,.86)+dot(-39,33,10,navy)+use('f3',-39,33,.81)
    +path('M-24-5L-41-25L-31-18Z M-9 26L-34 57L-27 44Z',cream)
    +list(6,j=>dot(-94+Math.round(j*j*.64),-53+j*10,j%2?2.2:2.8,cream))
    +list(6,j=>dot(-73+j*6,29+j*9-j*j*.6,2.2,j%2?gold:cream))
  const insect=list(2,j=>group(`scale(${j?-1:1} 1)`,wing))
    +line('M0 0Q-1-25-18-35M0 0Q2-25 18-35',navy,2)+dot(-18,-35,2.5,navy)+dot(18,-35,2.5,navy)
    +oval(0,18,6,30,navy)+dot(0,-9,7,navy)+line('M-2 11H2M-3 18H3M-2 25H2',gold,2)
  const hotel=rect(38,137,5,45,brown)+rect(87,137,5,45,brown)+path('M34 160V125L65 105L96 125V160Z',ochre)
    +line('M29 127L65 103L101 127',teal,8)+line('M29 123L65 99L101 123',cream,2)+dot(65,119,6,brown)
    +list(8,j=>group(`translate(${43+j%4*15} ${134+Math.floor(j/4)*15})`,rect(-6,-6,13,13,brown)
      +list(4,k=>dot((k%2)*6-3,Math.floor(k/2)*6-3,2.6,cream)+dot((k%2)*6-3,Math.floor(k/2)*6-3,1.7,j%3?brown:teal))))
  return shore(i,122,394,56)+grove(2,161,11,12,1.25)+grove(328,157,12,16,1.2)
    +path('M0 141Q218 172 480 138V240H0Z','url(#@field)')+hotel+bed(0,172,480,38,.82)
    +group('translate(244 97) rotate(-6)',insect)+group('translate(368 88) scale(.225) rotate(24)',insect)
    +path('M0 183Q122 170 210 204Q356 182 480 169V240H0Z','url(#@shade)')
    +bed(12,209,481,21,1.72)+bed(6,244,474,18,2.1)
    +line('M420 240Q402 212 404 183M41 240Q47 198 29 187M126 240Q112 220 132 180',i.lime,4)
    +use('f2',404,183,2.51,17)+use('f3',30,186,1.9)+use('f1',132,179,1.72,28)
}

function roses(i:Ink){
  const arch='M80 205V143C80-36 400-36 400 143V205'
  const clock=group('translate(360 156)',oval(0,0,36,31,i.deep)+oval(0,0,31,26,i.lime)+oval(0,0,24,20,cream)
    +list(12,j=>group(`rotate(${j*30})`,use('f'+(j%3+1),0,-25,.64)+dot(0,-16,1.6,teal)))+line('M-8-8L0 0L13-9',navy,2.8)+dot(0,0,3,red))
  const bowl=(y:number,w:number)=>group(`translate(240 ${y})`,path(`M-${w} 0Q0 40 ${w} 0Z`,'#d2895a')
    +oval(0,0,w,7,cream)+oval(0,-1,w-4,5,'#65bbc2')+line(`M-${w-5} 4Q0 16 ${w-5} 4`,gold,3)
    +list(9,j=>path(`M${(j-4)*w*.205} 8q4-13 8 0q-4 7-8 0`,cream)))
  const jet='M241 112Q207 19 191 163M239 111Q273 19 289 163M239 111Q189 64 174 168M241 111Q291 64 306 168M240 96V59'
  return shore(i,107,275,56)+grove(-10,139,27,19,.83)+rect(0,136,480,104,'url(#@field)')
    +path('M175 142H308L407 240H71Z','#eeae73')+path('M184 142H299L355 240H124Z','#f6d399')
    +line('M130 217H350M155 201H333M240 196V240',ochre,1.1)
    +oval(240,185,94,15,i.dark)+oval(240,179,90,17,'#b66b48')+oval(240,172,91,17,cream)+oval(240,171,83,13,'#399aa1')
    +line(jet,'#6fcad7',3)+line(jet,white,1.45)+line('M240 174V89',ochre,13)+line('M237 174V94',cream,6)
    +bowl(146,56)+bowl(119,38)+bowl(94,21)+use('r1',240,87,.75)+dot(240,55,3.5,white)
    +list(12,j=>use('star',173+j*17%131,68+j*23%91,.7))
    +line(arch,teal,10)+line(arch,cream,3)+line('M61 205V143C61-55 419-55 419 143V205',i.dark,5)
    +list(2,j=>group(`translate(${j?480:0} 0) scale(${j?-1:1} 1)`,
      line('M57 188L82 170L61 144L85 125L75 92L106 87L107 58L144 47L153 27L179 37L205 12L228 22',i.dark,5)
      +path('M0 190Q52 167 105 185Q175 200 187 240H0Z',i.dark)+bed(0,217,139,10,1.4)
      +[[68,165],[82,134],[70,112],[96,104],[85,84],[109,83],[101,57],[122,62],[140,36],[158,45],[174,20],[192,33],[210,14],[225,22],[52,194],[81,216],[124,212],[26,226],[141,234]].map(([x,y],k)=>use('r'+(k%3),x,y,k>=14?1.76:k%2?1.31:1,k*37)).join('')))
    +use('r0',240,17,1.32)+clock
}

function birdsInReeds(i:Ink){
  const crane=line('M-8 2L-9 40L-16 43M5 4L11 36L5 40',navy,3)
    +path('M-25-15Q-37 0-47 2Q-29 6-14 3L-20 11Q1 8 8-6Z',navy)
    +path('M-34-2C-25-30 3-27 14-18C34-35 0-61 29-83L36-76C16-61 52-29 17-4Q-2 13-34-2',cream)
    +path('M-33-2Q-8-4 5-17Q-1 0-25 3L-39 1Z',navy)
    +path('M-26-9Q-13-23 2-20Q-1-14-26-9',white)
    +path('M21-50Q13-84 31-85L34-78Q23-75 21-50',navy)
    +oval(31,-80,8.3,6.3,cream)+path('M35-81L64-76L35-77Z',ochre)+dot(34,-80,1.5,navy)
    +path('M23-82Q29-90 37-84L36-81Z',red)
  const deck=path('M375 139H390L480 202V240H439Z',brown)+path('M361 138H388L480 199V240H411Z','#cc8751')
    +line('M369 151L407 150M374 163L422 161M382 178L441 174M391 195L463 189M400 216L479 206M408 234L480 226',brown,2)
    +line('M357 136L429 240M385 138L480 202',cream,3)
    +line('M357 123V142M375 144V170M397 175V211M423 202V240M389 123V140M414 137V159M451 151V185',brown,5)
    +line('M356 123L426 202M388 123L480 165',gold,3)
  const ear=line('M0 0Q-7-60 17-89',ochre,2)
    +path('M-4-2Q-25-52-17-67L-4-14Q-4-48 24-72L-2-5Q10-40 35-44L1 0',i.dark)
    +path('M7-72Q8-97 31-110L23-97L34-107L29-94L20-89L24-88L16-82L17-78Z',cream)+line('M5-70L27-105',i.bloom,1.4)
  return shore(i,98,110,62)+birds(329,44,.82)
    +alpha(.73,path('M0 96Q76 95 111 121Q27 120 0 118ZM480 92L480 138L310 128Q347 105 480 92',i.dark))
    +list(2,j=>group(`translate(${j?275:193} ${j?138:130}) scale(${j?-.81:1} ${j?.81:1})`,
      alpha(.25,oval(0,44,38,4,navy)+path('M-13 52L21 55L2 71L22 74L-15 66L-27 60Z',cream))
      +line('M-31 42Q-16 38-10 41M-16 46Q6 49 31 43',cream,1.7)+crane))
    +deck
    +list(12,j=>group(`translate(${j*12-13} ${220+j%2*22}) rotate(${j%4*6-13}) scale(${.74+j%4*.13})`,ear))
    +list(6,j=>group(`translate(${478-j*14} 244) rotate(${24-j*6}) scale(${1.02-j*.108})`,ear))
    +path('M0 193Q109 202 181 240H0Z',i.deep)+bed(5,234,141,8,1.32)
}

function splash(i:Ink){
  const sea='#1486aa',sky='#65d8df',blue='#255888'
  const hut=path('M-23 0V-27L0-48L23-27V0Z',cream)+list(5,j=>rect(j*9-22,-26,5,26,j%2?gold:red))
    +line('M-26-25L0-48L26-25',blue,5)+rect(-7,-19,14,19,teal)+dot(0,-30,4,sea)
  const plume='M174 89C159 40 109 33 97 88M179 80C176 21 211 11 226 44M183 80Q211 33 259 63'
  const chute=(d:string,c:string)=>line(d,blue,30)+line(d,cream,26)+line(d,c,20)+line(d,white,3)
  return shore(i,110,58,50)+grove(-5,137,7,15,1)+grove(380,133,8,16,1.23)
    +path('M0 127Q218 148 480 117V154Q237 185 0 154Z','#efbb78')
    +group('translate(55 145)',hut)+group('translate(427 139) scale(.85)',hut)
    +oval(240,200,282,53,cream)+oval(240,203,263,52,sea)+oval(236,206,254,49,sky)
    +alpha(.52,oval(232,197,166,20,sea)+line('M-5 197Q26 210 67 204M386 209Q431 210 480 192M78 224Q127 236 172 222',white,4))
    +path('M212 99Q313 161 324 72Q305 43 285 50Q318 30 338 57Q361 22 392 40Q374 44 367 62Q361 82 343 82Q350 164 247 176Z',blue)
    +path('M218 101Q323 155 328 68Q313 46 285 50Q317 25 338 57Q365 17 392 40Q371 39 362 59Q357 73 339 75Q342 147 242 161Z',sea)
    +line('M308 45Q328 47 336 64M348 58Q357 42 372 40',sky,4)
    +line(plume,sky,6)+line(plume,white,2)+list(19,j=>dot(94+j*41%169,23+j*17%52,1+j%3,white))
    +path('M141 145Q80 130 73 166Q109 191 156 165Z',blue)
    +ellipseWhale(sea,blue,sky)
    +chute('M251 116C308 120 258 192 334 185',gold)
    +chute('M234 133C277 155 235 206 295 211',red)
    +line('M276 218Q303 214 317 224M311 201Q328 184 355 193',white,5)
    +list(11,j=>use('star',j*73%452+14,172+j*19%64,.48+j%3*.29))
    +group('translate(78 211) rotate(10)',oval(0,0,30,12,red)+oval(0,-4,30,11,cream)+path('M-30-4L-14-9L-11 1L-22 4ZM30-4L14-9L11 1L22 4Z',red)+oval(0,-4,14,5,sky))
    +group('translate(416 194) rotate(-24)',dot(0,0,19,cream)+path('M-15-11Q-7-2-13 14Q-23 3-15-11M-4-18Q17-3 5 18Q10-1-11-15Z',red)+path('M3-19Q19-8 14 12Q28-11 3-19',gold)+dot(-7,-11,4,blue))
}

function ellipseWhale(sea:string,blue:string,sky:string){
  return oval(175,133,81,62,sea)+oval(173,157,70,39,cream)+oval(173,157,50,30,blue)+oval(173,160,45,26,navy)
    +line('M139 148Q172 129 207 149',teal,3)
    +list(2,j=>group(`translate(${j?215:129} 113)`,dot(0,0,11,white)+dot(0,0,8,navy)+dot(-2,-3,3,white)+oval(0,15,9,4,pink)))
    +line('M147 87Q166 76 181 81',sky,5)
    +path('M128 181Q173 189 217 181L232 206Q177 227 112 206Z',sky)
    +line('M122 202Q161 214 197 205',white,3)
}

function fair(i:Ink){
  const banner=path('M-8 0H8L0 15Z',gold)
  const stage=path('M178 137A62 63 0 0 1 302 137Z','#ec8544')
    +list(8,j=>group(`rotate(${-84+j*23} 240 137)`,path('M240 137L234 76L246 76Z',gold)))
    +dot(240,130,29,cream)+rect(178,137,124,10,ochre)
    +list(2,j=>group(`translate(${j?286:194} 127)`,rect(-8,-13,16,23,navy)+dot(0,1,6,teal)+dot(0,-8,2,cream)))
    +line('M218 136V107M262 136V100M214 136L218 132L222 136M258 136L262 132L266 136',navy,2)
    +oval(218,106,11,3,ochre)+oval(218,104,11,3,gold)+oval(262,100,11,3,ochre)+oval(262,98,11,3,gold)
    +line('M234 113L247 94M247 113L233 94',brown,2)
    +list(2,j=>group(`translate(${j?248:232} 108)`,rect(-7,0,14,11,red)+oval(0,0,7,2,cream)+line('M-6 3V9M6 3V9',navy,1.3)))
    +dot(240,127,13,navy)+dot(240,127,10,cream)+path('M240 120L242 124L247 125L243 128L244 133L240 130L236 133L237 128L233 125L238 124Z',red)
  const booth=(x:number,c:string,kind:string)=>group(`translate(${x} 173)`,
    oval(0,1,56,6,'#aa6743')+rect(-46,-65,92,62,brown)+rect(-42,-61,84,37,navy)
    +rect(-48,-25,96,25,c)+rect(-51,-29,102,7,ochre)+line('M-44-3H44M-44-19H44',cream,2)
    +list(3,j=>group(`translate(${j*26-26} -29)`,kind==='bake'
      ?group(`rotate(${j*12-14})`,oval(0,-14,9,18,'#e39843')+line('M-5-22L3-25M-4-15L4-18M-3-9L4-11',cream,2.4))
      :kind==='flowers'?path('M-6 0L-10-19H10L6 0Z','#dfa866')+use('tuft',0,-12,.86)+use('f'+(j+1),-7,-19,.74)+use('f0',5,-24,.77)+use('f2',2,-16,.65)
      :kind==='fruit'?rect(-10,-19,20,19,j%2?red:gold)+rect(-8,-23,16,4,cream)+dot(0,-10,6,cream)+dot(0,-10,3.7,j%2?gold:teal)
      :path('M-9 0Q-15-12-6-19L-8-24H8L6-19Q15-12 9 0Z',j%2?gold:cream)+rect(-10,-12,20,5,red)))
    +path('M-54-62L0-100L54-62Z',c)+path('M-40-62L0-100L-14-62ZM40-62L0-100L14-62Z',cream)
    +list(9,j=>group(`translate(${j*12-48} -66)`,path('M-6 0H6V8Q0 17-6 8Z',j%2?cream:c)))
    +line('M-53-67H53',brown,2)+dot(0,-100,4,gold))
  const bunting=line('M-10 13Q238 93 490 10',brown,1.6)+list(20,j=>{
    const x=12+24*j,y=Math.round(52-(x-236)**2*.00065)
    return group(`translate(${x} ${y}) rotate(${17-j*1.8})`,banner.replace(gold,ribbon[(j+2)%6])+dot(11,1,2.4,i.sun))
  })
  const basket=line('M-25-4C-19-44 20-46 22-5',brown,6)+oval(-8,-10,10,25,ochre)+dot(10,-14,11,red)
    +path('M-38-10H36L30 17H-33Z',ochre)+line('M-37-7H35M-34 4H33M-34 13H32',brown,2.6)
    +path('M-24-10H14L3 8Z',cream)+path('M-15-10H-8L3 1L0 5Z',pink)
  return shore(i,119,325,59)+grove(-4,133,21,25,1.43)
    +path('M0 143Q225 108 480 136V240H0Z',i.leaf)
    +oval(240,184,236,53,'#e79761')+oval(240,183,225,46,'#f3c78a')
    +stage+group('translate(156 51) scale(.64)',booth(0,teal,'pot'))
    +group('translate(321 51) scale(.64)',booth(0,gold,'fruit'))
    +booth(82,red,'flowers')+booth(394,'#8468a1','bake')+bunting
    +path('M99 240L170 191H285L358 240Z',cream)
    +alpha(.65,line('M158 201H298M140 214H317M118 231H340M155 240L196 192M207 240L220 192M259 240L248 192M311 240L270 192',red,6))
    +group('translate(203 203)',basket)+oval(272,216,24,5,ochre)+oval(272,214,24,5,white)+dot(268,208,8,red)+dot(280,210,6,gold)
    +bed(2,226,110,9,1.53)+bed(364,224,118,9,1.49)
}

function weather(i:Ink,id:string){
  const rain=i.light==='rain',snow=i.light==='snow',night=i.light==='night'
  const veil=night?alpha(.29,rect(0,0,480,240,'#132c57')):rain?alpha(.18,rect(0,0,480,240,'#3c6585')):i.light==='sunset'?alpha(.14,rect(0,0,480,240,'#fd8053')):''
  const flecks=rain?alpha(.52,line(list(74,j=>`M${scatter(j,484)} ${scatter(j+77,242)}l-4 9`),white,1.1))
    :snow?list(84,j=>dot(scatter(j+7,480),scatter(j+102,240),.84+j%4*.42,white))
    :night?list(17,j=>use('star',scatter(j,480),scatter(j+32,102)+123,.45+j%3*.28)):''
  let lamps=''
  if(night||i.light==='sunset'){
    const glow=(x:number,y:number,r:number)=>dot(x,y,r,'url(#@glow)')
    if(id==='LakeFair')lamps=list(20,j=>glow(23+24*j,53-Math.round((12+24*j-236)**2*.00065),8))
      +glow(81,117,34)+glow(392,117,34)+glow(238,98,17)
    if(id==='LakeMill')lamps=list(3,j=>glow(130+j*20,106,14))
    if(id==='LakeRose')lamps=glow(240,55,17)+glow(240,113,34)+glow(195,168,26)+glow(285,168,26)
    if(id==='LakeSplash')lamps=glow(55,115,13)+glow(427,114,14)
  }
  return veil+lamps+flecks+rect(0,0,480,240,'url(#@paper)')
}

let edition=0
export function lakeArtwork(id:string,season:Season,light:Light):string{
  const i=inks(season,light)
  let scene:string
  switch(id){
    case 'LakeMill':scene=wind(i);break
    case 'LakeButterfly':scene=butterfly(i);break
    case 'LakeRose':scene=roses(i);break
    case 'LakeHeron':scene=birdsInReeds(i);break
    case 'LakeSplash':scene=splash(i);break
    case 'LakeFair':scene=fair(i);break
    default:return ''
  }
  // 수첩과 확대 화면이 동시에 열려도 그라데이션과 반복 문양이 다른 엽서를 참조하지 않는다.
  const art=(plates(i)+scene+weather(i,id)).replaceAll('@','gs-lake-'+(++edition)+'-')
  return `<svg xmlns="http://www.w3.org/2000/svg" width="100%" viewBox="0 0 480 240" preserveAspectRatio="xMidYMid meet" stroke-linecap="round" stroke-linejoin="round" style="display:block;aspect-ratio:2/1" aria-hidden="true">${art}</svg>`
}

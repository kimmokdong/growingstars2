// 사용법은 저장소 루트의 AGENTS.md 참고. 학급 저장 파일은 읽지 않는다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {cropPlan} from '../src/field/shared/plotPlan.ts'
import {crops} from '../src/field/shared/crops.ts'
import {missions,stamps,gardenNames,steps} from '../src/field/shared/garden.ts'
import {districts} from '../src/field/shared/districts.ts'
import {trails} from '../src/field/shared/outings.ts'
import {cardIds} from '../src/field/shared/lakeCards.ts'
import {lakeSpots} from '../src/town/lakePlan.ts'
import {fishBook} from '../src/river/species.ts'
import {wildPlants} from '../src/field/shared/plantTrail.ts'
import {species} from '../src/field/shared/bugs.ts'
import {souvenirs} from '../src/field/shared/finder.ts'
import {canopyZones} from '../src/field/terrarium/canopy.ts'
import {oceanZones} from '../src/field/terrarium/ocean.ts'
import {botanyZones} from '../src/field/terrarium/botany.ts'
import {lanes,stripes} from '../src/field/shared/traffic.ts'

// 촬영 경로는 GS2_Town 기준이다. 다른 PC에서는 HTML에 이미 들어 있는 사진을 그대로 유지한다.
const originals={
 "plotOutdoor":"evidence/school-plot/outdoor.jpg",
 "plotLeaf":"evidence/school-plot/my-plant.jpg",
 "seedCatalog":"output/playwright/wiki-connect/catalog.jpg",
 "seedStudy":"output/playwright/wiki-connect/trap.jpg",
 "seedHeld":"output/playwright/wiki-connect/seed.jpg",
 "seedSow":"output/playwright/wiki-connect/plan.jpg",
 "guideTabs":"output/playwright/wiki-connect/guide.jpg",
 "fieldProgress":"output/playwright/wiki-connect/journal.jpg",
 "plotTap":"output/playwright/wiki-connect/tap.jpg",
 "plotFriends":"output/playwright/wiki-connect/friends.jpg",
 "plotModel":"output/playwright/wiki-connect/plant.jpg",
 "plotAlbum":"output/playwright/wiki-connect/album.jpg",
 "plotField": "evidence/school-plot/place-farm.jpg",
 "plotCare": "evidence/school-plot/growth.jpg",
 "plotTools": "evidence/school-plot/tools.jpg",
 "plotPlan": "evidence/school-plot/plan.jpg",
 "hub": "output/playwright/wiki-final/hub.jpg",
 "room": "output/playwright/wiki-final/class.jpg",
 "campus": "output/playwright/wiki-final/campus.jpg",
 "decor": "output/playwright/wiki-final/decor.jpg",
 "typing": "output/playwright/wiki-final/typing.jpg",
 "reply": "output/playwright/wiki-final/teacher.jpg",
 "teacher": "output/playwright/wiki-journey/controls.jpg",
 "note": "output/playwright/wiki-final/feedback.jpg",
 "gym": "evidence/indoor-stars/gym.png",
 "pc": "evidence/indoor-stars/lab.png",
 "hall": "evidence/indoor-stars/hall.png",
 "school": "output/playwright/wiki-final/yard.jpg",
 "garden": "output/playwright/wiki-final/garden.jpg",
 "wave": "evidence/greeting/hello-friend.png",
 "schoolDay": "evidence/city/after/school.jpg",
 "street": "evidence/city/after/avenue.jpg",
 "pond": "evidence/city/after/lake.jpg",
 "roses": "evidence/city/after/garden.jpg",
 "rain": "evidence/city/after/rainywalk.jpg",
 "hunt": "output/playwright/outings/paper.jpg",
 "saeam": "output/playwright/outings/saeam.jpg",
 "fish": "output/playwright/outings/river.jpg",
 "area": "output/playwright/wiki-now/zones.jpg",
 "paths": "output/playwright/wiki-now/paths.jpg",
 "block": "output/playwright/districts/boundary.png",
 "bus": "output/playwright/wiki-final/districts.jpg",
 "roseCard": "output/playwright/wiki-final/rose-clues.jpg",
 "net": "output/playwright/nature/net.png",
 "give": "output/playwright/nature/donate.png",
 "focus": "output/playwright/nature/focus.png",
 "bait": "output/playwright/nature/bait.png",
 "info": "evidence/nature/check-info.jpg",
 "trap": "evidence/nature/flytrap.jpg",
 "glass": "evidence/habitats/terrarium-class.png",
 "quest": "evidence/renewal/final/tour-activity/timing.png",
 "expo": "evidence/gallery/life-room.png",
 "exhibitFish": "evidence/gallery-art/detail-fish.png",
 "exhibitBattle": "evidence/gallery-art/detail-battle.png",
 "exhibitQuest": "evidence/gallery-art/detail-quest.png",
 "allBugs": "evidence/nature/곤충_35종_한눈에.png",
 "allFish": "evidence/nature/물고기_56종_한눈에.png",
 "wall": "evidence/gallery/photo-wall.png",
 "splash": "output/playwright/wiki-final/splash.jpg",
 "tv": "output/playwright/wiki-final/tv.jpg",
 "album": "output/playwright/wiki-final/album.jpg",
 "fishBook": "evidence/nature/check-fishbook.jpg",
 "bugBook": "evidence/nature/check-book.jpg",
 "gold": "evidence/nature/check-goldfishnote.jpg",
 "horse": "evidence/nature/check-horse.jpg",
 "whale": "evidence/nature/check-shark.jpg",
 "butterfly": "evidence/nature/check-feeding.jpg",
 "hair": "output/playwright/wiki-now/hair.jpg",
 "look": "output/playwright/wiki-now/outfit.jpg",
 "desk": "output/playwright/wiki-final/desk-menu.jpg",
 "labTrap": "output/playwright/wiki-final/flytrap-grown.jpg",
 "labGroup": "output/playwright/wiki-final/carnivores.jpg",
 "arena": "output/playwright/wiki-now/hunts.jpg",
 "map": "output/playwright/wiki-now/map.jpg",
 "trail": "output/playwright/wiki-now/scenes.jpg",
 "lab": "output/playwright/wiki-review/lab89.jpg",
 ...Object.fromEntries(['strawberry','bean','lithops','sunflower','glory','flytrap'].map(id=>
   ['plan_'+id,'output/playwright/wiki-review/draft-'+id+'.png'])),
 "green": "evidence/map-pilot/traffic/green.jpg",
 "red": "evidence/map-pilot/traffic/red.jpg",
 "skill": "evidence/map-pilot/activity/fight2/skill11.png",
 "find": "evidence/map-pilot/activity/finder/0-hot.png",
 "sort": "evidence/map-pilot/activity/litter/7-wrong.png",
 "tag": "evidence/map-pilot/activity/tag/7-rescue.png",
 "tagTV": "evidence/map-pilot/activity/tag/11-tv.png",
 "bugTV": "evidence/map-pilot/activity/bugs/tv-arrival.png"
}
const base=new URL('../',import.meta.url)
const file=new URL('../그로잉스타즈2_위키.html',base)
const source=readFileSync(file,'utf8')
const locate=id=>{
 const token='<script type="application/json" id="'+id+'">'
 const at=source.indexOf(token)
 const end=source.indexOf('</script>',at)
 if(at<0||end<0)throw Error(id+' 데이터 블록을 찾을 수 없습니다.')
 const start=at+token.length
 return {start,end,value:JSON.parse(source.slice(start,end))}
}
const stats=locate('facts'), album=locate('photos')
const names=xs=>xs.map(x=>x.name)
const bio=[['곤충',canopyZones],['식물',botanyZones],['물고기',oceanZones]].map(([name,places])=>{
 const cards=places.flatMap(z=>z.cards)
 return {name,count:name==='물고기'?new Set(cards.map(x=>x.latin)).size:cards.length,cards:cards.length,
  zones:places.map(z=>[z.name,names(z.cards).join(' · ')])}
})
const labURL=new URL('../plant-lab/src/crops.ts',base)
const lab=existsSync(labURL)?await import(labURL):undefined
// 개발용 식물의 단계 수와 재배일은 별개다. 원본이 없는 PC에서는 내장 목록을 유지한다.
function plantList({crops:list,groups,count}){
 const grouped=Object.groupBy(list,count)
 return {count:list.length,
  groups:groups.map(g=>[g,names(list.filter(c=>c.group===g))]),
  stages:Object.entries(grouped).map(([n,rows])=>n+'단계 '+rows.length+'종'),
  forks:list.filter(c=>c.paths.length>1).length}
}
const next={
 plotPlans:crops.flatMap(c=>c.paths.map(({name},path)=>{
  const {interval,steps}=cropPlan(c,path)
  const days=1+(steps.reduce((n,s)=>n+s.times,0)-1)*interval
  return [c.name+(name?' · '+name:''),interval===1?'매일':interval+'일 간격',...Array.from({length:4},(_,i)=>{
   const s=steps[i]
   return s?s.times+'일'+(s.item?' + '+s.item:''):'—'
  }),days+'일']
 })),
 lab:lab?plantList(lab):stats.value.lab,
 bio,catchable:names(Object.values(species)),wild:names(wildPlants),fish:names(fishBook),
 missions:missions.map(m=>[m.name,m.tasks.map(k=>stamps[k]).join(' · ')]),
 garden:gardenNames.map((s,i)=>steps[i]+'점 '+s),areas:districts.map(d=>[d.name,d.sub]),
 trails:trails.map(t=>[t.name,names(t.steps).join(' → '),t.prize]),
 lake:names(lakeSpots),cards:cardIds.length,treasures:souvenirs.length,lanes:lanes.length,crossings:stripes.length
}
const photos=album.value
const [mode,...pick]=process.argv.slice(2)
if(!['--update','--check'].includes(mode))throw Error('node tools/wiki.mjs --check 또는 --update [교체할 사진 키 ...]')
for(const key of pick)if(!Object.hasOwn(originals,key))throw Error('등록되지 않은 사진 '+key)
const stale=Object.keys(next).filter(k=>JSON.stringify(stats.value[k])!==JSON.stringify(next[k]))
const needed=Object.keys(originals).filter(k=>!photos[k]||pick.includes(k))
if(mode==='--check'&&(stale.length||needed.length))throw Error('위키 갱신 필요 · '+[...stale,...needed].join(', '))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1366,height:850}})
 for(const k of needed){
  const path=new URL(originals[k],base)
  const bytes=readFileSync(path)
  const uri='data:image/'+(path.pathname.endsWith('.png')?'png':'jpeg')+';base64,'+bytes.toString('base64')
  // 기존 화면 전체를 유지하고 웹용으로 인코딩한다.
  photos[k]=await page.evaluate(async src=>{
   const im=new Image()
   im.src=src
   await im.decode()
   const canvas=document.createElement('canvas')
   canvas.width=Math.min(1440,im.width)
   canvas.height=Math.round(im.height*canvas.width/im.width)
   canvas.getContext('2d').drawImage(im,0,0,canvas.width,canvas.height)
   return canvas.toDataURL('image/webp',.88)
  },uri)
 }
 for(const k in photos)if(!Object.hasOwn(originals,k))delete photos[k]
 const json=o=>JSON.stringify(o,null,1).replaceAll('<','\\u003c')
 const result=source.slice(0,stats.start)+json(next)+source.slice(stats.end,album.start)+json(photos)+source.slice(album.end)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.setContent(result)
 const info=await page.evaluate(async()=>{
  const all=s=>Array.from(document.querySelectorAll(s))
  const ids=all('[id]').map(el=>el.id)
  if(new Set(ids).size!==ids.length)throw Error('항목 ID 중복')
  for(const a of all('a[href^="#"]'))if(!ids.includes(a.hash.slice(1)))throw Error('문서 내부 링크 '+a.href)
  const shots=all('img[data-photo]')
  for(const img of shots){
   img.loading='eager'
   try{await img.decode()}catch{throw Error('사진을 열 수 없습니다. '+img.dataset.photo)}
   if(!img.naturalWidth||!img.alt)throw Error('사진 확인 필요 '+img.dataset.photo)
  }
  return {photos:[...new Set(shots.map(im=>im.dataset.photo))],items:all('article[data-key]').length,
   links:all('a[href]').map(a=>a.getAttribute('href')).filter(x=>!x.startsWith('#')&&!x.startsWith('http'))}
 })
 if(errors.length||!info.items||!info.photos.length)throw Error('표시 오류 '+errors.join(','))
 const omitted=Object.keys(originals).filter(k=>!info.photos.includes(k))
 if(omitted.length)throw Error('본문에 연결되지 않은 사진 '+omitted.join(', '))
 for(const path of info.links){
  const target=new URL(path,file)
  if(!existsSync(target))console.warn('이 PC에 없는 참고 자료',fileURLToPath(target))
 }
 if(mode==='--update'&&result!==source)writeFileSync(file,result,'utf8')
 console.log('위키 확인 · 기능',info.items,'· 사진',info.photos.length,'· 관찰실',next.lab?.count,'· 변경 항목',stale.join(',')||'없음')
}finally{await browser.close()}

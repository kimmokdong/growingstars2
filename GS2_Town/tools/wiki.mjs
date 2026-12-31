// 사용법은 저장소 루트의 AGENTS.md 참고. 학급 저장 파일은 읽지 않는다.
import {readFileSync,writeFileSync,existsSync} from 'node:fs'
import {fileURLToPath} from 'node:url'
import {chromium} from 'playwright'
import {basicSupplies,cropPlan,isSpecial,specialSupplies} from '../src/field/shared/plotPlan.ts'
import {crops} from '../src/field/shared/crops.ts'
import {missions,stamps,gardenNames,steps} from '../src/field/shared/garden.ts'
import {districts} from '../src/field/shared/districts.ts'
import {trails} from '../src/field/shared/outings.ts'
import {cardIds} from '../src/field/shared/lakeCards.ts'
import {lakeSpots} from '../src/town/lakePlan.ts'
import {allFish,fishName} from '../src/river/species.ts'
import {wildPlants} from '../src/field/shared/plantTrail.ts'
import {species} from '../src/field/shared/bugs.ts'
import {souvenirs} from '../src/field/shared/finder.ts'
import {canopyZones} from '../src/field/terrarium/canopy.ts'
import {additions} from '../src/field/terrarium/meadowNew.ts'
import {oceanZones} from '../src/field/terrarium/ocean.ts'
import {botanyZones} from '../src/field/terrarium/botany.ts'
import {lanes,stripes} from '../src/field/shared/traffic.ts'

// 촬영 경로는 GS2_Town 기준이다. 다른 PC에서는 HTML에 이미 들어 있는 사진을 그대로 유지한다.
const originals={
 "loginUI": "evidence/online-class/loginUI.jpg",
 "onlineTV": "evidence/online-class/onlineTV.jpg",
 "adminToday": "evidence/online-class/adminToday.jpg",
 "adminCheck": "evidence/online-class/adminCheck.jpg",
 "adminPupils": "evidence/online-class/adminPupils.jpg",
 "adminSet": "evidence/online-class/adminSet.jpg",
 "schoolSouth": "evidence/world-update/schoolSouth.jpg",
 "schoolCourt": "evidence/world-update/schoolCourt.jpg",
 "shopSigns": "evidence/world-update/shopSigns.jpg",
 "roofs": "evidence/world-update/roofs.jpg",
 "roadside": "evidence/world-update/roadside.jpg",
 "reedDeck": "evidence/world-update/reedDeck.jpg",
 "audio": "output/playwright/wiki-sound/audio.jpg",
 "audioTouch": "output/playwright/wiki-sound/touch.jpg",
 "menuKeys": "evidence/student-ui/menuKeys.jpg",
 "menuLand": "evidence/student-ui/menuLand.jpg",
 "packSpecies": "evidence/student-ui/packSpecies.jpg",
 "packTurn": "evidence/student-ui/packTurn.jpg",
 "touchDesk": "evidence/student-ui/touchDesk.png",
 "touchGrowth": "evidence/student-ui/touchGrowth.jpg",
 "packCatch": "evidence/student-ui/packCatch.png",
 "packModel": "evidence/student-ui/packModel.png",
 "startUI": "output/playwright/wiki-avatars/final2/school/startUI.png",
 "noteUI": "evidence/student-ui/noteUI.jpg",
 "packHeld": "evidence/student-ui/packHeld.jpg",
 "packAll": "evidence/student-ui/packAll.jpg",
 "packGifts": "evidence/student-ui/packGifts.jpg",
 "packBugs": "evidence/student-ui/packBugs.jpg",
 "packFish": "evidence/student-ui/packFish.jpg",
 "packBattle": "evidence/student-ui/packBattle.jpg",
 "packSeeds": "evidence/student-ui/packSeeds.jpg",
 "packTrash": "evidence/student-ui/packTrash.jpg",
 "pocketSeed": "evidence/student-ui/pocketSeed.jpg",
 "townUI": "evidence/student-ui/townUI.jpg",
 "gardenScore": "evidence/student-ui/gardenScore.jpg",
 "treasureBook": "evidence/student-ui/treasureBook.png",
 "treasureAll": "evidence/student-ui/treasureAll.jpg",
 "packMobile": "evidence/student-ui/packMobile.jpg",
 "touchTown": "evidence/student-ui/touchTown.jpg",
 "qaCard": "output/playwright/wiki-avatars/final2/school/qaCard.png",
 "qaGym": "evidence/student-ui/qaGym.png",
 "qaLab": "evidence/student-ui/qaLab.png",
 "qaGreet": "evidence/student-ui/qaGreet.png",
 "qaExhibit": "evidence/student-ui/qaExhibit.png",
 "qaSeeds":"output/playwright/round/seeds/plant-book.png",
 "qaOutside": "evidence/student-ui/qaOutside.png",
 "qaFlower": "evidence/student-ui/qaFlower.png",
 "qaBug": "evidence/student-ui/qaBug.png",
 "qaMeal": "evidence/student-ui/qaMeal.png",
 "qaBrook": "evidence/student-ui/qaBrook.png",
 "qaKoi": "evidence/student-ui/qaKoi.png",
 "qaRain":"output/playwright/round/district/station.png",
 "qaSnow":"output/playwright/round/district/winter.png",
 "qaQuiz": "evidence/student-ui/qaQuiz.png",
 "qaTraces":"output/playwright/round/trace/trails.png",
 "qaVictory":"output/playwright/round/arena/arena4-report.png",
 "qaBell":"output/playwright/round/puzzle/13-card.png",
 "qaBeat":"output/playwright/round/course/result.png",
 "qaDig": "evidence/student-ui/qaDig.png",
 "qaWrong": "evidence/student-ui/qaWrong.png",
 "qaRescue":"output/playwright/round/tag/rescue.png",
 "qaWin":"output/playwright/round/tag/result-tv.png",
 "qaSeat":"output/playwright/round/school/role.png",
 "qaReply": "evidence/student-ui/qaReply.png",
 "qaClose":"output/playwright/round/district/close-preview.png",
 "qaLock":"output/playwright/round/district/closed.png",
 "airSchool":"output/playwright/open-air/after/class-rain.jpg",
 "airRain":"output/playwright/open-air/after/shower.jpg",
 "airNight":"output/playwright/open-air/after/night.jpg",
 "airHeadlights":"output/playwright/open-air/after/headlights.jpg",
 "airTrain":"output/playwright/open-air/after/tracks.jpg",
 "airStation":"output/playwright/open-air/after/station.jpg",
 "airLake":"output/playwright/open-air/after/lake.jpg",
 "airAutumn":"output/playwright/open-air/after/autumn.jpg",
 "airSnow":"output/playwright/open-air/after/snowWalk.jpg",
 "airCrowd":"output/playwright/open-air/after/crowd-rain.jpg",
 "plotOutdoor": "evidence/student-ui/plotOutdoor.jpg",
 "plotLeaf": "evidence/student-ui/plotLeaf.jpg",
 "seedCatalog": "evidence/student-ui/seedCatalog.jpg",
 "seedStudy": "evidence/student-ui/seedStudy.jpg",
 "seedHeld": "evidence/student-ui/seedHeld.jpg",
 "seedSow": "evidence/student-ui/seedSow.jpg",
 "guideTabs": "evidence/student-ui/guideTabs.jpg",
 "habitatGuide": "evidence/student-ui/habitatGuide.jpg",
 "owlArrival":"output/playwright/wiki-connect/before-owl.jpg",
 "owlAttack":"output/playwright/wiki-connect/owl-skill.jpg",
 "fieldProgress": "evidence/student-ui/fieldProgress.png",
 "journalCaught": "evidence/student-ui/journalCaught.png",
 "journalSpecies": "evidence/student-ui/journalSpecies.png",
 "journalRepeat": "evidence/student-ui/journalRepeat.png",
 "packRepeat": "evidence/student-ui/packRepeat.png",
 "plotTap": "evidence/student-ui/plotTap.jpg",
 "plotFriends": "evidence/student-ui/plotFriends.jpg",
 "plotModel": "evidence/student-ui/plotModel.jpg",
 "plotAlbum": "evidence/student-ui/plotAlbum.jpg",
 "plotField": "evidence/student-ui/plotField.jpg",
 "plotCare": "evidence/student-ui/plotCare.jpg",
 "plotTools": "evidence/student-ui/plotTools.jpg",
 "plotSeeds": "evidence/student-ui/plotSeeds.jpg",
 "plotIntro": "evidence/student-ui/plotIntro.jpg",
 "plotMissing": "evidence/student-ui/plotMissing.jpg",
 "plotSpecial": "evidence/student-ui/plotSpecial.jpg",
 "plotPlan": "evidence/student-ui/plotPlan.jpg",
 "hub": "output/playwright/wiki-final/hub.jpg",
 "room": "evidence/student-ui/room.jpg",
 "campus": "evidence/student-ui/campus.jpg",
 "decor": "evidence/student-ui/decor.jpg",
 "typing": "evidence/student-ui/typing.jpg",
 "reply": "output/playwright/wiki-final/teacher.jpg",
 "teacher": "output/playwright/wiki-journey/controls.jpg",
 "note": "evidence/student-ui/note.jpg",
 "gym": "evidence/indoor-stars/gym.png",
 "pc": "evidence/indoor-stars/lab.png",
 "hall": "evidence/indoor-stars/hall.png",
 "school": "evidence/world-update/schoolDoor.jpg",
 "garden": "evidence/student-ui/garden.jpg",
 "wave": "evidence/greeting/hello-friend.png",
 "schoolDay": "evidence/world-update/schoolWhole.jpg",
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
 "bus": "evidence/world-update/bus.jpg",
 "roseCard": "evidence/student-ui/roseCard.jpg",
 "net": "output/playwright/nature/net.png",
 "give": "output/playwright/nature/donate.png",
 "focus": "output/playwright/nature/focus.png",
 "bait": "evidence/student-ui/bait.png",
 "info": "evidence/nature/check-info.jpg",
 "trap": "evidence/nature/flytrap.jpg",
 "glass": "evidence/habitats/terrarium-class.png",
 "quest": "evidence/renewal/final/tour-activity/timing.png",
 "expo": "evidence/student-ui/expo.png",
 "exhibitFish": "evidence/gallery-art/detail-fish.png",
 "exhibitBattle": "evidence/gallery-art/detail-battle.png",
 "exhibitQuest": "evidence/gallery-art/detail-quest.png",
 "allBugs": "public/insects/portraits.webp",
 "allFish": "public/fish/portraits.webp",
 "insectGuide": "evidence/student-ui/곤충_50종_한눈에.jpg",
 "deckBugs": "evidence/student-ui/deckBugs.jpg",
 "deckCatch": "evidence/student-ui/deckCatch.jpg",
 "riverPick": "evidence/wild-catch/lake.jpg",
 "riverGold": "evidence/wild-catch/gold-3d.jpg",
 "wall": "evidence/gallery/photo-wall.png",
 "splash": "evidence/student-ui/splash.jpg",
 "tv": "output/playwright/wiki-final/tv.jpg",
 "album": "evidence/student-ui/album.jpg",
 "fishBook": "evidence/wild-catch/fishBook.jpg",
 "bugBook": "evidence/nature/insect-review/terrariumBook.jpg",
 "bugHomes":"evidence/nature/insect-review/terrariumMenu.jpg",
 "fishHomes":"evidence/wild-catch/homes.jpg",
 "classBugs":"evidence/class-life-full/terrarium.jpg",
 "classMeal":"evidence/class-life-full/feeding.jpg",
 "classFish":"evidence/class-life-full/aquarium.jpg",
 "classShoal":"evidence/class-life-full/aquarium-2.jpg",
 "habitatMarsh":"evidence/nature/insect-review/marsh.jpg",
 "habitatRoots":"evidence/nature/insect-review/jungle.jpg",
 "habitatButterfly":"evidence/nature/insect-review/close-ff-ed5b0587.jpg",
 "habitatStag":"evidence/nature/insect-review/close-ff-b4edbf44.jpg",
 "gold": "evidence/wild-catch/info.jpg",
 "horse": "evidence/nature/check-horse.jpg",
 "whale": "evidence/nature/check-shark.jpg",
 "butterfly": "evidence/nature/check-feeding.jpg",
 "hair": "output/playwright/wiki-avatars/round9b/school/editor.png",
 "bob03": "output/playwright/wiki-avatars/round9b/editor-03.png",
 "bob09": "output/playwright/wiki-avatars/round9b/editor-09.png",
 "bobClass": "output/playwright/wiki-avatars/round9b/classroom.png",
 "avatarNeck": "output/playwright/wiki-avatars/round9b/school/neck.png",
 "avatarSide": "output/playwright/wiki-avatars/round9b/school/profile.png",
 "look": "output/playwright/wiki-avatars/final2/school/look.png",
 "avatarFriend": "output/playwright/wiki-avatars/final2/school/friend-changed.png",
 "avatarReturn": "output/playwright/wiki-avatars/final2/school/friend-final.png",
 "avatarClass": "output/playwright/wiki-avatars/final2/classroom.png",
 "desk": "evidence/student-ui/desk.jpg",
 "labTrap": "output/playwright/wiki-final/flytrap-grown.jpg",
 "labGroup": "output/playwright/wiki-final/carnivores.jpg",
 "arena": "evidence/student-ui/arena.jpg",
 "map": "evidence/world-update/map.jpg",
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
 return {name,count:new Set(cards.map(x=>x.name)).size,cards:cards.length,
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
 plotMaterials:{
  basic:basicSupplies,special:specialSupplies,
  simple:crops.filter(c=>c.paths.some((_,i)=>cropPlan(c,i).steps.every(t=>!isSpecial(t.item)))).length
 },
 plotPlans:crops.flatMap(c=>c.paths.map(({name},path)=>{
  const {interval,steps}=cropPlan(c,path)
  const days=1+(steps.reduce((n,s)=>n+s.times,0)-1)*interval
  return [c.name+(name?' · '+name:''),interval===1?'매일':interval+'일 간격',...Array.from({length:4},(_,i)=>{
   const s=steps[i]
   return s?s.times+'일'+(s.item?' + '+s.item:''):'—'
  }),days+'일']
 })),
 lab:lab?plantList(lab):stats.value.lab,
 bio,catchable:names(Object.values(species)),wild:names(wildPlants),fish:allFish.map(f=>fishName(f.id)),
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
const needed=Object.keys(originals).filter(k=>!photos[k]||pick.includes(k)||(k==='allBugs'||k==='allFish')&&stale.includes('bio'))
if(mode==='--check'&&(stale.length||needed.length))throw Error('위키 갱신 필요 · '+[...stale,...needed].join(', '))
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage({viewport:{width:1366,height:850}})
 for(const k of needed){
  const path=new URL(originals[k],base)
  const bytes=readFileSync(path)
  const uri='data:image/'+(path.pathname.endsWith('.png')?'png':path.pathname.endsWith('.webp')?'webp':'jpeg')+';base64,'+bytes.toString('base64')
  if(k==='allBugs'||k==='allFish'){
   // 도감의 초상화 순서와 이름을 그대로 사용한다. 종이 늘어도 별도의 사진판이 필요 없다.
   const list=names((k==='allBugs'?canopyZones:oceanZones).flatMap(z=>z.cards))
   photos[k]=await page.evaluate(async({uri,list,fresh,label})=>{
    const im=new Image()
    im.src=uri;await im.decode()
    const cv=document.createElement('canvas'),ctx=cv.getContext('2d')
    const w=im.width/10,h=im.height/Math.ceil(list.length/10)
    cv.width=1330;cv.height=60+Math.ceil(list.length/10)*145
    ctx.fillStyle='#eaf3ef';ctx.fillRect(0,0,cv.width,cv.height)
    ctx.fillStyle='#195d51';ctx.font='bold 23px "Malgun Gothic", sans-serif'
    ctx.fillText('생물도감   /   '+label+' '+list.length+'종',19,35)
    ctx.textAlign='center';ctx.font='bold 15px "Malgun Gothic", sans-serif'
    list.forEach((name,i)=>{
     const col=i%10,row=Math.floor(i/10),x=10+col*132,y=50+row*145
     ctx.fillStyle=fresh.includes(name)?'#d4ecd8':'white';ctx.fillRect(x,y,122,136)
     ctx.drawImage(im,col*w,row*h,w,h,x+3,y+26,116,116*h/w)
     ctx.fillStyle='#173b32';ctx.fillText(name,x+61,y+126,116)
    })
    return cv.toDataURL('image/webp',.92)
   },{uri,list,fresh:names(additions),label:k==='allBugs'?'곤충':'물고기'})
   continue
  }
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
  const axes=['에셋 제작','기능 구현','본게임 연결','플레이 검증']
  const rows=all('#list [data-item]')
  if(rows.length!==all('article[data-key]').length)throw Error('본문과 검수표의 항목 수가 달라요.')
  for(const row of rows){
   const key=row.dataset.item
   const labels=Array.from(row.querySelectorAll('[data-step]'))
   const badges=document.getElementById(key)?.querySelectorAll('.stages .pill')
   if(labels.length!==4||badges?.length!==4||axes.some((a,i)=>labels[i].dataset.step!==a||
    !labels[i].textContent.trim()||labels[i].textContent!==badges[i].textContent))throw Error('위키 진행 단계 누락 · '+key)
  }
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

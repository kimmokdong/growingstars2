import * as T from 'three'
import {createBug} from '../field/bugs/model'
import {species} from '../field/shared/bugs'
import {Painted,flowers,insect,mesh} from './art'
import {boardCourse,bridge,circularPad,drawing,eraser,rulerSegment,signal,stain} from './course-art'
import {StarWave,paperTrouble,telegraph} from './fx'

type Builder=(model:T.Group)=>void
const center={x:0,z:0}
function piece(id:string,name:string,section:string,file:string,notes:string,collision:string,build:Builder,attachment='지면'){
 const source='그로잉스타즈 2 · 자체 제작',module='src/activities/'+file+'.ts'
 return {id:'action-'+id,name,group:section,source,notes,create:()=>{
  const root=new T.Group(),model=new T.Group()
  build(model)
  const box=new T.Box3().setFromObject(model,true),c=box.getCenter(new T.Vector3())
  model.position.set(-c.x,-box.min.y,-c.z)
  root.add(model);root.name=name
  root.userData={module,pivot:'바닥 중심',collision,attachment,license:'프로젝트 자체 제작 형상 및 질감',
    usage:id==='notebook'?'전시용 견본':'활동에서 사용',lod:'활동 구역에서만 생성 · 종료 시 해제'}
  return root
 }}
}

// 장식용 표본첩도 게임 속 날개 메시를 그대로 사용한다.
function specimen(root:T.Group){
 const p=new Painted()
 p.box('#136457',0,.132,0,.204,.264,.013)
 p.box('#fff8da',0,.132,.009,.196,.252,.009)
 p.box('#ffcd73',-.086,.132,.017,.011,.246,.004)
 for(let i=0;i<6;i++)p.add(new T.TorusGeometry(.0086,.0022,6,15),'#dd9141',-.099,.035+.038*i,.006,Math.PI/2)
 p.box('#e1b35c',.019,.263,0,.044,.022,.034)
 p.box('#50816a',.019,.26,.018,.025,.008,.003)
 for(let i=0;i<3;i++)p.box('#5a9d90',.008,.029+.011*i,.014,.13-.016*i,.001,.001)
 p.build(root)
 const tex=drawing(512,128,c=>{
  c.fillStyle='#fff8da';c.fillRect(0,0,512,128)
  c.fillStyle='#1d6957';c.font='62px Jua';c.textAlign='center';c.fillText('나비 관찰 수첩',256,86)
 })
 mesh(root,new T.PlaneGeometry(.153,.03825),new T.MeshBasicMaterial({map:tex}),.007,.217,.0142)
 const b=insect(0);b.root.scale.setScalar(.22);b.flap(.32);b.root.rotation.set(Math.PI*.5,Math.PI,0,'XYZ')
 b.root.position.set(.006,.128,.027);root.add(b.root)
}

export const activityAssets=[
 ...(['butterfly','stag'] as const).map(kind=>{
  const s=species[kind]
  return piece('net-'+kind,s.name,'자연 관찰','catalog',s.note,
   '잠자리채로 잡은 곤충',o=>{
    const b=createBug(kind,0,s.mm)
    b.pose({t:0,mode:'rest'})
    o.add(b.root)
   },s.place)
 }),
 piece('flowers','들꽃 군락','자연 관찰','art','꽃대를 따라 작은 꽃과 나비가 앉는 큰 꽃을 배치했습니다.','통과',o=>o.add(flowers([center]))),
 piece('notebook','나비 관찰 수첩','자연 관찰','catalog','입체 날개 표본과 종이, 금속 고리가 달린 전시용 수첩입니다.','장식',specimen,'책상 · 선반'),
 piece('course','잔디 마당 모험길','학용품 모험','course-art','학용품 모험의 출발선과 세 가지 색연필 이정표입니다.','잔디 위 자유 보행',o=>{boardCourse(o)}),
 piece('ruler','접이식 자 다리','학용품 모험','course-art','다리 한 칸을 완전히 펼친 모습입니다.','폭 1.03 m · 펼친 구간 보행',o=>{
   const seg=rulerSegment(o,bridge[0],bridge[1]);seg.scale.z=1;seg.visible=true
 },'앞뒤 이음점'),
 piece('pad','꽃무늬 발판','학용품 모험','course-art','첫 다리 앞에서 방향을 고르는 표식입니다.','발판 중심 접근',o=>{circularPad(o,center,'#59d7b3')}),
 piece('ink','잉크 장벽','학용품 모험','course-art','보랏빛 얼룩을 알맞은 방향으로 문지르면 지워집니다.','지우개로 직접 닦는 얼룩',o=>{stain(o,0)}),
 piece('eraser','연분홍 지우개','학용품 모험','course-art','코스 안에서 빌려 쓰는 양끝 지우개입니다.','별도 충돌 없음',o=>{eraser(o).visible=true},'모험 지우기 궤도'),
 piece('signal','박자 신호','학용품 모험','course-art','바늘과 목표 부채꼴, 발판이 독립적으로 움직입니다.','발판 안에서 시간 판정',o=>{signal(o,center)}),
 piece('crumple','구깃이','전투','fx','종이 주름과 접힌 귀, 돌진 전 표정이 있는 방해꾼입니다.','숲에서 만나는 종이 방해꾼',o=>{
   const paper=paperTrouble();paper.pose({phase:'watch',beat:.3,hit:0,hp:75,time:1,speed:0});o.add(paper.root)
 }),
 piece('warning','돌진 예고','전투','fx','방향을 확정한 구깃이와 남은 시간을 나타내는 예고입니다.','폭 1.29 m · 확정 방향 직선',o=>{
   const paper=paperTrouble();paper.pose({phase:'signal',beat:.63,hit:0,hp:75,time:.32,speed:0});o.add(paper.root)
   const t=telegraph(o);t.show(center,0,3.6);t.tick(.63)
 }),
 piece('star','별빛 비법','전투','fx','회전 날개와 별빛 문양이 퍼지는 구간의 입체 효과입니다.','최대 반지름 2.78 m',o=>{
   const star=new StarWave();star.tick(center,.41,2.78);o.add(star.root)
 },'시전자 발밑')
]

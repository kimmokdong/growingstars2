import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { Painted, groundShade, mesh } from '../activities/art'
import { tau, type Point } from './patterns'

export const teams = ['#268d7c','#397daf','#c05c43','#71539f','#237c93']
const gold='#efad42', cream='#fff4cf', ink='#3d4954'

// 각 도전의 외곽에만 놓는 학급 운동회 소품. 전체를 정적 메시 한 장과 접지 그림자 한 장으로 합친다.
export function decorate(parent:T.Group, center:Point, number:number) {
  const root=new T.Group()
  const art=new Painted()
  const shadows:T.BufferGeometry[]=[]
  const team=teams[number-1]
  root.position.set(center.x,0,center.z)
  root.rotation.y=Math.PI/4
  parent.add(root)
  function shade(x:number,z:number,w:number,d:number) {
    shadows.push(new T.PlaneGeometry(w,d).rotateX(-Math.PI/2).translate(x,.039,z))
  }
  function flower(x:number,z:number,scale:number,c:string) {
    const y=.191*scale
    art.rod('#739549',x,y/2,z,.013,y)
    for (const dir of [-1,1]) {
      art.oval(dir>0?'#679852':'#8ab54a',x+dir*.068*scale,y*.42,z,.11*scale,.031*scale,.044*scale,dir*.51,dir*.28,5)
    }
    for (let i=0;i<5;i++) {
      const a=tau*i/5+1.68
      art.oval(c,x+Math.sin(a)*.058*scale,y,z+Math.cos(a)*.058*scale,.062*scale,.027*scale,.036*scale,0,a-Math.PI/2,5)
    }
    art.oval(gold,x,y+.024,z,.042*scale,.025,.046*scale,0,0,5)
  }
  function pennant(x:number,z:number,dir:number) {
    shade(x+.16*dir,z,1.71,1.25)
    // 바닥 고정대와 육각 연필. 깃발은 가로 봉에 걸어 끝을 두 갈래로 자른다.
    art.rod(ink,x,.091,z,.268,.15,0,0,.215)
    art.rod(team,x,.175,z,.232,.073)
    art.rod(gold,x,.228,z,.137,.087)
    art.add(new T.CylinderGeometry(.08,.08,1.26,6),'#f1a73e',x,.88,z)
    art.rod('#72979e',x,1.495,z,.089,.147)
    for (const h of [1.43,1.55]) art.rod('#eae3c4',x,h,z,.096,.031)
    art.rod('#ee8371',x,1.636,z,.079,.139)
    art.oval('#f8998a',x,1.704,z,.079,.033,.079)
    art.rod(ink,x+.389*dir,1.344,z,.036,.99,Math.PI/2)
    art.oval(gold,x+.882*dir,1.344,z,.061,.061,.061)
    const mid=x+.469*dir
    for (const [w,h,color,offset] of [[.332,.82,cream,0],[.294,.744,team,.01]] as const) {
      const shape=new T.Shape()
      shape.moveTo(-w,0);shape.lineTo(-w,-h);shape.lineTo(0,-h+.127)
      shape.lineTo(w,-h);shape.lineTo(w,0);shape.closePath()
      art.add(new T.ExtrudeGeometry(shape,{depth:.013,bevelEnabled:false}),color,mid,1.307,z+offset,-.149)
    }
    for (const r of [-1,1]) art.box(team,mid+.228*r,1.318,z,.087,.142,.09)
    const star=new T.Shape()
    for (let i=0;i<10;i++) {
      const a=tau*i/10, r=i%2?.107:.212
      const x=Math.sin(a)*r,y=Math.cos(a)*r
      if (i===0) star.moveTo(x,y)
      else star.lineTo(x,y)
    }
    star.closePath()
    art.add(new T.ExtrudeGeometry(star,{depth:.028,bevelEnabled:false}),'#ffda73',mid,1.015,z+.07,-.149)
    for (let i=0;i<number;i++) {
      art.oval(cream,mid+.095*(i-(number-1)/2),.786,z+.102,.023,.032,.014)
    }
    flower(x-.31*dir,z+.03,.86,'#fffde9')
    flower(x-.18*dir,z+.25,1.22,'#f9bc75')
    flower(x+.32*dir,z+.13,.93,cream)
  }
  function book(x:number,z:number,y:number,yaw:number,scale:number,color:string) {
    const panel=(c:string,s:number,h:number,t:number,w:number,d:number,b:number)=>{
      const ax=x+scale*(s*Math.cos(yaw)+t*Math.sin(yaw)),az=z+scale*(t*Math.cos(yaw)-s*Math.sin(yaw))
      art.box(c,ax,y+h*scale,az,w*scale,d*scale,b*scale,yaw)
    }
    panel('#fcdfad',0,.084,0,.65,.106,.46)
    for (const h of [.019,.146]) panel(color,0,h,0,.713,.035,.50)
    panel(color,-.332,.08,0,.06,.122,.5)
    panel(gold,-.24,.165,0,.023,.007,.5)
    panel(cream,.041,.166,-.071,.293,.013,.118)
    panel('#e87261',.193,.092,.235,.07,.015,.188)
  }
  for (const d of [-1,1]) {
    pennant(d*5.46,-2.86,-d)
    const x=4.857*d,z=3.223
    shade(x,z,1.75,1.34)
    book(x,z,.018,d*.29,1,team)
    book(x+d*.017,z,.182,-d*.18,.88,d===1?'#f0b244':'#e27e66')
    const bx=x+d*.5,bz=z-.08
    // 손잡이 달린 작은 물통과 수건 무늬.
    art.rod(ink,bx,.10,bz,.127,.13)
    art.rod(d===1?'#54b5ad':'#d97357',bx,.29,bz,.145,.373)
    art.rod(cream,bx,.21,bz,.15,.091)
    art.rod(ink,bx,.51,bz,.126,.078)
    art.rod(gold,bx,.56,bz,.097,.069)
    art.add(new T.TorusGeometry(.069,.018,4,12),ink,bx,.613,bz,0,.18*d)
    flower(x-d*.442,z+.122,1.24,'#fffcec')
    flower(x-d*.30,z+.272,.76,'#f9bd70')
    flower(x+d*.451,z+.192,.88,cream)
  }
  art.build(root)
  const g=mergeGeometries(shadows,false)
  for (const o of shadows) o.dispose()
  mesh(root,g,groundShade())
}

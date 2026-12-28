import {DirectionalLight,HemisphereLight,OrthographicCamera,Scene,Vector3,WebGLRenderer} from 'three'
import {createTank} from './model.ts'
import {pose,type Friend,type Tank} from '../shared/terrarium.ts'

export function createView(canvas:HTMLCanvasElement){
 const renderer=new WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'})
 const scene=new Scene(),camera=new OrthographicCamera(-1,1,1,-1,.05,10)
 const light=new DirectionalLight(0xfff1dc,1.9)
 light.position.set(2,4,3)
 scene.add(light,new HemisphereLight(0xfffdf2,0xc4e9ce,2.1))
 const tank=createTank(),center=new Vector3(0,.19,0)
 scene.add(tank.root)
 const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
 let w=0,h=0,span=1,at=0
 function draw(data:Tank,t:number,selected:Friend|undefined,follow:boolean,angle:number,zoom:number){
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!height||!width)return
  if(w!==width||h!==height){
   w=width;h=height
   renderer.setPixelRatio(Math.min(1.5,window.devicePixelRatio))
   renderer.setSize(w,h,false)
  }
  tank.update(data,t,selected?.id)
  const dt=Math.min(1,Math.max(0,(t-at)/210))
  at=t
  const target=follow&&selected?pose(selected,t,data.feed):{x:0,y:.19,z:0}
  const k=reduced?1:dt
  center.lerp(new Vector3(target.x,target.y,target.z),k)
  const size=(follow&&selected?Math.max(.33,.45*h/w):Math.max(1.28,1.99*h/w))/zoom
  span+=(size-span)*k
  camera.left=-span*w/h/2;camera.right=-camera.left
  camera.top=span/2;camera.bottom=-camera.top
  camera.updateProjectionMatrix()
  camera.position.set(3*Math.sin(angle),.93,3*Math.cos(angle)).add(center)
  camera.lookAt(center)
  renderer.render(scene,camera)
 }
 return {draw,dispose(){tank.dispose();light.dispose();renderer.dispose()}}
}

import { BoxGeometry, BufferGeometry, Color, CylinderGeometry, Euler, Float32BufferAttribute, Mesh, MeshBasicMaterial, PlaneGeometry, Quaternion, ShaderMaterial, SphereGeometry } from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import type { XYZ } from './shape.ts'

// 편집기용 창가 세트. 교실 전체를 두 번 그리지 않도록 정적인 소품을 한 메시로 합친다.
class Scenery {
  private positions:number[]=[]
  private colors:number[]=[]
  private indices:number[]=[]
  private cubes=new BoxGeometry()
  private leaves=new SphereGeometry(1,12,8)
  private can=new CylinderGeometry(1,.92,1,12)
  add(g:BufferGeometry,c:string,[x,y,z]:XYZ,size:XYZ=[1,1,1],rot:XYZ=[0,0,0],matte=false){
    const offset=this.positions.length/3
    const temp=g.clone()
    temp.scale(...size)
    temp.applyQuaternion(new Quaternion().setFromEuler(new Euler(...rot)))
    temp.translate(x,y,z)
    const col=new Color(c),p=temp.attributes.position,n=temp.attributes.normal
    for(let i=0;i<p.count;i++){
      this.positions.push(p.getX(i),p.getY(i),p.getZ(i))
      const sun=matte?1:.894+Math.max(-.239,-.238*n.getX(i)+.191*n.getY(i)+.013*n.getZ(i))
      this.colors.push(col.r*sun,col.g*sun,col.b*(sun*.807+.156))
    }
    if(temp.index)for(let i=0;i<temp.index.count;i++)this.indices.push(offset+temp.index.getX(i))
    else for(let i=0;i<p.count;i++)this.indices.push(offset+i)
    temp.dispose()
  }
  box(c:string,pos:XYZ,size:XYZ,r=0,rot:XYZ=[0,0,0],matte=false){
    if(!r)this.add(this.cubes,c,pos,size,rot,matte)
    else{
      const g=new RoundedBoxGeometry(...size,1,r)
      this.add(g,c,pos,[1,1,1],rot,matte)
      g.dispose()
    }
  }
  pot(c:string,pos:XYZ,r:number,h:number,tilt=0){
    this.add(this.can,c,pos,[r,h,r],[0,0,tilt])
  }
  oval(c:string,pos:XYZ,size:XYZ,tilt=0,matte=false){
    this.add(this.leaves,c,pos,size,[0,0,tilt],matte)
  }
  finish(name:string){
    const g=new BufferGeometry()
    g.setAttribute('position',new Float32BufferAttribute(this.positions,3))
    g.setAttribute('color',new Float32BufferAttribute(this.colors,3))
    g.setIndex(this.indices)
    const mesh=new Mesh(g,new MeshBasicMaterial({vertexColors:true}))
    mesh.name=name
    this.cubes.dispose();this.can.dispose();this.leaves.dispose()
    return mesh
  }
}

export function chair(){
  const b=new Scenery()
  const metal='#537473',wood='#eeb877'
  b.box(wood,[0,.399,0],[.431,.042,.448],.023)
  b.box(wood,[0,.744,-.267],[.411,.156,.042],.019,[-.124,0,0])
  for(const s of [-1,1]){
    b.box(metal,[s*.161,.527,-.228],[.025,.484,.025],.008,[-.171,0,0])
    for(const f of [-1,1]){
      b.box(metal,[s*.164,.202,f*.172],[.026,.41,.026],.008,[-f*.147,0,s*.101])
      b.box('#315151',[s*.183,.023,f*.199],[.039,.048,.039],.008)
    }
  }
  return b.finish('의자')
}

function books(b:Scenery,x:number,y:number,z:number,n:number){
  const shades=['#fcb08b','#f9db81','#66b5ae','#f7f4ce','#99baea','#8cba96']
  for(let i=0;i<n;i++){
    const h=.201+.022*Math.sin(i*2),w=.044
    b.box(shades[i%shades.length],[x,y+h*.5,z],[w,h,.161],.005)
    b.box('#fff9de',[x,y+h*.738,z+.082],[w*.817,.023,.004])
    b.box('#f9edc7',[x,y+.026,z+.082],[w*.782,.004,.004])
    x+=w+.002
  }
}

function plant(b:Scenery,x:number,y:number,z:number){
  b.pot('#f0b87f',[x,y+.067,z],.091,.134)
  b.pot('#ffe4ab',[x,y+.129,z],.097,.024)
  b.pot('#996a4b',[x,y+.143,z],.079,.007)
  for(let i=0;i<9;i++){
    const a=i*2.399,r=.063+.027*Math.cos(i*.482)
    const dx=Math.sin(a)*r,h=.044+.019*Math.sin(i*1.36)
    const pos:XYZ=[x+dx,y+.192+h,z+r*Math.cos(a)]
    b.pot('#629875',[x+dx*.361,y+.19,z+r*Math.cos(a)*.333],.005,.124,-dx*5)
    b.oval(['#a3d27c','#69b89b','#8bc38e','#b6db7f'][i%4],pos,[.043,.093,.028],-dx*11)
    b.oval('#dce9ae',[pos[0]-.008,pos[1]+.017,pos[2]+.021],[.006,.057,.004],-dx*11)
  }
}

function desk(b:Scenery){
  const y=.894,z=-1.023
  b.box('#b98358',[0,y-.044,z],[4.7,.067,.389],.014)
  b.box('#ffdc9e',[0,y-.01,z],[4.7,.033,.402],.011)
  b.box('#ab784b',[0,.411,-1.192],[4.71,.804,.026])
  b.box('#f4bc7b',[0,.451,-1.002],[4.712,.034,.339],.007)
  b.box('#e0ab77',[0,.079,-1.002],[4.712,.093,.361],.01)
  for(let i=-4;i<=4;i++){
    const x=i*.572
    b.box('#eab877',[x+.286,.464,-1.003],[.031,.843,.345],.007)
    if(i%2===0){
      b.box('#7ab4a6',[x,.636,-.99],[.428,.277,.287],.012)
      b.box('#c5e2c3',[x,.729,-.842],[.147,.047,.006],.003)
      b.box('#588f83',[x,.728,-.835],[.077,.008,.003])
      books(b,x-.241,.125,-.97,8)
    }else{
      books(b,x-.226,.468,-.97,9)
      b.box('#f0b977',[x,.256,-.994],[.439,.25,.279],.018)
      b.box('#ffd88e',[x,.316,-.851],[.114,.023,.016],.006)
    }
  }
  plant(b,-.387,y,-.947)
  books(b,.315,y,-1.012,5)
  b.pot('#87cabc',[.692,y+.057,-.989],.057,.124)
  b.pot('#f9f0c3',[.692,y+.096,-.989],.06,.022)
  for(let i=-2;i<=2;i++){
    b.pot(['#dd8b71','#ffcc62','#7289b9','#ffdb77','#94c67a'][i+2],[.692+.024*i,y+.152,-.988+.012*Math.cos(i*8)],.009,.149+.017*Math.sin(i*7),-i*.185)
  }
  for(let i=0;i<3;i++)b.box(['#f0b583','#a7c6a4','#ffe3a6'][i],[-.741+.009*i,y+.023+.039*i,-.984],[.26,.039,.209],.007,[0,.12*i-.13,0])
}

function view(b:Scenery){
  b.box('#bceafb',[0,1.973,-3.554],[12,5,.03],0,[0,0,0],true)
  b.oval('#e0f8fd',[.36,1.563,-3.491],[6,1.774,.027],0,true)
  b.oval('#f7ffff',[-.99,1.66,-3.353],[.694,.113,.063],0,true)
  // 원경과 가까운 가지 사이의 공기감을 서로 다른 색의 잎 무리로 표현한다.
  for(let i=-9;i<=9;i++){
    const x=i*.238
    b.oval(['#b9eac5','#d7edb0','#b0ded4'][Math.abs(i)%3],[x,.966+.109*Math.sin(i*2.98),-2.903],[.339,.401,.26],0,true)
    for(let j=0;j<3;j++){
      const side=i<0?-1:1
      const d=.057*Math.sin(i*39.163+j*15.161)
      const h=1.141+.056*j+.125*Math.sin(i*1.866)+Math.max(0,Math.abs(x)-.488)*.652
      b.oval(['#bfdf93','#d8ef9d','#a8dfaf','#a3dec2','#e0f1a5'][Math.abs(i+j)%5],
        [x+d,h,-2.57+j*.213],[.216,.154,.15],side*.27,true)
    }
  }
  b.box('#ddf3b6',[-.53,1.692,-1.931],[.045,1.12,.052],0,[0,0,.628],true)
  for(let i=0;i<22;i++){
    const x=-.842+.711*(i+1)/22,h=1.413-.528*x+.083*Math.sin(i*4.91)
    b.oval(['#e4efad','#d4ee9e','#f0f7b6','#c4e8a5'][i%4],[x,h,-1.831+.02*i],[.11,.078,.025],.574*Math.sin(i*4.7),true)
  }
}

function windows(b:Scenery){
  b.box('#f7eed6',[0,.361,-1.29],[6,1.087,.108])
  b.box('#ffffed',[0,.917,-1.228],[6,.061,.145])
  for(let i=-3;i<=4;i++){
    const x=i*.927-.503
    b.box('#f2ead3',[x,1.723,-1.26],[.069,1.763,.12],.003)
    b.box('#fffee9',[x-.019,1.723,-1.197],[.031,1.754,.017])
    b.box('#dceadf',[x+.037,1.726,-1.291],[.012,1.781,.144])
  }
  b.box('#fffee9',[0,1.694,-1.254],[6,.041,.136],.003)
  b.box('#f6eccf',[0,2.456,-1.241],[6,.147,.133])
  for(const s of [-1,1])for(let i=0;i<7;i++){
    const x=s*(.736+.062*i)
    b.oval(i%2===0?'#94c8bc':'#abdec8',[x,1.949,-1.131+.058*(i%2)],[.094,1.07,.075],-s*.124)
  }
}

export function classroom(){
  const b=new Scenery()
  view(b)
  windows(b)
  desk(b)
  b.box('#e7bd8c',[0,-.084,1.91],[8,.11,6.75])
  for(let j=0;j<19;j++){
    for(let i=-2;i<=2;i++){
      b.box(['#f1cd99','#f6d79e','#f7d29e','#f2cf94','#ecc38f'][Math.abs(i+2*j)%5],
        [i*.93+(.47*(j%2)),-.015,-1.184+.224*j],[.926,.03,.221],.002)
    }
  }
  return b.finish('햇살이 들어오는 창가')
}

export function shadow(){
  const s=new Mesh(new PlaneGeometry(1.28,.814),new ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 vUv;
      void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      varying vec2 vUv;
      void main(){
        vec2 d=vUv-.5;
        gl_FragColor=vec4(.17,.074,.027,.45*exp(-dot(d,d)*19.));
        #include <colorspace_fragment>
      }
    `
  }))
  s.position.set(.024,.005,.002)
  s.rotation.x=-Math.PI*.5
  return s
}

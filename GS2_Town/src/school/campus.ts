import { Color, DoubleSide, InstancedMesh, Matrix4, Mesh, MeshLambertMaterial, MeshStandardMaterial, type Group } from 'three'
import { art, group, panel, Parts, release, tau, type Brush, type V } from './craft.ts'
import { HALL, HALL_END, ROOM, WING_OFFSET, schoolAreas, type SchoolZone } from './layout.ts'
import { glow, seed } from './surfaces.ts'
import { recolorTree, type Season } from '../town/seasons.ts'
import { roundTrees } from '../town/roundTrees.ts'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { shrub } from '../town/groveLeaves.ts'
import { surfaceDetail } from '../town/grove.ts'

type Random = () => number
type GardenState = { season: Season; active: boolean; trees: Mesh[] }
const lawn = {
  spring: ['#aed188', '#668f6336', '#dddf8537'],
  summer: ['#86bd72', '#40744c3b', '#bad3733a'],
  autumn: ['#c9bc71', '#9f6c3e46', '#efd77741'],
  winter: ['#9cc5a8', '#4c8d8052', '#ccdecb54'],
}
const ground = -.46
const flower = [0xffe987,0xfffbf0,0xffaf8e,0xffe6ed]
type Bush = { x:number; z:number; scale:number; spin:number; hue:number; rise:number }

// 창 안쪽에서 앞쪽 화단은 마룻바닥보다 조금만 올라오게 한다.
function leaves(p: Parts, beds: Bush[], x:number, z:number, scale:number, random:Random, hue:number) {
  const spin = random()*tau, rise = .663+random()*.124
  beds.push({x,z,scale,spin,hue,rise})
  if (random()<.46) return
  const color = flower[Math.floor(random()*flower.length)]
  for (let i=0;i<4;i++) {
    const a = i*2.399+spin, r = (.081+random()*.186)*scale
    const u = x+Math.cos(a)*r, v = z+Math.sin(a)*r
    const h = ground+(rise*.721+random()*.072)*scale
    p.rod(0x728f41,[u,h-.168,v],[u,h,v],.007,3)
    const tip = (t:number,l:number,dy:number):V=>[u+Math.cos(t)*l,h+dy,v+Math.sin(t)*l]
    for (let j=0;j<5;j++) {
      const t=j*tau/5+a
      p.face(color,[u,h,v],tip(t+.49,.044,.016),tip(t+.18,.063,.019),tip(t-.21,.058,.017))
    }
    p.gem(0xf1a83e,[u,h+.009,v],[.021,.013,.021])
  }
}

// 교실과 복도의 화단 한 줄을 묶어서 마을과 같은 재질로 그린다.
function hedge(root: Group, beds: Bush[]) {
  const master=shrub(true)
  const shades=[0xfff7d9,0xd3f3ed,0xf3fff1,0xfffcd9].map(n=>new Color(n))
  const pieces=beds.map(({x,z,spin,scale,hue,rise})=>{
    const g=master.clone(), c=g.getAttribute('color'),tint=shades[hue]
    for(let i=0;i<c.count;i++)c.setXYZ(i,c.getX(i)*tint.r,c.getY(i)*tint.g,c.getZ(i)*tint.b)
    return g.scale(scale*.992,scale*rise,scale*.842).rotateY(spin).translate(x,ground-.039,z)
  })
  const g=mergeGeometries(pieces)
  for(const part of pieces)part.dispose()
  master.dispose()
  const material=new MeshLambertMaterial({vertexColors:true,side:DoubleSide})
  surfaceDetail(material,g)
  const row=new Mesh(g,material)
  row.name='창밖 화단 · 겹잎 관목'
  root.add(row)
  return row
}

// 마을의 8m 잔디 무늬와 간격을 맞추고, 계절을 바꿀 때도 같은 잎을 쓴다.
let tuftTile: HTMLCanvasElement | undefined
function grassDetail(ctx:Brush,size:number) {
  if(!tuftTile){
    tuftTile=document.createElement('canvas')
    tuftTile.width=tuftTile.height=320
    const c=tuftTile.getContext('2d')!,rng=seed(7647)
    for(const radius of [37,19,9,4])for(let i=0;i<6400/radius;i++){
      const s=radius*(.49+rng()*.675)
      c.fillStyle=i%2?'#5873350e':'#ffffd60f'
      const x=320*rng(), y=320*rng(), a=rng()*tau
      // 타일 경계를 넘는 얼룩은 반대쪽에서도 이어진다.
      for(let u=x-s<0?1:0;u>=(x+s>320?-1:0);u--){
        for(let v=y-s<0?1:0;v>=(y+s>320?-1:0);v--){
          c.beginPath();c.ellipse(x+320*u,y+320*v,s,s*.58,a,0,tau);c.fill()
        }
      }
    }
    for(let i=0;i<6600;i++){
      c.fillStyle=i%2?'#4f6c3921':'#ffffef38'
      const w=.48+rng()*1.23
      c.fillRect(rng()*320,rng()*320,w,.688*w)
    }
    for(let i=0;i<374;i++){
      const x=320*rng(),y=320*rng()
      c.fillStyle=i%2?'#416b3940':'#fffad84b'
      for(let j=-1;j<=1;j++){
        c.beginPath();c.ellipse(x+j*1.126,y+rng()*.82,.536,1.15+rng()*.87,j*.78,0,tau);c.fill()
      }
    }
  }
  ctx.save()
  ctx.globalAlpha=.716
  for(let j=-16;j<size-16;j+=8)for(let i=20-size;i<20;i+=8)ctx.drawImage(tuftTile,i,j,8,8)
  ctx.restore()
}

function shade(ctx: Brush, x:number, z:number, size:number, index:number) {
  const r=index%2?1.42:1.89, rng=seed(991+index)
  ctx.save();ctx.translate(x,z);ctx.scale(size,size)
  glow(ctx,0,0,.938,.768,'#35414476')
  glow(ctx,0,0,.491,.404,'#334135a2')
  ctx.translate(.756,-1.074)
  glow(ctx,0,0,r*1.24,r*1.123,'#38574251')
  for(let n=0;n<8;n++){
    const a=n*tau/8+.34,w=r*(.372+rng()*.278)
    glow(ctx,Math.cos(a)*r*.495,Math.sin(a)*r*.453,w,w*.821,'#48624744')
  }
  for(let i=0;i<167;i++){
    const a=rng()*tau,d=Math.sqrt(rng())*r
    ctx.fillStyle=i%3?'#36584017':'#f3f3a51c'
    ctx.beginPath()
    ctx.ellipse(Math.cos(a)*d,Math.sin(a)*d*.818,.065+rng()*.123,.04+rng()*.093,rng()*tau,0,tau)
    ctx.fill()
  }
  ctx.restore()
}

function tree(p: Parts, x: number, z: number, size: number, random: Random, blossom = false) {
  const palette = blossom ? [0xefab9e, 0xffc1c2, 0xffdee2, 0xffc8c1] : [0x589863, 0x78b469, 0x92c664, 0xaacb67]
  const trunk: V = [x, ground, z], fork: V = [x + size * .08, ground + size * 1.36, z - size * .12]
  p.rod(0x895c40, trunk, fork, .121 * size, 7)
  for (let i = 0; i < 6; i++) {
    const a = i * tau / 6 + random() * .24
    const dx = Math.cos(a), dz = Math.sin(a)
    const center: V = [x + .667 * size * dx, ground + (1.84 + random() * .66) * size, z + .661 * size * dz]
    p.rod(0x815845, fork, center, .062 * size)
    const w = size * (.681 + .19 * random())
    p.foliage(palette[i % 2], center, [w, w * .776, w * .91], [.169, a, .149])
    const high = center[1] + .289 * w
    p.foliage(palette[1 + i % 3], [center[0] + .268 * dx, high, center[2] + .257 * dz],
      [.616 * size, .483 * size, .49 * size], [.092, -a, .156])
    for (let j = 0; j < 6; j++) {
      const b = a + (random() - .5) * 2
      const spot: V = [center[0] + .47 * w * Math.cos(b), high + .376 * w, center[2] + .47 * w * Math.sin(b)]
      p.gem(palette[2 + j % 2], spot, [.166 * w, .08 * w, .104 * w], [.25, b, -.279])
    }
  }
  p.foliage(palette[2], [x - .04, ground + 2.61 * size, z - .077], [.917 * size, .724 * size, 1.056 * size])
}

function path(ctx: Brush, w: number, d: number, color: string, direction: boolean) {
  ctx.fillStyle = '#c2ab85'
  ctx.fillRect(0, 0, w, d)
  for (let z = 0; z < d; z += .42) {
    for (let x = 0; x < w; x += .62) {
      ctx.fillStyle = (Math.round(x / .62) + Math.round(z / .42)) % 5 === 0 ? '#e6cfa8' : color
      ctx.fillRect(x + .009, z + .01, Math.min(.602, w - x - .02), Math.min(.4, d - z - .02))
    }
  }
  ctx.fillStyle = '#f1dfc1'
  if (direction) {
    ctx.fillRect(0, 0, .09, d)
    ctx.fillRect(w - .09, 0, .09, d)
  } else {
    ctx.fillRect(0, 0, w, .09)
    ctx.fillRect(0, d - .09, w, .09)
  }
}

function football(root: Group, p: Parts) {
  const lines = art(896, 672, ctx => {
    ctx.scale(56, 56)
    ctx.fillStyle = '#eac891'
    ctx.fillRect(0, 0, 16, 12)
    const rng = seed(196)
    for (let i = 0; i < 260; i++) {
      glow(ctx, rng() * 16, rng() * 12, rng() * 2 + .16, rng() * 1.42 + .16, i % 2 ? '#ae633819' : '#fff1b927')
    }
    ctx.strokeStyle = '#fff9e3'
    ctx.lineWidth = .078
    ctx.strokeRect(.758, 1.03, 14.51, 7.729)
    ctx.strokeRect(3.87, 5.71, 8.26, 3.049)
    ctx.beginPath()
    ctx.arc(8, 5.7, 1.46, Math.PI, tau)
    ctx.stroke()
    glow(ctx, 8, 9.13, 2.81, 1.09, '#4a575052')
    glow(ctx, 9.049, 10.243, .349, .338, '#5b4c3f9c')
  })
  panel(root, '운동장 흰 선', [0, ground + .029, -13.78], [16, 12], lines, [-Math.PI / 2, 0, 0], true)
  for (const side of [-1, 1]) {
    const x = side * 2.04
    p.post(0xfff8e7, [x, .549, -11.05], .054, 1.958)
    p.rod(0xfff8e7, [x, 1.533, -11.05], [x, -.42, -12.12], .036)
    p.rod(0xdcdad1, [x, -.392, -11.05], [x, -.392, -12.12], .039)
    for (let t = 0; t < 3; t++) {
      const a = x * 1.532, z = -9.07 - t * 1.51
      p.slab(0xcb6c3b, 0xa35532, [a, -.399, z], [.346, .068, .356], .038)
      for (let j = 0; j < 4; j++) p.post(j === 2 ? 0xfff8dd : 0xf28438, [a, -.32 + .086 * j, z], .129 - j * .026, .091)
    }
  }
  p.rod(0xfffedf, [-2.086, 1.55, -11.05], [2.086, 1.55, -11.05], .058)
  for (let i = 0; i <= 14; i++) {
    const x = -2.04 + i * 4.08 / 14
    p.rod(0xe8f3e7, [x, 1.54, -11.047], [x, -.391, -12.12], .017, 4)
  }
  for (let i = 1; i <= 8; i++) {
    const h = 1.54 - i * .242, z = -11.047 - i * .134
    p.rod(0xe8f3e7, [-2.037, h, z], [2.037, h, z], .014, 4)
  }
  const pos: V = [1.04, -.216, -9.51]
  p.orb(0xfffef4, pos, [.216, .216, .216])
  for (let i = 0; i < 12; i++) {
    const y = 1 - i / 5.5, scale = Math.sqrt(1 - y * y)
    const point = (r: number): V => [pos[0] + Math.cos(i * 2.4) * scale * r, pos[1] + y * r, pos[2] + Math.sin(i * 2.4) * scale * r]
    p.rod(0x385663, point(.18), point(.209), .071, 5)
  }
}

async function treeLine(root: Group, trees: number[][], room: boolean, state: GardenState, redraw?: () => void) {
  // 로컬 경량 나무를 기다리는 동안에도 화면을 비우지 않는다.
  const marker = group(root, '교정의 느티나무와 자작나무')
  const temporary = new Parts(), rng = seed(172)
  for (const [i, [x, z, s]] of trees.entries()) tree(temporary, x, z, s, rng, room && i === 1)
  const fallback = temporary.mesh(marker, '교정의 나무', false)
  fallback.userData.species = 'oak'
  state.trees.push(fallback)
  if (typeof document === 'undefined') return
  const module = await import('three/addons/loaders/GLTFLoader.js').catch(() => null)
  if (!module || !marker.parent || !state.active) return
  const loader = new module.GLTFLoader()
  const base = (import.meta as ImportMeta & { env?: { BASE_URL: string } }).env?.BASE_URL ?? '/'
  const results = await Promise.allSettled(['oak', 'birch'].map(id => loader.loadAsync(base + 'nature/gs2-' + id + '.glb')))
  if (!marker.parent || !state.active || results.some(entry => entry.status !== 'fulfilled')) {
    for (const entry of results) if (entry.status === 'fulfilled') release(entry.value.scene)
    return
  }
  const templates: Mesh[] = []
  for (const entry of results) {
    if (entry.status !== 'fulfilled') continue
    const mesh = entry.value.scene.getObjectByProperty('isMesh', true) as Mesh
    if (mesh) templates.push(mesh)
  }
  if (templates.length < 2) {
    for (const entry of results) if (entry.status === 'fulfilled') release(entry.value.scene)
    return
  }
  state.trees.length = 0
  release(fallback)
  const matrix = new Matrix4()
  templates.forEach((source, j) => {
    const original = source.material as MeshStandardMaterial
    const material = new MeshLambertMaterial({ map: original.map, vertexColors: true, side: DoubleSide })
    original.dispose()
    const spots = trees.filter((_, i) => i % 2 === j)
    const stand = new InstancedMesh(source.geometry, material, spots.length)
    stand.name = j ? '자작나무' : '활엽수'
    stand.userData.species = j ? 'birch' : 'oak'
    roundTrees(source.geometry, !!j)
    surfaceDetail(material,source.geometry)
    recolorTree(source.geometry, stand.userData.species, state.season)
    state.trees.push(stand)
    spots.forEach(([x, z, size], i) => {
      const scale = size * (j ? 2.062 : 1.823)
      matrix.makeRotationY(i * 2.731 + (j ? .822 : -.642)).multiply(new Matrix4().makeScale(scale, scale, scale * 1.193))
      stand.setMatrixAt(i, matrix.setPosition(x, ground - .022, z))
      stand.setColorAt(i, new Color([0xfff4d8, 0xdfeeca, 0xfffbee, 0xe7f8df][i % 4]))
    })
    marker.add(stand)
  })
  redraw?.()
}

export function campus(root: Group, zone: SchoolZone, redraw?: () => void) {
  const p = new Parts(), room = zone === 'class', lab = zone === 'lab', area = schoolAreas[zone]
  const trees = lab ? [[-9.68,-5,1.05],[-9.48,1.12,1.16],[-9.4,5.47,.88],[-4.25,-9.48,1.18],[1.23,-9.35,1.12],[6.77,-9.31,.94],[10.5,-4,.95]] : room ? [
    [-8.193, -.7, 1.251], [-7.749, 3.04, .883], [-7.95, -5.1, .978],
    [-4.63, -8.5, 1.125], [.85, -8.658, 1.211], [6.175, -8.277, 1.034],
    [-7.91, 7.25, 1.03],
  ] : [[-5.432, -6.861, .965], [-8.74, -7.078, 1.311], [8.33, 10.52, 1.15], [7.94, 15.8, .97], [8.3,21.4,1.11],
    [8,26.77,.86], [8.64,32.35,1.12], [1.9,HALL_END+3.4,.94], [8.18,HALL_END+4.5,1.08]]
  const size = zone === 'hall' ? 72 : 40
  const resolution = zone === 'hall' ? 24 : 32
  const state: GardenState = { season: 'spring', active: true, trees: [] }
  const beds: Bush[] = []
  const paint = (ctx: Brush) => {
    const random = seed(743)
    const colors = lawn[state.season]
    ctx.save()
    ctx.setTransform(1, 0, 0, 1, 0, 0)
    ctx.scale(resolution, resolution)
    ctx.translate(size - 20, 16)
    ctx.fillStyle = colors[0]
    ctx.fillRect(20 - size, -16, size, size)
    for (let i = 0; i < 180; i++) {
      glow(ctx, random() * size + 20 - size, random() * size - 16, 1 + random() * 3, 1 + random() * 2,
        i % 2 ? colors[1] : colors[2])
    }
    grassDetail(ctx,size)
    ctx.save()
    ctx.translate(lab ? -20 : room ? -14.37 : 4.693, lab ? 7.19 : room ? 10.458 : -11.598)
    path(ctx, lab ? 40 : room ? 27.86 : 1.859, lab ? 3.31 : room ? 1.677 : size - 8, '#ead9b8', !room&&!lab)
    ctx.restore()
    trees.forEach(([x,z,s],i)=>shade(ctx,x,z,s,i))
    for(const {x,z,scale:s} of beds) glow(ctx,x+.04*s,z-.07*s,.738*s,.604*s,'#3a573b5e')
    for (let i = 0; i < (lab ? 1 : 2); i++) {
      const extension = i ? room ? HALL : ROOM : area
      const dx = extension.x + (i ? (room ? WING_OFFSET : -WING_OFFSET) : 0), dz = extension.z
      for (let j = -7; j <= 7; j++) {
        const x = dx + j * extension.w / 14, z = dz + j * extension.d / 14
        for (const side of [-1, 1]) {
          glow(ctx, x, dz + side * extension.d / 2, 1.61, 1.186, '#3e554476')
          glow(ctx, dx + side * extension.w / 2, z, 1.186, 1.61, '#3e554476')
        }
      }
    }
    ctx.restore()
  }
  const rng = seed(19887)
  const ready = treeLine(root, trees, room, state, redraw)
  if (lab) {
    for(let i=0;i<27;i++){
      const z=-7.27+i*.534
      for(const s of [-1,1])leaves(p,beds,s*(7.64+rng()*.23),z,.66+rng()*.48,rng,i%4)
      leaves(p,beds,z,-7.68,.79+rng()*.434,rng,i%4)
      leaves(p,beds,z,11.23,.58+rng()*.318,rng,i%4)
    }
    p.box(0xa3b6ba,[0,-.085,7.075],[14,.16,.369],'metal')
    p.box(0xc8b690,[0,-.287,7.409],[14,.209,.317],'plaster')
  } else if (room) {
    for (let i = 0; i < 27; i++) {
      const u = -.541 * i + 7.95
      leaves(p, beds, -6.227 - rng() * .381, u, .66 + rng() * .536, rng, i % 4)
      leaves(p, beds, u + .192, -6.511 - rng() * .597, .71 + rng() * .593, rng, (i + 2) % 4)
      leaves(p, beds, u + .116, 9.364 + rng() * .374, .66 + rng() * .299, rng, (i + 1) % 4)
    }
    p.box(0xc8b690, [1, -.376, 10.117], [13.83, .172, .127])
  } else {
    football(root, p)
    for(let i=0;i<9;i++)leaves(p,beds,3.6-i*.586,HALL_END+.78+rng()*.215,.72+rng()*.339,rng,i%4)
    for (let i = 0; i < Math.ceil(HALL.d / .62); i++) {
      leaves(p, beds, 4.053 + rng() * .216, HALL_END - .142 - i * .63, .764 + rng() * .429, rng, (i + 1) % 4)
      leaves(p, beds, 7.184 + rng() * .47, HALL_END - .312 - i * .618, .76 + rng() * .529, rng, i % 4)
    }
    p.box(0xcdba8d, [4.541, -.381, HALL.z], [.128, .174, HALL.d])
  }
  const map = art(size * resolution, size * resolution, paint)
  const garden = panel(root, '창밖 잔디와 산책로', [20 - size / 2, ground, size / 2 - 16], [size, size], map, [-Math.PI / 2, 0, 0], true)
  p.mesh(root, '현관과 창가의 학교 화단', false)
  const bushes = hedge(root, beds)
  // 정원 외부의 주황색 라바콘과 축구장 기구에는 녹색 잎 필터가 적용되지 않는다.
  const setSeason = (next: Season) => {
    if (!state.active || !garden.parent || next === state.season || !Object.hasOwn(lawn, next)) return
    state.season = next
    for (const tree of state.trees) recolorTree(tree.geometry, tree.userData.species, next)
    recolorTree(bushes.geometry, 'foliage', next)
    if (map) {
      const ctx = (map.image as HTMLCanvasElement).getContext('2d')
      if (ctx) {
        paint(ctx)
        map.needsUpdate = true
      }
    }
    redraw?.()
  }
  root.userData.setSeason = setSeason
  garden.geometry.addEventListener('dispose', () => {
    state.active = false
    state.trees.length = 0
    if (root.userData.setSeason === setSeason) delete root.userData.setSeason
  })
  return ready
}

import test from 'node:test'
import assert from 'node:assert/strict'
import {MeshLambertMaterial,ShaderLib} from 'three'
import {breeze} from '../src/town/pilotWind.ts'

function setup(t){
  const reduced={matches:false}
  const media=globalThis.matchMedia
  globalThis.matchMedia=()=>reduced
  t.after(()=>{if(media)globalThis.matchMedia=media;else delete globalThis.matchMedia})
  const art={animators:[],range:1}
  function compile(mat){
    const shader={uniforms:{},vertexShader:ShaderLib.lambert.vertexShader}
    mat.onBeforeCompile(shader)
    return shader
  }
  return {art,reduced,compile,tick:(time,x,z)=>art.animators[0](time,{x,z})}
}

test('계절·가림 셰이더를 보존하고 하나의 재질과 마을에 바람을 한 번만 연결한다',t=>{
  const {art,compile}=setup(t)
  const mat=new MeshLambertMaterial(),other=new MeshLambertMaterial()
  mat.onBeforeCompile=shader=>{shader.uniforms.townCover={value:true}}
  mat.customProgramCacheKey=()=>'foliage'
  breeze(art,[{mat,motion:'herb'},{mat,motion:'herb'}])
  const key=mat.customProgramCacheKey()
  breeze(art,[{mat},{mat:other,motion:'tree'}])
  assert.equal(art.animators.length,1)
  assert.equal(mat.customProgramCacheKey(),key)
  const herb=compile(mat),tree=compile(other)
  assert.equal(herb.uniforms.townCover.value,true)
  assert.equal(herb.uniforms.gustTime,tree.uniforms.gustTime)
  assert.equal(herb.vertexShader.match(/uniform float gustTime/g).length,1)
  assert.equal(herb.vertexShader.match(/#include <begin_vertex>/g).length,1)
  assert.match(herb.vertexShader,/away = site-gustStep/)
  assert.doesNotMatch(tree.vertexShader,/away = site-gustStep/)
})

test('걷는 속도와 방향에 맞춰 풀이 쓸리고 정지·셔틀·시점 전환 때 잦아든다',t=>{
  const {art,compile,tick,reduced}=setup(t)
  const mat=new MeshLambertMaterial()
  breeze(art,[{mat,motion:'herb'}])
  const {gustStrength,gustTime,gustStep:{value:p}}=compile(mat).uniforms
  tick(1,10,7)
  assert.equal(p.z,0)
  tick(1.1,10.25,6.75)
  assert.ok(p.z>0&&p.w<0&&Math.hypot(p.z,p.w)<1)
  const initial=p.z
  tick(1.21,10.25,6.75)
  assert.ok(p.z>0&&p.z<initial)
  tick(1.27,389,-1114)
  assert.deepEqual(p.toArray(),[389,-1114,0,0])
  art.inspection={}
  tick(1.33,389.3,-1114)
  assert.equal(p.z,0)
  assert.equal(gustStrength.value,1)
  art.range=2.9
  tick(1.39,389.5,-1114)
  assert.ok(gustStrength.value>0&&gustStrength.value<1)
  art.range=4
  tick(1.45,389.7,-1114)
  assert.equal(gustStrength.value,0)
  art.range=1;art.inspection=undefined;reduced.matches=true
  tick(1.51,389.9,-1114)
  assert.equal(gustTime.value,0)
  assert.equal(gustStrength.value,0)
  reduced.matches=false
  tick(1.57,390.2,-1114)
  assert.equal(gustStrength.value,1)
  assert.equal(p.z,0)
})

test('화단과 소나무에는 이미 배치된 정점을 쓰고 화단의 돌과 수련은 제외한다',t=>{
  const {art,compile}=setup(t)
  const bed=new MeshLambertMaterial(),pine=new MeshLambertMaterial()
  breeze(art,[{mat:bed,motion:'bed'}])
  breeze(art,[{mat:pine}],true)
  const flower=compile(bed).vertexShader,needles=compile(pine).vertexShader
  assert.match(flower,/groveUv.y < .75/)
  assert.match(flower,/groveUv.x > 1.5/)
  assert.doesNotMatch(flower+needles,/instanceMatrix/)
  assert.notEqual(bed.customProgramCacheKey(),pine.customProgramCacheKey())
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {world} from '../server/world.mjs'

test('밑동 옆 친구에게는 닿고 건물 벽 너머로는 닿지 않는다',()=>{
 let trunk=0,wall=0
 for(let i=0;i<9000;i++){
  const angle=i*2.4,a={x:12+i%44,z:61.5+(i*7%180)/10},b={x:a.x+Math.sin(angle)*1.3,z:a.z+Math.cos(angle)*1.3}
  if(!world.walkable(a.x,a.z,.22)||!world.walkable(b.x,b.z,.22)||world.clear(a,b))continue
  trunk++
  assert.equal(world.near(a,b),true,JSON.stringify([a,b]))
 }
 for(let z=-120;z<120;z+=.5)for(let x=-120;x<120;x+=2){
  const a={x,z},b={x:x+1.5,z}
  if(!world.walkable(x,z,.22)||!world.walkable(b.x,z,.22)||world.clear(a,b))continue
  if(!world.near(a,b))wall++
 }
 assert.ok(trunk>10)
 assert.ok(wall>10)
})

import test from 'node:test'
import assert from 'node:assert/strict'
import {initialQuality,nextQuality} from '../src/quality.ts'

const chromebook=()=>initialQuality('Mozilla/5.0 (X11; CrOS x86_64)',8)
const low=[32.9,32,31],high=[45,46,45]

test('크롬북과 4코어 이하 기기는 .68, 일반 PC는 1에서 시작한다',()=>{
 assert.equal(chromebook().value,.68)
 assert.equal(initialQuality('Windows',4).value,.68)
 assert.equal(initialQuality('Windows',8).value,1)
})

test('최근 세 표본이 모두 기준을 충족하고 4.1초가 지나야 조절한다',()=>{
 const q=initialQuality('Windows',8)
 for(const recent of [[32,32],[32,33,32]]){
  assert.equal(nextQuality(q,5000,recent).value,1)
 }
 const down=nextQuality(q,5000,low)
 assert.equal(down.value,.84)
 assert.equal(nextQuality(down,9100,low).value,.84)
 assert.equal(nextQuality(down,9101,low).value,.68)
 assert.equal(nextQuality(down,10000,[45,45]).value,.84)
 assert.equal(nextQuality(down,10000,[45,44.9,45]).value,.84)
 assert.equal(nextQuality(down,10000,high).value,.94)
})

test('하한 .66과 상한 1에서 멈춘다',()=>{
 let q=chromebook()
 for(const t of [5000,10000])q=nextQuality(q,t,low)
 assert.equal(q.value,.66)
 for(const t of [15000,20000,25000,30000,35000])q=nextQuality(q,t,high)
 assert.equal(q.value,1)
})

test('10초 안에 실패하면 직전 값으로 복귀하고 대기는 최대 240초까지 늘어난다',()=>{
 let q=chromebook(),t=5000
 for(const wait of [30,60,120,240,240]){
  q=nextQuality(q,t,high)
  assert.equal(q.value,.78)
  t+=9999
  q=nextQuality(q,t,low)
  assert.equal(q.value,.68)
  t+=wait*1000
  assert.equal(nextQuality(q,t-1,high).value,.68)
 }
})

test('10초를 버티면 일반 하향을 적용하고 다음 실패의 대기는 30초로 돌아간다',()=>{
 let q=nextQuality(chromebook(),5000,high)
 q=nextQuality(q,10000,low)
 q=nextQuality(q,40000,high)
 assert.equal(nextQuality(q,50000,low).value,.66)
 q=nextQuality(q,50000,high)
 assert.equal(q.value,.88)
 q=nextQuality(q,55000,low)
 assert.equal(q.value,.78)
 assert.equal(nextQuality(q,84999,high).value,.78)
 assert.equal(nextQuality(q,85000,high).value,.88)
})

function simulate(seconds,fps){
 let q=chromebook()
 const recent=[],changes=[]
 for(let s=1;s<=seconds;s++){
  recent.push(fps(q.value,s))
  if(recent.length>3)recent.shift()
  const next=nextQuality(q,s*1000,recent)
  if(next.value!==q.value)changes.push([s,next.value])
  q=next
 }
 return changes
}

test('크롬북 모형에서 24명 → 5명 → 24명으로 이동하면 한산할 때 다시 높인다',()=>{
 // 24명일 때 .68에서 39fps, .84에서 32.6fps가 되는 선형 모형
 const changes=simulate(90,(value,s)=>{
  const people=s<=30||s>60?24:5
  return 39-40*(value-.68)+.32*(24-people)
 })
 // 다시 24명이 되어도 .78에서 35fps가 나와 해상도를 유지한다.
 assert.deepEqual(changes,[[33,.78]])
})

test('경계에서 5분 동안 네 번만 높이고 복귀한다',()=>{
 const changes=simulate(300,value=>value===.68?45:32.9)
 assert.deepEqual(changes,[[5,.78],[10,.68],[40,.78],[45,.68],[105,.78],[110,.68],[230,.78],[235,.68]])
})

import {test} from 'node:test'
import assert from 'node:assert/strict'
import {lakeSpots} from '../src/town/lakePlan.ts'
import {lakeArtwork} from '../src/lakeArtwork.ts'

const original=svg=>svg.replaceAll(/gs-lake-\d+-/g,'sheet-')
test('호수공원 여섯 장의 엽서가 계절과 빛에 반응하며 서로의 색판을 참조하지 않는다',()=>{
  const ids=new Set(),prints=new Set()
  assert.equal(lakeSpots.length,6)
  for(const {id} of lakeSpots){
    for(const season of ['spring','summer','autumn','winter']){
      for(const light of ['day','sunset','night','rain','snow']){
        const svg=lakeArtwork(id,season,light)
        assert.match(svg,/^<svg .*width="100%" viewBox="0 0 480 240"/)
        assert.ok(svg.endsWith('</svg>'))
        assert.doesNotMatch(svg,/<(?:script|text|foreignObject|image|a)\b|NaN|Infinity|undefined|href="(?!#)/)
        const local=new Set()
        for(const [,key] of svg.matchAll(/id="([^"]+)"/g)){
          assert.ok(!ids.has(key))
          local.add(key)
          ids.add(key)
        }
        assert.ok(local.size>0)
        for(const [,ref] of svg.matchAll(/(?:href="|url\()#([\w-]+)/g))assert.ok(local.has(ref),ref)
        prints.add(original(svg))
      }
    }
  }
  assert.equal(prints.size,120)
})

test('같은 엽서를 연속으로 열면 그림은 같고 SVG 식별자만 달라진다',()=>{
  const copy=()=>lakeArtwork('LakeFair','summer','night')
  const a=copy(),b=copy()
  assert.notEqual(a,b)
  assert.equal(original(a),original(b))
  assert.equal(lakeArtwork('<script>','spring','day'),'')
})

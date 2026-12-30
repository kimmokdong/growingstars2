import test from 'node:test'
import assert from 'node:assert/strict'
import {readdir,stat} from 'node:fs/promises'
import {adjust,audible,levelsFrom,sceneMusic,songs,clipNames,variants,clipFile,songFile} from '../src/sound.ts'

test('음악과 효과음은 음량과 끄기 상태를 따로 보존하며 0에서 다시 켤 수 있다',()=>{
 const v=levelsFrom(null)
 adjust(v,'effects',28)
 adjust(v,'music',85)
 adjust(v,'effects')
 assert.deepEqual(v,{music:85,effects:28,musicMuted:false,effectsMuted:true})
 const saved=levelsFrom(JSON.stringify(v))
 assert.equal(audible(saved,'effects'),false)
 adjust(saved,'effects')
 assert.equal(saved.effects,28)
 adjust(saved,'music',0)
 assert.equal(audible(saved,'music'),false)
 assert.equal(audible(saved,'effects'),true)
 adjust(saved,'music')
 assert.equal(audible(saved,'music'),true)
 adjust(saved,'effects')
 adjust(saved,'effects',32)
 assert.equal(audible(saved,'effects'),true)
 assert.equal(saved.effects,32)
})
test('설정이 손상되어도 안전한 범위로 복구한다',()=>{
 for(const value of ['{','null','[]','false'])assert.deepEqual(levelsFrom(value),levelsFrom(null))
 assert.deepEqual(levelsFrom('{"music":105,"effects":-1,"effectsMuted":"false"}'),{music:100,effects:0,musicMuted:false,effectsMuted:false})
})
test('장면별 음악을 네 곡으로 제한하고 수업·소집·박자 활동에는 멈춘다',()=>{
 const state={free:true,outside:false,playingTag:false,fighting:false,rhythm:false,observing:false,panel:''}
 const song=fields=>sceneMusic({...state,...fields})
 for(const panel of ['','bag','menu','typing','profile','notebook','map','decorate']){
  assert.equal(song({panel}),'class')
  assert.equal(song({panel,outside:true}),'walk')
 }
 for(const activity of ['life','fish'])assert.equal(song({activity,outside:true}),'nature')
 for(const panel of ['flora','school-plot','specimen','bug'])assert.equal(song({panel}),'nature')
 assert.equal(song({observing:true}),'nature')
 for(const trigger of [{playingTag:true},{fighting:true},{activity:'battle'},{activity:'quest'}]){
  assert.equal(song(trigger),'play')
  assert.equal(song({...trigger,free:false}),null)
 }
 assert.equal(song({rhythm:true,activity:'quest'}),null)
 assert.equal(song({free:false,panel:'flora'}),null)
})
test('게임 배포 폴더에 효과음 32종과 변형 9개, 배경음악 4곡을 모두 포함한다',async()=>{
 const files=clipNames.flatMap(k=>Array.from({length:variants[k]??1},(_,i)=>clipFile(k,i)))
 assert.equal(clipNames.length,32)
 assert.equal(new Set(files).size,41)
 const bg=Object.keys(songs).map(songFile)
 assert.equal(bg.length,4)
 for(const [dir,all] of [['sfx',files],['bgm',bg]]){
  const base=new URL('../public/sound/'+dir+'/',import.meta.url)
  const paths=(await readdir(base)).filter(x=>x.endsWith('.mp3')).map(x=>'/sound/'+dir+'/'+x)
  assert.deepEqual(paths.sort(),all.sort())
  for(const path of all)assert.ok((await stat(new URL('../public'+path,import.meta.url))).size>3000,path)
 }
})

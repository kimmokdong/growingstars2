import type * as T from 'three'
import {blueScene,dress,pondScene,reefScene} from './aquaticReef.ts'

// 원래 여섯 구역의 물속 풍경. 산호와 풀은 스캔 자료가 도착한 뒤 놓이고, 흔들림은 재질이 맡는다.
export function reefGarden(scene:T.Scene,zone:string,key:number){
 if(zone==='reef')dress(scene,'reef',reefScene(false),key)
 else if(zone==='offshore')dress(scene,'blue',blueScene,key)
 else if(zone==='amazon')dress(scene,'jungle',pondScene(true),key)
 else dress(scene,'lake',pondScene(false),key)
}

import type {Scene} from 'three'
import type {FishId} from '../../river/species.ts'
import {deepStart} from './subjects.ts'
import {swimmers} from './oceanMotion.ts'

// 학급 낚시 기록의 네 종류와 안쪽 물길의 무리가 같은 도감 모델을 사용한다.
export function fishLife(scene:Scene,ids:FishId[],seed=197){
 return swimmers(scene,ids,seed,ids.length,deepStart)
}

import * as THREE from 'three'
import {closeCrown} from './groveForms.ts'

/** 원본 수관 분포를 따라 만든 수피와 잎 다발이 한 메시라 계절 변경과 인스턴싱을 공유한다. */
export function roundTrees(geo:THREE.BufferGeometry,fill=false,fruiting=false) {
  if(geo.index||!closeCrown(geo,fill,fruiting))return
  geo.computeBoundingBox()
  geo.computeBoundingSphere()
}


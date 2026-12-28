import type { Group, Object3D } from 'three'

export type Style = 'A' | 'B' | 'C'
export type Point = { x: number; z: number }
export type Obstacle = Point & ({ r: number } | { w: number; d: number })
export const RIVER = -5.12
export const HALF_RIVER = 1.25
export const WATER = -.115
export const CROSS_X = -.92
export const CROSS_Z = .33
export const PATH_WIDTH = 1.42
export const BRIDGE_HALF = 1.64
export const GATE_Z = -5.18
export const SCHOOL_Z = -7.06
export const BENCH = { x: 5.64, z: -2.37, w: .52, d: 1.95 }
export const BUSH = { x: 4.04, z: -1.44, r: .45 }
export const FLOWERS = { x: -1.76, z: 3.74 }
export const FISHER = { x: -6.67, z: 2.29 }
export const DISCOVERY = { x: -10.92, z: .33 }
export const LIMITS = { left: -11.85, right: 8.55, top: -6.82, bottom: 7.65 }
export const bridgeY = (x: number) => .012 + .38 * Math.max(0, 1 - ((x - RIVER) / BRIDGE_HALF) ** 2)
export const groundY = (x: number, z: number) => Math.abs(z - CROSS_Z) < .8 && Math.abs(x - RIVER) <= BRIDGE_HALF ? bridgeY(x) : .012
export interface Scenery {
  root: Group
  obstacles: Obstacle[]
  occluders: Object3D[]
  update: (time: number, harvested: boolean, discovered: boolean, flowerPicked?: boolean) => void
}

// 첫 장면이나 방금 선택한 화풍에 한해서만 남은 단계를 그 자리에서 끝낸다.
export function finishBuild<T>(parts: Generator<void,T>) {
  let item=parts.next()
  while(!item.done)item=parts.next()
  return item.value
}

export type Action = 'idle' | 'walk' | 'run' | 'attack' | 'dodge' | 'whirl' | 'star' | 'fish' | 'gather' | 'hurt' | 'cast' | 'catch'
export type Role = 'hero' | 'pink' | 'blue' | 'mint' | 'violet' | 'extra'
export interface Pose {
  action: Action
  time: number // 전체 게임 시간 (초)
  phase: number // 동작 진행도 0~1, 이동 시 한 걸음주기
  move: number // 실제 이동 강도 0~1
  combo: number // 0~2
}
export interface Student {
  root: Group // +Z 정면, 바닥이 y=0. 위치와 방향은 외부 제어
  rodTip: Object3D // 낚싯대 끝
  pencilTip: Object3D
  pose: (p: Pose) => void
}

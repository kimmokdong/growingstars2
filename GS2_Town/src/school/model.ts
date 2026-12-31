import { Group, Vector3, type Object3D } from 'three'
import { release } from './craft.ts'
import { distantDesks, setupDesks } from './desks.ts'
import { exhibition } from './showcase.ts'
import { AQUARIUM, activitySpots, collision, seatsFor, stageHeight, type SchoolData, type SchoolSpot, type SchoolZone, type Visitor } from './layout.ts'
import { interior } from './rooms.ts'
import { blackboard } from './surfaces.ts'
import { aquarium } from '../gallery/aquarium.ts'
import { collect } from '../gallery/layout.ts'
import { createTank } from '../field/terrarium/model.ts'
import { TERRARIUM } from '../field/shared/terrarium.ts'
import { sameDeskStyle, type DeskStyle } from '../field/shared/deskStyle.ts'
import { windowGarden } from './deskLooks.ts'

export function prepareInterior(zone: SchoolZone, redraw?: () => void) {
  const root = new Group()
  root.name = {class:'우리 반 교실',hall:'학교 복도',lab:'컴퓨터실',gym:'실내체육관'}[zone]
  const focus = new Vector3(0, -100, 0)
  const plan = interior(root, zone, focus, redraw)
  let part: ReturnType<typeof plan.next> | undefined
  const advance = () => {
    if (!part?.done) part = plan.next()
    return part
  }
  return { root, focus, advance }
}

export function createSchool(zone: SchoolZone, initial: SchoolData, redraw?: () => void,
    parts = prepareInterior(zone, redraw)) {
  const { root, focus } = parts
  let part = parts.advance()
  while (!part.done) part = parts.advance()
  const ready = part.value
  const occupied = Array<boolean>(initial.seats.length).fill(false)
  const desks = zone === 'class' ? setupDesks(root, occupied, focus, redraw) : undefined
  const water = zone === 'class' ? aquarium() : undefined
  if (water) {
    water.root.name = '학급 수족관'
    water.root.position.set(AQUARIUM.x, 0, AQUARIUM.z)
    water.root.rotation.y = Math.PI / 2
    water.root.scale.set(.52, .56, .44)
    root.add(water.root)
  }
  const terrarium = zone === 'class' ? createTank() : undefined
  if (terrarium) {
    terrarium.root.position.set(TERRARIUM.x, .7, TERRARIUM.z)
    terrarium.root.rotation.y = Math.PI / 2
    root.add(terrarium.root)
  }
  const spots: SchoolSpot[] = []
  let plan = seatsFor(initial.layout, initial.seats.length)
  let pass = collision(zone, plan, occupied)
  let last: SchoolData | undefined
  let board: Object3D | undefined
  let shelf: Object3D | undefined
  let garden: Object3D | undefined
  let throughDoor: Object3D | undefined
  let disposed = false

  function update(data: SchoolData) {
    if (disposed) return false
    const season = data.season ?? 'spring'
    const landscape = season !== (last?.season ?? 'spring')
    if (landscape) root.userData.setSeason?.(season)
    if (!desks) {
      if (!spots.length) spots.push(...activitySpots(zone, plan, data))
      if (zone !== 'hall') return false
      if (throughDoor && last?.layout === data.layout) {
        last.season = season
        return landscape
      }
      if (throughDoor) release(throughDoor)
      throughDoor = distantDesks(root, data.layout, data.seats.length)
      last = { ...data }
      return true
    }
    const moved = !last || last.layout !== data.layout
    const changed = moved || !last || last.me !== data.me || last.seats.length !== data.seats.length ||
      data.seats.some((s, i) => {
        const before = last!.seats[i]
        return before.id !== s.id || before.name !== s.name || before.display !== s.display ||
          before.online !== s.online || before.photo !== s.photo || before.detail !== s.detail
      })
    const seatsOnly = !changed && data.seats.some((s, i) => last!.seats[i].seated !== s.seated)
    const restyled = moved || !last || last.me !== data.me || last.seats.length !== data.seats.length ||
      data.seats.some((s, i) => s.id !== last!.seats[i].id || !sameDeskStyle(s.decor, last!.seats[i].decor))
    const grown = (data.gardenStage ?? 0) !== (last?.gardenStage ?? 0)
    const posted = !last || data.board !== last.board
    const shared = !last || last.shares.length !== data.shares.length ||
      data.shares.some(({ item, photo, owner, fish, arena, variant }, i) => item !== last!.shares[i].item || variant !== last!.shares[i].variant ||
        fish !== last!.shares[i].fish || arena !== last!.shares[i].arena ||
        photo !== last!.shares[i].photo || owner !== last!.shares[i].owner)
    if (!changed && !seatsOnly && !posted && !shared && !landscape && !restyled && !grown) return false
    if (moved) {
      plan = seatsFor(data.layout, data.seats.length)
      pass = collision(zone, plan, occupied)
    }
    if (changed || seatsOnly) desks.update(plan, data, seatsOnly)
    if (restyled) desks.styles(plan, data)
    if (grown) {
      if (garden) release(garden)
      garden = data.gardenStage ? windowGarden(root, data.gardenStage) : undefined
    }
    if (changed) spots.splice(0, spots.length, ...activitySpots(zone, plan, data))
    if (posted) {
      if (board) release(board)
      board = blackboard(root, data.board)
    }
    if (shared) {
      if (water && typeof document !== 'undefined') {
        const group = collect(data.shares.filter(d => d.item === 'fish').map(d => ({item:'fish', ts:0, fish:d.fish})))
        // 공유 전에도 관찰용 생물이 헤엄친다. 학생의 도감과 전시 기록은 건드리지 않는다.
        if (!group.fish.length) group.fish.push('koi', 'sunny', 'silver', 'loach')
        water.update(group)
      }
      if (shelf) release(shelf)
      shelf = exhibition(root, data, redraw)
    }
    // 사진 문자열을 다시 직렬화하지 않고, 같은 객체에 변경하는 입력도 비교한다.
    last = { ...data, seats: data.seats.map(s => ({ ...s, decor: s.decor && { ...s.decor } })), shares: data.shares.map(s => ({ ...s })) }
    return true
  }
  update(initial)
  return {
    root,
    terrarium,
    ready,
    update,
    previewDesk(style?: DeskStyle) {
      if (!disposed) desks?.preview(style)
    },
    spots,
    walkable: (x: number, z: number, r?: number) => pass(x, z, r),
    tick(t: number, hero: Visitor) {
      if (disposed) return
      if (hero.seated) focus.set(0, -100, 0)
      else focus.set(hero.x, zone === 'gym' ? .78 + stageHeight(hero.x,hero.z) : .31, hero.z)
      water?.tick?.(t, true)
      desks?.tick(t, hero)
    },
    dispose() {
      if (disposed) return
      disposed = true
      water?.dispose?.()
      release(root)
      spots.length = 0
    },
  }
}

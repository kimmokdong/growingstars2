import { Group, Vector3, type Object3D } from 'three'
import { release } from './craft.ts'
import { setupDesks } from './desks.ts'
import { exhibition } from './showcase.ts'
import { activitySpots, collision, seatsFor, type SchoolData, type SchoolSpot, type SchoolZone, type Visitor } from './layout.ts'
import { distantDesks, interior } from './rooms.ts'
import { blackboard } from './surfaces.ts'
import { createTank } from '../field/terrarium/model.ts'
import { TERRARIUM } from '../field/shared/terrarium.ts'

export function prepareInterior(zone: SchoolZone, redraw?: () => void) {
  const root = new Group()
  root.name = zone === 'class' ? '우리 반 교실' : '학교 복도'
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
  const occupied = Array<boolean>(24).fill(false)
  const desks = zone === 'class' ? setupDesks(root, occupied, focus, redraw) : undefined
  const terrarium = zone === 'class' ? createTank() : undefined
  if (terrarium) {
    terrarium.root.position.set(TERRARIUM.x, .7, TERRARIUM.z)
    terrarium.root.rotation.y = Math.PI / 2
    root.add(terrarium.root)
  }
  const spots: SchoolSpot[] = []
  let plan = seatsFor(initial.layout)
  let pass = collision(zone, plan, occupied)
  let last: SchoolData | undefined
  let board: Object3D | undefined
  let shelf: Object3D | undefined
  let throughDoor: Object3D | undefined
  let disposed = false

  function update(data: SchoolData) {
    if (disposed) return false
    const season = data.season ?? 'spring'
    const landscape = season !== (last?.season ?? 'spring')
    if (landscape) root.userData.setSeason?.(season)
    if (!desks) {
      if (!spots.length) spots.push(...activitySpots(zone, plan, data))
      if (throughDoor && last?.layout === data.layout) {
        last.season = season
        return landscape
      }
      if (throughDoor) release(throughDoor)
      throughDoor = distantDesks(root, data.layout)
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
    const posted = !last || data.board !== last.board
    const shared = !last || last.shares.length !== data.shares.length ||
      data.shares.some(({ item, photo, owner, fish, kind, arena, variant }, i) => item !== last!.shares[i].item || variant !== last!.shares[i].variant ||
        fish !== last!.shares[i].fish || kind !== last!.shares[i].kind || arena !== last!.shares[i].arena ||
        photo !== last!.shares[i].photo || owner !== last!.shares[i].owner)
    if (!changed && !seatsOnly && !posted && !shared && !landscape) return false
    if (moved) {
      plan = seatsFor(data.layout)
      pass = collision(zone, plan, occupied)
    }
    if (changed || seatsOnly) desks.update(plan, data, seatsOnly)
    if (changed) spots.splice(0, spots.length, ...activitySpots(zone, plan, data))
    if (posted) {
      if (board) release(board)
      board = blackboard(root, data.board)
    }
    if (shared) {
      if (shelf) release(shelf)
      shelf = exhibition(root, data, redraw)
    }
    // 사진 문자열을 다시 직렬화하지 않고, 같은 객체에 변경하는 입력도 비교한다.
    last = { ...data, seats: data.seats.map(s => ({ ...s })), shares: data.shares.map(s => ({ ...s })) }
    return true
  }
  update(initial)
  return {
    root,
    terrarium,
    ready,
    update,
    spots,
    walkable: (x: number, z: number, r?: number) => pass(x, z, r),
    tick(t: number, hero: Visitor) {
      if (disposed) return
      if (hero.seated) focus.set(0, -100, 0)
      else focus.set(hero.x, .31, hero.z)
      desks?.tick(t, hero)
    },
    dispose() {
      if (disposed) return
      disposed = true
      release(root)
      spots.length = 0
    },
  }
}

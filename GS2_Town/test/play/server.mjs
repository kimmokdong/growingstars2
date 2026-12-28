// 검증 전용: 제품 코드는 그대로 두고, 학생을 원하는 자리로 옮기는 교사 명령만 덧붙인다.
import { pathToFileURL } from 'node:url'
const at = f => pathToFileURL(process.cwd() + '/server/' + f).href
const { Classroom } = await import(at('session.mjs'))
const teacher = Classroom.prototype.teacher
Classroom.prototype.teacher = function (type, d) {
  if (type === 'qa-move') { this.field.move(this.pupil(d.who), d.zone ?? 'town', { x: d.x, z: d.z, yaw: d.yaw ?? 0 }); return true }
  if (type === 'qa-eval') { this.qa = new Function('room', 'field', 'd', d.code)(this, this.field, d); return true }
  return teacher.call(this, type, d)
}
await import(at('main.mjs'))

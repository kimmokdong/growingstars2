import { type Material, type Mesh, type Object3D, type Vector3 } from 'three'

// 가구 전체가 갑자기 사라지지 않도록, 카메라에서 학생의 발과 몸통에 겹친 부분만 걷어 낸다.
// 위치를 월드에서 관찰 좌표로 변환하므로 인스턴스, 회전한 책상 장식, 부착 이름표가 모두 같은 기준을 쓴다.
export function keepInView(root: Object3D, point: Vector3) {
  const onBeforeCompile: Material['onBeforeCompile'] = program => {
    program.uniforms.uSeatFocus = { value: point }
    program.vertexShader = 'uniform vec3 uSeatFocus; varying vec3 vSeatDelta;\n' +
      program.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>
      vSeatDelta = mvPosition.xyz - (viewMatrix * vec4(uSeatFocus, 1.)).xyz;
      if (projectionMatrix[1][1] > .68 || uSeatFocus.y < -10.) vSeatDelta.z = -10.;`)
    program.fragmentShader = 'varying vec3 vSeatDelta;\n' + program.fragmentShader.replace('#include <opaque_fragment>',
      `#include <opaque_fragment>
      if (vSeatDelta.z > .20) {
        vec2 d = vSeatDelta.xy * vec2(2.18, 1.78);
        float radius = dot(d, d);
        if (radius < 1.) {
          float edge = smoothstep(.22, 1., radius);
          gl_FragColor.a *= .13 + .87 * edge;
        }
      }`)
  }
  root.traverse(node => {
    const mesh = node as Mesh
    if (!mesh.isMesh) return
    const list = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
    for (const material of list) {
      material.transparent = true
      material.onBeforeCompile = onBeforeCompile
    }
  })
}

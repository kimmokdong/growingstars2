import * as THREE from 'three'
import type { Preparation } from './preparation'

/**
 * 현관에서 실제로 보이는 표면만 준비한다. 실내와 별개의 빛·카메라를 사용하고,
 * 캔버스에 그리지 않으므로 실내 그림자, 뷰포트, 렌더 타깃, 화면과 통계가 바뀌지 않는다.
 */
export async function warmEntrance(renderer:THREE.WebGLRenderer,root:THREE.Group,prep:Preparation){
  const shaders=new Map<string,THREE.Mesh>()
  const maps=new Set<THREE.Texture>()
  root.traverseVisible(obj=>{
    if(!(obj instanceof THREE.Mesh))return
    // 나무·풀과 건축 표면의 같은 재질은 인스턴싱 여부에 따라 프로그램이 다르다.
    const kind=obj instanceof THREE.InstancedMesh?'instance':'static'
    for(const mat of Array.isArray(obj.material)?obj.material:[obj.material]){
      shaders.set(kind+mat.uuid,obj)
      if(mat.map)maps.add(mat.map)
      if(mat instanceof THREE.ShaderMaterial){
        for(const uniform of Object.values(mat.uniforms)){
          if(uniform.value instanceof THREE.Texture)maps.add(uniform.value)
        }
      }
    }
  })
  const scene=new THREE.Scene()
  const camera=new THREE.OrthographicCamera(-7,7,4,-4,.1,166)
  const sun=new THREE.DirectionalLight(0xfff0cf,1.82)
  sun.position.set(-4.75,14,6.9)
  // 그림자를 드리우는 광원이 없으므로 실내 shadowMap.enabled는 그대로 두어도 된다.
  scene.add(new THREE.HemisphereLight(0xe8f4ff,0xc6cec9,1.92),sun)
  const pending:Promise<unknown>[]=[]
  let failed=false
  function* compile(){
    let n=0
    for(const obj of new Set(shaders.values())){
      if(renderer.getContext().isContextLost())return
      pending.push(renderer.compileAsync(obj,camera,scene).catch(()=>{failed=true}))
      yield ++n/shaders.size
    }
  }
  function* upload(){
    let n=0
    for(const texture of maps){
      if(renderer.getContext().isContextLost())return
      renderer.initTexture(texture)
      yield ++n/maps.size
    }
  }
  try{
    await prep.run(.957,'현관 햇빛',compile())
    await prep.run(.989,'운동장 표면',upload())
    await Promise.all(pending)
  }catch{failed=true}
  if(failed)console.warn('일부 실외 재질은 운동장에 들어갈 때 다시 준비합니다.')
  await prep.ready(.994,'운동장 입구')
  return {maps:maps.size,materials:shaders.size,failed}
}

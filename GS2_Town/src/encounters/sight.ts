import { Mesh, Vector3, type Material, type Group, type Camera, type Object3D } from 'three'

// 학생 한 명의 좌표만 프레임당 한 번씩 변환하며 모든 방해꾼이 공유한다.
export class StudentView {
  foot=new Vector3()
  hand=new Vector3()
  tip=new Vector3()
  update(h:{x:number;y:number;z:number}, camera:Camera, tip:Object3D) {
    const view=camera.matrixWorldInverse
    this.foot.copy(h).applyMatrix4(view)
    tip.getWorldPosition(this.tip).applyMatrix4(view).sub(this.foot)
    this.hand.setFromMatrixPosition((tip.parent??tip).matrixWorld).applyMatrix4(view).sub(this.foot)
  }
}

// 학생을 지나는 카메라 광선 앞쪽에서만 방해꾼의 표면을 부드럽게 비운다.
// 기존 전투 모델과 관절·광택·피격 셰이더를 재사용한다. 추가 메시나 화면 버퍼가 없다.
export function seePupil(root:Group,subject:StudentView) {
  root.traverse(node=>{
    if(!(node instanceof Mesh))return
    node.renderOrder=6
    const layers:Material[]=Array.isArray(node.material)?node.material:[node.material]
    for(const mat of layers) {
      const original=mat.onBeforeCompile, program=mat.customProgramCacheKey()
      mat.transparent=true
      mat.forceSinglePass=true
      mat.customProgramCacheKey=()=>program+'-encounter-sight'
      mat.onBeforeCompile=function(shader,renderer) {
        original.call(this,shader,renderer)
        shader.uniforms.gs2Foot={value:subject.foot}
        shader.uniforms.gs2Hand={value:subject.hand}
        shader.uniforms.gs2Tip={value:subject.tip}
        shader.vertexShader='uniform vec3 gs2Foot; varying vec3 gs2Offset;\n'+shader.vertexShader.replace(
          '#include <project_vertex>',
          '#include <project_vertex>\n gs2Offset = mvPosition.xyz - gs2Foot;')
        shader.fragmentShader='varying vec3 gs2Offset; uniform vec3 gs2Hand, gs2Tip;\n'+
          shader.fragmentShader.replace('#include <opaque_fragment>',COVER)
      }
    }
  })
}

// 카메라 고도 48°에서 몸의 깊이는 화면 높이의 tan(48°)만큼 변한다.
// 바닥 쪽은 반지름 39 cm의 발밑 고리가 드러나도록 타원으로 넓힌다.
const COVER=`
  #include <opaque_fragment>
  vec3 rel=gs2Offset;
  float lineHeight=clamp(rel.y,.0,.828);
  float inFront=smoothstep(-.108,.156,rel.z-lineHeight*1.11);
  float width=.422-.081*smoothstep(.0,.47,lineHeight)-.052*smoothstep(.51,.81,lineHeight);
  vec2 edgePt=vec2(rel.x,(rel.y-lineHeight)*(rel.y<.0?1.35:1.09));
  float inside=1.-smoothstep(width,width+.218,length(edgePt));
  vec3 blade=gs2Tip-gs2Hand;
  float u=clamp(dot(rel.xy-gs2Hand.xy,blade.xy)/max(dot(blade.xy,blade.xy),.0001),0.,1.);
  vec3 delta=rel-gs2Hand-u*blade;
  float tool=(1.-smoothstep(.13,.294,length(delta.xy)+u*.055))*smoothstep(-.108,.12,delta.z);
  gl_FragColor.a *= 1.-.986*max(inside*inFront,tool);
`

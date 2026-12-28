import type {Material} from 'three'
import type {TownArt} from './art'

// 잎·줄기 재질과 가림 셰이더를 그대로 연결한다. 그림자와 지면은 그대로, 줄기 아래쪽은 고정한다.
export function breeze(art:TownArt,plants:Iterable<{mat:Material}>,pine=false){
 const uniforms={value:0}
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const seen=new Set<Material>()
 for(const {mat} of plants){
   if(seen.has(mat))continue
   seen.add(mat)
   const before=mat.onBeforeCompile,key=mat.customProgramCacheKey()
   mat.customProgramCacheKey=()=>key+(pine?'-pine-gust-1':'-pilot-gust-1')
   mat.onBeforeCompile=(shader,r)=>{
     before.call(mat,shader,r)
     shader.uniforms.gustTime=uniforms
     shader.vertexShader='uniform float gustTime;\n'+shader.vertexShader.replace('#include <begin_vertex>',pine?`
       #include <begin_vertex>
       if (gustTime > 0.) {
         float phase = dot(position.xz, vec2(.24,.095));
         float pulse = sin(1.52*gustTime-phase) + .29*sin(2.61*gustTime-.4*phase);
         transformed.xz += vec2(.032,.013)*pulse*smoothstep(.73,3.4,position.y);
         transformed.y += .009*sin(gustTime*3.6 + phase + position.x*2.);
       }
     `:`
       #include <begin_vertex>
       #ifdef USE_INSTANCING
         vec2 anchor = instanceMatrix[3].xz;
         if (gustTime>0. && anchor.x > -67. && anchor.x < 171. && anchor.y > -129. && anchor.y < 61.) {
           float bend = smoothstep(.055,1.37,position.y);
           float phase = dot(anchor, vec2(.24,.095));
           float pulse = sin(1.52*gustTime-phase) + .29*sin(2.61*gustTime-.4*phase);
           float leaf = .006*sin(3.76*gustTime+phase+position.x*4.+position.y*2.);
           transformed.xz += vec2(.022,.009)*pulse*bend + vec2(leaf,.3*leaf)*smoothstep(.012,.57,position.y);
         }
       #endif
     `)
   }
 }
 art.animators.push(t=>{uniforms.value=reduced.matches?0:t%12000})
}

import type {Link} from '../sync.ts'
import type {Student} from '../data.ts'

export async function request(link:Link<Student>,type:string,data:Record<string,unknown>){
 const id=crypto.randomUUID(),epoch=link.state.epoch
 for(let i=0;i<3&&link.state.epoch===epoch;i++){
  let timer:ReturnType<typeof setTimeout>|undefined
  try{
   const timeout=new Promise<undefined>(resolve=>{timer=setTimeout(resolve,2500)})
   const result=await Promise.race([link.act(type,data,id),timeout])
   if(link.state.epoch===epoch&&result&&typeof result.ok==='boolean')return result
  }catch{
   // 응답만 사라졌을 때도 같은 동작으로 처리되도록 번호를 유지한다.
  }finally{
   clearTimeout(timer)
  }
 }
 return {ok:false,reason:'학급 연결을 확인하고 다시 눌러 주세요.'}
}

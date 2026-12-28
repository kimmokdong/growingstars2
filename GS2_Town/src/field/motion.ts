import type {Action,Pose,Tool} from '../avatar/options.ts'
import type {FieldAction,Position} from '../data.ts'

export const tools:Tool[]=['weapon','net','finder']
export function selectedTool(value?:string):Tool{
 return value==='net'||value==='finder'?value:'weapon'
}

const durations:Record<FieldAction['name'],number>={
 attack:.4,dodge:.36,skill:.83,pierce:.5,gather:.7,dig:1.1,pick:.45,hurt:.27,happy:.88
}

export function started(name:Action,at:number,combo:number):FieldAction|undefined{
 if(!Object.hasOwn(durations,name))return
 return {name:name as FieldAction['name'],at,...(combo?{combo}:{})}
}

export function peerPose(base:Pose,remote:Position|undefined,now:number):Pose{
 if(!remote||base.action==='sit')return base
 const {act,tool}=remote
 if(tool)base.tool=tool
 if(!act||!Object.hasOwn(durations,act.name))return base
 const duration=act.name==='attack'&&act.combo?.46:durations[act.name]
 const phase=(now-act.at)/(duration*1000)
 if(phase<0||phase>=1||!Number.isFinite(phase))return base
 return {...base,action:act.name,phase,combo:act.combo??0,expression:undefined}
}

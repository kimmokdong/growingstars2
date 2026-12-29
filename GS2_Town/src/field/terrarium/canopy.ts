import type {Zone} from './ecology.ts'
import {groveCards,meadowZones} from './meadowZones.ts'

export const canopyZones:Zone[]=[
 {id:'grove',name:'나무 그늘',cards:groveCards},
 ...meadowZones
]

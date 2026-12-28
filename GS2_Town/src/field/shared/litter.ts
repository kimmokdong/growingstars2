export const bins=[
 {id:'paper',name:'종이류',color:'#f1b048'},
 {id:'pet',name:'투명 페트병',color:'#48bbe2'},
 {id:'can',name:'캔류',color:'#ec7260'},
 {id:'wrap',name:'비닐류',color:'#a58bdd'},
 {id:'cup',name:'종이컵',color:'#57c198'}
]

export const litter=[
 {id:'paper',name:'종이',bin:'paper',hint:'구겨진 종이는 종이류 칸에 모아요.'},
 {id:'pet',name:'페트병',bin:'pet',hint:'투명한 병은 투명 페트병 칸에 모아요.'},
 {id:'can',name:'캔',bin:'can',hint:'음료 캔은 캔류 칸에 모아요.'},
 {id:'wrap',name:'과자 봉지',bin:'wrap',hint:'과자 봉지는 비닐류 칸에 모아요.'},
 {id:'cup',name:'종이컵',bin:'cup',hint:'컵은 종이컵 칸에 모아요.'}
]

export const capacity=8
export const pickRange=1.3
export const binRange=1.9
export const goalSize=20
export type Piece={id:string;kind:string}
export type Loose=Piece & {x:number;z:number}
export type Summary={total:number;goal:number;stage:number;last?:{kind:string;at:number}}
export type LitterState=Summary & {visible:Loose[];bins:import('./ground.ts').Bin[]}
export type LitterDesk=Summary & {areas:{name:string;count:number}[]}

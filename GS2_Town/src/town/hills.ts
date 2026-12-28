// 보행 지점은 길 위나 개방된 땅에, 관찰 시점은 경사와 평지가 함께 보이는 곳에 둔다.
export const hills:Record<string,{name:string;step:[number,number];view:[number,number,number,number,number]}>={
 'hill-saeam':{name:'새암공원 남쪽 시비길',step:[-532,-116],view:[-570,-53,62,21,98]},
 'hill-grove':{name:'새암공원 북쪽 숲길',step:[-556,-442],view:[-568,-410,56,21,70]},
 'hill-hanbit':{name:'한빛공원',step:[-528,-512],view:[-521,-540,40,20,40]},
 'hill-oreum':{name:'오름공원',step:[-185,-620],view:[-185,-620,56,20,30]},
 'hill-lake':{name:'호수공원 서쪽 구릉',step:[-301,-1080],view:[-403,-1143,92,22,36]},
 'hill-north':{name:'유비파크 북쪽',step:[46,-1693],view:[96,-1688,58,20,-105]},
 'hill-yubi':{name:'유비파크 서쪽',step:[155,-1525],view:[127,-1450,67,20,-34]},
 'hill-south':{name:'남쪽 구릉',step:[8,240],view:[8,240,55,20,130]},
 'hill-green':{name:'남서쪽 녹지',step:[-520,352],view:[-520,352,70,22,43]}
}

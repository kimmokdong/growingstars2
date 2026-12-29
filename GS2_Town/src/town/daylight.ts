import type {Season} from './seasons.ts'

export type Sky=ReturnType<typeof skyAt>
const curve=(x:number)=>{
 const t=Math.max(0,Math.min(1,x))
 return t*t*(3-2*t)
}

// 학급이 정한 예시 날씨를 사용한다. 흐림과 강수는 빛의 방향을 바꾸지 않고 대비만 낮춘다.
export function skyAt(now:number,weather:string,season:Season){
 const hour=((now/3600000+9)%24+24)%24
 const light=curve((hour-5.6)/2.3)*(1-curve((hour-16.8)/2.6))
 const gold=curve((hour-5.3)/1.6)*(1-curve((hour-7.25)/2.7))+curve((hour-14.5)/2.5)*(1-curve((hour-17.6)/2.1))
 const text=weather.replace(/(?:비|눈|강수|소나기)(?:가|이|은|는)?\s*(?:없[음다어]|그침|그쳤|그친|그치고|끝|안\s*(?:옴|오|내))/g,'')
 const snow=/눈(?!부|길|에|으로|높이)|설경|폭설|강설|대설|🌨|❄/.test(text)
 const rain=!snow&&/(?:^|[^가-힣]|가랑|장대|이슬|소낙|봄|여름|가을|겨울|보슬|단|진눈깨|큰|꽃)비(?!상|교|슷|용|율|행|밀|누)|소나기|우천|장마|강우|호우|🌧|☔/.test(text)
 const mist=rain||snow?.86:/흐|안개|구름 많/.test(text)?.64:/구름/.test(text)?.32:0
 const amber=gold*(1-mist*.75)
 const dark=1-light
 return {hour,season,rain,snow,mist,amber,dark,
  sun:2.18*(1-.6*dark)*(1-.58*mist),
  fill:1.62+.31*mist-.12*dark,
  lamps:curve((dark+.27*mist-.08)/.68),
  shade:(1-.7*mist)*(1-.5*dark)}
}

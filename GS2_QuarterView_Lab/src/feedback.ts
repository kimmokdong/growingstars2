import type { Simulation } from './simulation'

// 효과음만 출력한다. 사용자 입력으로 시작하며 녹음, 재생 파일, 외부 요청이 없다.
export class Feedback {
  audio?: AudioContext
  noise?: AudioBuffer
  enabled = true
  last = 0
  wake() {
    if (!this.enabled || !window.AudioContext) return
    if (!this.audio) {
      this.audio = new AudioContext()
      const n = this.noise = this.audio.createBuffer(1,this.audio.sampleRate/2,this.audio.sampleRate)
      const data = n.getChannelData(0)
      let seed=387
      for (let i=0;i<data.length;i++) {
        seed=Math.imul(1664525,seed)+1013904223 | 0
        data[i]=seed/2147483648
      }
    }
    if(this.audio.state==='suspended') void this.audio.resume()
  }
  play(from: number,to: number,time: number,volume: number,noise = false) {
    const ctx=this.audio
    if(!ctx || ctx.state!=='running')return
    const start=ctx.currentTime
    const amp=ctx.createGain()
    amp.gain.setValueAtTime(.00001,start)
    amp.gain.linearRampToValueAtTime(volume,start+.008)
    amp.gain.exponentialRampToValueAtTime(.0001,start+time)
    amp.connect(ctx.destination)
    if(noise) {
      const filter=ctx.createBiquadFilter()
      filter.type='bandpass'
      filter.frequency.setValueAtTime(from,start)
      filter.frequency.exponentialRampToValueAtTime(to,start+time)
      const wave=ctx.createBufferSource()
      wave.buffer=this.noise!
      wave.connect(filter).connect(amp)
      wave.start(start)
      wave.stop(start+time)
    } else {
      const tone=ctx.createOscillator()
      tone.type='sine'
      tone.frequency.setValueAtTime(from,start)
      tone.frequency.exponentialRampToValueAtTime(to,start+time)
      tone.connect(amp)
      tone.start(start)
      tone.stop(start+time)
    }
  }
  sync(s:Simulation) {
    if(this.enabled)for(const e of s.events) if(e.id>this.last) {
      switch(e.kind) {
        case 'hit': this.play(145,44,.15,.21); this.play(4900,600,.12,.28,true); break
        case 'ouch': this.play(350,39,.23,.15); this.play(1756,234,.26,.27,true);break
        case 'slash': this.play(5230,490,.14,.1,true); break
        case 'ready': this.play(276,460,.18,.043);break
        case 'spin': this.play(390,2200,.48,.21,true); break
        case 'shoot': this.play(1840,610,.29,.057);break
        case 'evade': case 'spark': this.play(300,1017,.15,.06);break
        case 'slide': case 'dash': case 'cast': this.play(334,3140,.24,.15,true);break
        case 'poof': this.play(3090,94,.33,.24,true); break
        case 'splash': this.play(1100,3900,.31,.09,true);this.play(251,494,.126,.062);break
        case 'bite': this.play(711,1366,.21,.09);break
        case 'collect': case 'level': case 'discover': this.play(611,1560,.32,.062); break
        case 'steps':this.play(1100,310,.104,.035,true);break
      }
    }
    this.last=s.id
  }
}

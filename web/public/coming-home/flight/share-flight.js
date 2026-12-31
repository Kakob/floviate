// Capture only a lightweight path in the virtual world. Never inspect the
// camera, microphone, gesture samples, or screen. The rolling window also
// covers long free flights and repeated cues without unbounded growth.
;(()=>{
  'use strict'
  if(!window.document || window.FlightReplay)return
  const base=document.currentScript?.src||new URL('flight/share-flight.js',document.baseURI).href
  const asset=name=>new URL(name,base).href
  const limit=180
  const need=test=>{if(!test)throw Error('Incomplete flight replay')}
  const number=(value,lo,hi)=>{need(Number.isFinite(value)&&value>=lo&&value<=hi);return value}
  const index=(v,n)=>{need(Number.isInteger(v));return number(v,0,n)}
  const wing=w=>({x:number(w.x,-2,2),y:number(w.y,-2,2),boost:number(w.boost,0,1.01)})
  function pose(p){
    const g=p.ring
    return {
      x:number(p.x,-160,160), y:number(p.y,32,230), z:number(p.z,0,1e9),
      bank:number(p.bank,-2,2), pitch:number(p.pitch,-2,2), boost:number(p.boost,0,1.01),
      free:!!p.free, results:{length:index(p.results.length,10)},
      wings:p.wings?{left:wing(p.wings.left),right:wing(p.wings.right)}:null,
      ring:g?{index:index(g.index,10),x:number(g.x,-170,170),y:number(g.y,20,240),
        z:number(g.z,-100,1e9),r:8,opacity:number(g.opacity,0,1.01),
        passed:!!g.passed,aligned:!!g.aligned,through:!!g.through}:null
    }
  }
  window.cleanFlightReplay=(v,duration)=>{
    number(duration,.01,limit+.001)
    need(Array.isArray(v.frames)&&v.frames.length>=2&&v.frames.length<=4400)
    need(Array.isArray(v.hits)&&v.hits.length<=250)
    const frames=v.frames.map(f=>({t:number(f.t,0,duration+.001),cut:!!f.cut,p:pose(f.p)}))
    need(frames[0].t===0&&frames.every(({t},i)=>!i||t>frames[i-1].t))
    const hits=v.hits.map(t=>number(t,0,duration+.001))
    return {frames,hits}
  }
  const blend=(a,b,m,keys)=>Object.assign({},a,Object.fromEntries(keys.map(k=>[k,a[k]+(b[k]-a[k])*m])))
  function at(frames,t){
    let lo=0,hi=frames.length
    while(lo+1<hi){
      const mid=(lo+hi)>>1
      if(frames[mid].t<=t)lo=mid
      else hi=mid
    }
    const f=frames[lo],g=frames[hi],a=f.p
    if(!g||g.cut||t<=f.t)return a
    const b=g.p,m=(t-f.t)/(g.t-f.t)
    const p=blend(a,b,m,['bank','pitch','boost','x','y','z'])
    if(a.ring&&b.ring&&a.ring.index===b.ring.index)p.ring=blend(a.ring,b.ring,m,['z','opacity'])
    if(a.wings&&b.wings){
      const mix=side=>blend(a.wings[side],b.wings[side],m,['x','y','boost'])
      p.wings={left:mix('left'),right:mix('right')}
    }
    return p
  }
  window.replayFlightPainter=async session=>{
    const {frames,hits}=window.cleanFlightReplay(session.visual,session.duration)
    const {World}=await import(asset('world.js?v=replay1'))
    await World.ready()
    const world=new World(document.createElement('canvas'))
    Object.assign(world,{track:1,w:360,h:640,detail:1})
    return (ctx,t)=>{
      const p=at(frames,t)
      world.c=ctx
      world.clock=t
      world.splash=0
      world.glimmer.length=0
      // Derive the glimmer from elapsed time even after an arbitrary seek.
      let age=Infinity
      for(const hit of hits)if(hit<=t)age=Math.min(age,t-hit)
      if(age<1){
        world.clock=t-age
        world.flash(p.free)
        world.clock=t
        world.splash=Math.max(0,world.splash-age*1.65)
        for(const g of world.glimmer)g.t+=age
      }
      ctx.save()
      ctx.scale(2,2)
      world.draw(p,0,true,false)
      ctx.restore()
    }
  }

  function wave(samples,rate){
    const buf=new ArrayBuffer(44+samples.length*2),view=new DataView(buf)
    function str(at,s){for(let i=0;i<s.length;i++)view.setUint8(at+i,s.charCodeAt(i))}
    const u16=(at,n)=>view.setUint16(at,n,true),u32=(at,n)=>view.setUint32(at,n,true)
    str(0,'RIFF');u32(4,buf.byteLength-8);str(8,'WAVEfmt ');u32(16,16)
    u16(20,1);u16(22,1);u32(24,rate);u32(28,rate*2);u16(32,2);u16(34,16)
    str(36,'data');u32(40,buf.byteLength-44)
    for(let i=0;i<samples.length;i++)view.setInt16(44+i*2,Math.round(32767*Math.max(-1,Math.min(1,samples[i]))),true)
    return new Blob([buf],{type:'audio/wav'})
  }
  // Render from the original local guide, wind and mallet assets only after
  // the flyer asks to share. Source offsets follow cue skips and resumes.
  async function mix(parts,notes,duration,signal){
    if(!parts.length&&!notes.length)return null
    const rate=24000
    const ctx=new OfflineAudioContext(1,Math.ceil(duration*rate),rate)
    const sounds=new Map()
    const files=new Set(parts.map(s=>s.name))
    if(notes.length)files.add('glass-wing.mp3')
    await Promise.all([...files].map(async name=>{
      const r=await fetch(asset(name),{signal})
      if(!r.ok)throw Error('Flight audio is unavailable')
      sounds.set(name,await ctx.decodeAudioData(await r.arrayBuffer()))
    }))
    if(signal?.aborted)throw Error('Cancelled')
    function source(name){
      const src=ctx.createBufferSource(),gain=ctx.createGain()
      src.buffer=sounds.get(name)
      src.connect(gain)
      gain.connect(ctx.destination)
      return [src,gain.gain]
    }
    for(const {start,end,name,offset} of parts){
      const [src,gain]=source(name)
      src.loop=name==='wind.mp3'
      const ramp=Math.min(.01,(end-start)/3)
      gain.setValueAtTime(0,start)
      gain.linearRampToValueAtTime(.93,start+ramp)
      gain.setValueAtTime(.93,end-ramp)
      gain.linearRampToValueAtTime(0,end)
      if(src.loop||offset<src.buffer.duration){
        src.start(start,src.loop?offset%src.buffer.duration:offset)
        src.stop(end)
      }
    }
    for(const {t,i} of notes){
      const [src,gain]=source('glass-wing.mp3')
      const speed=2**([-10,-6,-3,-8,-1,6,2,9,4,11,14][i]/12)
      src.playbackRate.value=speed
      const v=.9*Math.min(1.12,speed**(-.24))
      gain.setValueAtTime(v,t)
      gain.setValueAtTime(v,t+1.14)
      gain.linearRampToValueAtTime(0,t+2.24)
      src.start(t)
      src.stop(t+2.25)
    }
    const rendered=await ctx.startRendering()
    if(signal?.aborted)throw Error('Cancelled')
    return wave(rendered.getChannelData(0),rate)
  }

  window.FlightReplay=class FlightReplay {
    time=0
    frames=[]
    hits=[]
    sections=[]
    constructor(type,name,cueFor){
      this.type=type
      this.name=name
      this.cueFor=cueFor
    }
    section(p,elapsed,camera,sound,wind){
      const t=this.time
      if(this.sections.at(-1)?.t===t)this.sections.pop()
      this.sections.push({t,elapsed,camera,sound,wind})
      this.capture(p,true)
    }
    capture(p,cut=false){
      const t=this.time,last=this.frames.at(-1)
      if(!cut&&last&&t-last.t<.05-1e-7)return
      if(last?.t===t)this.frames.pop()
      this.frames.push({t,cut,p:pose(p)})
      // Keep the single boundary sample needed to interpolate the start.
      for(const events of [this.frames,this.sections,this.hits]){
        while(events.length>1&&events[1].t<=t-limit)events.shift()
      }
    }
    hit(i,audible){this.hits.push({i,t:this.time,audible})}
    get available(){return this.time>=1&&this.frames.length>1}
    share(){
      const duration=Math.min(this.time,limit),zero=this.time-duration
      const frames=[{t:0,p:at(this.frames,zero)},...this.frames.filter(f=>f.t>zero).map(f=>({...f,t:f.t-zero}))]
      const hits=this.hits.filter(h=>h.t>=zero).map(h=>({...h,t:h.t-zero}))
      const parts=[],cues=[]
      const guided=this.type==='guided'
      for(let i=0;i<this.sections.length;i++){
        const s=this.sections[i],a=Math.max(zero,s.t),b=this.sections[i+1]?.t??this.time
        if(b<=a)continue
        const start=a-zero,end=b-zero,offset=(guided?s.elapsed:s.wind)+(a-s.t)
        if(s.sound){
          const name=guided?(s.camera?'golden-rings.mp3':'internal-gymnastics.mp3'):'wind.mp3'
          parts.push({start,end,name,offset})
        }
        if(!guided)continue
        let t=start
        for(let j=Math.min(11,Math.floor(offset/15));j<12&&t<end;j++){
          const [label,text]=this.cueFor(j,s.camera?1:0)
          const next=j===11?end:Math.min(end,start+15*(j+1)-offset)
          if(next>t)cues.push({start:t,end:next,label,text})
          t=next
        }
      }
      window.FloviateShare.open({
        kind:'flight',title:this.name,duration,position:0,cues,
        visual:{frames,hits:hits.map(h=>h.t)},
        requiresCaptions:guided&&this.sections.some(s=>!s.sound),
        info:(zero>.01?'Last three minutes. ':'')+'Only the virtual flight appears. Camera video stays out of the replay.',
        audio:signal=>mix(parts,hits.filter(h=>h.audible),duration,signal)
      })
    }
  }
})()

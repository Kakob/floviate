'use strict'
// Use the phone's media player for a complete mix. Start it directly inside
// the tap, before any fetch, decoding or other asynchronous work.
window.MandalaStudio={
  create(media){
    const mixer=createMandalaMixer()
    let run=null,source='',prepared
    // Some hosts serve the whole MP3 even for a byte-range request. Keep one
    // seekable local copy, and never fetch audio for unselected practices.
    function prepare(track){
      if(prepared?.track===track)return
      if(prepared){
        prepared.controller.abort()
        clearTimeout(prepared.delay)
        if(prepared.url)URL.revokeObjectURL(prepared.url)
        prepared=null
      }
      if(!track||!window.URL?.createObjectURL||!window.AbortController)return
      const entry=prepared={track,controller:new AbortController()}
      entry.delay=setTimeout(async()=>{
        const timer=setTimeout(()=>entry.controller.abort(),12000)
        try{
          const res=await fetch(track,{signal:entry.controller.signal})
          if(!res.ok)throw Error()
          const blob=await res.blob()
          if(blob.size<1000||blob.type.includes('text'))throw Error()
          if(prepared===entry)entry.url=URL.createObjectURL(blob.slice(0,blob.size,'audio/mpeg'))
        }catch{
          if(prepared===entry)prepared=null
        }finally{clearTimeout(timer)}
      },220)
    }
    function stop(){
      const old=run
      run=null
      if(!old)return
      clearInterval(old.watch)
      if(old.native){
        media.onended=media.onerror=media.onplaying=media.onloadedmetadata=null
        media.pause()
      }else mixer.stop()
    }
    function mute(value){
      if(!run)return
      run.muted=value
      if(run.native)media.muted=value
      else mixer.mute(value)
    }
    function time(){
      if(!run)return null
      if(!run.native)return mixer.time()
      if(!run.started||media.seeking)return null
      // A server can silently clamp a seek to zero. Never rewind the UI.
      if(media.currentTime+.25<run.offset){
        run.unavailable({name:'SeekError'})
        return null
      }
      return media.currentTime
    }
    function play(options){
      stop()
      const {track,seconds,offset,muted,onReady,onError,onEnded}=options
      const state=run={native:!!(media&&track),started:false,offset,muted}
      const active=()=>run===state
      function fail(reason){
        if(!active())return
        stop()
        onError(reason)
      }
      function mix(){
        state.native=false
        return mixer.play({...options,offset:state.offset,muted:state.muted,onError:fail})
      }
      if(!state.native)return mix()
      function stream(retry){
        const token=++state.attempt
        const valid=()=>active()&&state.native&&token===state.attempt
        state.started=false
        state.last=performance.now()
        state.position=state.offset
        function unavailable(error){
          if(!valid())return
          ++state.attempt
          // Do not let a rejected play promise or an old error event
          // restart the track after the listener has paused or left.
          if(error?.name==='NotAllowedError')return fail('gesture')
          if(media.currentTime>state.offset&&!media.seeking&&state.started)
            state.offset=Math.min(seconds,media.currentTime)
          media.onended=media.onerror=media.onplaying=media.onloadedmetadata=null
          media.pause()
          source=''
          if(!retry&&(error?.name!=='SeekError'||(prepared?.url&&prepared.track===track&&!state.local)))
            return stream(true)
          clearInterval(state.watch)
          mix()
        }
        state.unavailable=unavailable
        media.onerror=()=>{if(media.error)unavailable(media.error)}
        media.onended=()=>{
          if(!valid()||!media.ended)return
          if(media.currentTime<seconds-.3)return unavailable()
          if(onEnded)onEnded()
        }
        media.onplaying=()=>{
          if(!valid()||media.paused||state.started)return
          state.started=true
          state.last=performance.now()
          onReady?.()
        }
        try{
          const local=prepared?.track===track&&prepared.url
          const file=local&&!(retry&&state.local)?local:track
          state.local=file!==track
          if(source!==file||media.error||retry){
            source=file
            media.src=file+(retry&&!state.local?'?retry='+Date.now():'')
          }
          media.muted=state.muted
          // Safari may ignore a seek before metadata arrives.
          const seek=()=>{
            if(!valid())return
            media.onloadedmetadata=null
            if(Math.abs(media.currentTime-state.offset)>.025){
              try{media.currentTime=state.offset}catch{unavailable()}
            }
          }
          if(media.readyState>=1)seek()
          else media.onloadedmetadata=seek
          if(!valid())return
          const pending=media.play()
          pending?.catch(unavailable)
        }catch(error){unavailable(error)}
      }
      state.attempt=0
      state.watch=setInterval(()=>{
        if(!active()||!state.native)return
        if(state.started&&media.paused&&!media.ended)return fail('interrupted')
        if(media.currentTime!==state.position&&!media.seeking){
          state.position=media.currentTime
          state.last=performance.now()
        }else if(performance.now()-state.last>8000)state.unavailable()
      },1000)
      stream(false)
    }
    return {play,stop,mute,time,prepare}
  }
}

// Optional backgrounds and backup when the single stream cannot load.
function createMandalaMixer(){
  let context, current
  const clips=new Map()
  // A transient miss must not turn a whole meditation into silent text.
  async function decode(url,attempt){
    const controller=new AbortController()
    const deadline=setTimeout(()=>controller.abort(),5000)
    try{
      const path=attempt?url+'?retry='+Date.now():url
      const response=await fetch(path,{signal:controller.signal})
      if(!response.ok)throw Error('Audio unavailable')
      return await context.decodeAudioData(await response.arrayBuffer())
    }finally{clearTimeout(deadline)}
  }
  function load(url){
    if(clips.has(url))return clips.get(url)
    const request=decode(url,0).catch(()=>decode(url,1))
    clips.set(url,request)
    request.catch(()=>{if(clips.get(url)===request)clips.delete(url)})
    return request
  }
  function time(){
    return current?.start==null?null:Math.max(current.offset,context.currentTime-current.start)
  }
  function stop(){
    const run=current
    current=null
    if(!run)return
    clearTimeout(run.timeout)
    clearInterval(run.watch)
    for(const src of run.sources){src.stop();src.disconnect()}
    run.bus?.disconnect()
  }
  function mute(on){
    if(!current)return
    current.muted=on
    if(current.bus)current.bus.gain.setTargetAtTime(on?0:1,context.currentTime,.012)
  }
  function schedule(run,buffer,at,output,loop=false){
    const atOffset=Math.max(run.offset,context.currentTime-run.start)
    const from=Math.max(atOffset-at,0)
    if(!loop&&from>=buffer.duration)return
    const src=context.createBufferSource()
    src.buffer=buffer
    src.loop=loop
    src.connect(output)
    src.start(run.start+Math.max(at,atOffset),from%buffer.duration)
    src.stop(run.start+run.seconds)
    run.sources.push(src)
  }
  function background(run,bed,kind,cues){
    const gain=context.createGain()
    gain.connect(run.bus)
    // Normalize the three existing stereo beds to about -30 LUFS. Soften
    // under speech, leaving the full ambience in the longer quiet intervals.
    const full=kind==='snow'?.28:.237
    const finish=run.seconds,breaks=new Set([finish-2,finish])
    for(const {at,buffer} of cues){
      const end=at+buffer.duration
      for(const t of [at-2.2,at,end-.6,end+1.6])if(t<finish)breaks.add(t)
    }
    // Take the minimum when a short practice leaves little space between cues.
    const levelAt=t=>{
      let level=1
      for(const {at,buffer} of cues){
        const distance=Math.max(at-t,t-at-buffer.duration+.6,0)
        level=Math.min(level,.56+.44*Math.min(1,distance/2.2))
      }
      return full*level*Math.min(1,Math.max(0,(finish-t)/2))
    }
    const offset=Math.max(run.offset,context.currentTime-run.start)
    const t0=run.start+offset
    gain.gain.setValueAtTime(0,t0)
    const fade=Math.min(finish,offset+.65)
    gain.gain.linearRampToValueAtTime(levelAt(fade),run.start+fade)
    for(const t of [...breaks].sort((a,b)=>a-b)){
      if(t>fade)gain.gain.linearRampToValueAtTime(levelAt(t),run.start+t)
    }
    schedule(run,bed,0,gain,true)
  }
  async function play({cues,seconds,ambience,offset,muted,onError,onReady,onAmbientError}){
    stop()
    const run=current={seconds,offset,muted,start:null,sources:[]}
    const fail=()=>{if(current===run){stop();onError()}}
    try{
      if(!context||context.state==='closed'){
        try{if(navigator.audioSession)navigator.audioSession.type='playback'}catch{}
        context=new (window.AudioContext||window.webkitAudioContext)()
      }
      // Call resume in the tap handler, before awaiting any downloads on iOS.
      const ready=context.resume()
      run.timeout=setTimeout(()=>{
        if(current!==run)return
        context.close?.().catch(()=>{})
        context=null
        clips.clear()
        fail()
      },15000)
      const bed=ambience?'../sounds/'+ambience+'.mp3':''
      const keep=new Set([bed,...cues.map(c=>c.src)])
      for(const key of clips.keys())if(!keep.has(key))clips.delete(key)
      // A slow or unavailable soundscape should not delay the narration.
      // The first required cue gates playback. Future ones load in parallel.
      const step=seconds/cues.length
      const first=Math.min(cues.length-1,Math.floor(offset/step))
      const queue=cues.slice(first).map(c=>load(c.src).catch(()=>null))
      const sound=bed?load(bed).catch(()=>null):null
      const [initial]=await Promise.all([queue[0],ready])
      if(current!==run)return
      if(!initial)return fail()
      clearTimeout(run.timeout)
      run.bus=context.createGain()
      run.bus.gain.value=run.muted?0:1
      run.bus.connect(context.destination)
      run.start=context.currentTime+.045-offset
      const expected=cues.map(c=>({...c,buffer:{duration:14}}))
      const scheduled=new Set()
      function add(buffer,i){
        if(current!==run||!buffer)return
        const {at}=cues[i]
        expected[i].buffer=buffer
        schedule(run,buffer,at,run.bus)
        scheduled.add(i)
      }
      add(initial,first)
      for(let n=1;n<queue.length;n++)queue[n].then(buffer=>add(buffer,n+first)).catch(fail)
      if(sound)sound.then(buffer=>{
        if(current!==run)return
        if(buffer)background(run,buffer,ambience,expected)
        else onAmbientError?.()
      }).catch(()=>{if(current===run)onAmbientError?.()})
      let lastTick=context.currentTime,stalled=0
      run.watch=setInterval(()=>{
        if(current!==run)return
        stalled=context.currentTime===lastTick?stalled+1:0
        lastTick=context.currentTime
        if(stalled>=12){
          context.close?.().catch(()=>{})
          context=null
          fail();return
        }
        // If retries for a later cue failed, pause before its first word.
        for(let i=first+1;i<cues.length;i++){
          if(!scheduled.has(i)&&time()>=cues[i].at-.3){clips.delete(cues[i].src);fail();return}
        }
      },200)
      onReady?.()
    }catch{fail()}
  }
  // Only called on a fresh mixer. Live playback keeps its own context,
  // sources and clock. Reuse its exact timing and ducking curve.
  async function renderOffline({cues,seconds,ambience,signal}){
    const rate=24000,frames=Math.round(seconds*rate)
    const Offline=window.OfflineAudioContext||window.webkitOfflineAudioContext
    context=new Offline(1,frames,rate)
    async function read(url){
      const response=await fetch(url,{signal})
      if(!response.ok)throw Error('Missing sound')
      const decoded=await context.decodeAudioData(await response.arrayBuffer())
      if(signal.aborted)throw Error('Cancelled')
      return decoded
    }
    const run={offset:0,start:0,seconds,sources:[],bus:context.destination}
    const [voice,bed]=await Promise.all([
      Promise.all(cues.map(async c=>({...c,buffer:await read(c.src)}))),
      ambience?read('../sounds/'+ambience+'.mp3'):null
    ])
    for(const c of voice)schedule(run,c.buffer,c.at,run.bus)
    if(bed&&voice.length)background(run,bed,ambience,voice)
    else if(bed){
      const gain=context.createGain()
      gain.gain.value=.21
      gain.connect(run.bus)
      schedule(run,bed,0,gain,true)
    }
    const mix=await context.startRendering()
    if(signal.aborted)throw Error('Cancelled')
    const samples=mix.getChannelData(0)
    const data=new DataView(new ArrayBuffer(44+frames*2))
    function tag(pos,s){for(let i=0;i<s.length;i++)data.setUint8(pos+i,s.charCodeAt(i))}
    const word=(pos,n)=>data.setUint16(pos,n,true)
    const int=(pos,n)=>data.setUint32(pos,n,true)
    tag(0,'RIFF');int(4,frames*2+36);tag(8,'WAVEfmt ');int(16,16)
    word(20,1);word(22,1);int(24,rate);int(28,rate*2)
    word(32,2);word(34,16);tag(36,'data');int(40,frames*2)
    for(let i=0;i<frames;i++){
      data.setInt16(44+2*i,Math.round(Math.max(-1,Math.min(1,samples[i]))*32767),true)
    }
    return new Blob([data.buffer],{type:'audio/wav'})
  }
  return {play,stop,mute,time,renderOffline}
}

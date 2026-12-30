// Device voices have no audio buffer to mix into the WAV. Play them over
// the reserved ambience and keep one logical transport for both outputs.
function speechTimeline(media,cues,{onChange,onError}={}){
  const slots=cues.filter(c=>c.speech)
  // Audio timestamps may round down when crossing the sample boundary.
  const slotAt=t=>slots.find(c=>c.start<=t+.0005&&t+.0005<c.end)
  let active=null,running=false,holding=false,dead=false,timer=null,epoch=0
  function changed(){if(!dead)onChange?.()}
  function move(at){
    const duration=Number.isFinite(media.duration)?media.duration:Infinity
    media.currentTime=Math.max(0,Math.min(duration,at))
  }
  function reset(){
    epoch++
    running=holding=false
    clearInterval(timer);timer=null
    if(active){
      active=null
      DeviceSpeech.cancel()
    }
  }
  function stop(at,error){
    if(dead)return
    reset()
    media.pause()
    if(Number.isFinite(at))try{move(at)}catch{}
    changed()
    if(error&&!dead)onError?.(error)
  }
  function pause(){
    if(running)stop(active?.start)
  }
  function startAudio(at){
    const id=++epoch
    function failed(){
      if(running&&!holding&&epoch===id)stop(active?.start??at,new Error('Playback stopped. Tap play to try again.'))
    }
    try{media.play()?.catch(failed)}catch{failed()}
  }
  function speak(cue){
    const id=epoch
    active=cue
    function current(){return running&&id===epoch&&active===cue}
    function failed(error){
      if(current())stop(cue.start,error instanceof Error?error:new Error('Couldn’t play this device voice.'))
    }
    function finished(){
      if(!current())return
      active=null
      holding=false
      // Jump over unused time in this slot. Preserve the following pause.
      try{move(cue.end)}catch{return stop(cue.start,new Error('Couldn’t continue the recording.'))}
      if(media.paused)startAudio(cue.start)
      changed()
    }
    try{
      const ok=DeviceSpeech.speak(cue.speech,{onEnd:finished,onError:failed})
      if(ok===false)failed()
    }catch(error){failed(error)}
    if(current())changed()
  }
  function monitor(){
    if(!running||holding)return
    const t=media.currentTime
    if(active){
      // Hold inside the slot before the next recorded line. In particular,
      // media.paused doesn't mean the listener has paused the conversation.
      if(t>=active.end-.09){
        holding=true
        media.pause()
        changed()
      }
    }else{
      const cue=slotAt(t)
      if(cue)speak(cue)
    }
  }
  function play(at){
    if(dead||(running&&!Number.isFinite(at)))return
    reset()
    const replay=media.ended||media.currentTime>=media.duration
    const target=Number.isFinite(at)?at:(replay?0:media.currentTime)
    try{if(target!==media.currentTime)move(target)}
    catch{return stop(null,new Error('Couldn’t find this line. Try again.'))}
    running=true
    timer=setInterval(monitor,35)
    startAudio(slotAt(target)?.start??target)
    // Keep play and speak on the original tap, even while play() is pending.
    if(running&&!active){
      const cue=slotAt(target)
      if(cue)speak(cue)
    }
    changed()
  }
  function seek(at){
    if(dead||!Number.isFinite(at))return
    if(running)return play(at)
    try{move(at);changed()}
    catch{stop(null,new Error('Couldn’t seek to that position.'))}
  }
  const handlers={
    timeupdate:monitor,
    pause(){
      if(!running||!media.paused||holding)return
      if(media.ended)return stop()
      // Some phones suspend media while the synthesizer has audio focus.
      if(active){holding=true;changed()}
      else pause()
    },
    ended(){if(running&&media.ended)stop()},
    error(){if(running&&media.error)stop(active?.start,new Error('Couldn’t play the recording.'))}
  }
  for(const [name,fn] of Object.entries(handlers))media.addEventListener(name,fn)
  function destroy(){
    if(dead)return
    dead=true
    for(const [name,fn] of Object.entries(handlers))media.removeEventListener(name,fn)
    reset()
    media.pause()
  }
  return {play,pause,seek,destroy,get playing(){return running}}
}

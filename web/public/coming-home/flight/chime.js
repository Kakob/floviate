// A separate, optional cue keeps the narration position intact. A missing
// audio device, blocked playback or a failed download leaves the visual hint.
let context, buffer, loading, active
const preference='floviate.flight.handChime'
let enabled=true
try{enabled=localStorage.getItem(preference)!=='off'}catch{}

export function connectChime(control){
  if(!control)return
  control.checked=enabled
  control.onchange=()=>{
    enabled=control.checked
    try{localStorage.setItem(preference,enabled?'on':'off')}catch{}
  }
}

// Called inside the calibration or unmute gesture. Never queue a delayed
// sound if tracking is lost before decoding finishes.
export function unlockAudio(){
  try{
    const Audio=window.AudioContext||window.webkitAudioContext
    if(!Audio)return
    if(!context||context.state==='closed')context=new Audio()
    if(context.state!=='running')context.resume().catch(()=>{})
    return context
  }catch{}
}

export function prepareChime(){
  if(!enabled||!unlockAudio())return
  try{
    if(!buffer&&!loading){
      loading=fetch('hand-cue.mp3').then(r=>{
        if(!r.ok)throw Error('Cue unavailable')
        return r.arrayBuffer()
      }).then(bytes=>context.decodeAudioData(bytes)).then(decoded=>{buffer=decoded})
        .catch(()=>{}).finally(()=>{loading=null})
    }
  }catch{}
}

export function playChime(){
  if(!enabled||!buffer||context?.state!=='running'||active)return
  try{
    const source=context.createBufferSource(),gain=context.createGain()
    source.buffer=buffer
    source.connect(gain)
    gain.connect(context.destination)
    source.onended=()=>{
      if(active?.source===source)active=null
      source.disconnect()
      gain.disconnect()
    }
    source.start()
    active={source,gain}
  }catch{}
}
export function hushChime(){
  if(!active)return
  const {source,gain}=active
  active=null
  try{
    // A tiny release avoids a click if the hand returns mid-note.
    const t=context.currentTime
    gain.gain.setValueAtTime(gain.gain.value,t)
    gain.gain.linearRampToValueAtTime(0,t+.045)
    source.stop(context.state==='running'?t+.05:0)
  }catch{try{source.stop()}catch{}}
}

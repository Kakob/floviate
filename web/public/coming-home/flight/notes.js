import {unlockAudio} from './chime.js'

// One original glass mallet sample at G4. The flight uses two octaves of
// A major pentatonic. Each ring keeps its pitch even if a cue is repeated.
const pitches=[
  ['A3',-10],['C♯4',-6],['E4',-3],['B3',-8],['F♯4',-1],['C♯5',6],
  ['A4',2],['E5',9],['B4',4],['F♯5',11],['A5',14]
]
export const noteName=i=>pitches[i]?.[0]||''
let context,buffer,loading
const voices=new Set()

// Only prime playback during a user gesture. A late download never plays
// notes that the flyer already passed.
export function prepareNotes(){
  context=unlockAudio()
  if(!context)return
  if(!loading&&!buffer){
    loading=fetch('glass-wing.mp3').then(r=>{
      if(!r.ok)throw Error('Instrument unavailable')
      return r.arrayBuffer()
    }).then(bytes=>context.decodeAudioData(bytes)).then(decoded=>{buffer=decoded})
      .catch(()=>{}).finally(()=>{loading=null})
  }
}
export function playNote(index,when,volume=1){
  if(!pitches[index]||!buffer||context?.state!=='running')return
  try{
    const start=when??context.currentTime
    const source=context.createBufferSource(),gain=context.createGain()
    source.buffer=buffer
    const rate=2**(pitches[index][1]/12)
    source.playbackRate.value=rate
    const loudness=volume*Math.min(1.12,rate**(-.24))
    // Leave space before the next spoken prompt, even on long low notes.
    gain.gain.setValueAtTime(loudness,start)
    gain.gain.setValueAtTime(loudness,start+1.14)
    gain.gain.linearRampToValueAtTime(0,start+2.24)
    source.connect(gain)
    gain.connect(context.destination)
    const voice={source,gain,start,loudness}
    source.onended=()=>{
      voices.delete(voice)
      source.disconnect()
      gain.disconnect()
    }
    source.start(start)
    source.stop(start+2.25)
    voices.add(voice)
  }catch{}
}
export function stopNotes(){
  if(!voices.size)return
  const now=context.currentTime
  for(const {source,gain,start,loudness} of voices){
    try{
      if(now<start||context.state!=='running'){source.stop();continue}
      const level=loudness*Math.min(1,Math.max(0,(start+2.24-now)/1.1))
      gain.gain.cancelScheduledValues(now)
      gain.gain.setValueAtTime(level,now)
      gain.gain.linearRampToValueAtTime(0,now+.045)
      source.stop(now+.05)
    }catch{try{source.stop()}catch{}}
  }
  voices.clear()
}

// A compact replay plays only the notes earned, each in its original slot.
export function melodyMarkup(hits){
  if(!hits.some(Boolean))return ''
  const bars=hits.map((hit,i)=>{
    const height=hit?12+(pitches[i][1]+10)*1.15:4
    return '<i id="tone'+i+'" style="height:'+height+'px" class="'+(hit?'played':'rest')+'"></i>'
  }).join('')
  return '<button id="melody" type="button" aria-pressed="false"><span id="songBars" aria-hidden="true">'+bars+'</span><span id="melodyLabel">Play my melody</span></button>'
}
export function connectMelody(hits){
  const button=document.getElementById('melody'), label=document.getElementById('melodyLabel')
  if(!button||!label)return
  const bars=hits.map((_,i)=>document.getElementById('tone'+i))
  let playing=false, generation=0
  const highlight=slot=>bars.forEach((bar,i)=>{bar.dataset.current=String(i===slot&&!!hits[i])})
  function stop(){
    generation++
    playing=false
    highlight(-1)
    stopNotes()
    button.setAttribute('aria-pressed','false')
    label.textContent='Play my melody'
  }
  button.onclick=async()=>{
    if(playing){stop();return}
    const attempt=++generation
    playing=true
    button.setAttribute('aria-pressed','true')
    label.textContent='Stop melody'
    prepareNotes()
    await loading
    if(context&&context.state!=='running')await context.resume().catch(()=>{})
    if(generation!==attempt)return
    if(!buffer||context?.state!=='running'){
      stop()
      label.textContent='Try playback again'
      return
    }
    const beat=.44,begin=context.currentTime+.05-hits.indexOf(true)*beat,last=hits.lastIndexOf(true)
    hits.forEach((hit,i)=>{if(hit)playNote(i,begin+i*beat,.76)})
    let prev=-1
    function update(){
      if(generation!==attempt)return
      const time=context.currentTime-begin
      const slot=Math.floor(time/beat)
      if(slot!==prev){highlight(slot);prev=slot}
      if(time>=last*beat+2.25||context.state!=='running')stop()
      else requestAnimationFrame(update)
    }
    update()
  }
  return stop
}

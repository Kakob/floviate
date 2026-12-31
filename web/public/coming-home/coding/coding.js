import {practices, interval} from './practices.mjs'
import {hero, thumb} from './art.js'
import {experiment} from './experiments.js'

const $ = id => document.getElementById(id)
const icon = (button,id) => button.querySelector('use').setAttribute('href','#'+id)
const clock = n => Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const duration = interval*practices[0].cues.length
let still = matchMedia('(prefers-reduced-motion: reduce)').matches
let voiced = true
let entry, cleanup, opener
const audio = $('guide')
let request = 0, stall, timer
let playing = false, finished = false, time = 0, cueIndex = -1, origin = 0

function preferences(){
  document.body.classList.toggle('still',still)
  const motionLabel=still?'Enable ambient motion':'Pause ambient motion'
  $('motion').title=motionLabel
  $('motion').setAttribute('aria-label',motionLabel)
  $('motion').setAttribute('aria-pressed',still)
  $('speak').setAttribute('aria-pressed',voiced)
  $('speak').querySelector('span').textContent=voiced?'Voice on':'Voice off'
  icon($('speak'),voiced?'voice':'quiet')
}
function display(t){
  time=Math.min(duration, Math.max(0,t))
  const index=Math.min(entry.cues.length-1,Math.floor(time/interval))
  if(cueIndex!==index){
    $('cue').textContent=entry.cues[index]
    $('next').disabled=index===entry.cues.length-1
    cueIndex=index
  }
  $('elapsed').textContent=clock(time)
  $('seek').value=Math.floor(time)
  $('seek').style.setProperty('--played',100*time/duration+'%')
  $('seek').setAttribute('aria-valuetext', clock(time)+' of 2:00')
}
function transport(){
  icon($('toggle'),playing?'pause':'play')
  $('toggle').setAttribute('aria-label',playing?'Pause':'Resume')
  document.body.classList.toggle('paused',!playing&&Boolean(entry))
  $('again').lastChild.textContent=voiced?'Listen again':'Read again'
  $('transport').hidden=finished
  $('after').hidden=!finished
}
function stop(){
  request++
  clearInterval(timer)
  clearTimeout(stall)
  audio.pause()
  playing=false
  transport()
}
function complete(){
  if(!entry||finished)return
  const focus=$('transport').contains(document.activeElement)
  finished=true
  stop()
  $('notice').textContent=''
  $('cue').textContent=entry.closing
  if(focus)$('again').focus({preventScroll:true})
}
// One audio element and clock per active session. If the recording is
// unavailable the timed transcript continues from the last confirmed position.
function fallback(){
  if(!playing||!voiced)return
  stop()
  voiced=false
  preferences()
  $('notice').textContent='The recording couldn’t play. Follow the words here or tap Voice off to retry.'
  resume()
}
function waitForSound(){
  clearTimeout(stall)
  stall=setTimeout(fallback,8000)
}
function tick(){
  if(!playing)return
  if(!voiced)display((performance.now()-origin)/1000)
  else if(audio.readyState>=1&&!audio.seeking)display(audio.currentTime)
  if(time>=duration)complete()
}
function resume(){
  if(time>=duration)return complete()
  const ticket=++request
  playing=true
  transport()
  origin=performance.now()-time*1000
  timer=setInterval(tick,150)
  if(!voiced)return
  waitForSound()
  audio.onended=()=>{if(ticket===request)complete()}
  audio.onpause=()=>{
    if(ticket===request&&audio.paused&&!audio.ended&&!audio.error)stop()
  }
  audio.onwaiting=()=>{if(ticket===request)waitForSound()}
  audio.onplaying=()=>{if(ticket===request)clearTimeout(stall)}
  audio.onerror=()=>{if(ticket===request)fallback()}
  if(!audio.hasAttribute('src')||audio.error)audio.src=entry.id+'.mp3'
  // Setting currentTime before metadata is available sets the initial start time.
  try{
    if(Math.abs(audio.currentTime-time)>.05)audio.currentTime=time
    audio.play().catch(()=>{if(ticket===request)fallback()})
  }catch{fallback()}
}
function seek(t){
  if(!entry||finished)return
  if(t>=duration)return complete()
  display(t)
  origin=performance.now()-time*1000
  if(playing&&voiced){
    try{audio.currentTime=time}catch{fallback()}
  }
}
function restart(){
  stop()
  finished=false
  cueIndex=-1
  $('notice').textContent=''
  display(0)
  resume()
}
function open(practice,button){
  entry=practice
  opener=button
  $('library').hidden=$('nav').hidden=true
  $('practice').hidden=false
  $('practice').style.setProperty('--tone',entry.tone)
  $('name').textContent=entry.title
  cleanup=experiment(entry.id,()=>still)
  window.scrollTo(0,0)
  $('name').focus({preventScroll:true})
  restart()
}
function leave(){
  if(!entry)return
  stop()
  audio.onerror=audio.onended=audio.onwaiting=audio.onplaying=audio.onpause=null
  audio.removeAttribute('src')
  audio.load()
  cleanup()
  entry=null
  $('library').hidden=$('nav').hidden=false
  $('practice').hidden=true
  document.body.classList.remove('paused')
  opener.focus({preventScroll:true})
  opener.scrollIntoView({block:'nearest'})
}

$('bloomArt').innerHTML=hero()
for(const item of practices){
  const button=document.createElement('button')
  button.style.setProperty('--tone',item.tone)
  button.innerHTML=thumb(item)+`<span><b>${item.title}</b><small>${item.subtitle}</small></span>
    <span class="go"><svg aria-hidden="true"><use href="#play"/></svg>2 min</span>`
  button.onclick=()=>open(item,button)
  $('list').append(button)
}
$('motion').onclick=()=>{still=!still;preferences()}
$('speak').onclick=()=>{
  const active=playing
  if(active){tick();stop()}
  voiced=!voiced
  preferences()
  $('notice').textContent=''
  if(finished)transport()
  if(active&&!finished)resume()
}
$('back').onclick=()=>seek(Math.max(0,(cueIndex-1)*interval))
$('next').onclick=()=>seek((cueIndex+1)*interval)
$('toggle').onclick=()=>playing?stop():resume()
$('seek').oninput=e=>seek(Number(e.target.value))
$('leave').onclick=$('other').onclick=leave
$('again').onclick=()=>{restart();$('toggle').focus({preventScroll:true})}
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&entry)leave()})
window.addEventListener('pagehide',leave)
preferences()

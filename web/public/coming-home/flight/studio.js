import {prepareNotes,playNote,stopNotes,noteName,melodyMarkup,connectMelody} from './notes.js'
import {connectChime,prepareChime,playChime,hushChime} from './chime.js'
import {World} from './world.js'
import {advance,reset,gates,clamp} from './flight.js'
import {placeRing,ringTotal,cueFor,cues,interval,length,stepAt,stamp,describe,motions,observe} from './practice.js'
import {bindControls,resetInput,input} from './controls.js'
import {settings,setupMarkup,setupCamera,stopTracking,movePreview,instructions} from './rig.js'

const $=id=>document.getElementById(id)
const world=new World($('world')),sheet=$('sheet'),guide=$('guide'),wind=$('wind')
const icon=name=>'<svg aria-hidden="true"><use href="#'+name+'"/></svg>'
const put=(id,msg)=>{if($(id).textContent!==msg)$(id).textContent=msg}
const app=$('app')
const monitor=globalThis.FloviatePerf
function setGraphics(){
  world.detail=monitor?.detail||0
  world.budget=monitor?.dpr||2
  world.resize()
}
if(monitor){setGraphics();monitor.onChange(setGraphics)}
const perfButton=()=>monitor?button('flightStats','Performance'):''
function bindStats(){
  if(monitor&&$('flightStats'))$('flightStats').onclick=monitor.show
}
let mode='start',type='guided',camera=false,sound=true,p=reset(true),tracker=observe()
let elapsed=0, prior=-1, missing=0, frozen=false, dismiss, timer=0, soundEpoch=0
let previousTime=performance.now()
let played=[],stopReplay,trail
const replayButton=()=>trail?.available && window.FloviateShare?
  button('shareFlight','Replay & share','secondary'):''
function bindReplay(){
  if($('shareFlight'))$('shareFlight').onclick=()=>{silence();trail.share()}
}
function markSection(){
  trail?.section(p,elapsed,camera,sound,wind.currentTime)
}
let notesOn=true
try{notesOn=localStorage.getItem('floviate.flight.ringNotes')!=='off'}catch{}
function readyNotes(){
  if(sound&&notesOn&&type!=='free')prepareNotes()
}
function ringHit(index){
  played[index]=true
  trail?.hit(index,sound&&notesOn)
  if(sound&&notesOn)playNote(index)
}
let steady=0, chimeArmed=true, lastChime=-Infinity
const lossGrace=.8, rearmAfter=2, minChimeGap=6000
const guided=()=>type==='guided'
const names={guided:'Internal Gymnastics',free:'Free flight',rings:'Ring trail'}
const floviate='<a class="simpleBtn" href="../">Back to Floviate</a>'
const button=(id,label,style='smallBtn')=>'<button id="'+id+'" class="'+style+'">'+label+'</button>'
const pair=(b,c)=>'<div class="pair">'+b+c+'</div>'

function notice(message,seconds=2){
  clearTimeout(timer)
  put('notice',message)
  $('notice').hidden=!message
  if(message && seconds)timer=setTimeout(()=>{$('notice').hidden=true},seconds*1000)
}

// The amber arrow tells the flyer which way to slide the hand. It is
// deliberately separate from bank and pitch, which still come from tilt.
const arrows={right:'→',left:'←',up:'↑',down:'↓'}
function framing(direction){
  const hint=arrows[direction]||''
  if($('mini').dataset.move===(hint?direction:''))return
  $('mini').dataset.drift=hint
  $('mini').dataset.move=hint?direction:''
}
function trackingHint(lost){
  framing('')
  app.dataset.tracking=lost?'lost':''
  // Older cached launch pages can lack the optional status region.
  if(!$('trackingHint'))$('coach').insertAdjacentHTML('beforeend','<span id="trackingHint" role="status"></span>')
  put('trackingHint',lost?(settings.count===2?'Show both palms to resume':'Show your palm to resume'):'')
  if(lost){
    $('coach').hidden=false
    put('movement','Flight paused')
    put('height','')
  }
}
function silence(){
  stopReplay?.()
  stopReplay=null
  stopNotes()
  hushChime()
  ++soundEpoch
  guide.pause()
  wind.pause()
}

function setGuide(){
  if(!guided())return
  const source=camera?'golden-rings.mp3':'internal-gymnastics.mp3'
  if(guide.getAttribute('src')!==source)guide.src=source
}
function prepareAudio(){
  setGuide()
  if(!sound)return
  prepareChime()
  readyNotes()
  // Unlock the guide during a button gesture, before hands-free takeoff.
  const media=guided()?guide:wind
  media.play().catch(()=>{})
  media.pause()
}
function syncSound(){
  silence()
  if(mode==='flying'&&!frozen)markSection()
  if(!sound || mode!=='flying' || frozen)return
  const run=soundEpoch
  const media=guided()?guide:wind
  if(guided() && Math.abs(guide.currentTime-elapsed)>.12)guide.currentTime=elapsed
  if(guided())monitor?.playRequest?.()
  media.play().catch(()=>{
    if(run!==soundEpoch)return
    sound=false
    markSection()
    soundIcon()
    notice(guided()?'Sound unavailable. Follow the captions.':'Sound unavailable here.',3)
  })
}
function soundIcon(){
  $('sound').innerHTML=icon(sound?'audioOn':'audioOff')
  $('sound').setAttribute('aria-label',sound?'Mute sound':'Turn sound on')
  $('sound').setAttribute('aria-pressed',String(sound))
}
$('sound').onclick=()=>{
  sound=!sound
  if(sound&&mode==='flying')readyNotes()
  if(sound&&camera&&mode==='flying')prepareChime()
  soundIcon()
  syncSound()
}

function state(next){
  monitor?.suspend()
  mode=next
  app.dataset.state=next
  app.dataset.flight=type
  const front=next==='start', flying=next==='flying'
  $('back').hidden=$('welcome').hidden=$('help').hidden=!front
  $('pauseBtn').hidden=$('timeline').hidden=$('cockpit').hidden=!flying
  $('lesson').hidden=!guided()
  $('mini').hidden=$('recenter').hidden=!camera
  $('pad').hidden=$('boost').hidden=camera
  $('progress').hidden=type==='free'
  $('progress').max=guided()?length:gates.length
  notice('')
}
function stop(){
  silence()
  resetInput()
  stopTracking()
  tracker.clear()
  missing=steady=0
  chimeArmed=true
  trackingHint(false)
  frozen=false
}
function panel(next,title,body,close){
  state(next)
  dismiss=close
  put('heading',title)
  $('body').innerHTML=body
  if(!sheet.open)sheet.showModal()
  $('heading').focus({preventScroll:true})
  sheet.scrollTop=0
}
function closeSheet(){
  if(sheet.open)sheet.close()
  $('body').replaceChildren()
}
sheet.oncancel=e=>{e.preventDefault();dismiss?.()}
$('closeBtn').onclick=()=>dismiss?.()
function home(){
  trail=null
  stop()
  p=reset(true)
  type='guided'
  elapsed=0
  state('start')
  closeSheet()
  $('useCamera').focus({preventScroll:true})
}
function help(inFlight=false){
  const line=(id,title,copy)=>'<div class="line">'+icon(id)+'<p><b>'+title+'</b>'+copy+'</p></div>'
  panel('help','How to fly',
    line('wrist','Follow the rings','Each ring plays its own note. Fly through the center when the rim lights up. Missed rings leave a rest in your melody. You can replay it at the end.')+
    line('camera','With your camera',guided()?'Rest your elbow and show either palm. Tilt its left or right edge closer to turn. Wrist closer to rise, fingertips closer to dive. Pinch to boost. If an arrow appears in the camera preview, slide your hand that way.':instructions)+
    line('touch','With touch','Drag anywhere in the sky to steer. Release to glide. Hold Boost with another finger. On a keyboard, use the arrows and space bar.')+
    '<small>Pause to turn off ring notes, switch controls or revisit a cue. After three minutes you can keep flying or try the ring challenge.</small>'+
    button('ok','Got it','primary'),inFlight?pause:home)
  $('ok').onclick=dismiss
}
$('help').onclick=()=>help()
$('useCamera').onclick=()=>begin('guided',true)
$('useTouch').onclick=()=>begin('guided',false)
$('pauseBtn').onclick=()=>pause()
$('recenter').onclick=()=>resume(true)
function begin(next,using){
  p=reset(next!=='rings')
  type=next
  trail=window.FlightReplay?new window.FlightReplay(type,names[type],cueFor):null
  elapsed=0
  tracker=observe()
  played=Array(next==='guided'?ringTotal:next==='rings'?gates.length:0).fill(false)
  resume(using)
}
function resume(using){
  stop()
  camera=using
  prior=-1
  if(guided())settings.count=1
  if(camera)calibrate()
  else launch()
}
function cameraError(error){
  stop()
  panel('denied','Camera unavailable',
    '<p id="reason"></p><small>Try opening this page in Safari or Chrome. Touch works without camera access.</small>'+
    button('instead',icon('touch')+'Use touch','primary')+
    button('retry','Try camera again','secondary'),cancelSetup)
  put('reason',error.message)
  $('instead').onclick=()=>resume(false)
  $('retry').onclick=()=>resume(true)
}
function cancelSetup(){
  stop()
  if(p.time>0)pause()
  else home()
}
function calibrate(){
  panel('setup','Find your center',setupMarkup(guided()),cancelSetup)
  connectChime($('chimeSetting'))
  setupCamera(launch,()=>resume(false),cameraError,prepareAudio)
}
function launch(){
  setGuide()
  if(guided())placeRing(p,elapsed)
  state('flying')
  if(camera)movePreview()
  else readyNotes()
  closeSheet()
  if(!guided())notice(type==='free'?'Free flight · Explore at your own pace':'Steer through the gold rings',3)
  nextDraw=0
  previousTime=performance.now()
  updateHud({x:0,y:0,boost:false})
  syncSound()
}

function pause(message){
  stop()
  const which=stepAt(elapsed)
  const title=guided()?'Practice paused':'Flight paused'
  const summary=guided()?stamp(elapsed)+' / 3:00 · '+cueFor(which,camera?settings.count:0)[0]:
    type==='free'?'Free flight · '+Math.round(p.z)+' m':p.hits+' rings collected · '+p.results.length+' passed'
  panel('paused',title,
    (message?'<p>'+message+'</p>':'')+
    '<p class="status">'+summary+'</p>'+
    button('resume','Resume','primary')+replayButton()+
    button('swap',icon(camera?'touch':'camera')+'Switch to '+(camera?'touch':'camera'),'secondary')+
    (guided()?pair(button('previous',which?'Previous cue':'Repeat cue'),button('next',which===cues.length-1?'Repeat last cue':'Next cue')):'')+
    pair(button('learn','How to fly'),button('restart','Restart'))+
    (guided()?button('free','Go to free flight'):button('guided','Start meditation'))+
    (type!=='free'?button('toggleNotes','Ring notes'):'')+
    perfButton()+button('quit','End session','simpleBtn'),()=>resume(camera))
  if(type!=='free'){
    const toggle=$('toggleNotes')
    function refresh(){
      toggle.textContent='Ring notes · '+(notesOn?'On':'Off')
      toggle.setAttribute('aria-pressed',String(notesOn))
    }
    toggle.onclick=()=>{
      notesOn=!notesOn
      try{localStorage.setItem('floviate.flight.ringNotes',notesOn?'on':'off')}catch{}
      refresh()
    }
    refresh()
  }
  bindReplay()
  bindStats()
  $('resume').onclick=dismiss
  $('swap').onclick=()=>resume(!camera)
  $('learn').onclick=()=>help(true)
  $('restart').onclick=()=>begin(type,camera)
  $('quit').onclick=home
  if(guided()){
    $('previous').onclick=()=>{p.ring=null;elapsed=interval*Math.max(0,which-1);resume(camera)}
    $('next').onclick=()=>{p.ring=null;elapsed=interval*Math.min(cues.length-1,which+1);resume(camera)}
    $('free').onclick=()=>begin('free',camera)
  }else $('guided').onclick=()=>begin('guided',camera)
}
function finish(){
  stop()
  const logged=Object.keys(motions).filter(k=>tracker.seen.has(k))
  const recap=logged.length?
    '<p>Movements you practiced</p><ul class="summary">'+logged.map(k=>'<li>✓ '+motions[k]+'</li>').join('')+'</ul>':
    '<p>You let the wings glide. Try a small turn when you’re ready.</p>'
  panel('finished',guided()?'Back on the ground':'Trail complete',
    (guided()?recap:'<p>'+p.hits+' of '+gates.length+' rings · Best streak '+p.longest+'</p>')+
    (sound&&notesOn?melodyMarkup(played):'')+
    replayButton()+button('free','Free flight','primary')+
    button('rings',guided()?'Try the 10-ring challenge':'Try the rings again','secondary')+
    button('again',guided()?'Repeat meditation':'Back to meditation')+perfButton()+floviate,home)
  bindReplay()
  bindStats()
  if(sound&&notesOn&&played.some(Boolean))stopReplay=connectMelody(played)
  $('free').onclick=()=>begin('free',camera)
  $('rings').onclick=()=>begin('rings',camera)
  $('again').onclick=()=>begin('guided',camera)
}

function updateHud(steer){
  const index=stepAt(elapsed)
  const [phase,text,cam,touch,target]=cueFor(index,camera?settings.count:0)
  if(guided()){
    put('clock',stamp(elapsed)+' / 3:00')
    $('progress').value=elapsed
    if(index!==prior){
      put('phase',index<ringTotal?'Ring '+(index+1)+' · '+phase:phase)
      put('words',text)
      put('cue',camera?cam:touch)
      prior=index
    }
    $('cue').dataset.hit=String(Boolean(target && tracker.seen.has(target)))
  }else{
    put('clock',type==='free'?'Free flight':p.hits+' / '+gates.length+' rings')
    $('progress').value=p.results.length
    $('cue').dataset.hit='false'
    put('cue',camera?'Wrists closer to rise · Fingertips closer to dive':'Drag to steer · Hold Boost for speed')
    $('coach').hidden=p.time>6
  }
  if(guided())$('coach').hidden=false
  const move=camera&&(!guided()||elapsed<length-interval)?steer.edgeHint:''
  framing(move)
  put('movement',describe(steer))
  put('height',move?'Slide hand '+move:guided() ?
    (!p.ring?'Coasting':p.ring.passed?(p.ring.through?(sound&&notesOn?'♪ '+noteName(p.ring.index):'Through the ring'):'Gliding'):p.ring.aligned?'On course':'Follow the light') :
    Math.round(p.y)+' m · '+Math.round(p.speed*3.6)+' km/h')
}

let elapsedHud=0
function tick(delta){
  elapsedHud+=delta
  const sample=input(camera)
  // The final spoken cue explicitly asks the flyer to rest their hand.
  // The first eleven cues all have a ring, including the opening glide.
  const watching=camera&&!(guided()&&elapsed>=length-interval)
  const lost=watching&&!sample
  missing=lost?missing+delta:0
  steady=watching&&sample?steady+delta:0
  if(steady>=rearmAfter)chimeArmed=true
  if(!sample)tracker.clear()
  if(lost && missing>=lossGrace){
    if(!frozen){
      frozen=true
      silence()
      notice('')
      trackingHint(true)
      const now=performance.now()
      if(sound && chimeArmed && now-lastChime>=minChimeGap){
        playChime()
        lastChime=now
      }
      chimeArmed=false
    }
    if(missing>14)pause('Camera off. Recenter or continue by touch.')
    return
  }
  if(frozen){
    frozen=false
    trackingHint(false)
    syncSound()
  }
  if(trail)trail.time+=guided()?Math.min(delta,length-elapsed):delta
  const steer=sample||{x:0,y:0,boost:false}
  if(guided()){
    // Keep captions and physical gestures in time, even on a slow device.
    elapsed+=delta
    if(sound && !guide.paused && !guide.seeking && guide.readyState>=2 &&
       Math.abs(guide.currentTime-elapsed)>.68)guide.currentTime=elapsed
    if(elapsed>=length){elapsed=length;trail?.capture(p);finish();return}
    if(sample)tracker.read(steer,Math.min(.1,delta))
  }
  // Keep the original Vril-ya flight response across refresh rates.
  let remaining=Math.min(delta,.18)
  while(remaining>0){
    const step=Math.min(remaining,1/60)
    const event=advance(p,steer,step)
    if(event==='hit'){
      const i=p.results.length-1
      ringHit(i)
      world.flash()
      notice(sound&&notesOn?'♪ '+noteName(i)+' · Ring collected':'Ring collected',1)
    }
    else if(event==='miss')notice('Aim for the next ring',1)
    remaining-=step
  }
  if(guided() && placeRing(p,elapsed)==='through'){
    ringHit(p.ring.index)
    world.flash(true)
  }
  trail?.capture(p)
  if(p.done){finish();return}
  // Screen text changes much less often than the world. Keep steering and ring physics at full speed.
  if(elapsedHud>=.066||indexChanged()){
    updateHud(steer)
    elapsedHud=0
  }
}
function indexChanged(){return guided()&&stepAt(elapsed)!==prior}

function leave(){
  if(mode==='flying')pause()
  else if(mode==='setup')cancelSetup()
  else stop()
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)leave()})
window.addEventListener('pagehide',leave)
bindControls(()=>mode==='flying'&&!camera,()=>{if(mode==='flying')pause()},()=>world.resize())
let slowFrames=0, nextDraw=0
function frame(now){
  requestAnimationFrame(frame)
  if(document.hidden || !world.w || monitor?.open || window.FloviateShare?.active)return
  if(mode!=='flying' && now-previousTime<(mode==='start'?49:500))return
  if(mode==='flying'&&monitor){
    // Limit drawing without accumulating drift on 60, 90 and 120 Hz displays.
    const period=1000/monitor.rate
    if(now+1<nextDraw)return
    nextDraw=nextDraw && now-nextDraw<period ? nextDraw+period : now+period
    if(!frozen)monitor.frame(now)
    else monitor.suspend()
  }else if(mode==='flying'){
    slowFrames=now-previousTime>49?slowFrames+1:Math.max(0,slowFrames-2)
    if(slowFrames>=12 && world.res>.72){
      world.budget=Math.max(.70,world.res*.76)
      world.resize()
      slowFrames=0
    }
  }
  const dt=clamp((now-previousTime)/1000,0,1)
  previousTime=now
  if(mode==='flying')tick(dt)
  if(frozen)return
  world.draw(p,Math.min(.10,dt),mode==='flying'&&!frozen,mode==='start'||(!p.time&&mode!=='flying'))
}
requestAnimationFrame(frame)

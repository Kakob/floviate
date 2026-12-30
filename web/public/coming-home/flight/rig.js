import {startHands,recalibrate,learnGesture} from './hands.js'
import {describe} from './practice.js'

// Shared camera controls for guided practice and the standalone simulator.
const el=id=>document.getElementById(id)
const vid=el('cameraFeed')||el('input'), viewer=el('viewer')||el('viewfinder'), bones=el('bones')||el('skeleton')
const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]
let controller=null, sample=null
// Just the four relative directions and comfortable ranges per palm, until reload.
const profiles=new Map()
export const settings={count:1,sensitivity:1,side:null,profile:null,get personal(){return !!this.profile}}
const moves=['Bank left','Bank right','Go up','Go down']
const handLabel=side=>side==='left'?'Left hand':side==='right'?'Right hand':'One hand'
export const instructions='Prop your phone sideways. Face your palms toward the camera, fingers up and thumbs inward. Bring a pinky edge closer to turn toward that hand, or the thumb edge closer to turn away. Tip fingertips toward the lens to dive, wrists to climb. Pinch thumb and index to power that wing.'
export function fit(){
  if(viewer.hidden || !vid.videoWidth || !vid.videoHeight)return
  const r=vid.videoWidth/vid.videoHeight, box=viewer.parentElement
  const h=Math.min(box.clientHeight,box.clientWidth/r)
  viewer.style.width=h*r+'px'
  viewer.style.height=h+'px'
  const height=Math.round(416/r)
  if(bones.width!==416 || bones.height!==height){bones.width=416;bones.height=height}
}
vid.addEventListener('resize',fit)
window.addEventListener('resize',fit)

function draw(data){
  const c=bones.getContext('2d'), w=bones.width,h=bones.height
  c.clearRect(0,0,w,h)
  if(!data)return
  for(const {points,pinch,side} of data.hands){
    const color=side==='left'?'#75fff1':'#ffe191'
    c.lineWidth=3
    c.strokeStyle=color
    c.beginPath()
    for(const edge of edges)edge.forEach((i,n)=>{
      const p=points[i]
      if(n)c.lineTo(p.x*w,p.y*h)
      else c.moveTo(p.x*w,p.y*h)
    })
    c.stroke()
    points.forEach((p,i)=>{
      if(p.missing)return
      const tip=i===4||i===8
      c.beginPath()
      c.fillStyle=tip?color:'#fff'
      c.arc(p.x*w,p.y*h,tip?(pinch?11:6):3,0,Math.PI*2)
      c.fill()
    })
    // Nothing hangs below the wrist. Only independent wings need labels.
    if(settings.count===1)continue
    const x=(points[0].x+points[9].x)*w/2, y=(points[0].y+points[9].y)*h/2
    c.beginPath()
    c.fillStyle=pinch?color:'#061325e6'
    c.arc(x,y,15,0,Math.PI*2)
    c.fill()
    c.fillStyle=pinch?'#061325':color
    c.font='bold 20px sans-serif'
    c.textAlign='center'
    c.fillText(side==='left'?'L':'R',x,y+7)
  }
}
export function stopTracking(){
  controller?.abort()
  controller=sample=null
  viewer.hidden=true
  draw(null)
  document.body.append(viewer)
}
export function readCamera(){
  return sample?.complete?sample:null
}
export function movePreview(){
  ;(el('mini')||el('trackingHere')).append(viewer)
  if(vid.paused)vid.play().catch(()=>{})
  fit()
}
export function setupMarkup(solo=false){
  return `<div id="rig">
    <div class="sight">
      <div id="preview"></div>
      <b id="camState" role="status">Starting camera…</b>
      <div class="holdLine"><i id="holdProgress"></i></div>
      <label class="chimeOption"><input type="checkbox" id="chimeSetting">Soft chime if tracking pauses</label>
      <small>Video stays on this device.</small>
    </div>
    <div class="tuning">
      ${solo?'<b class="soloRig" id="handName">One hand · Both wings</b>':
        '<div class="toggleRig" role="group" aria-label="Wing control"><button id="oneHand">One hand</button><button id="twoHands">Two hands · Beta</button></div>'}
      <div id="rigHint"></div>
      ${solo?`<div id="gestures" hidden>
        <b id="gesturePrompt" aria-live="polite"></b>
        <div class="gestureSteps" role="group" aria-label="Your gestures">
          ${['Left','Right','Up','Down'].map((name,i)=>'<button type="button" id="redo'+i+'" aria-label="Redo '+moves[i].toLowerCase()+'">'+name+'</button>').join('')}
        </div>
        <small id="gestureHelp"></small>
      </div>`:''}
      <div id="sensitivity">
        <label for="gain">Sensitivity <output id="gainValue" for="gain"></output></label>
        <input id="gain" min="0.5" max="2.5" step="0.1" type="range" value="${settings.sensitivity}">
      </div>
      <button id="start" class="primary">Start calibration</button>
      <div class="rigActions">
        ${solo?'<button id="teach" type="button">Teach my gestures</button>':''}
        <button id="instead">${solo?'Use touch':'Use touch instead'}</button>
      </div>
    </div>
  </div>`
}
// A brief return to neutral separates demonstrations without screen taps.
// Partial lessons are discarded on cancel. Redo always works on a copy.
function gestureLesson(side,redo){
  const examples=redo==null ? [] : profiles.get(side).examples.slice()
  let index=redo??0, phase='rest', hold=[], since=0,last=0,conflict=null
  let filtered=null,previousTime=0
  function read(data,now){
    const h=data?.hands[0]
    const pause=message=>{hold=[];return {message,progress:0}}
    if(!h || (side&&side!==h.side))return pause(side?'Show your '+side+' palm':'Show one open palm')
    if(data.pinch)return pause('Open your fingers · Pinch is boost')
    if(h.guarded||!h.clear)
      return pause('Keep your whole hand in view')
    if(!side)side=h.side
    const raw=phase==='rest'?h.shape:h.motion
    if(!raw)return pause('Hold your palm still')
    // Stabilize the hold detector only. Learn from the median of the
    // original samples, not the transition into the movement.
    const alpha=1-Math.exp(-(now-previousTime)/78)
    previousTime=now
    const vector=filtered=filtered?raw.map((v,i)=>filtered[i]+alpha*(v-filtered[i])):raw
    const length=Math.hypot(...vector)
    if(phase==='return' && length>.085)return pause('Return to your resting pose')
    if(phase==='move' && length<.10)return pause('Show your movement, then hold')
    if(conflict!=null){
      if(learnGesture(vector,examples,index).conflict===conflict)
        return pause('Too close to “'+moves[conflict]+'” · Try another pose')
      conflict=null
    }
    const tolerance=phase==='rest' ? .10 : Math.max(.095,Math.min(.18,.28*length))
    if(now-last>360 || (hold.length && Math.hypot(...vector.map((v,i)=>v-hold[0].vector[i]))>tolerance))hold=[]
    if(!hold.length)since=now
    last=now
    hold.push({vector,raw,h})
    const returning=phase==='return'
    const progress=Math.min(1,(now-since)/(returning?240:600),hold.length/(returning?3:5))
    if(progress<1)return {progress,message:returning?'Steady at center':'Hold steady'}
    filtered=null
    if(phase==='rest'){
      if(!recalibrate(hold.map(s=>[s.h]),false))return pause('Hold still to center')
    }else if(!returning){
      const delta=vector.map((_,i)=>hold.map(s=>s.raw[i]).sort((a,b)=>a-b)[Math.floor(hold.length/2)])
      const match=learnGesture(delta,examples,index)
      if(match.tooSmall)return pause('Try a slightly larger motion')
      if(match.conflict!=null){
        conflict=match.conflict
        return pause('Too close to “'+moves[conflict]+'” · Try another pose')
      }
      examples[index]=match.gesture
      if(redo!=null||index===3)return {profile:{side,examples}}
      phase='return'
      return pause(moves[index]+' learned · Return to center')
    }
    if(returning)index++
    phase='move'
    return pause('Show your movement, then hold')
  }
  return {read,get side(){return side},get phase(){return phase},get index(){return index},redo}
}

export function setupCamera(onLaunch,onTouch,onError,prepare=()=>{}){
  stopTracking()
  const session=controller=new AbortController()
  const status=msg=>{
    if(!session.signal.aborted && el('camState') && el('camState').textContent!==msg)el('camState').textContent=msg
  }
  const fail=err=>{if(!session.signal.aborted)onError(err)}
  el('preview').append(viewer)
  viewer.hidden=false
  viewer.style.width=viewer.style.height='100%'
  let armed=false,started=false,anchor=null,last=0,since=0,frames=[],trialSide=null
  function reset(){
    anchor=null
    frames=[]
    el('holdProgress').style.width='0%'
  }
  function select(count){
    settings.count=count
    settings.side=trialSide=null
    settings.profile=null
    const both=count===2
    el('twoHands')?.setAttribute('aria-pressed',String(both))
    el('oneHand')?.setAttribute('aria-pressed',String(!both))
    el('rigHint').textContent=both?
      'Turn your phone sideways. Hold both palms up to the lens, thumbs inward. Each hand steers one wing.':
      solo?'Show either palm, fingers up. Hold still to try the controls before takeoff.':
      'Rest your elbow. Leave space around your thumb. If you see an arrow, slide your hand that way.'
    reset()
    armed=false
    el('start').disabled=false
    el('start').textContent=solo?'Center & fly':'Start calibration'
  }
  const solo=!el('twoHands')
  select(solo?1:settings.count)
  let lesson=null,shownStep=''
  function showHand(side){
    settings.side=side
    settings.profile=profiles.get(side)||null
    el('handName').textContent=handLabel(side)+(settings.personal?' · My gestures':' · Both wings')
    const [left,right]=side==='left'?['Pinky','Thumb']:['Thumb','Pinky']
    el('rigHint').textContent=side?left+' closer turns left. '+right+' closer turns right. Wrist closer to rise, fingertips closer to dive.':
      'Show either palm, fingers up. Hold still to try the controls before takeoff.'
    el('rigHint').hidden=settings.personal
    el('gestures').hidden=!settings.personal
    el('teach').textContent=settings.personal?'Use defaults':'Teach my gestures'
    el('sensitivity').hidden=false
    el('start').hidden=false
    el('start').disabled=false
    el('start').textContent='Center & fly'
    if(settings.personal){
      el('gesturePrompt').textContent='Try your moves'
      el('gestureHelp').textContent='Tap a direction to redo it. Kept in this tab until reload.'
      moves.forEach((_,i)=>{
        const b=el('redo'+i)
        b.disabled=false
        b.className='learned'
      })
    }
  }
  function prompt(){
    const {phase,index,side,redo}=lesson,step=phase+index+side
    if(shownStep===step)return
    shownStep=step
    const rest=phase==='rest',moving=phase==='move'
    el('handName').textContent=handLabel(side)+' · '+(rest?'Set center':redo!=null?'Redo':(index+1)+' of 4')
    el('gesturePrompt').textContent=rest?'Rest your hand':moving?moves[index]:'Return to center'
    el('gestureHelp').textContent=rest?(redo==null?'Hold your natural glide with fingers up. Then show four poses.':'Hold your resting pose before repeating the movement.'):
      moving?'Tilt your palm, wrist or fingers your way. Hold the pose until the bar fills.':
      'Relax back into the pose you started with.'
    moves.forEach((_,i)=>{
      const b=el('redo'+i)
      b.disabled=true
      const done=redo!=null ? i!==redo : i<index||(phase==='return'&&i===index)
      b.className=moving&&i===index?'learning':done?'learned':''
    })
  }
  function teach(index){
    if(armed||started||lesson)return
    lesson=gestureLesson(index==null?sample?.hands[0]?.side:settings.side,index)
    shownStep=''
    reset()
    el('rigHint').hidden=el('sensitivity').hidden=el('start').hidden=true
    el('gestures').hidden=false
    el('teach').textContent='Cancel'
    prompt()
    status('Hold your palm still')
  }
  if(solo){
    moves.forEach((_,i)=>{el('redo'+i).onclick=()=>teach(i)})
    el('teach').onclick=()=>{
      if(started)return
      if(!armed&&!lesson&&!settings.personal)return teach()
      if(!armed&&!lesson)profiles.delete(settings.side)
      armed=false
      lesson=null
      trialSide=null
      reset()
      showHand(settings.side)
      status('Hold still to try steering')
    }
  }
  if(!solo){
    el('twoHands').onclick=()=>select(2)
    el('oneHand').onclick=()=>select(1)
  }
  el('gain').oninput=()=>{
    settings.sensitivity=Number(el('gain').value)
    el('gainValue').textContent=settings.sensitivity.toFixed(1)+'×'
    reset()
  }
  el('gain').oninput()
  el('instead').onclick=onTouch
  el('start').onclick=()=>{
    if(lesson||armed||started)return
    prepare()
    armed=true
    if(solo){
      el('teach').textContent='Cancel'
      el('gestures').hidden=true
      el('rigHint').hidden=false
      el('rigHint').textContent='Rest your hand in your usual glide position.'
    }
    el('start').textContent='Hold steady to fly'
    el('start').disabled=true
    reset()
  }
  function receive(data){
    if(session.signal.aborted)return
    if(viewer.style.width==='100%')fit()
    sample=data
    draw(data)
    if(started)return
    if(lesson){
      const result=lesson.read(data,performance.now())
      if(!result.profile){
        prompt()
        status(result.message)
        el('holdProgress').style.width=100*result.progress+'%'
      }else{
        const profile=result.profile
        profiles.set(profile.side,profile)
        lesson=null
        reset()
        showHand(profile.side)
        trialSide=profile.side
        status('Ready · Try your gestures')
      }
      return
    }
    const both=settings.count===2
    const side=data?.hands[0]?.side
    if(solo && side && side!==settings.side){
      if(armed && settings.side){
        reset()
        status('Show your '+settings.side+' hand or cancel')
        return
      }
      trialSide=null
      reset()
      showHand(side)
      if(armed){
        el('teach').textContent='Cancel'
        el('start').textContent='Hold steady to fly'
        el('start').disabled=true
        el('gestures').hidden=true
      }
    }
    // Use the actual steering output while the guide is still paused.
    // Preview calibration never locks the user to the first hand shown.
    if(solo && !armed && side && trialSide===side){
      const motion=describe(data)
      status(motion==='Gliding'?(data.edgeHint?'Slide hand '+data.edgeHint:settings.personal?'Gliding · Try your moves':'Gliding · Try a tilt'):motion)
      el('holdProgress').style.width=100*Math.max(Math.abs(data.x),Math.abs(data.y),data.boost)+'%'
      return
    }
    if(!data?.complete || data.pinch){
      reset()
      status(!data ? (both?'Show both palms and wrists':'Show one palm and wrist'):
        !data.complete ? 'Show your '+(data.hands[0].side==='left'?'right':'left')+' palm too':
        'Relax and open your fingers')
      return
    }
    if(settings.personal && !data.hands[0].clear){
      reset()
      status('Keep your whole hand in view')
      return
    }
    if(data.hands.some(h=>h.points.some((p,i)=>(i===0||i>4)&&(p.x<0||p.y<0||p.x>1||p.y>1)))){
      reset()
      status('Keep fingertips and wrists in view')
      return
    }
    if(!armed && !solo){
      status(data.edgeHint?'Slide your hand '+data.edgeHint:both?'Both hands in view':'Hand in view')
      return
    }
    if(armed && settings.personal && trialSide===side && Math.max(Math.abs(data.x),Math.abs(data.y))>.35){
      reset()
      status('Relax into your resting pose')
      return
    }
    const now=performance.now()
    const shifted=h=>{
      const a=anchor?.[h.side]
      return !a||Math.abs(h.roll-a.roll)>.18||Math.abs(h.pitch-a.pitch)>.18||Math.abs(h.edge-a.edge)>.23
    }
    if(now-last>2400||data.hands.some(shifted)){
      reset()
      anchor=Object.fromEntries(data.hands.map(h=>[h.side,h]))
      since=now
    }
    last=now
    frames.push(data.hands)
    const progress=Math.min((now-since)/(armed?1600:800),frames.length/5,1)
    el('holdProgress').style.width=(100*progress)+'%'
    status(armed?'Hold still · Takeoff in '+Math.max(1,Math.ceil((1-progress)*1.6)):'Hold still to try steering')
    if(progress===1 && recalibrate(frames,armed)){
      if(!armed){
        trialSide=side
        reset()
        status(settings.personal?'Gliding · Try your moves':'Gliding · Try a tilt')
        return
      }
      started=true
      frames=[]
      onLaunch()
    }
  }
  startHands(vid,receive,status,session.signal,fail,settings,solo).catch(fail)
}

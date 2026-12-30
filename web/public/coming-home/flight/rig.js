import {startHands,recalibrate} from './hands.js'
import {describe} from './practice.js'

// Shared camera controls for guided practice and the standalone simulator.
const el=id=>document.getElementById(id)
const vid=el('cameraFeed')||el('input'), viewer=el('viewer')||el('viewfinder'), bones=el('bones')||el('skeleton')
const edges=[[0,1,2,3,4],[0,5,6,7,8],[5,9,10,11,12],[9,13,14,15,16],[13,17,18,19,20],[0,17]]
let controller=null, sample=null
export const settings={count:1,sensitivity:1,side:null}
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
      <label for="gain">Sensitivity <output id="gainValue" for="gain"></output></label>
      <input id="gain" min="0.5" max="2.5" step="0.1" type="range" value="${settings.sensitivity}">
      <button id="start" class="primary">Start calibration</button>
      <button id="instead">Use touch instead</button>
    </div>
  </div>`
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
    prepare()
    armed=true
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
    const both=settings.count===2
    const side=data?.hands[0]?.side
    if(solo && side && side!==settings.side){
      settings.side=side
      trialSide=null
      reset()
      el('handName').textContent=(side==='left'?'Left':'Right')+' hand · Both wings'
      const [left,right]=side==='left'?['Pinky','Thumb']:['Thumb','Pinky']
      el('rigHint').textContent=left+' closer turns left. '+right+' closer turns right. Wrist closer to rise, fingertips closer to dive.'
    }
    // Use the actual steering output while the guide is still paused.
    // Preview calibration never locks the user to the first hand shown.
    if(solo && !armed && side && trialSide===side){
      const motion=describe(data)
      status(motion==='Gliding'?(data.edgeHint?'Slide hand '+data.edgeHint:'Gliding · Try a tilt'):motion)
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
    if(data.hands.some(h=>h.points.some((p,i)=>(i===0||i>4)&&(p.x<0||p.y<0||p.x>1||p.y>1)))){
      reset()
      status('Keep fingertips and wrists in view')
      return
    }
    if(!armed && !solo){
      status(data.edgeHint?'Slide your hand '+data.edgeHint:both?'Both hands in view':'Hand in view')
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
        status('Gliding · Try a tilt')
        return
      }
      started=true
      frames=[]
      onLaunch()
    }
  }
  startHands(vid,receive,status,session.signal,fail,settings,solo).catch(fail)
}

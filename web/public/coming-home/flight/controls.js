import {clamp} from './flight.js'
import {readCamera} from './rig.js'

const el=id=>document.getElementById(id),pad=el('pad')
const keys=new Set()
let hold=null, steering=null, base, x=0, y=0

export function resetInput(){
  keys.clear()
  hold=steering=null
  x=y=0
  pad.firstElementChild.style.transform=''
  el('boost').setAttribute('aria-pressed','false')
}

export function input(camera){
  if(camera)return readCamera()
  const key=(direction,letter)=>Number(keys.has('Arrow'+direction)||keys.has('Key'+letter))
  const steer={
    x:key('Right','D')-key('Left','A')||x,
    y:key('Up','W')-key('Down','S')||y,
    boost:hold!==null||keys.has('Space')
  }
  pad.firstElementChild.style.transform='translate('+steer.x*22+'px,'+(-steer.y*22)+'px)'
  el('boost').setAttribute('aria-pressed',String(steer.boost))
  return steer
}
export function bindControls(canSteer,pause,resize){
  const canvas=el('world'),boost=el('boost')
  canvas.addEventListener('pointerdown',e=>{
    if(!canSteer() || steering!==null || e.button!==0)return
    e.preventDefault()
    steering=e.pointerId
    canvas.setPointerCapture(steering)
    base=[e.clientX,e.clientY]
  })
  canvas.addEventListener('pointermove',e=>{
    if(e.pointerId!==steering)return
    const radius=clamp(canvas.clientWidth*.14,44,82)
    x=(e.clientX-base[0])/radius
    y=(base[1]-e.clientY)/radius
    const len=Math.max(1,Math.hypot(x,y))
    x/=len
    y/=len
  })
  boost.addEventListener('pointerdown',e=>{
    if(!canSteer() || hold!==null || e.button!==0)return
    e.preventDefault()
    hold=e.pointerId
    boost.setPointerCapture(hold)
  })
  for(const name of ['pointerup','pointercancel','lostpointercapture']){
    window.addEventListener(name,e=>{
      if(e.pointerId===steering){steering=null;x=y=0}
      if(e.pointerId===hold)hold=null
    })
  }
  const codes=['ArrowUp','ArrowDown','ArrowLeft','ArrowRight','KeyW','KeyA','KeyS','KeyD','Space']
  window.addEventListener('keydown',e=>{
    if(e.metaKey||e.ctrlKey||e.altKey||el('sheet').open||globalThis.FloviatePerf?.open)return
    if(['KeyP','Escape'].includes(e.code)&&!e.repeat){pause();return}
    if(canSteer()&&codes.includes(e.code)){
      if(e.code==='Space'&&document.activeElement?.matches('button:not(#boost)'))return
      e.preventDefault()
      keys.add(e.code)
    }
  })
  window.addEventListener('keyup',e=>keys.delete(e.code))
  window.addEventListener('blur',resetInput)
  window.addEventListener('resize',()=>{resetInput();resize()})
}

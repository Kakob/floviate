import {step, angles, bank} from './practices.mjs'
import {picture, petal} from './art.js'

const $ = id => document.getElementById(id)
const clamp = (x,min,max) => Math.max(min, Math.min(x,max))

function counter(label,value,min,max,changeBy,unit,button) {
  return `<div class="setting">
    <button class="round" id="less" aria-label="Decrease ${label}">−</button>
    <input id="number" type="number" inputmode="${changeBy===1?'numeric':'decimal'}" min="${min}" max="${max}" step="${changeBy}" value="${value}" aria-label="${label} ${unit}">
    <button class="round" id="more" aria-label="Increase ${label}">+</button>
    ${button}
  </div>`
}

// Only a number is adjustable. The visible line always reflects the value used.
function adjust(initial,min,max,by,draw) {
  const field=$('number')
  let value=initial
  function update(raw, commit) {
    if(Number.isFinite(raw))value=clamp(Number((Math.round(raw/by)*by).toFixed(2)),min,max)
    if(commit)field.value=value
    $('less').disabled=value<=min
    $('more').disabled=value>=max
    draw(value)
  }
  field.oninput=()=>update(field.valueAsNumber,false)
  field.onchange=()=>update(field.valueAsNumber,true)
  field.onblur=()=>update(field.valueAsNumber,true)
  field.onkeydown=e=>{if(e.key==='Enter')field.blur()}
  $('less').onclick=()=>update(value-by,true)
  $('more').onclick=()=>update(value+by,true)
  update(value,true)
  return ()=>value
}

function halfway(tools, still) {
  tools.innerHTML=`<code><span class="var">x</span> += (star - x) / <strong>2</strong></code>
    <div class="setting"><button class="secondary" id="reset">Reset</button>
    <button class="primary" id="advance">Step</button></div>
    <output id="result"></output>`
  let x=0
  const orb=$('orb')
  function show(){
    const coords=`${-190+x*3.8}px, ${28-x*.88}px`
    orb.style.transition=still()||!x?'none':'transform 850ms cubic-bezier(.22,.76,.33,1)'
    orb.style.transform='translate('+coords+')'
    $('result').textContent='Light at '+Number(x.toFixed(5))+' · Star at 100'
    $('reset').disabled=x===0
  }
  $('advance').onclick=()=>{
    if(x>99.999){$('reset').click();return}
    $('trail').insertAdjacentHTML('beforeend',`<circle cx="${-190+x*3.8}" cy="${28-x*.88}" r="3" fill="#95ffe1"/>`)
    x=step(x)
    if(x>99.999)$('advance').textContent='Try again'
    show()
  }
  $('reset').onclick=()=>{
    x=0
    $('trail').replaceChildren()
    $('advance').textContent='Step'
    show()
  }
  show()
}

function blossom(tools,still) {
  tools.innerHTML=`<code><span class="var">angle</span> += <strong id="angle"></strong> <span class="hint">// degrees</span></code>
    ${counter('angle',30,1,359,1,'in degrees','<button class="primary" id="run">Run</button>')}
    <output id="result">12 petals in view · Run draws 72</output>`
  const turn=adjust(30,1,359,1,n=>$('angle').textContent=n)
  const petals=$('petals')
  let timer
  $('run').onclick=()=>{
    clearInterval(timer)
    const angle=turn(), turns=angles(angle)
    const output=$('result')
    petals.replaceChildren()
    let i=0
    const draw=()=>{
      petals.insertAdjacentHTML('beforeend',petal(turns[i++]))
      if(i===turns.length){
        clearInterval(timer)
        output.textContent=`72 petals at ${angle}° · ${new Set(turns).size} distinct positions`
      }
    }
    if(still()){
      turns.forEach(draw)
    }else{
      output.textContent=`Drawing 72 petals at ${angle}°…`
      draw()
      timer=setInterval(draw,68)
    }
  }
  return ()=>clearInterval(timer)
}

function steering(tools, still) {
  tools.innerHTML=`<code><span class="var">gain</span> = edge ? <strong id="gain"></strong> : 1</code>
    ${counter('edge strength',.85,.05,1,.05,'','<button id="level" class="secondary">Center</button>')}
    <p class="hint">Slide across the sky. Beyond the dotted lines, the number sets your steering strength.</p>`
  const scene=$('scene'), glider=$('glider')
  scene.setAttribute('role','slider')
  scene.setAttribute('aria-label','Steer the glider')
  scene.setAttribute('aria-valuemin','-100')
  scene.setAttribute('aria-valuemax','100')
  scene.tabIndex=0
  let x=0, factor=.85, pointer=null
  function move(next){
    x=clamp(next,-1,1)
    const {degrees,edge}=bank(x,factor)
    glider.style.transition=still()?'none':x?'transform 95ms linear':'transform 650ms ease-out'
    glider.style.transform=`translate(${x*158}px, 0px) rotate(${degrees}deg)`
    $('gain').style.textDecoration=edge?'underline':'none'
    scene.setAttribute('aria-valuenow',Math.round(x*100))
    scene.setAttribute('aria-valuetext',x?Math.abs(Math.round(degrees))+' degrees '+(x<0?'left':'right')+(edge?', at edge':''):'Level')
  }
  adjust(.85,.05,1,.05,n=>{
    factor=n
    $('gain').textContent=n.toFixed(2)
    move(x)
  })
  function slide(e){
    const box=scene.getBoundingClientRect()
    const half=Math.min(box.width/2,box.height*260/280)
    move((e.clientX-box.left-box.width/2)/half)
  }
  scene.onpointerdown=e=>{
    if(pointer!==null)return
    pointer=e.pointerId
    scene.setPointerCapture(pointer)
    slide(e)
  }
  scene.onpointermove=e=>{if(pointer===e.pointerId)slide(e)}
  scene.onlostpointercapture=()=>{pointer=null;move(0)}
  scene.onkeydown=e=>{
    if(['ArrowLeft','ArrowRight','Home','End',' '].includes(e.key)){
      e.preventDefault()
      move(({ArrowLeft:x-.1, ArrowRight:x+.1, Home:-1, End:1, ' ':0})[e.key])
    }
  }
  $('level').onclick=()=>move(0)
  return ()=>{
    scene.onpointerdown=scene.onpointermove=scene.onlostpointercapture=scene.onkeydown=null
    for(const key of ['role','aria-label','aria-valuemin','aria-valuemax','aria-valuenow','aria-valuetext','tabindex'])scene.removeAttribute(key)
  }
}

function focus(tools){
  tools.innerHTML=`<input id="line" aria-label="Optional line of code to contemplate" value="const next = now + 1" spellcheck="false" autocapitalize="off" autocorrect="off" autocomplete="off" maxlength="160" placeholder="Rest with a line of your own">
    <p class="hint">Edit this line or look at your own code. Text stays here, never runs and clears when you leave.</p>`
}

export function experiment(kind,still){
  const scene=$('scene'),tools=$('tools')
  scene.dataset.kind=kind
  scene.innerHTML=picture(kind)
  const dispose=({click:halfway,bloom:blossom,flight:steering,focus})[kind](tools,still)
  return ()=>{
    dispose?.()
    tools.replaceChildren()
    scene.replaceChildren()
  }
}

// Repetition counts are derived from the actual order, including custom
// lengths and the selected story. A whole sweep commits one undoable edit.
const mixRows=new Map(), steps=6
let mixGesture=null
function setPieceCount(kind,count){
  if(!Object.hasOwn(types,kind)||!Number.isInteger(count)||held)return
  const {min,max,n}=limits(prefs.pieces,kind)
  if(count<min)notice('Keep at least one piece in the session.')
  if(count>max)notice('That would take the session over one hour.')
  count=Math.max(min,Math.min(max,count))
  if(count===n)return
  const xs=resizedPieces(kind,count)
  commit(xs)
  say(types[kind].label+', '+count+' in the session')
}
function setupMix(){
  for(const [kind,style] of Object.entries(types)){
    const row=item('div','','mixRow')
    row.style.setProperty('--tone',style.color)
    const label=tool('mixName',style.icon,'Manage '+style.label,()=>setOpenKind(openKind===kind?null:kind,true),style.label)
    label.append(icon('down'))
    const panel=item('div','','kindPanel')
    panel.id='manage-'+kind
    panel.style.setProperty('--tone',style.color)
    panel.hidden=true
    label.setAttribute('aria-controls',panel.id)
    label.setAttribute('aria-expanded','false')
    label.id='kind-'+kind
    const slider=item('div','','lights')
    slider.setAttribute('role','slider')
    slider.tabIndex=0
    slider.setAttribute('aria-labelledby',label.id)
    slider.setAttribute('aria-describedby','mixHelp')
    slider.setAttribute('aria-orientation','horizontal')
    slider.dataset.kind=kind
    for(let n=1;n<=steps;n++){
      const segment=item('i')
      segment.setAttribute('aria-hidden','true')
      slider.append(segment)
    }
    const exact=item('label','','exact')
    const select=item('select')
    select.setAttribute('aria-label','Exact amount of '+style.label.toLowerCase())
    select.onchange=()=>setPieceCount(kind,+select.value)
    const number=item('span')
    number.setAttribute('aria-hidden','true')
    exact.append(number,icon('down'),select)
    const timing=item('small','','mixTime')
    const plus=tool('quickAdd','more','Add one '+style.label,()=>addOccurrence(kind))
    row.append(label,slider,exact,timing,plus)
    $('blend').append(row,panel)
    mixRows.set(kind,{row,slider,select,number,timing,label,panel,plus})
    row.onpointerdown=e=>beginMix(e,kind)
    row.onpointermove=e=>sweepMix(e,kind)
    row.onpointerup=e=>finishMix(e)
    row.onlostpointercapture=row.onpointercancel=e=>finishMix(e,true)
    slider.onkeydown=e=>{
      if(mixGesture||held)return
      const {min,max,n}=limits(prefs.pieces,kind)
      const key={ArrowRight:n+1,ArrowUp:n+1,ArrowDown:n-1,ArrowLeft:n-1,Home:min,End:max,PageUp:n+5,PageDown:n-5}[e.key]
      if(key===undefined)return
      e.preventDefault()
      setPieceCount(kind,key)
    }
  }
  $('append').append(tool('insertMenu','more','Add pieces at end',()=>openAdd(prefs.pieces.length),'Add pieces at end'))
  const jumpTo=(heading,box)=>{
    $(heading).focus({preventScroll:true})
    $(box).scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'})
  }
  $('goOrder').onclick=()=>jumpTo('orderTitle','orderHead')
  $('goMix').onclick=()=>jumpTo('buildTitle','builder')
}
// The miniature scores and the player share their piece lengths. Show the
// position of each breath even before someone replaces their current mix.
function setupPresets(){
  for(const [name,{title}] of Object.entries(shortPresets)){
    const parts=arrangementSteps(name), times=[]
    const strip=item('span','','miniScore')
    strip.setAttribute('aria-hidden','true')
    let at=0
    for(const part of parts){
      const band=item('i','',isBreath(part)?'guided':'')
      band.style.flexGrow=part.seconds
      band.style.setProperty('--tone',types[part.kind].color)
      if(isBreath(part))times.push(fmt(at))
      strip.append(band)
      at+=part.seconds
    }
    const button=item('button')
    button.dataset.shape=name
    button.title=title+' · '+fmt(at)+' · '+times.length+' guided breaths at '+times.join(', ')
    button.setAttribute('aria-label',button.title)
    button.append(item('b',title),strip,item('small',times.length+' breaths'))
    $('shortShapes').append(button)
  }
  for(const button of document.querySelectorAll('[data-shape]'))
    button.onclick=()=>loadPreset(button.dataset.shape,button.title||button.textContent)
}
// The first six positions are single-piece steps. High counts can be set
// directly using a native numeric picker, including on small touch screens.
function paintMix(view,draft=false){
  const count=view.parts.length
  const shape=exampleShape(view.parts)
  for(const b of document.querySelectorAll('[data-shape]'))b.setAttribute('aria-pressed',b.dataset.shape===shape)
  $('timingHint').textContent=shortPresets[shape]||shape==='original'
    ?'Guided breath'+(shape==='original'?'':'s')+' at '+view.parts.filter(isBreath).map(x=>fmt(x.start)).join(' · ')
    :'Blue lights mark each guided breath.'
  $('summary').textContent=count+(count===1?' piece':' pieces')+' · '+fmt(view.total)
  for(const [kind,ui] of mixRows){
    const {min,max,n}=limits(view.parts,kind)
    const {row,slider,select,number,timing}=ui
    const secs=timeOf(ofKind(view.parts,kind))
    timing.textContent=fmt(secs)
    ui.plus.disabled=n>=max
    row.classList.toggle('empty',!n)
    number.textContent=String(n)
    slider.setAttribute('aria-valuemin',min)
    slider.setAttribute('aria-valuemax',max)
    slider.setAttribute('aria-valuenow',n)
    slider.setAttribute('aria-valuetext',n+(n===1?' piece':' pieces')+', '+fmt(secs))
    for(const [i,segment] of Array.from(slider.children).entries()){
      segment.classList.toggle('lit',i<n)
      segment.classList.toggle('edge',i===Math.min(n,steps)-1)
      segment.classList.toggle('blocked',i>=max)
    }
    if(draft)continue
    const limit=voiceLimit(prefs,kind)
    if(select.dataset.min!==String(min)||select.dataset.max!==String(max)||select.dataset.limit!==String(limit)){
      if(select.dataset.limit!==String(limit))select.replaceChildren()
      select.dataset.limit=String(limit)
      // Preserve the select and slider nodes to retain focus during edits.
      select.dataset.min=min;select.dataset.max=max
      if(select.options.length&&select.options[0].value!==String(min))select.replaceChildren()
      const size=max-min+1
      if(select.options.length>size)select.length=size
      const options=document.createDocumentFragment()
      for(let i=min+select.options.length;i<=max;i++){
        const opt=item('option',i+(i===1?' piece':' pieces')+(i>limit?' · includes reading':''))
        opt.value=i;options.append(opt)
      }
      select.append(options)
    }
    select.value=n
  }
}
// A tap picks a particular segment. A drag adjusts the current amount
// by distance, including from an unlit segment.
function beginMix(e,kind){
  if(!e.isPrimary||e.button!==0||held||mixGesture||e.target.closest('.exact,button'))return
  const {row,slider}=mixRows.get(kind)
  const {n,min,max}=limits(prefs.pieces,kind)
  const rect=slider.getBoundingClientRect(), pitch=rect.width/steps
  if(!pitch)return
  const tapped=slider.contains(e.target)?Math.min(steps,Math.max(1,1+Math.floor((e.clientX-rect.left)/pitch))):0
  mixGesture={kind,row,slider,ptr:e.pointerId,x:e.clientX,y:e.clientY,lastX:e.clientX,
    n,min,max,value:n,level:n,pitch,tapped,slop:e.pointerType==='touch'?7:4,
    base:prefs,variants:new Map([[n,prefs.pieces]])}
  row.setPointerCapture(e.pointerId)
}
function previewAmount(h,value){
  value=Math.max(h.min,Math.min(h.max,value))
  if(value===h.value)return
  h.value=value
  // Keep piece IDs stable while sliding back and forth.
  let seed=h.base.pieces
  if(value>h.n){
    for(let i=h.n+1;i<=value;i++){
      if(!h.variants.has(i))h.variants.set(i,resizedPieces(h.kind,i,seed))
      seed=h.variants.get(i)
    }
  }else if(!h.variants.has(value))h.variants.set(value,resizedPieces(h.kind,value))
  h.draft=makePlan(arranged(h.base,h.variants.get(value)))
  displayDraft(h)
}
function displayDraft(h){
  paintMix(h.draft,true)
  if(openKind===h.kind)refreshManager(h.draft)
  drawWave(h.draft,true)
  displayHead(remapTime(plan,h.draft,position()),h.draft.total)
  const info=$('spanInfo')
  info.style.color=types[h.kind].color
  info.textContent=types[h.kind].label+' · '+h.value+(h.value===1?' piece':' pieces')+' · '+fmt(timeOf(ofKind(h.draft.parts,h.kind)))
  info.hidden=false
  for(const [i,x] of h.draft.parts.entries())if(x.kind===h.kind)$('divisions').children[i].classList.add('chosen')
}
function sweepMix(e,kind){
  const h=mixGesture
  if(!h||h.ptr!==e.pointerId||h.kind!==kind||h.scrolling||h.base!==prefs)return
  if(!h.sweeping){
    const dx=e.clientX-h.x,dy=Math.abs(e.clientY-h.y)
    if(Math.max(Math.abs(dx),dy)<h.slop)return
    // Once the finger starts scrolling, don't reinterpret diagonal movement
    // as an edit. Native pan-y and pinch zoom stay available on every row.
    if(dy>=Math.abs(dx)){h.scrolling=true;return}
    h.sweeping=true
    h.slider.classList.add('touching')
    if(dx>0&&h.tapped===1&&!h.n)h.level=1
  }
  const delta=(e.clientX-h.lastX)/h.pitch
  h.lastX=e.clientX
  // Absorb excess travel at the ends, so reversing direction reacts immediately.
  h.level=Math.max(h.min,Math.min(h.max,h.level+delta))
  const percent=Math.min(100,h.level/steps*100)
  h.slider.style.setProperty('--head',percent+'%')
  const next=Math.round(h.level)
  if(next===h.value)return
  if(!h.draft){
    h.playing=!audio.paused||resumeAfterEdit
    audio.pause();resumeAfterEdit=false
  }
  previewAmount(h,next)
}
function finishMix(e,cancel=false){
  const h=mixGesture
  if(!h||(e&&e.pointerId!==h.ptr))return
  // A quick flick can finish between two pointermove events.
  if(!cancel&&e)sweepMix(e,h.kind)
  mixGesture=null
  h.slider.classList.remove('touching')
  h.slider.style.removeProperty('--head')
  if(h.row.hasPointerCapture(h.ptr))h.row.releasePointerCapture(h.ptr)
  if(h.base!==prefs||h.scrolling)return
  if(!h.sweeping){
    if(!cancel&&h.tapped)setPieceCount(h.kind,h.tapped===Math.min(h.n,steps)?h.n-1:h.tapped)
    return
  }
  if(!h.draft)return
  if(!cancel&&h.value!==h.n){
    resumeAfterEdit=h.playing
    commit(h.variants.get(h.value))
    say(types[h.kind].label+', '+h.value+' in the session')
    return
  }
  paintMix(plan);refreshManager();drawWave();update(progress)
  if(h.playing){if(ready)start();else resumeAfterEdit=true}
}
window.addEventListener('blur',()=>finishMix(null,true))
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&mixGesture){
    e.preventDefault();e.stopImmediatePropagation()
    finishMix(null,true)
  }
},true)

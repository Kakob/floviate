// Keep an editable arrangement in the same document as the player. Each edit
// is a single undo step. Selections and playback use stable piece IDs.
const stack=$('stack'), past=[], future=[]
let selected=null, playingId=null, held=null
const selection=()=>plan.parts.find(x=>x.id===selected)
const say=text=>{$('result').textContent=text}
function rememberChange(prev,next){
  if(prev===next)return
  past.push({value:prev,selected})
  if(past.length>60)past.shift()
  future.length=0
}
function travel(from,to){
  if(!from.length||held||mixGesture)return
  const entry=from.pop()
  to.push({value:prefs,selected})
  selected=entry.selected
  install({...entry.value,cc:prefs.cc},{keep:true,history:false})
}
$('undo').onclick=()=>travel(past,future)
$('redo').onclick=()=>travel(future,past)
$('reset').onclick=()=>loadPreset('original','Original 3-minute session')
function withinLimit(xs){
  if(timeOf(xs)<=maxSeconds)return true
  notice('One hour is the limit. Shorten a piece to make room.')
  return false
}
function commit(xs,focus=selected){
  if(!xs.length||!withinLimit(xs))return
  selected=focus
  install(arranged(prefs,xs),{keep:true})
}
function insertAt(xs,i,x){
  const copy=xs.slice();copy.splice(i,0,x);return copy
}
function sceneSpot(xs){
  const last=xs.findLastIndex(isScene)
  if(last>=0)return last+1
  const end=xs.findIndex(x=>['listen','message','return'].includes(x.kind))
  return end===-1?xs.length:end
}
function add(kind,at,value){
  const xs=prefs.pieces, x=piece(kind,kind==='scene'?value||extraScene(prefs,xs):null)
  if(kind==='scene'&&!value&&xs.some(isScene))x.follow=true
  const edited=insertAt(xs,at,x)
  if(!withinLimit(edited))return
  commit(edited,x.id)
  say('Added '+plan.parts[at].title+' at position '+(at+1))
}
function chooseFirst(value){
  const first=plan.parts.find(isScene)
  if(!first){add('scene',sceneSpot(prefs.pieces),value);return}
  if(first.value===value&&!isClassic(prefs))return
  const next=arranged({...prefs,edition:2},pickScene(first.id,value))
  next.ending=value==='b5'?'thing':choosePhrase(next)
  install(next)
}
function discard(id){
  if(prefs.pieces.length===1){notice('Keep one piece in your session.');return}
  const x=plan.parts.find(x=>x.id===id)
  commit(prefs.pieces.filter(x=>x.id!==id),selected===id?null:selected)
  say('Removed '+x.title+'. Undo to restore.')
}
function icon(symbol){
  const svg=document.createElementNS(svgNS,'svg'), use=document.createElementNS(svgNS,'use')
  svg.setAttribute('aria-hidden','true')
  use.setAttribute('href','#'+symbol)
  svg.append(use)
  return svg
}
function tool(cls,symbol,label,action,text){
  const b=item('button','',cls)
  if(symbol)b.append(icon(symbol))
  if(text)b.append(item('span',text))
  b.title=label;b.setAttribute('aria-label',label)
  b.onclick=action
  return b
}
function showSpan(view){
  const x=view.parts.find(x=>x.id===(held?.id||selected))
  const info=$('spanInfo')
  info.hidden=!x||(!held&&short)
  if(x){
    info.style.color=types[x.kind].color
    info.textContent=x.title+'  ·  '+fmt(x.start)+' – '+fmt(x.end)
  }
}
function markSelected(){
  showSpan(plan)
  const focus=held?.id||selected
  const ids=!focus&&openKind?new Set(ofKind(plan.parts,openKind).map(x=>x.id)):null
  for(const el of $('divisions').children)el.classList.toggle('chosen',!mixGesture?.draft&&(ids?ids.has(el.dataset.id):el.dataset.id===focus))
}
function followHead(id,force=false){
  if(playingId===id&&!force)return
  playingId=id
  for(const el of stack.children)el.classList.toggle('playing',el.dataset.id===id)
}
function reorder(xs,i,to){
  const copy=xs.slice(), [x]=copy.splice(i,1)
  copy.splice(to,0,x)
  return copy
}
function focusPart(id,cls,scroll=false){
  const row=document.getElementById('row-'+id)
  if(!row)return
  const b=row.querySelector('.'+cls)
  const control=b?.disabled?row.querySelector('.name'):b
  control?.focus({preventScroll:true})
  if(scroll)row.scrollIntoView({block:'nearest'})
}
function shift(id,n,cls){
  const i=plan.parts.findIndex(x=>x.id===id), to=i+n
  if(to<0||to>=plan.parts.length)return
  const name=plan.parts[i].title
  commit(reorder(prefs.pieces,i,to),cls==='grip'?selected:id)
  focusPart(id,cls,true)
  say(name+' moved to position '+(to+1))
}
function pickScene(id,value){
  return prefs.pieces.map(x=>isScene(x)?{...x,value}:x)
}
function editPiece(id,patch,cls){
  const xs=prefs.pieces.map(x=>x.id===id?{...x,...patch}:x)
  commit(xs,id)
  focusPart(id,cls)
}
function editPanel(x,i){
  const t=types[x.kind], wrap=item('div','','inspector'), name=x.title
  const finalNote=x.personal&&hasNote(prefs)
  if(t.at!=null&&!finalNote){
    const title=customContent(x)?'Change content':'Edit content'
    wrap.append(tool('custom changeCue','pencil',title+' for '+name,()=>editContent(x),title))
    wrap.append(tool('custom recordHere','mic','Record here for '+name,()=>editContent(x,true),'Record here'))
  }
  if(isScene(x)){
    const line=item('label','','sceneSelect')
    const select=item('select','','sceneValue')
    select.setAttribute('aria-label','Choose the story for every guided scene')
    for(const reading of [false,true]){
      const group=item('optgroup')
      group.label=reading?'Read over ambience':'Narrated'
      for(const id of feelings[prefs.feel].scenes.filter(id=>!!moments[id].reading===reading)){
        const option=item('option',moments[id].title+(x.count>1&&!serialStories[id]&&!reading?' · then read':''))
        option.value=id
        group.append(option)
      }
      select.append(group)
    }
    select.value=x.value
    select.onchange=()=>{commit(pickScene(x.id,select.value),x.id);focusPart(x.id,'sceneValue')}
    line.append(item('span','Story'),select)
    wrap.append(line)
    if(x.count>1)wrap.append(item('p','Changing the story updates all '+x.count+' scenes.','quote'))

  }else if(x.kind==='message'){
    const b=tool('custom',finalNote?'mic':'sliders','Edit personal message',()=>openEditor('voice'),finalNote?'Record here':'Personal message')
    wrap.append(b)
    if(x.count>1)wrap.append(item('p',x.personal?'Your message goes here.':'Your personal message comes last.','quote'))
  }else if(x.kind==='dialogue'||x.kind==='sound'){
    const label=x.kind==='dialogue'?'Change companion':'Change ambience'
    wrap.append(tool('custom','sliders',label,openEditor,label+' for session'))
  }
  if(x.reading)wrap.append(item('p','Read on screen. Downloads include only the background here.','quote'))
  const actions=item('div','','partActions')
  const time=item('div','','durationStep')
  const step=Math.min(5,x.seconds-minLength(x.kind))
  const less=tool('shorten','less','Shorten '+name+' by '+step+(step===1?' second':' seconds'),()=>editPiece(x.id,{seconds:x.seconds-step},'shorten'))
  less.disabled=step===0
  const more=tool('extend','more','Extend '+name+' by 5 seconds',()=>editPiece(x.id,{seconds:x.seconds+5},'extend'))
  const adjustable=t.at==null
  time.append(less,item('span',adjustable?fmt(x.seconds):'+'+(x.seconds-t.length)+'s'),more)
  const group=item('div','','timing')
  group.append(item('span',adjustable?'Length':'Pause after'),time)
  const up=tool('earlier','reposition','Move '+name+' earlier',()=>shift(x.id,-1,'earlier'))
  const down=tool('later','reposition','Move '+name+' later',()=>shift(x.id,1,'later'))
  up.disabled=i===0;down.disabled=i===plan.parts.length-1
  const dup=tool('copy','duplicate','Duplicate '+t.label.toLowerCase(),()=>{
    const clone={...prefs.pieces[i],id:newId(),...(isScene(x)?{follow:true}:{})}
    commit(insertAt(prefs.pieces,i+1,clone),clone.id)
    focusPart(clone.id,'copy',true)
  },'Duplicate')
  actions.append(group,up,down,dup)
  const links=item('div','','rowLinks')
  const remove=tool('discard','bin','Remove '+name,()=>{
    const id=plan.parts[i+1]?.id||plan.parts[i-1]?.id
    discard(x.id)
    if(id)focusPart(id,'name')
  },'Remove')
  remove.disabled=plan.parts.length===1
  links.append(tool('sendTo','orderIcon','Move '+name+' to a new position',()=>placeSelection(new Set([x.id]),false),'Move to…'),
    tool('manageAll','sliders','Manage all '+t.label+' pieces',()=>manageFromOrder(x.kind),'Manage all'),remove)
  wrap.append(actions,links)
  return wrap
}
function partLabel(x){
  return types[x.kind].label+(customContent(x)?' · Custom':'')+(x.count>1?' · '+x.ordinal+' of '+x.count:'')+(x.reading?' · Read':isScene(x)?' · Voiced':'')
}
function makeRow(x,i){
  const t=types[x.kind], row=item('li','','unit')
  row.dataset.id=x.id;row.id='row-'+x.id
  row.classList.toggle('selected',x.id===selected)
  row.style.setProperty('--tint',t.color)
  const main=item('div','','unitMain')
  const grip=tool('grip','grip','Move '+x.title+'. Drag or use up and down arrows.',null)
  grip.onpointerdown=e=>grab(e,x.id)
  grip.onkeydown=e=>{
    if(e.key==='ArrowUp'||e.key==='ArrowDown'){e.preventDefault();shift(x.id,e.key==='ArrowUp'?-1:1,'grip')}
  }
  grip.onclick=e=>{if(!e.detail)name.click()}
  const name=tool('name',t.icon,'Edit '+x.title,()=>{
    if(picking){togglePick(x.id);return}
    selected=selected===x.id?null:x.id
    renderBuilder()
    markSelected()
    focusPart(x.id,'name',!!selected)
  })
  name.setAttribute('aria-expanded',selected===x.id)
  const words=item('span','','words')
  words.append(item('small',partLabel(x)),item('b',x.title))
  name.append(words)
  const at=item('span',fmt(x.start),'startTime')
  at.title='Starts at '+fmt(x.start)
  const len=item('span',fmt(x.seconds),'length')
  len.title='Duration '+fmt(x.seconds)
  const hear=tool('hear','playicon','Play from '+x.title+' at '+fmt(x.start),()=>toggleOrderPiece(x.id))
  const after=tool('rowInsert','more','Insert after '+x.title+' at '+fmt(x.end),()=>openAdd(i+1))
  after.setAttribute('aria-haspopup','dialog')
  if(picking){
    const pick=tool('pickPiece','selectSome','Select '+x.title,()=>togglePick(x.id))
    main.append(pick)
    name.title='Select '+x.title
    name.setAttribute('aria-label',name.title)
  }
  main.append(grip,at,name,len,hear,after)
  row.append(main)
  if(x.script.length||x.clip||x.personal&&prefs.note){
    const lines=item('div','','partText')
    for(const line of x.script.length?x.script:['Your voice note'])lines.append(item('p',line))
    row.append(lines)
  }
  if(selected===x.id)row.append(editPanel(x,i))
  return row
}
$('showLines').onclick=()=>{
  const open=$('showLines').getAttribute('aria-pressed')!=='true'
  $('showLines').setAttribute('aria-pressed',open)
  stack.classList.toggle('readScore',open)
}
function renderBuilder(){
  if(!selection())selected=null
  paintMix(plan)
  refreshManager()
  $('undo').disabled=!past.length;$('redo').disabled=!future.length
  $('reset').disabled=originalOrder(prefs)
  stack.replaceChildren(...plan.parts.map(makeRow))
  $('showLines').disabled=!plan.parts.some(x=>x.script.length||x.clip||x.personal&&prefs.note)
  $('readInfo').hidden=!plan.parts.some(x=>x.reading)
  followHead(playingId,true)
  syncOrderPlayback(true)
  refreshPicks()
}

// Pointer capture lives on the permanent list, so moving a child on an iPhone
// never detaches the active pointer. Draft edits only commit on release.
function grab(e,id){
  if(picking||held||mixGesture||!e.isPrimary||e.button!==0)return
  e.preventDefault()
  const row=$('row-'+id), rect=row.querySelector('.unitMain').getBoundingClientRect()
  held={id,ptr:e.pointerId,row,y:e.clientY,origin:e.clientY,offset:e.clientY-rect.top,
    xs:prefs.pieces,top:rect.top,left:rect.left,width:rect.width,ghost:null}
  stack.setPointerCapture(e.pointerId)
}
function moveGhost(){
  const h=held
  if(!h?.ghost)return
  h.ghost.style.top=(h.y-h.offset)+'px'
  const center=h.y-h.offset+h.ghost.offsetHeight/2
  const old=h.xs.findIndex(x=>x.id===h.id)
  let to=0
  for(const row of stack.children){
    if(row===h.row)continue
    const b=row.getBoundingClientRect()
    if(center>b.top+b.height/2)to++
  }
  if(to===old)return
  h.xs=reorder(h.xs,old,to)
  const other=stack.children[to]
  if(old<to)other.after(h.row)
  else other.before(h.row)
  const draft=makePlan(arranged(prefs,h.xs))
  for(const [i,x] of draft.parts.entries()){
    const row=stack.children[i]
    const start=row.querySelector('.startTime')
    start.textContent=fmt(x.start)
    start.title='Starts at '+fmt(x.start)
    row.querySelector('.words b').textContent=x.title
    row.querySelector('.words small').textContent=partLabel(x)
    const script=row.querySelector('.partText')
    if(script)script.replaceChildren(...(x.script.length?x.script:['Your voice note']).map(line=>item('p',line)))
    stack.children[i].querySelector('.hear').title='Play from '+x.title+' at '+fmt(x.start)
  }
  drawWave(draft,true)
  showSpan(draft)
  displayHead(remapTime(plan,draft,position()),draft.total)
}
function autoPan(){
  if(!held?.ghost)return
  const edge=Math.max(0,$('transport').getBoundingClientRect().bottom)+$('nowPiece').offsetHeight+24
  const dy=held.y<edge?-Math.min(14,(edge-held.y)/4):Math.min(14,Math.max(0,(held.y-innerHeight+64)/4))
  if(dy){window.scrollBy(0,dy);moveGhost()}
  held.frame=requestAnimationFrame(autoPan)
}
stack.onpointermove=e=>{
  if(!held||held.ptr!==e.pointerId)return
  const h=held
  h.y=e.clientY
  if(!h.ghost){
    if(Math.abs(h.origin-h.y)<5)return
    h.playing=!audio.paused||resumeAfterEdit
    audio.pause();resumeAfterEdit=false
    h.ghost=h.row.cloneNode(true)
    h.ghost.removeAttribute('id')
    h.ghost.querySelector('.inspector')?.remove()
    h.ghost.className='unit ghost'
    h.ghost.inert=true
    h.ghost.style.width=h.width+'px'
    h.ghost.style.left=h.left+'px'
    document.body.append(h.ghost)
    document.body.classList.add('reordering')
    // Preserve list height while the lifted row's editor is tucked away.
    const inset=h.row.querySelector('.inspector')?.getBoundingClientRect().height||0
    stack.style.paddingBottom=inset+'px'
    h.row.classList.add('target')
    markSelected()
    autoPan()
  }
  moveGhost()
}
function releaseDrag(cancel){
  if(!held)return
  const h=held
  held=null
  if(stack.hasPointerCapture(h.ptr))stack.releasePointerCapture(h.ptr)
  if(!h.ghost)return
  cancelAnimationFrame(h.frame)
  document.body.classList.remove('reordering')
  h.ghost.remove()
  stack.style.removeProperty('padding-bottom')
  if(!cancel&&h.xs.some((x,i)=>x.id!==prefs.pieces[i].id)){
    resumeAfterEdit=h.playing
    commit(h.xs)
    $('row-'+h.id)?.querySelector('.unitMain').scrollIntoView({block:'nearest'})
    say('Moved to position '+(h.xs.findIndex(x=>x.id===h.id)+1))
  }else{
    renderBuilder();drawWave();update(progress)
    if(h.playing){if(ready)start();else resumeAfterEdit=true}
  }
}
stack.onpointerup=e=>{if(e.pointerId===held?.ptr)releaseDrag(false)}
stack.onlostpointercapture=stack.onpointercancel=e=>{if(e.pointerId===held?.ptr)releaseDrag(true)}
window.addEventListener('blur',()=>releaseDrag(true))
document.addEventListener('keydown',e=>{
  if(globalThis.FloviatePerf?.open||$('narrate').open||$('conversation')?.open||quickMode||panel.open||shelf.open||$('welcome').open||$('composePanel')?.open||e.target.closest('textarea,input,select'))return
  if(e.key==='Escape'&&held){e.preventDefault();e.stopImmediatePropagation();releaseDrag(true)}
  else if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==='z'){
    e.preventDefault();$(e.shiftKey?'redo':'undo').click()
  }
},true)
function loadPreset(name,label){
  if(mixGesture||held||exampleShape(plan.parts)===name)return
  const score=name==='original'?defaultPieces(prefs):examplePieces(name,prefs)
  endSelection()
  openKind=null
  selected=null
  $('showLines').setAttribute('aria-pressed','true')
  stack.classList.add('readScore')
  install(arranged(prefs,score))
  say('Loaded '+label+'. Script shown in Session order. Undo restores your mix.')
}
setupMix()
setupCompose()
setupPresets()
startIntro()
requestAnimationFrame(animate)

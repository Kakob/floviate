// The mix, waveform and order are three views of the same list. Opening
// a type or inspecting its occurrences never changes the performance.
let openKind=null
function setOpenKind(kind,scroll=false){
  if(held||mixGesture)return
  openKind=kind
  selected=null
  if(picking||stack.querySelector('.selected'))finishChoosing()
  refreshManager()
  markSelected()
  if(scroll&&kind)showManager(kind)
}
function showManager(kind){
  const ui=mixRows.get(kind)
  const rect=ui.row.getBoundingClientRect()
  const top=Math.max(0,$('transport').getBoundingClientRect().bottom)
  if(rect.top<top||rect.bottom+Math.min(ui.panel.offsetHeight,240)>innerHeight)
    ui.row.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'})
}
function manageFromOrder(kind){
  setOpenKind(kind)
  const ui=mixRows.get(kind)
  ui.label.focus({preventScroll:true})
  ui.row.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'})
}
function inspectOccurrence(id){
  if(!plan.parts.some(x=>x.id===id))return
  endSelection()
  selected=id
  renderBuilder()
  markSelected()
  focusPart(id,'name')
  $('row-'+id)?.scrollIntoView({block:'start',behavior:reduce.matches?'instant':'smooth'})
}
function addOccurrence(kind){
  const {n,max}=limits(prefs.pieces,kind)
  if(n>=max)return notice('Shorten the session to add another piece.')
  const xs=resizedPieces(kind,n+1)
  const known=new Set(prefs.pieces.map(x=>x.id))
  const added=xs.find(x=>!known.has(x.id))
  endSelection()
  openKind=kind
  commit(xs,null)
  const part=plan.parts.find(x=>x.id===added.id)
  focusOccurrence(added.id,true)
  say('Added '+types[kind].label+' at '+fmt(part.start)+'. '+(n+1)+' in the session.')
}
function focusOccurrence(id,highlight=false){
  const entry=$('occ-'+id)
  if(!entry)return
  if(highlight){
    entry.classList.add('justAdded')
    const label=item('small','New','newOcc')
    entry.querySelector('.occTitle').append(label)
    setTimeout(()=>label.remove(),3500)
  }
  entry.scrollIntoView({block:'nearest'})
}
function spreadChoice(ids,inline=false){
  const source=prefs.pieces
  const across=spacePieces(source,ids,'spread')
  const within=spacePieces(source,ids,'story')
  const apply=xs=>{
    if(xs===source)return notice('These pieces are already in place.')
    const first=xs.find(x=>ids.has(x.id))
    endSelection()
    commit(xs,null)
    if(!inline)focusPart(first.id,'name',true)
    say('Spaced '+ids.size+' pieces. The duration is unchanged.')
  }
  const same=within.every((x,i)=>across[i].id===x.id)
  if(same)return apply(across)
  const body=composeDialog('Session order','Spread '+ids.size+' pieces')
  const offer=(title,description,xs)=>{
    let at=0
    const times=[]
    for(const part of xs){
      if(ids.has(part.id))times.push(fmt(at))
      at+=part.seconds
    }
    const b=optionButton('distribute',title,description,()=>{
      closeCompose()
      apply(xs)
    },xs===source)
    const line=item('small',times.length>6?times.slice(0,3).join('  ·  ')+'  …  '+times.at(-1):times.join('  ·  '),'spreadTimes')
    b.querySelector('span').append(line)
    b.disabled=xs===source
    body.append(b)
  }
  const range=storyRange(source.filter(x=>!ids.has(x.id)),source.filter(x=>ids.has(x.id)))
  const room=range&&range.first<range.last&&(within!==source||source.some((x,i)=>i&&ids.has(x.id)&&!ids.has(source[i-1].id)))
  if(room)offer('Keep story order','Use gaps between neighboring chapters.',within)
  else body.append(item('p','Spreading across the full session can change the order of the story.','composeNote'))
  offer('Across the session','Use the full timeline, even outside this part of the story.',across)
}
function repositionKind(kind,mode){
  if(mixGesture||held)return
  if(mode==='spread')return spreadChoice(new Set(ofKind(prefs.pieces,kind).map(x=>x.id)),true)
  const xs=arrangeKind(prefs.pieces,kind,mode)
  if(xs===prefs.pieces)return
  endSelection()
  commit(xs,null)
  say('Grouped '+types[kind].label+' at '+fmt(plan.parts.find(x=>x.kind===kind).start)+'.')
}
function managerRow(x,all){
  const line=item('div','','occurrence')
  line.id='occ-'+x.id
  const label=types[x.kind].label+' '+x.ordinal+' at '+fmt(x.start)
  const inspect=tool('inspectOcc',null,'Edit '+label+' · '+x.title,()=>inspectOccurrence(x.id))
  const caption=item('span','','occTitle')
  caption.append(item('b',x.title))
  if(customContent(x))caption.append(item('small','Custom'))
  inspect.append(item('span',fmt(x.start),'occTime'),caption)
  const move=tool('moveOcc',null,'Move '+label,()=>placeSelection(new Set([x.id]),false,true),'Move')
  const drop=tool('dropOcc','closeX','Remove '+label,()=>{
    const next=all[x.ordinal]||all[x.ordinal-2]
    discard(x.id)
    const target=next?$('occ-'+next.id)?.querySelector('.dropOcc'):null
    const focus=target&&!target.disabled?target:mixRows.get(x.kind).label
    focus.focus({preventScroll:true})
  })
  move.disabled=drop.disabled=plan.parts.length<=1
  line.append(inspect,move,drop)
  return line
}
function refreshManager(view=plan){
  for(const [kind,ui] of mixRows){
    const active=kind===openKind
    ui.label.setAttribute('aria-expanded',active)
    ui.row.classList.toggle('managing',active)
    ui.panel.hidden=!active
    if(!active&&ui.panel.childElementCount)ui.panel.replaceChildren()
  }
  if(!openKind)return
  const kind=openKind,ui=mixRows.get(kind),box=ui.panel,parts=ofKind(view.parts,kind)
  const n=parts.length,style=types[kind]
  const focused=box.contains(document.activeElement)?document.activeElement.className:''
  const scroll=box.querySelector('.occList')?.scrollTop||0
  const top=item('div','','manageTop')
  const stats=item('span',n+(n===1?' piece':' pieces')+' · '+fmt(timeOf(parts)),'kindSummary')
  top.append(stats)
  if(n>1&&n<view.parts.length){
    const together=tool('bringTogether','cluster','Group '+style.label+' at '+fmt(parts[0].start),()=>repositionKind(kind,'together'),'Group')
    const spread=tool('spaceApart','distribute','Spread '+style.label+' across session',()=>repositionKind(kind,'spread'),'Spread out')
    const xs=view.parts
    const current=runCount(xs,kind)===1
    together.disabled=current
    spread.disabled=arrangeKind(xs,kind,'spread')===xs&&arrangeKind(xs,kind,'story')===xs
    if(current)together.setAttribute('aria-pressed','true')
    if(spread.disabled)spread.setAttribute('aria-pressed','true')
    const actions=item('div','','placeChoices')
    actions.append(together,spread)
    top.append(actions)
  }
  const strip=item('div','','kindStrip')
  strip.setAttribute('aria-hidden','true')
  for(const x of view.parts){
    const band=item('i','',x.kind===kind?'relevant':'')
    band.style.flexGrow=x.seconds
    strip.append(band)
  }
  const list=item('div','','occList')
  list.append(...parts.map(x=>managerRow(x,parts)))
  const bottom=item('div','','manageFoot')
  const add=tool('placeOne','more','Choose where to add '+style.label,()=>addAt(kind),'Add at…')
  add.disabled=view.total+style.length>maxSeconds
  const undo=tool('inlineUndo','undoIcon','Undo last session edit',()=>$('undo').click(),'Undo')
  undo.disabled=!past.length
  const done=tool('closeManager',null,'Close '+style.label,()=>{
    setOpenKind(null)
    ui.label.focus({preventScroll:true})
  },'Done')
  bottom.append(add,undo,done)
  box.replaceChildren(top)
  if(n){
    box.append(strip,list)
    list.scrollTop=scroll
  }else{
    box.append(item('p','Tap + to add one, or choose where it goes.','noOccurrences'))
  }
  box.append(bottom)
  if(['bringTogether','spaceApart','inlineUndo','placeOne'].includes(focused)){
    const target=box.querySelector('.'+focused)
    const focus=target&&!target.disabled?target:ui.label
    focus.focus({preventScroll:true})
  }
}

// Single edits, multi-piece edits and insertions go through the same commit
// path as the sequencer. The source list stays untouched until confirmation.
const picked=new Set()
let picking=false,composeToken=0,clipPlayer=null,stopRecordingClip=null
function endSelection(){
  picking=false
  picked.clear()
}
function togglePick(id){
  if(picked.has(id))picked.delete(id)
  else picked.add(id)
  refreshPicks()
}
function refreshPicks(){
  for(const id of picked)if(!plan.parts.some(x=>x.id===id))picked.delete(id)
  $('builder').classList.toggle('picking',picking)
  $('batch').hidden=!picking
  $('selectMany').setAttribute('aria-pressed',picking)
  if(!picking)return
  const count=picked.size
  $('countPicked').textContent=count?count+' selected':'Tap pieces'
  $('movePicked').disabled=!count||count===plan.parts.length
  $('copyPicked').disabled=!count
  $('spacePicked').disabled=count<2||count===plan.parts.length
  $('dropPicked').disabled=$('movePicked').disabled
  for(const row of stack.children){
    const active=picked.has(row.dataset.id)
    row.classList.toggle('picked',active)
    const check=row.querySelector('.pickPiece')
    check?.setAttribute('aria-pressed',active)
    check?.querySelector('use')?.setAttribute('href',active?'#selectSome':'#boxOpen')
    row.querySelector('.name')?.setAttribute('aria-pressed',active)
  }
}
function finishChoosing(){
  endSelection()
  renderBuilder()
  markSelected()
}
function stopClip(){
  if(stopRecordingClip){stopRecordingClip();stopRecordingClip=null}
  if(clipPlayer){clipPlayer.pause();clipPlayer.removeAttribute('src');clipPlayer=null}
}
function composeDialog(label,title){
  const dialog=$('composePanel')
  stopClip()
  ++composeToken
  $('composeType').textContent=label
  $('composeTitle').textContent=title
  $('composeWarning').textContent=''
  const body=$('composeBody')
  body.replaceChildren()
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  return body
}
function closeCompose(){
  ++composeToken
  stopClip()
  $('composePanel').close()
}
function confirmEdit(xs,index,announcement,inspect=false,inline=false){
  if(timeOf(xs)>maxSeconds){
    $('composeWarning').textContent='This would exceed one hour. Shorten a piece or choose a smaller set.'
    return
  }
  const id=xs[index].id
  endSelection()
  closeCompose()
  commit(xs,inspect?id:null)
  if(inline){
    focusOccurrence(id,true)
    $('occ-'+id)?.querySelector('.inspectOcc')?.focus({preventScroll:true})
  }else focusPart(id,'name',true)
  say(announcement)
}
function destinationOptions(rows,initial,verb){
  const label=item('label','','composeField')
  const select=item('select','','destination')
  select.setAttribute('aria-label',verb)
  let time=0
  for(let i=0;i<=rows.length;i++){
    const prior=rows[i-1]
    if(prior)time+=prior.seconds
    const target=prior?'After '+prior.title:'At the beginning'
    const option=item('option',fmt(time)+' · '+target)
    option.value=i
    select.append(option)
  }
  select.value=String(initial)
  label.append(item('span',verb),select,icon('down'))
  return label
}
function addAt(kind){
  const body=composeDialog('Session order','Add '+types[kind].label.toLowerCase())
  const field=destinationOptions(plan.parts,insertionIndex(prefs.pieces,kind),'Place')
  const next=piece(kind,prefs.moment)
  const preview=item('p','','composeNote')
  const at=field.querySelector('select')
  const draft=()=>insertAt(prefs.pieces,+at.value,next)
  at.onchange=()=>{
    const part=makePlan(arranged(prefs,draft())).parts[+at.value]
    preview.textContent=part.script.join(' ')||part.title
  }
  at.onchange()
  body.append(field,preview,tool('confirmEdit',null,'Add here',()=>{
    confirmEdit(draft(),+at.value,'Added '+types[kind].label,false,true)
  },'Add here · +'+fmt(next.seconds)))
}
function placeSelection(ids,copy,inline=false){
  const set=new Set(ids)
  if(!set.size)return
  const source=prefs.pieces
  const rows=plan.parts.filter(x=>copy||!set.has(x.id))
  const pos=copy?source.findLastIndex(x=>set.has(x.id))+1:Math.min(rows.length,source.findIndex(x=>set.has(x.id))+1)
  const verb=copy?'Copy':'Move'
  const body=composeDialog('Session order',verb+' '+set.size+(set.size===1?' piece':' pieces'))
  const field=destinationOptions(rows,pos,'Place')
  const pieces=plan.parts.filter(x=>set.has(x.id))
  body.append(item('p',pieces.slice(0,3).map(x=>x.title).join(' · ')+(pieces.length>3?' + '+(pieces.length-3)+' more':''),'shortList'),field)
  body.append(item('p','The pieces stay in order. Automatic lines adapt to their new position.','composeNote'))
  body.append(tool('confirmEdit',null,verb+' here',()=>{
    const to=+field.querySelector('select').value
    const xs=moveSet(source,set,to,copy)
    if(!copy&&xs.every((x,i)=>x.id===source[i].id)){
      $('composeWarning').textContent='These pieces are already here. Choose another position.'
      return
    }
    confirmEdit(xs,to,(copy?'Copied ':'Moved ')+set.size+' to position '+(to+1),false,inline)
  },verb+' here'))
}
function optionButton(symbol,title,detail,action,selected=false){
  const b=tool('composeOption',symbol,title,action)
  const label=item('span')
  label.append(item('b',title),item('small',detail))
  b.append(label)
  if(selected)b.append(item('span','✓','chosenTick'))
  return b
}
function openAdd(initial){
  const source=prefs.pieces
  const body=composeDialog('Session order','Add pieces')
  const field=destinationOptions(plan.parts,initial,'Insert')
  const tabs=item('div','','composeTabs'), list=item('div','','addList')
  const single=tool('',null,'Single piece',()=>choose(false),'Single piece')
  const groups=tool('',null,'Guided sets',()=>choose(true),'Guided sets')
  tabs.append(single,groups)
  body.append(field,tabs,list)
  function insert(parts){
    const at=+field.querySelector('select').value
    const xs=source.slice()
    xs.splice(at,0,...parts)
    confirmEdit(xs,at,'Inserted '+parts.length+' at position '+(at+1),parts.length===1)
  }
  function choose(multiple){
    $('composeWarning').textContent=''
    single.setAttribute('aria-pressed',!multiple)
    groups.setAttribute('aria-pressed',multiple)
    list.replaceChildren()
    if(multiple){
      for(const group of passageLibrary){
        const xs=passagePieces(group)
        const b=optionButton('stackIcon',group.name,group.detail,()=>insert(xs))
        const marks=item('span','','setMarks')
        for(const x of xs){
          const s=icon(types[x.kind].icon)
          s.style.color=types[x.kind].color
          marks.append(s)
        }
        b.append(marks,item('small',fmt(timeOf(xs)),'setTime'))
        list.append(b)
      }
    }else{
      for(const [kind,t] of Object.entries(types)){
        const b=tool('singlePiece',t.icon,'Add '+t.label,()=>{
          const x=piece(kind,prefs.moment)
          insert([x])
        },t.label)
        b.style.setProperty('--tint',t.color)
        b.append(item('small',fmt(t.length)))
        list.append(b)
      }
    }
  }
  choose(false)
}
function editContent(x,voiceFirst=false){
  const i=plan.parts.indexOf(x)
  if(i<0)return
  const kind=x.kind,src=prefs.pieces[i],plain=plainPiece(src)
  const body=composeDialog(types[kind].label,voiceFirst?'Record here':'Edit content')
  if(voiceFirst){audio.pause();resumeAfterEdit=false}
  const token=composeToken
  const change=patch=>{
    if(token!==composeToken)return
    const xs=prefs.pieces.slice()
    xs[i]={...plain,...patch}
    confirmEdit(xs,i,'Updated '+types[kind].label,true)
  }
  const automatic=makePlan(arranged(prefs,prefs.pieces.map(part=>part.id===x.id?plain:part))).parts[i]
  const auto=optionButton('spark','Follow the story',automatic.script.join(' ')||automatic.title,()=>change({}),!customContent(src))
  if(!voiceFirst)body.append(auto)
  const own=item('details','','ownLine')
  const summary=item('summary',x.clip||x.line?'Edit my words or recording':'Use my words or recording')
  const text=item('textarea')
  text.value=src.line||''
  text.rows=3;text.maxLength=160
  text.placeholder='Write a line for this moment…'
  text.setAttribute('aria-label','Your line or recording caption')
  const file=item('input')
  file.type='file';file.accept='audio/*';file.hidden=true
  const choose=tool('pill','upload','Choose audio',()=>file.click(),'Choose audio')
  const record=tool('pill recordClip','mic','Record',null,'Record')
  const remove=tool('clearClip',null,'Clear recording',()=>setClip(''),'Clear')
  const listen=item('audio')
  listen.controls=true
  listen.preload='metadata'
  listen.onplay=()=>{audio.pause();clipPlayer=listen}
  const hint=item('p','','composeNote'),feedback=item('p','','ownWarning')
  const buttons=item('div','','clipButtons')
  buttons.append(record,choose,remove)
  feedback.setAttribute('role','status')
  listen.setAttribute('aria-label','Preview my recording')
  let clip='',pending=false
  const apply=tool('confirmEdit',null,'Use this content',()=>{
    if(pending)return
    const line=text.value.trim()
    if(!line&&!clip){feedback.textContent='Write a line or choose a recording.';return}
    change({...(clip?{clip}:{}),...(line?{line}:{})})
  },'Use this content')
  function setClip(value){
    clip=value
    feedback.textContent=''
    listen.pause()
    listen.hidden=remove.hidden=!clip
    if(clip)listen.src=clip
    else listen.removeAttribute('src')
    hint.textContent=clip?'The recording plays here. Your text is its optional caption.':'Written lines appear on screen only. Add up to 10 seconds of audio for playback and downloads.'
  }
  function lockClip(on){
    pending=choose.disabled=remove.disabled=apply.disabled=record.disabled=on
    text.disabled=on
    listen.controls=!on
  }
  bindMicrophone(record,feedback,lockClip,processClip)
  stopRecordingClip=cancelMicrophone
  own.ontoggle=()=>{if(token===composeToken&&!own.open)cancelMicrophone()}
  file.onchange=()=>{if(file.files[0])processClip(file.files[0])}
  async function processClip(blob){
    listen.pause()
    lockClip(true)
    feedback.textContent='Preparing audio…'
    try{
      const result=await prepareFile(blob)
      if(token!==composeToken)return
      setClip(result)
      feedback.textContent='Preview your recording, then tap Use this content.'
    }catch(e){feedback.textContent=e.message}
    finally{lockClip(false);file.value=''}
  }
  if(voiceFirst){
    const prompt=item('p','Record up to 10 seconds to replace this piece’s words. Your audio stays in this browser and plays in downloads. Text alone appears on screen.','composeNote')
    if(x.script.length)body.append(item('blockquote',x.script.join(' '),'clipScript'))
    text.placeholder='Write a line or add a caption…'
    text.rows=2
    own.append(summary,prompt,file,buttons,listen,feedback,text,apply)
    summary.hidden=true
  }else own.append(summary,text,hint,file,buttons,listen,feedback,apply)
  own.open=voiceFirst||!!(src.clip||src.line)
  setClip(src.clip||'')
  body.append(own)
  if(voiceFirst){record.focus({preventScroll:true});return}
  const options=guideChoices[kind]||[]
  if(!options.length)return
  body.append(item('h3','Recorded guidance'))
  for(const cue of options){
    const e=chosenGuide(kind,cue)
    body.append(optionButton(types[kind].icon,e.title,e.cues.map(row=>row[2]).join(' '),()=>change({cue}),src.cue===cue))
  }
}
function setupCompose(){
  $('addMany').onclick=()=>{
    const i=selected?plan.parts.findIndex(x=>x.id===selected)+1:plan.parts.findIndex(x=>x.kind==='return')
    openAdd(i<0?plan.parts.length:i)
  }
  $('selectMany').onclick=()=>{
    if(picking){finishChoosing();return}
    selected=null;picking=true
    renderBuilder();markSelected()
  }
  $('movePicked').onclick=()=>placeSelection(picked,false)
  $('copyPicked').onclick=()=>placeSelection(picked,true)
  $('spacePicked').onclick=()=>spreadChoice(new Set(picked))
  $('dropPicked').onclick=()=>{
    const xs=prefs.pieces.filter(x=>!picked.has(x.id))
    if(!xs.length)return
    const count=picked.size
    endSelection()
    commit(xs,null)
    say('Removed '+count+' pieces. Undo restores them.')
  }
  $('endPick').onclick=finishChoosing
  $('cancelCompose').onclick=closeCompose
  const dialog=$('composePanel')
  dialog.oncancel=()=>{++composeToken;stopClip()}
  dialog.onclick=e=>{
    if(e.target!==dialog)return
    const b=dialog.getBoundingClientRect()
    if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)closeCompose()
  }
  document.addEventListener('keydown',e=>{
    if(e.key==='Escape'&&picking&&!$('conversation')?.open&&!$('welcome').open&&!dialog.open&&!panel.open&&!shelf.open){
      e.preventDefault();e.stopImmediatePropagation();finishChoosing()
    }
  },true)
}

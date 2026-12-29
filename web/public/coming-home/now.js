// Session order shares one audio element with the main transport. Follow
// playback by piece ID so preview cuts and repeated titles stay unambiguous.
function toggleOrderPiece(id){
  const x=plan.parts.find(part=>part.id===id)
  if(!x)return
  if(fault){notice('Tap the main play button to reload this visit.');return}
  const current=playingView&&!complete&&pieceAt(plan.parts,position()).id===id
  if(!ready){
    // Allow a pause to cancel the automatic resume during an edit.
    if(current&&resumeAfterEdit){resumeAfterEdit=false;syncOrderPlayback()}
    else notice('The audio is still loading.')
    return
  }
  if(current){
    if(audio.paused)start()
    else audio.pause()
  }else{
    // The current preview piece pauses in place. Choosing a different row
    // always plays the full score from the start of that row.
    if(short)setAudio(false)
    jump(x.start)
    if(audio.paused)start()
  }
  controls()
}

let orderDisplay
function mountOrderPlayback(){
  const bar=$('nowPiece'), transport=$('transport')
  const card=item('div','','orderCard')
  const locate=tool('orderLocate',null,'Show current piece',()=>{
    const row=$('row-'+orderDisplay.id)
    if(!row)return
    row.querySelector('.name')?.focus({preventScroll:true})
    row.querySelector('.unitMain').scrollIntoView({block:'center',behavior:reduce.matches?'instant':'smooth'})
  })
  const label=item('span','','orderInfo'), state=item('span'), title=item('strong')
  const timer=item('span','','orderTimer')
  const toggle=tool('orderToggle','playicon','Play',()=>toggleOrderPiece(orderDisplay.id))
  const announcement=item('span','','sr-only')
  announcement.setAttribute('role','status')
  const meter=item('span','','orderMeter')
  label.append(state,title)
  locate.append(icon('orderIcon'),label)
  card.append(locate,timer,toggle,meter,announcement)
  bar.append(card)
  bar.hidden=false

  // Match the responsive transport exactly. It scrolls away in landscape.
  const measure=()=>{
    const top=getComputedStyle(transport).position==='sticky'?transport.offsetHeight:0
    document.documentElement.style.setProperty('--now-top',top+'px')
  }
  measure()
  if(typeof ResizeObserver!=='undefined')new ResizeObserver(measure).observe(transport)
  window.addEventListener('resize',measure)
  return {bar,locate,state,title,timer,toggle,meter,announcement}
}
function setOrderButton(button,action,pausing){
  button.title=action
  button.setAttribute('aria-label',action)
  button.querySelector('use').setAttribute('href',pausing?'#pauseicon':'#playicon')
}
function syncOrderPlayback(force=false){
  if(!orderDisplay)orderDisplay=mountOrderPlayback()
  const ui=orderDisplay
  const active=playingView&&!complete
  const x=pieceAt(short?plan.preview:plan.parts,complete?0:progress)
  const pausing=active&&(ready?!audio.paused:resumeAfterEdit)
  const state=fault?'Unavailable':!ready?pausing?'Resuming':'Loading':!active?complete?'Replay':'Ready':pausing?'Playing':'Paused'
  // Rerender labels only at transitions, never per audio frame. A builder
  // refresh replaces the row nodes even when the same piece stays active.
  if(force||ui.part!==x||ui.stateText!==state||ui.active!==active){
    if(ui.row){
      ui.row.removeAttribute('aria-current')
      ui.row.removeAttribute('data-playback')
      ui.row.querySelector('.orderState')?.remove()
      setOrderButton(ui.row.querySelector('.hear'),ui.original,false)
    }
    ui.id=x.id
    ui.part=x
    ui.stateText=state
    ui.active=active
    ui.row=active?$('row-'+x.id):null
    const detail=types[x.kind].label+(x.count>1?' '+x.ordinal+' of '+x.count:'')
    const summary=(short?'Preview · ':'')+state+' · '+detail
    const action=(pausing?'Pause ':active?'Resume ':complete?'Replay from ':'Play from ')+x.title
    if(ui.row){
      const button=ui.row.querySelector('.hear')
      ui.original=button.title
      ui.row.setAttribute('aria-current','true')
      ui.row.dataset.playback=pausing?'Playing':'Paused'
      ui.row.querySelector('.length').append(item('span',ui.row.dataset.playback,'orderState'))
      setOrderButton(button,action,pausing)
    }
    ui.bar.style.setProperty('--tint',types[x.kind].color)
    ui.state.textContent=summary
    ui.title.textContent=x.title
    ui.locate.title='Show '+x.title+' in session order'
    ui.locate.setAttribute('aria-label',summary+' · Show '+x.title+' in session order')
    ui.locate.setAttribute('aria-controls','row-'+x.id)
    ui.toggle.disabled=fault||(!ready&&!pausing)
    setOrderButton(ui.toggle,action,pausing)
    const message=active?summary+' · '+x.title:''
    if(ui.announcement.textContent!==message)ui.announcement.textContent=message
  }
  const elapsed=active?Math.max(0,Math.min(x.seconds,progress-x.start)):0
  const current=Math.floor(elapsed)
  if(force||current!==ui.elapsed||ui.seconds!==x.seconds){
    ui.elapsed=current
    ui.seconds=x.seconds
    ui.timer.textContent=fmt(current)+' / '+fmt(x.seconds)
  }
  ui.meter.style.transform='scaleX('+(elapsed/x.seconds)+')'
}

// These shortcuts only open the relevant controls. Recording and playback
// always require another user gesture inside the player.
document.addEventListener('DOMContentLoaded',()=>{
  const guide=$('welcome')
  const seenKey='floviate.comingHome.guide'
  function markSeen(){
    try{localStorage.setItem(seenKey,'1')}catch{}
  }
  function showStep(listen){
    $('guideChoices').hidden=listen
    $('guideListen').hidden=!listen
    $('welcomeTitle').textContent=listen?'Your first session':'What brings you here?'
    if(guide.open){
      $('welcomeTitle').focus({preventScroll:true})
      guide.scrollTop=0
    }
  }
  function openGuide(){
    audio.pause()
    resumeAfterEdit=false
    markSeen()
    showStep(false)
    guide.showModal()
  }
  function openVoice(){
    if(guide.open)guide.close()
    markSeen()
    openNarration()
  }
  function buildConversation(){
    if(guide.open)guide.close()
    markSeen()
    openConversation()
  }
  for(const id of ['conversationEntry','conversationPiece','learnConversation'])$(id).onclick=buildConversation
  $('openGuide').onclick=openGuide
  $('voiceEntry').onclick=$('learnVoice').onclick=openVoice
  $('explore').onclick=$('skipGuide').onclick=()=>guide.close()
  $('learnListen').onclick=()=>showStep(true)
  $('previousGuide').onclick=()=>showStep(false)
  $('meetPlayer').onclick=()=>{
    guide.close()
    if(!quickMode)backToIntro()
    if(playingView){
      if(ready&&!fault)setAudio(false)
      else showSession(false)
    }
    const active=choices.find(b=>b.dataset.feel===prefs.feel)
    active?.focus({preventScroll:true})
    window.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'})
  }
  $('hearMessage').onclick=()=>{
    const part=plan.parts.find(x=>x.personal)
    if(!part||!prefs.note||!ready||fault)return
    if(short)setAudio(false)
    jump(part.start)
    start()
    play.focus({preventScroll:true})
  }
  function shortcut(){
    if(!['#record','#guide','#conversation'].includes(location.hash))return false
    if($('conversation').open||$('narrate').open||panel.open||shelf.open||$('composePanel').open)return true
    if(location.hash==='#conversation')buildConversation()
    else if(location.hash==='#record')openVoice()
    else if(!guide.open)openGuide()
    // The hash points at a UI action, not an anchor in the document.
    try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
    return true
  }
  window.addEventListener('hashchange',shortcut)
  shortcut()
})

// The quick player remembers just three choices. The editor's last mix and
// personal notes remain separate until the listener explicitly opens them.
let introNoticeTimer
function introNotice(text){
  if(!quickMode)return
  const el=$('introInfo')
  if(!el)return
  clearTimeout(introNoticeTimer)
  el.hidden=!text
  el.textContent=text
  if(text)introNoticeTimer=setTimeout(()=>{el.hidden=true},6200)
}
function syncIntro(){
  if(!quickMode || !$('beginSession')?.querySelector?.('span'))return
  const b=$('beginSession')
  b.disabled=!ready
  b.querySelector('span').textContent=fault?'Try loading again':!ready?'Preparing session…':complete?'Play again':'Begin meditation'
  $('afterSession').hidden=!complete
  for(const d of document.querySelectorAll('[data-minutes]'))d.setAttribute('aria-pressed',+d.dataset.minutes*60===plan.total)
}
function pickIntro(feel,min){
  return install(introVisit(feel,min,prefs),{history:false})
}
function clearHistory(){
  past.length=future.length=0
  selected=null
  openKind=null
  endSelection()
}
function studioMode(){
  quickMode=false
  document.body.classList.remove('simple')
  clearHistory()
}
function backToIntro(){
  if(quickMode)return
  resumeAfterEdit=false
  audio.pause()
  lastMix=prefs
  quickMode=true
  document.body.classList.add('simple')
  $('resumeMix').hidden=false
  clearHistory()
  pickIntro(prefs.feel,[180,300,600].includes(plan.total)?plan.total/60:3)
  window.scrollTo({top:0,behavior:'instant'})
}

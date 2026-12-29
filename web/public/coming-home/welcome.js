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
    openEditor('voice')
  }
  $('openGuide').onclick=openGuide
  $('voiceEntry').onclick=$('learnVoice').onclick=openVoice
  $('explore').onclick=$('skipGuide').onclick=()=>guide.close()
  $('learnListen').onclick=()=>showStep(true)
  $('previousGuide').onclick=()=>showStep(false)
  $('meetPlayer').onclick=()=>{
    guide.close()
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
    if(!['#record','#guide'].includes(location.hash))return false
    if(panel.open||shelf.open||$('composePanel').open)return true
    if(location.hash==='#record')openVoice()
    else if(!guide.open)openGuide()
    // The hash points at a UI action, not an anchor in the document.
    try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
    return true
  }
  window.addEventListener('hashchange',shortcut)
  if(shortcut()||returningListener)return
  try{if(localStorage.getItem(seenKey))return}catch{}
  openGuide()
})

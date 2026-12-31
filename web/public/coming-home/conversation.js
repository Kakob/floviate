// The only persistent copies are editable conversations the listener saves.
// Nothing from this dialog is written to session preferences or sent to a server.
// Make a playback copy without including saved names, voice identifiers,
// editor controls or the separate raw recordings of the listener.
function conversationReplay(mix,turns,bed,position,guide){
  const {blob,start,end,duration}=mix
  const privateItems=new Set(['your recorded voice',...(guide?.privateItems||[])])
  const cues=[]
  if(guide){
    // Placement occurs at a piece boundary. Move subsequent cues once, by
    // the actual length inserted into the rendered guide.
    const offset=end-start
    for(const c of guide.cues){
      if(c.start>=start)cues.push({...c,start:c.start+offset,end:c.end+offset})
      else cues.push({...c,end:Math.min(c.end,start)})
    }
  }
  let written=false
  for(const c of mix.cues){
    const reply=ConversationLibrary.get(turns[c.turn].reply)
    const me=c.role==='me'
    if(!me&&ConversationLibrary.isDevice(reply))written=true
    cues.push({start:c.start,end:c.end,label:'Exchange '+(c.turn+1)+(me?' · My voice':' · Reply'),
      text:me?'':reply.text,light:'dialogue',color:feelings[reply.feel].color})
  }
  if(written)privateItems.add('your written replies')
  const visual=guide?.visual||{feel:ConversationLibrary.get(turns[0].reply).feel,place:bed}
  return {kind:'conversation',title:guide?'I Got It · Conversation':'Conversation',duration,position,
    cues:cues.sort((a,b)=>a.start-b.start),visual,privateItems:[...privateItems],
    requiresCaptions:written||!!guide?.requiresCaptions,
    info:written?'Device voices play live. Written replies appear as timed captions with your recorded audio.':
      guide?'This includes the surrounding meditation.':'',
    audio:async()=>blob}
}

let openConversation
document.addEventListener('DOMContentLoaded',()=>{
  const dlg=$('conversation'), lib=ConversationLibrary, listen=$('conSample'), player=$('conPlayer')
  const edit=$('conEdit'), review=$('conReview'), library=$('conLibrary')
  const save=$('conStore'), download=$('conDownload'), title=$('conName')
  const place=$('conPlacement'), gap=$('conGap'), bed=$('conBed')
  const rec=$('conRecord'), own=$('conTake'), micInfo=$('conMicInfo'), apply=$('conApply')
  const pair=$('conPair'), pairText=pair.querySelector('span')
  const words=$('conWords'), device=$('conDevice'), rate=$('conRate'), hear=$('conHear')
  const clips=$('conClips'), write=$('conWrite'), prev=$('conPrev'), next=$('conNext')
  const toggle=$('conToggle'), position=$('conPosition')
  let writing, recorded, voiceKey, inventory=[], unsubscribe
  let pairJob, pairTake, pairTimer, pairTimeline, timeline
  const voiceList=$('conVoices'), replyList=$('conReplies')
  const seconds=t=>fmt(Math.max(1,Math.round(t)))
  const voiceName=x=>lib.isDevice(x)?x.name:x.voice==='featured'?'Companion':lib.voices[x.voice]
  let turns=[], draft, index, feel, voice, view, previous, id, dirty, changed, noteTimer
  let job, control, micState='', preview, sampleUrl, url, mixData, pending, loading=false, saving=false
  let cueButtons=[], lastCue, initialFeel, placements
  function action(label,fn,cls){
    const btn=item('button',label,cls)
    btn.type='button';btn.onclick=fn
    return btn
  }
  function playIcon(){
    const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
    const use=document.createElementNS(svg.namespaceURI,'use')
    use.setAttribute('href','#playicon')
    svg.setAttribute('aria-hidden','true')
    svg.append(use)
    return svg
  }
  function highlight(mood){
    dlg.style.setProperty('--accent','rgb('+feelings[mood].color.join(',')+')')
  }
  function message(text=''){
    clearTimeout(noteTimer)
    $('conMessage').hidden=!text
    $('conMessage').textContent=text
    if(text)noteTimer=setTimeout(()=>message(),7200)
  }
  $('conMessage').onclick=()=>message()
  function task(){
    job?.abort()
    job=new AbortController()
    return job.signal
  }
  function stopSample(){
    const prior=preview
    if(!prior)return
    preview=null
    pairTimeline?.destroy();pairTimeline=null
    if(prior===hear){
      DeviceSpeech.cancel()
      hear.querySelector('span').textContent='Hear reply'
    }
    if(prior===pair)pairText.textContent='Play both'
    if(prior)prior.querySelector('use')?.setAttribute('href','#playicon')
    listen.pause()
    listen.removeAttribute('src')
    listen.load()
    if(sampleUrl)URL.revokeObjectURL(sampleUrl)
    sampleUrl=null
  }
  function audition(button,source){
    const same=preview===button
    stopSample()
    if(same||micState)return
    preview=button
    if(button===pair)pairText.textContent='Stop both'
    button.querySelector('use')?.setAttribute('href','#pauseicon')
    listen.src=typeof source==='string'?'sounds/'+source+'.mp3':(sampleUrl=URL.createObjectURL(source))
    if(button===pair && lib.isDevice(pairTake.reply)){
      pairTimeline=speechTimeline(listen,pairTake.cues,{
        onError:e=>{stopSample();message(e.message)}
      })
      pairTimeline.play(0)
      return
    }
    listen.play().catch(e=>{
      if(preview===button&&e.name!=='AbortError'){
        stopSample()
        message('Couldn’t play that line. Try it again or choose another.')
      }
    })
  }
  listen.onended=stopSample
  function clearPair(){
    clearTimeout(pairTimer)
    pairJob?.abort()
    pairTake=null
    pair.hidden=true
  }
  // Prepare ahead of the tap to preserve the play gesture on mobile Safari.
  function preparePair(){
    if(!draft.blob||!draft.reply||micState){clearPair();return}
    if(pairTake?.blob===draft.blob&&pairTake.reply===draft.reply)return
    clearPair()
    pairJob=new AbortController()
    const signal=pairJob.signal
    pairTake={...draft}
    pairText.textContent='Mixing…'
    pair.hidden=false;pair.disabled=true
    const take=pairTake
    function build(){
      ConversationAudio.render([take],{ambience:false,gap:+gap.value,signal}).then(result=>{
        if(signal.aborted)return
        take.audio=result.blob
        take.cues=result.cues
        pairText.textContent='Play both'
        pair.disabled=false
      }).catch(()=>{
        if(signal.aborted)return
        pairTake=null
        pairText.textContent='Retry mix';pair.disabled=false
      })
    }
    if(lib.isDevice(take.reply))pairTimer=setTimeout(build,300)
    else build()
  }
  pair.onclick=()=>{
    if(pairTake?.audio)audition(pair,pairTake.audio)
    else preparePair()
  }
  function pauseMix(){
    if(timeline)timeline.pause()
    else player.pause()
  }
  const shareConversation=$('shareConversation')
  if(shareConversation)shareConversation.onclick=()=>{
    if(!mixData?.blob||pending)return
    if(!window.FloviateShare)return message('Save your conversation and reload Floviate to enable sharing.')
    stopSample()
    pauseMix()
    const at=player.ended?0:player.currentTime
    const guide=mixData.embedded?homeReplay(prefs,placements,{full:mixData.blob},false,0):null
    window.FloviateShare.open(conversationReplay(mixData,turns,bed.value,at,guide))
  }
  function clearMix(){
    if(shareConversation)shareConversation.hidden=true
    timeline?.destroy();timeline=null
    $('conControls').hidden=true
    player.pause()
    player.removeAttribute('src');player.load()
    download.removeAttribute('href')
    download.hidden=player.hidden=true
    if(url)URL.revokeObjectURL(url)
    mixData=url=lastCue=null
  }
  function stop(){
    job?.abort();control?.cancel()
    unsubscribe?.();unsubscribe=null
    micState='';control=null
    stopSample();clearPair();clearMix()
    loading=false
  }
  function show(section){
    stop();message()
    view=section
    for(const x of [edit,review,library])x.hidden=x!==section
    $('conSaved').hidden=section===library
    $('conSaved').disabled=false
    $('conTitle').textContent=section===review?'Your mix':'Conversation'
    dlg.scrollTop=0
    $('conTitle').focus({preventScroll:true})
  }
  function ask(question,label,accept){
    if(pending||saving)return
    stopSample();pauseMix();message()
    pending=accept
    $('conAsk').textContent=question
    $('conYes').textContent=label
    $('conConfirm').showModal()
    $('conNo').focus()
  }
  $('conNo').onclick=()=>$('conConfirm').close()
  $('conConfirm').onclose=()=>{pending=null}
  $('conYes').onclick=()=>{
    const run=pending
    pending=null
    $('conConfirm').close()
    run?.()
  }
  function guard(then){
    if(saving)return message('Finishing your save…')
    if(dirty||(changed&&(draft?.blob||words.value.trim())))ask('This conversation has unsaved changes. Discard them?', 'Discard',then)
    else then()
  }
  function exit(){
    if(micState==='recording'){stopRecording();return}
    if(micState){stop();syncEditor();return}
    if(view===library)return resume()
    guard(()=>dlg.close())
  }
  dlg.oncancel=e=>{e.preventDefault();exit()}
  $('conClose').onclick=exit
  function cleanup(){
    stop();message()
    turns=[];draft=null;pending=null;cueButtons=[]
    id=null;title.value='';$('conFile').value=''
    words.value='';voiceKey=recorded=null
    $('conChoice').textContent=$('conCaption').textContent=''
    $('conOrder').replaceChildren();$('conList').replaceChildren()
  }
  dlg.onclose=cleanup
  window.addEventListener('beforeunload',e=>{
    if(dlg.open&&(dirty||(changed&&(draft?.blob||words.value.trim()))||micState||saving)){
      e.preventDefault()
      e.returnValue=true
    }
  })
  window.addEventListener('pagehide',()=>{
    if(dlg.open){stop();$('conConfirm').close();dlg.close()}
  })
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&dlg.open){stopSample();pauseMix()}
  })
  openConversation=()=>{
    if(dlg.open)return
    resumeAfterEdit=false
    audio.pause();stopTest();stopClip();sample.pause()
    initialFeel=prefs.feel
    placements=plan
    dlg.showModal()
    fresh()
  }
  function fresh(){
    turns=[];id=null;dirty=changed=false
    title.value=''
    gap.value='1.5';bed.value=prefs.place
    place.replaceChildren(new Option('On its own','solo'),new Option('Before the first piece','0'))
    placements.parts.forEach((p,i)=>place.add(new Option(fmt(p.end)+' · After '+p.title,String(i+1))))
    place.value='solo'
    editor(0)
  }

  // Switch reply types without losing the text or the previous clip.
  // Only the selected reply goes into the saved exchange.
  function setWritten(){
    const match=inventory.find(v=>DeviceSpeech.key(v)===voiceKey)
    const text=words.value.trim()
    draft.reply=match&&text?{kind:'device',text,feel,voice:voiceKey,name:match.name,rate:+rate.value}:null
    syncEditor()
  }
  function listVoices(list){
    inventory=list
    const first=list[0]
    if(!voiceKey&&first)voiceKey=DeviceSpeech.key(first)
    const found=list.some(v=>DeviceSpeech.key(v)===voiceKey)
    device.replaceChildren()
    if(!found){
      const missing=new Option(list.length?'Choose a voice':'No local voices','')
      missing.disabled=true
      device.add(missing)
    }
    for(const v of list)device.add(new Option(v.name+(v.lang?' · '+v.lang:''),DeviceSpeech.key(v)))
    device.value=found?voiceKey:''
    $('conRefresh').hidden=!!list.length
    $('conVoiceStatus').textContent=!DeviceSpeech.available()?'This browser doesn’t support speech. Try a prerecorded reply.':
      !first?'No device voices found. Check again or choose a prerecorded reply.':
      !found?'That voice is unavailable. Choose another to hear your words.':
      list.length===1?'One local voice available. Try different speeds.':'Tap the arrows to hear your words in different voices.'
    setWritten()
  }
  function replyMode(useText){
    stopSample()
    unsubscribe?.();unsubscribe=null
    writing=useText
    write.setAttribute('aria-pressed',writing)
    clips.setAttribute('aria-pressed',!writing)
    $('conRecorded').hidden=writing
    $('conWritten').hidden=!writing
    if(writing)unsubscribe=DeviceSpeech.subscribe(listVoices)
    else {draft.reply=recorded;syncEditor()}
  }
  write.onclick=()=>{
    if(writing)return
    replyMode(true)
    // Keep the picker and audition controls above the sticky footer.
    dlg.scrollTop=dlg.scrollHeight
  }
  clips.onclick=()=>{if(writing)replyMode(false)}
  $('conRefresh').onclick=()=>replyMode(true)
  function hearWords(){
    const same=preview===hear
    stopSample()
    if(same||micState||!lib.isDevice(draft.reply))return
    message()
    preview=hear
    hear.querySelector('span').textContent='Stop reply'
    hear.querySelector('use').setAttribute('href','#pauseicon')
    DeviceSpeech.speak(draft.reply,{onEnd:stopSample,onError:e=>{stopSample();message(e.message)}})
  }
  hear.onclick=hearWords
  words.oninput=()=>{stopSample();changed=true;setWritten()}
  device.onchange=rate.onchange=()=>{
    stopSample();voiceKey=device.value;changed=true
    setWritten()
    if(draft.reply)hearWords()
  }
  function stepVoice(dir){
    const i=inventory.findIndex(v=>DeviceSpeech.key(v)===voiceKey)
    device.value=DeviceSpeech.key(inventory[i<0?0:(i+dir+inventory.length)%inventory.length])
    device.onchange()
  }
  prev.onclick=()=>stepVoice(-1)
  next.onclick=()=>stepVoice(1)

  // Each exchange has its own recording, feeling and reply. Keep a
  // separate working copy until the listener accepts the exchange.
  function editor(n,restore=false){
    show(edit)
    if(!restore){
      index=n
      draft={...(turns[n]||{blob:null,reply:null,duration:0})}
      const picked=lib.get(draft.reply||turns.at(-1)?.reply)
      feel=picked?.feel||initialFeel
      voice=lib.isDevice(picked)?'featured':picked?.voice||'featured'
      writing=lib.isDevice(draft.reply)
      recorded=writing?null:draft.reply
      words.value=writing?draft.reply.text:''
      voiceKey=lib.isDevice(picked)?picked.voice:''
      rate.value=lib.isDevice(picked)?String(picked.rate):'0.9'
      changed=false
    }
    $('conNumber').textContent='Exchange '+(index+1)
    $('conBack').hidden=!turns.length
    apply.textContent=turns[index]?'Update exchange':'Use this exchange'
    replies()
    replyMode(writing)
  }
  function syncEditor(){
    const busy=!!micState
    const has=!!draft.blob
    const selected=lib.get(draft.reply)
    for(const el of [...$('conFeels').children,...voiceList.children,...replyList.children,$('conImport'),$('conClear'),$('conSaved'),$('conBack')])el.disabled=busy
    for(const el of [write,clips,words,$('conRefresh')])el.disabled=busy
    device.disabled=busy||!inventory.length
    rate.disabled=busy||!device.value
    hear.disabled=busy||!writing||!selected
    prev.disabled=next.disabled=busy||inventory.length<2
    $('conLength').textContent=words.value.length+' / 280'
    rec.disabled=busy&&micState!=='recording'
    rec.classList.toggle('recording',micState==='recording')
    rec.querySelector('span').textContent=micState==='recording'?'Stop recording':busy?'Please wait…':has?'Record again':'Record my line'
    $('conImport').hidden=busy
    own.hidden=!has||busy
    own.querySelector('span').textContent='Hear my line · '+seconds(draft.duration)
    $('conClear').hidden=writing?!words.value:!selected
    $('conClear').textContent=writing?'Clear text':'Clear selection'
    apply.disabled=busy||!has||!selected
    const info=$('conChoice')
    const hint=writing?(!inventory.length?'Try a prerecorded reply on this device.':words.value.trim()?'Choose a device voice.':'Type a reply to try the voices.'):(has?'Choose a reply.':'Record a line and choose a reply in either order.')
    info.textContent=busy?'':!selected?hint:(has?'':'Record your line above · ')+voiceName(selected)+(writing?' · Your words':' · “'+selected.text+'”')
    if(!busy)micInfo.textContent=has?'Your recording stays in this browser.':'Up to 1 minute · Your audio stays in this browser.'
    for(const btn of replyList.children)btn.setAttribute('aria-pressed',btn.dataset.key===draft.reply)
    preparePair()
  }
  function replies(){
    stopSample()
    highlight(feel)
    $('conPrompt').textContent=lib.prompt(feel)
    words.placeholder={relief:'You can let that go for tonight.',joy:'I love hearing you laugh like that.',belong:'I’m glad you’re here. I saved you a seat.'}[feel]
    for(const b of $('conFeels').children)b.setAttribute('aria-pressed',b.dataset.mood===feel)
    voiceList.replaceChildren()
    for(const [key,label] of Object.entries(lib.voices)){
      const button=action(label,()=>{
        if(voice===key)return
        voice=key
        for(const b of voiceList.children)b.setAttribute('aria-pressed',b===button)
        drawReplies()
      })
      button.setAttribute('aria-pressed',voice===key)
      voiceList.append(button)
    }
    drawReplies()
  }
  function drawReplies(){
    stopSample()
    replyList.replaceChildren()
    for(const clip of lib.choices(feel,voice)){
      const b=action('',()=>{
        if(draft.reply!==clip.key){draft.reply=recorded=clip.key;changed=true}
        audition(b,clip.key)
        syncEditor()
      },'conReply')
      b.dataset.key=clip.key
      const icon=item('span','','conPlay')
      icon.append(playIcon())
      b.append(icon,item('span',clip.text))
      replyList.append(b)
    }
    syncEditor()
  }
  for(const b of $('conFeels').children)b.onclick=()=>{
    if(b.dataset.mood===feel)return
    feel=b.dataset.mood
    recorded=null
    if(draft.reply){draft.reply=null;changed=true}
    if(writing)setWritten()
    replies()
  }
  $('conClear').onclick=()=>{
    stopSample();changed=true
    if(writing)words.value=''
    else recorded=null
    draft.reply=null;syncEditor()
  }
  own.onclick=()=>{if(draft.blob)audition(own,draft.blob)}
  $('conBack').onclick=()=>{
    if(changed&&(draft?.blob||words.value.trim()))ask('Discard changes to this exchange?', 'Discard',()=>reviewMix())
    else reviewMix()
  }
  apply.onclick=()=>{
    if(!draft.blob||!lib.has(draft.reply)||micState)return
    if(changed||!turns[index])dirty=true
    turns[index]={...draft}
    if(!title.value.trim())title.value=feelings[lib.get(turns[0].reply).feel].name+' · My conversation'
    reviewMix()
  }
  function problem(err){
    control=null;micState=''
    syncEditor()
    micInfo.textContent=err.message||'Couldn’t record. Try importing a file.'
  }
  async function accept(blob){
    stopSample()
    const signal=task()
    control=null
    micState='decoding';syncEditor();micInfo.textContent='Checking the recording…'
    try{
      const {duration}=await ConversationAudio.inspect(blob,{signal})
      if(signal.aborted)return
      draft.blob=blob;draft.duration=duration
      micState='';changed=true
      syncEditor()
    }catch(e){if(!signal.aborted)problem(e)}
  }
  function stopRecording(){
    if(!control)return
    micState='finishing';syncEditor()
    micInfo.textContent='Finishing your line…'
    control.stop()
  }
  rec.onclick=async()=>{
    if(control)return stopRecording()
    if(micState)return
    stopSample()
    const signal=task()
    micState='permission'
    syncEditor();micInfo.textContent='Waiting for microphone access…'
    try{
      const handle=await VoiceTrack.capture({seconds:60,signal,
        onTick:t=>{if(!signal.aborted)micInfo.textContent='Recording · '+fmt(t)+' / 1:00'},
        onError:e=>{if(!signal.aborted)problem(e)},
        onFinish:blob=>{if(!signal.aborted)accept(blob)}
      })
      if(signal.aborted){handle.cancel();return}
      control=handle;micState='recording';syncEditor()
      rec.focus({preventScroll:true})
    }catch(e){if(!signal.aborted)problem(e)}
  }
  $('conImport').onclick=()=>{
    stopSample();$('conFile').value='';$('conFile').click()
  }
  $('conFile').onchange=()=>{
    const file=$('conFile').files[0]
    if(file&&dlg.open&&view===edit&&!micState)accept(file)
    $('conFile').value=''
  }

  // Build one continuous, seekable track. Replacing a recording or a pause
  // invalidates pending work, including any previous download link.
  function reviewMix(){
    show(review)
    changed=false;draft=null;words.value='';recorded=null
    highlight(lib.get(turns[0].reply).feel)
    $('conCount').textContent=turns.length+(turns.length===1?' exchange':' exchanges')
    $('conAdd').hidden=turns.length>=8
    const order=$('conOrder')
    order.replaceChildren()
    cueButtons=[]
    turns.forEach(({reply,duration},n)=>{
      const line=item('li')
      const clip=lib.get(reply)
      function cue(label,words,role){
        const b=action('',()=>seek(n,role),'conCue')
        b.disabled=true
        const text=item('span')
        text.append(item('b',label),document.createTextNode(' · '+words))
        b.append(playIcon(),text)
        line.append(b)
        cueButtons.push(b)
      }
      cue((n+1)+'. You',seconds(duration),'me')
      cue(voiceName(clip),clip.text,'reply')
      const tools=item('div','','conTools')
      const change=action('Edit',()=>editor(n))
      change.setAttribute('aria-label','Edit exchange '+(n+1))
      tools.append(change)
      for(const [dir,label] of [[-1,'Up'],[1,'Down']]){
        if(!turns[n+dir])continue
        const b=action(label,()=>{
          const move=turns.splice(n,1)[0]
          turns.splice(n+dir,0,move)
          dirty=true;reviewMix()
        })
        b.setAttribute('aria-label','Move exchange '+(n+1)+' '+label.toLowerCase())
        tools.append(b)
      }
      const del=action('Remove',()=>ask('Remove exchange '+(n+1)+' from this mix?','Remove',()=>{
        turns.splice(n,1)
        if(turns.length){dirty=true;reviewMix()}
        else fresh()
      }))
      del.setAttribute('aria-label','Remove exchange '+(n+1))
      tools.append(del)
      line.append(tools);order.append(line)
    })
    updateSave()
    prepare()
  }
  $('conAdd').onclick=()=>{if(turns.length<8)editor(turns.length)}
  $('conNew').onclick=()=>guard(fresh)
  function usesSpeech(){return turns.some(t=>lib.isDevice(t.reply))}
  function updateSave(){
    save.disabled=saving||!dirty
    save.textContent=saving?'Saving…':dirty?(id?'Save changes':'Save conversation'):'Saved here'
    $('conSavedMsg').textContent=usesSpeech()?
      (dirty?'Save here to edit and replay.':'Saved in this browser.')+' Replay & share uses timed captions for device voices. WAV export is unavailable.':dirty?'Save an editable copy in this browser. Downloads include your voice.':'Find this conversation under Saved in this browser.'
  }
  function outputName(){
    download.download='Floviate-'+(title.value.trim().replace(/[^a-z0-9_-]+/gi,'-').replace(/^-|-$/g,'')||'conversation')+'.wav'
  }
  title.oninput=()=>{dirty=true;updateSave();outputName()}
  place.onchange=()=>prepare()
  gap.onchange=bed.onchange=()=>{dirty=true;updateSave();prepare()}
  $('conRetry').onclick=()=>prepare()
  toggle.onclick=()=>{
    if(timeline?.playing)timeline.pause()
    else {message();timeline?.play()}
  }
  let scrubbing=false
  position.oninput=()=>{scrubbing=true}
  position.onpointercancel=position.onblur=()=>{scrubbing=false}
  position.onchange=()=>{scrubbing=false;timeline?.seek(+position.value)}
  function focusCue(){
    if(!mixData)return
    const time=player.currentTime
    if(timeline){
      if(!scrubbing)position.value=time
      position.setAttribute('aria-valuetext',fmt(time))
      toggle.querySelector('span').textContent=timeline.playing?'Pause':'Play mix'
      toggle.querySelector('use').setAttribute('href',timeline.playing?'#pauseicon':'#playicon')
    }
    const i=mixData.cues.findIndex(x=>time>=x.start&&time<x.end)
    const outside=time<mixData.start||time>mixData.end
    const cue=mixData.cues[i]
    const state=player.ended?'end':outside?'session':i
    if(state===lastCue)return
    lastCue=state
    for(const [k,b] of cueButtons.entries()){
      b.classList.toggle('on',i===k)
      if(k%2===0)b.parentElement.classList.toggle('active',cue?.turn===k/2)
    }
    const clip=cue&&lib.get(turns[cue.turn].reply)
    $('conCaption').scrollTop=0
    $('conTrackLabel').textContent=cue?'Exchange '+(cue.turn+1)+' · '+(cue.role==='me'?'You':voiceName(clip)):(timeline?'≈ ':'')+seconds(mixData.duration)+' · '+(outside?'Guided session':'Conversation')
    $('conCaption').textContent=player.ended?'Listen again whenever you like.':outside?(time>=mixData.end?'Back to your meditation.':'Your conversation starts at '+fmt(mixData.start)+'.'):!cue?(time<.5?'Your mix is ready.':'A moment of quiet.'):cue.role==='me'?'Your voice':'“'+clip.text+'”'
  }
  player.ontimeupdate=player.onseeked=player.onended=focusCue
  player.onerror=()=>{if(player.getAttribute('src'))message(usesSpeech()?'Couldn’t play this mix. Try again or edit your reply.':'Your browser couldn’t play this mix. Try downloading it.')}
  function seek(turn,role){
    const cue=mixData?.cues.find(x=>x.turn===turn&&x.role===role)
    if(!cue)return
    const k=mixData.cues.indexOf(cue)
    if(timeline){
      message()
      if(timeline.playing&&lastCue===k)timeline.pause()
      else timeline.play(cue.start)
      return
    }
    if(!player.paused&&lastCue===k){player.pause();return}
    player.currentTime=Math.max(0,cue.start-.15)
    player.play().catch(e=>{if(e.name!=='AbortError')message('Tap the play control above to listen.')})
  }
  async function prepare(){
    const signal=task()
    clearMix()
    const embedded=place.value!=='solo', live=usesSpeech()
    const placementNote=$('conPlacementNote')
    $('conBedLabel').hidden=embedded
    placementNote.textContent=live?
      'Tap any line to play from there. Pausing a spoken reply restarts that line on resume. Keep this screen open.'+(embedded?' Saved exchanges can be placed again in any session.':''):
      embedded?'Uses the current meditation and its background. Download the full mix to keep this arrangement. Saved conversations keep only your exchanges and mix settings.':'Tap any line to hear the conversation from there. Choose a placement above to include the current meditation.'
    for(const b of cueButtons){b.disabled=true;b.classList.remove('on');b.parentElement.classList.remove('active')}
    $('conRetry').hidden=true
    $('conTrackLabel').textContent=embedded?'Inside your meditation':'Conversation'
    $('conCaption').textContent='Preparing audio…'
    try{
      const result=await ConversationAudio.render(turns,{signal,place:bed.value,ambience:!embedded&&bed.value!=='none',gap:+gap.value})
      if(signal.aborted)return
      let start=0,blob=result.blob,duration=result.duration
      if(embedded){
        const buffer=await VoiceTrack.decode(blob,{signal})
        if(signal.aborted)return
        const timeline=withConversation(placements,+place.value,buffer.duration)
        const file=await renderPieces(prefs,timeline,[],()=>signal.aborted,buffer)
        if(signal.aborted)return
        blob=file.full;start=timeline.conversationAt;duration=timeline.total
      }
      mixData={blob,embedded,duration,start,end:start+result.duration,cues:result.cues.map(c=>({...c,start:c.start+start,end:c.end+start}))}
      url=URL.createObjectURL(blob)
      player.controls=!live
      player.src=url
      player.load()
      if(live){
        scrubbing=false
        position.max=duration
        $('conControls').hidden=false
        timeline=speechTimeline(player,mixData.cues,{
          onChange:focusCue,
          onError:e=>message(e.message+' Tap the reply to retry, or edit the exchange.')
        })
      }else{
        download.href=url
        outputName()
        player.hidden=download.hidden=false
      }
      if(shareConversation)shareConversation.hidden=false
      for(const b of cueButtons)b.disabled=false
      focusCue()
    }catch(e){
      if(signal.aborted)return
      $('conCaption').textContent=e.message||'Couldn’t prepare this mix.'
      $('conRetry').hidden=false
    }
  }

  // Database keys include the display name so listing never reads all voices.
  // A name change and the previous key's removal share one transaction.
  function storage(action,key,value,oldKey){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('floviate.conversations',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('mixes')
      req.onerror=req.onblocked=()=>reject(Error('Storage unavailable'))
      req.onsuccess=()=>{
        const db=req.result
        try{
          const tx=db.transaction('mixes',action==='put'||action==='delete'?'readwrite':'readonly')
          const table=tx.objectStore('mixes')
          if(action==='put'&&oldKey&&oldKey!==key)table.delete(oldKey)
          const op=action==='put'?table.put(value,key):action==='getAllKeys'?table.getAllKeys():table[action](key)
          tx.oncomplete=()=>resolve(op.result)
          tx.onerror=tx.onabort=()=>reject(Error('Couldn’t use storage'))
        }catch(e){reject(e)}
        finally{db.close()}
      }
    })
  }
  save.onclick=async()=>{
    if(saving||!dirty||!turns.length)return
    const name=title.value.trim()||'My conversation'
    title.value=name
    const key=[Date.now(),crypto.randomUUID(),name,turns.length]
    const data={turns,name,gap:gap.value,bed:bed.value}
    const lock=()=>{for(const el of [$('conSaved'),$('conMix'),$('conOrder'),$('conAdd')])el.inert=saving}
    saving=true;lock();updateSave()
    try{
      await storage('put',key,data,id)
      id=key;dirty=false
    }catch{message(usesSpeech()?'Couldn’t save here. Check available browser storage.':'Couldn’t save here. Download your audio instead or free up browser storage.')}
    finally{saving=false;lock();updateSave()}
  }
  function resume(){
    if(previous===review)reviewMix()
    else editor(index,true)
  }
  $('conReturn').onclick=resume
  $('conSaved').onclick=async()=>{
    if(micState||saving)return
    previous=view
    show(library)
    const list=$('conList'), signal=task()
    list.textContent='Loading…'
    try{
      const keys=await storage('getAllKeys')
      if(signal.aborted)return
      list.textContent=keys.length?'':'Save your first conversation to find it here.'
      for(const key of keys.reverse()){
        const [stamp,,name,count]=key
        const row=item('div','','conStored')
        const open=action(name,()=>guard(async()=>{
          if(loading||signal.aborted)return
          loading=true
          try{
            const data=await storage('get',key)
            if(signal.aborted)return
            if(!data?.turns?.length||data.turns.length>8||data.turns.some(t=>!lib.has(t.reply)||!t.blob?.size))throw Error()
            id=key;turns=data.turns;title.value=data.name;gap.value=data.gap;bed.value=data.bed
            place.value='solo';dirty=false;reviewMix()
          }catch{if(!signal.aborted)message('Couldn’t open this conversation.')}
          finally{if(!signal.aborted)loading=false}
        }))
        open.append(item('small',count+' '+(count===1?'exchange':'exchanges')+' · '+new Date(stamp).toLocaleDateString()))
        const del=action('Delete',()=>ask('Delete “'+name+'” from this browser?', 'Delete',async()=>{
          try{
            await storage('delete',key)
            if(signal.aborted)return
            if(id?.[1]===key[1]){id=null;dirty=true}
            row.remove()
            if(!list.children.length)list.textContent='No saved conversations yet.'
          }catch{message('Couldn’t delete this conversation.')}
        }))
        row.append(open,del);list.append(row)
      }
    }catch{if(!signal.aborted)list.textContent='Storage is unavailable. Mixes with only prerecorded replies can still be downloaded.'}
  }
})

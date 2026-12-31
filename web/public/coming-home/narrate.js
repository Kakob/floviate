// Full takes have their own player and storage. The composer's personal note
// and per-piece recordings are never added to this track.
// Capture the rendered WAV and optional bundled reply. The script, matching
// prompt, saved record ID and original microphone take stay out of the replay.
function narrationReplay(mix,position){
  const {blob,feel,place,ambience,duration,recordedSeconds,replyAt,replyEnd,response}=mix
  const {name,color}=feelings[feel]
  const cues=[]
  const add=(start,end,label,text,light)=>{
    if(end>start)cues.push({start,end,label,text,light,color})
  }
  const last=Math.min(recordedSeconds,duration)
  add(0,last,'Narration','','breath')
  const reply=response&&Number.isFinite(replyAt)&&Number.isFinite(replyEnd)
  add(last,reply?replyAt:duration,'','','still')
  if(reply){
    add(replyAt,Math.min(replyEnd,duration),'Companion',phrases[response.key]||'','dialogue')
    add(replyEnd,duration,'','','still')
  }
  return {kind:'voice',title:'In my own voice · '+name,duration,position,cues,
    visual:{feel,place:ambience?place:'none'},requiresCaptions:false,
    privateItems:['your recorded voice'],info:'Includes the finished audio mix. Your script and matching prompt stay private.',
    audio:async()=>blob}
}

let openNarration
document.addEventListener('DOMContentLoaded',()=>{
  const dlg=$('narrate'), player=$('takePlayback'), status=$('takeStatus')
  const setup=$('voiceSetup'), live=$('capturing'), review=$('takeReview')
  const progressBar=$('takeProgress'), bed=$('bedReview'), reply=$('addReply'), pad=$('padTake')
  let context, take, result, task, handle, pendingLeave, saved, sessionId=0, savingNow=false
  const report=text=>{status.textContent=text}
  const time=n=>fmt(Math.max(0,Math.round(n)))
  const describe=(m,s)=>feelings[m].name+' · '+time(s)
  const soundName=()=>skies[context.place].label
  function stage(section){
    for(const el of [setup,live,review])el.hidden=el!==section
    dlg.scrollTop=0
    $('leaveCheck').hidden=true
    $('narrateTitle').textContent=section===setup?'In your own voice':section===live?'Recording':'Your meditation'
  }
  const shareVoice=$('shareVoice')
  if(shareVoice)shareVoice.onclick=()=>{
    if(!result?.blob||pendingLeave)return
    if(!window.FloviateShare)return report('Reload Floviate after saving your take to enable sharing.')
    player.pause()
    window.FloviateShare.open(narrationReplay(result,player.ended?0:player.currentTime))
  }
  function clearPlayer(){
    if(shareVoice)shareVoice.hidden=true
    player.pause()
    player.removeAttribute('src')
    player.load()
    if(result?.url)URL.revokeObjectURL(result.url)
    result=null
    $('exportTake').removeAttribute('href')
  }
  function clearTake(){
    task?.abort()
    handle?.cancel()
    handle=null
    clearPlayer()
    take=null
    $('voiceFile').value=''
    $('replyWords').value=''
    $('responseText').textContent=''
    $('whyReply').textContent=''
    $('startTake').disabled=$('importTake').disabled=$('voiceConversation').disabled=$('shortNote').disabled=false
    saved=false
    pendingLeave=null
    report('')
  }
  function nextTask(){
    task?.abort()
    task=new AbortController()
    return task.signal
  }
  // A separate database avoids upgrading or invalidating existing favorites.
  // Store the rendered audio only, never a transcript or raw take by default.
  function library(action,value){
    return new Promise((resolve,reject)=>{
      const req=indexedDB.open('floviate.narrations',1)
      req.onupgradeneeded=()=>req.result.createObjectStore('takes',{keyPath:'id'})
      req.onerror=()=>reject(req.error)
      req.onblocked=()=>reject(Error('Storage is busy.'))
      req.onsuccess=()=>{
        const db=req.result
        try{
          const tx=db.transaction('takes',['get','getAllKeys'].includes(action)?'readonly':'readwrite')
          const q=tx.objectStore('takes')[action](value)
          tx.oncomplete=()=>resolve(q.result)
          tx.onerror=tx.onabort=()=>reject(tx.error)
        }catch(e){reject(e)}
        finally{db.close()}
      }
    })
  }
  async function listTakes(){
    const id=sessionId, list=$('voiceList')
    $('voiceListSection').hidden=true
    list.replaceChildren()
    try{
      const keys=await library('getAllKeys')
      if(id!==sessionId||!dlg.open||setup.hidden||$('startTake').disabled)return
      for(const k of keys.reverse()){
        const [stamp,mood,seconds]=k.split('/')
        if(!Object.hasOwn(feelings,mood))continue
        const date=new Date(+stamp).toLocaleString(undefined,{month:'short',day:'numeric',hour:'numeric',minute:'2-digit'})
        const row=item('div','','storedTake')
        const b=item('button',describe(mood,+seconds)+' · '+date), remove=item('button','Remove')
        b.onclick=async()=>{
          const signal=nextTask()
          try{
            const record=await library('get',k)
            if(signal.aborted||!record)return
            take=null
            report('')
            present({...record,url:URL.createObjectURL(record.blob)},true)
          }catch{if(!signal.aborted)report('Couldn’t open this saved session.')}
        }
        remove.onclick=async()=>{
          if(remove.textContent==='Remove'){remove.textContent='Confirm';return}
          try{await library('delete',k);row.remove();$('voiceListSection').hidden=!list.children.length}
          catch{report('Couldn’t remove this session.')}
        }
        row.append(b,remove);list.append(row)
      }
      $('voiceListSection').hidden=!list.children.length
    }catch{if(id===sessionId)report('Browser storage is unavailable. Download your recording to keep it.')}
  }
  function reset(){
    ++sessionId
    clearTake()
    stage(setup)
    $('voiceContext').textContent=describe(context.feel,context.total)
    $('seeScript').open=false
    $('bedName').textContent='Add '+soundName().toLowerCase()+' in the background'
    $('startTake').querySelector('span').textContent='Record full session · '+time(context.total)
    listTakes()
  }
  openNarration=()=>{
    if(dlg.open)return
    resumeAfterEdit=false
    audio.pause()
    stopTest()
    stopClip()
    sample.pause()
    context={total:plan.total,place:prefs.place,feel:prefs.feel,lines:plan.captions.filter(c=>c[2])}
    const script=$('takeLines')
    script.replaceChildren()
    for(const [at,,text] of context.lines){
      const li=item('li')
      li.append(item('time',fmt(at)),item('span',text))
      script.append(li)
    }
    $('seeScript').hidden=!context.lines.length
    $('followScript').checked=!!context.lines.length
    $('followScript').disabled=!context.lines.length
    $('addBed').checked=true
    dlg.showModal()
    reset()
  }
  function leave(action){
    if(savingNow){report('Finishing your save…');return}
    if(handle){handle.stop();return}
    if(take&&!saved){
      player.pause()
      pendingLeave=action
      $('leaveCheck').hidden=false
      $('leaveText').textContent='This take isn’t saved in your browser. Discard it?'
      $('keepTake').focus()
      return
    }
    action()
  }
  function close(){dlg.close()}
  $('exitVoice').onclick=()=>leave(close)
  $('keepTake').onclick=()=>{$('leaveCheck').hidden=true;pendingLeave=null}
  $('discardTake').onclick=()=>{if(!savingNow)pendingLeave?.()}
  dlg.oncancel=e=>{e.preventDefault();leave(close)}
  dlg.onclose=()=>{
    sessionId++
    clearTake()
    $('takeLines').replaceChildren()
    $('readThis').textContent=$('nextUp').textContent=''
    context=null
  }
  window.addEventListener('pagehide',()=>{if(dlg.open){task?.abort();player.pause();dlg.close()}})
  $('newTake').onclick=()=>leave(reset)
  $('voiceConversation').onclick=()=>{
    dlg.close()
    openConversation()
  }
  $('shortNote').onclick=()=>{
    dlg.close()
    if(quickMode){studioMode();renderBuilder()}
    openEditor('voice')
  }
  const clock=(t)=>{
    $('elapsed').textContent=fmt(t)
    progressBar.value=t
    if(!$('followScript').checked){
      $('cueLabel').textContent=feelings[context.feel].name
      $('readThis').textContent='Speak at your own pace.'
      $('nextUp').textContent='You can leave room for quiet.'
      return
    }
    const lines=context.lines
    const i=lines.findIndex(c=>c[1]>t)
    const current=lines[i], speaking=current&&t>=current[0]
    const next=i<0?null:lines[i+(speaking?1:0)]
    $('cueLabel').textContent=speaking?'Read aloud':next?'Next line in '+Math.ceil(next[0]-t)+'s':'Until the end'
    $('readThis').textContent=speaking?current[2]:next?'Pause':'Let the last words settle.'
    $('nextUp').textContent=next?'Up next · '+next[2]:''
  }
  function captureError(err){
    handle=null
    reset()
    report(err.message)
    status.scrollIntoView({block:'nearest'})
  }
  $('startTake').onclick=async()=>{
    const signal=nextTask()
    report('Waiting for microphone access…')
    $('startTake').disabled=$('importTake').disabled=$('voiceConversation').disabled=$('shortNote').disabled=true
    $('voiceListSection').hidden=true
    try{
      const control=await VoiceTrack.capture({seconds:context.total,signal,
        onTick:t=>{if(!signal.aborted)clock(t)},
        onFinish:blob=>{if(!signal.aborted){handle=null;accept(blob)}},
        onError:e=>{if(!signal.aborted)captureError(e)}
      })
      if(signal.aborted){control.cancel();return}
      handle=control
      report('')
      stage(live)
      progressBar.max=context.total
      $('takeLimit').textContent='/ '+time(context.total)
      $('stopTake').disabled=false
      $('stopTake').focus({preventScroll:true})
    }catch(e){if(!signal.aborted)captureError(e)}
  }
  $('stopTake').onclick=()=>{$('stopTake').disabled=true;handle?.stop()}
  $('importTake').onclick=()=>{$('voiceFile').value='';$('voiceFile').click()}
  $('voiceFile').onchange=()=>{
    const file=$('voiceFile').files[0]
    if(file&&dlg.open)accept(file)
  }
  function accept(blob){
    take=blob
    bed.checked=$('addBed').checked
    $('bedAgain').textContent='Background · '+soundName()
    pad.checked=reply.checked=false
    $('replyInputs').hidden=$('replyPreview').hidden=$('padOption').hidden=true
    $('takeSummary').textContent=''
    $('mixControls').hidden=false
    $('newTake').textContent='Start over'
    stage(review)
    remix()
  }
  function present(mix,fromLibrary=false){
    clearPlayer()
    result=mix
    if(shareVoice)shareVoice.hidden=!mix.blob
    saved=fromLibrary
    if(fromLibrary)stage(review)
    $('leaveCheck').hidden=true
    $('takeSummary').textContent=fromLibrary?'Saved in this browser':time(mix.recordedSeconds)+' of your voice'+(mix.ambience?' with '+skies[mix.place].label.toLowerCase():'')+(mix.response?' and a reply.':'.')
    $('voiceContext').textContent=describe(mix.feel,mix.duration)
    player.hidden=false
    player.src=mix.url
    player.load()
    $('takeActions').hidden=false
    $('exportTake').href=mix.url
    $('exportTake').textContent='Download audio'
    $('exportTake').download='Floviate-'+feelings[mix.feel].name+'-my-voice.wav'
    $('storeTake').hidden=fromLibrary
    $('storeTake').disabled=false
    $('storeTake').textContent='Save in this browser'
    $('newTake').textContent=fromLibrary?'Back to recorder':'Record again'
    $('mixControls').hidden=fromLibrary
    $('padOption').hidden=mix.recordedSeconds>context.total-1
    $('padLabel').textContent='Extend to '+time(context.total)+(bed.checked?' with ambience':' with quiet')
    $('replyPreview').hidden=!mix.response
    if(mix.response){
      $('whyReply').textContent=mix.response.reason
      $('responseText').textContent='“'+phrases[mix.response.key]+'”'
      $('hearReply').textContent='Hear reply · '+time(mix.replyAt)
    }
  }
  async function remix(){
    if(!take||savingNow)return
    const signal=nextTask(), blob=take, words=$('replyWords').value
    saved=false
    clearPlayer()
    player.hidden=$('takeActions').hidden=$('replyPreview').hidden=true
    $('replyInputs').hidden=!reply.checked
    $('voiceContext').textContent=describe(context.feel,context.total)
    $('takeSummary').textContent=reply.checked?'Choosing a reply…':'Preparing your audio…'
    report('')
    try{
      const response=reply.checked?await Companion.choose(blob,{feel:context.feel,words,seconds:context.total,signal}):null
      if(signal.aborted)return
      if(!pad.checked)await VoiceTrack.decode(blob,{seconds:context.total,signal})
      const mix=await VoiceTrack.render(blob,{place:context.place,ambience:bed.checked,seconds:pad.checked?context.total:null,reply:response?.key,signal})
      if(signal.aborted){URL.revokeObjectURL(mix.url);return}
      present({...mix,place:context.place,feel:context.feel,ambience:bed.checked,response})
      if(response&&words!==$('replyWords').value)$('whyReply').textContent='Tap Match my words to update this reply.'
    }catch(e){
      if(signal.aborted)return
      $('takeSummary').textContent=e.message
      // Preserve a raw capture even if a mobile browser cannot decode it.
      $('takeActions').hidden=false
      $('storeTake').hidden=true
      const url=URL.createObjectURL(blob)
      result={url}
      $('exportTake').href=url
      $('exportTake').download='Floviate-original.'+(/webm/i.test(blob.type)?'webm':/wav/i.test(blob.type)?'wav':/mpeg/i.test(blob.type)?'mp3':'m4a')
      $('exportTake').textContent='Download original audio'
    }
  }
  bed.onchange=pad.onchange=reply.onchange=$('matchReply').onclick=remix
  $('replyWords').oninput=()=>{
    $('matchReply').textContent='Match my words'
    if(result?.response)$('whyReply').textContent='Tap Match my words to update this reply.'
  }
  $('hearReply').onclick=()=>{
    if(result?.replyAt==null)return
    player.currentTime=Math.max(0,result.replyAt-.35)
    player.play().catch(()=>report('Press play on the audio controls to hear the reply.'))
  }
  $('storeTake').onclick=async()=>{
    if(!result?.blob||savingNow||saved)return
    savingNow=true
    const id=sessionId
    const {url,...mix}=result
    const controls=[bed,pad,reply,$('matchReply'),$('replyWords'),$('storeTake')]
    controls.forEach(b=>b.disabled=true)
    try{
      await library('add',{...mix,id:[Date.now(),mix.feel,mix.duration].join('/')})
      if(id!==sessionId)return
      saved=true
      $('storeTake').textContent='Saved on this device'
      report('Open Record my voice to listen again.')
    }catch{if(id===sessionId)report('Couldn’t save in this browser. Download your audio to keep it.')}
    finally{
      savingNow=false
      controls.forEach(b=>b.disabled=false)
      if(id===sessionId&&saved)$('storeTake').disabled=true
    }
  }
})

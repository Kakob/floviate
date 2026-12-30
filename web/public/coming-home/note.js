// The saved note never leaves the browser. Render to one continuous file so the
// voice, rain and silences stay in sync when seeking or downloading.
const $ = id => document.getElementById(id)
const prefKey = 'floviate.comingHome.1'
const blank = {feel:'relief',cc:true,note:'',words:''}
let prefs = {...blank}
let returningListener=false
try {
  const saved=JSON.parse(localStorage.getItem(prefKey))
  if(saved && ['relief','joy','belong'].includes(saved.feel)){prefs={...prefs,...saved}; returningListener=true}
} catch {}
function storePrefs() {
  if(typeof quickMode!=='undefined'&&quickMode){
    try{localStorage.setItem(prefKey+'.start',JSON.stringify({feel:prefs.feel,min:plan.total/60,cc:prefs.cc}));return true}
    catch{return false}
  }
  try {localStorage.setItem(prefKey,JSON.stringify(prefs));return true}
  catch {return false}
}
const hasNote = p => !!(p.note || p.words)
const hz=24000
function reader() {
  const Decoder=window.OfflineAudioContext || window.webkitOfflineAudioContext
  return new Decoder(2,hz,hz)
}
async function decoded(name,ctx) {
  const response=await fetch(name)
  if(!response.ok) throw Error('Cannot load the meditation')
  return ctx.decodeAudioData(await response.arrayBuffer())
}
function wav(channels) {
  const count=channels.length, samples=channels[0].length, frames=samples*count
  const data=new ArrayBuffer(44+frames*2)
  const view=new DataView(data)
  const label=(pos,s)=>{for(let i=0;i<s.length;i++)view.setUint8(pos+i,s.charCodeAt(i))}
  const num=(pos,n)=>view.setUint32(pos,n,true)
  label(0,'RIFF'); num(4,36+frames*2);label(8,'WAVEfmt ');num(16,16)
  view.setUint16(20,1,true);view.setUint16(22,count,true)
  num(24,hz);num(28,hz*count*2);view.setUint16(32,2*count,true);view.setUint16(34,16,true)
  label(36,'data');num(40,frames*2)
  for(let i=0,o=44;i<samples;i++) for(let n=0;n<count;n++) {
    const x=Math.max(-1,Math.min(1,channels[n][i]))
    view.setInt16(o,Math.round(x*32767),true);o+=2
  }
  return new Blob([data],{type:'audio/wav'})
}
function asData(blob){
  return new Promise((resolve,reject)=>{
    const r=new FileReader()
    r.onload=()=>resolve(r.result)
    r.onerror=reject
    r.readAsDataURL(blob)
  })
}
async function prepareFile(blob) {
  if(blob.size>12*1024*1024)throw Error('Choose a voice note under 12 MB.')
  let buffer
  try{buffer=await reader().decodeAudioData(await blob.arrayBuffer())}
  catch{throw Error('Try a short M4A, MP3 or WAV recording.')}
  if(buffer.duration>10.18) throw Error('This is longer than 10 seconds. Try a shorter note.')
  const voice=new Float32Array(Math.min(hz*10,buffer.length))
  for(let c=0;c<buffer.numberOfChannels;c++){
    const a=buffer.getChannelData(c)
    for(let n=0;n<voice.length;n++)voice[n]+=a[n]/buffer.numberOfChannels
  }
  let peak=0, loud=0, length=0
  for(let i=0;i<voice.length;i+=1200){
    let sum=0
    for(const v of voice.subarray(i,i+1200)){peak=Math.max(peak,Math.abs(v));sum+=v*v}
    if(sum/1200>.000002){loud+=sum;length+=1200}
  }
  if(peak<.003 || length<3600)throw Error('That note was very quiet. Try again a little closer to the mic.')
  const gain=Math.min(.65/peak,.106/Math.sqrt(loud/length),16)
  for(let i=0;i<voice.length;i++)voice[i]*=gain*Math.min(1,i/420,(voice.length-i)/720)
  return asData(wav([voice]))
}
const panel=$('personal'), sample=$('sample')
let draft='',attempt=0,waiting=false
function showDraft(value){
  draft=value
  $('voiceStatus').textContent=''
  $('take').hidden=!draft
  sample.pause()
  if(draft)sample.src=value
  else{sample.removeAttribute('src');sample.load()}
  $('prompt').textContent=draft?'Caption for your voice note (optional)':'Or write a line to read on screen'
  $('explain').textContent=draft?'Your note will play once, in the final message.':$('words').value.trim()?'Your words appear over the ambient sound. Downloads include audio only.':'Leave both blank to keep the story’s own message.'
}
function lockForm(on){
  waiting=on
  for(const b of ['choose','apply','record','remove','hearDoor'])$(b).disabled=on
  $('words').disabled=on
  sample.controls=!on
}
function openEditor(mode){
  const voiceOnly=mode==='voice'
  resumeAfterEdit=false
  if(!audio.paused)audio.pause()
  panel.classList.toggle('voiceOnly',voiceOnly)
  $('storySettings').hidden=voiceOnly
  $('personalTag').textContent=voiceOnly?'Personal message':'Make it mine'
  $('dlgtitle').textContent=voiceOnly?'Record my voice':'Your way home'
  ++attempt
  $('warning').textContent=''
  $('words').value=prefs.words
  settings={...prefs}
  $('ownEnding').open=voiceOnly||hasNote(prefs)
  paintSettings()
  showDraft(prefs.note)
  lockForm(false)
  panel.showModal();panel.scrollTop=0
  if(voiceOnly)$('record').focus({preventScroll:true})
}
$('edit').onclick=openEditor
$('words').oninput=()=>{if(!draft)showDraft('')}
$('remove').onclick=()=>{showDraft('');$('warning').textContent=''}
$('choose').onclick=()=>{$('file').value='';$('file').click()}
async function useFile(file,token){
  lockForm(true)
  $('warning').textContent=''
  sample.pause()
  $('voiceStatus').textContent='Preparing audio…'
  try{
    const value=await prepareFile(file)
    if(token===attempt){
      showDraft(value)
      $('voiceStatus').textContent='Listen below, then tap Save my version.'
    }
  }
  catch(e){if(token===attempt){$('voiceStatus').textContent='';$('warning').textContent=e.message}}
  finally{if(token===attempt)lockForm(false)}
}
$('file').onchange=()=>{if($('file').files[0])useFile($('file').files[0],++attempt)}
// Only one microphone request can be active. Closing a dialog invalidates
// pending permission requests and releases any active tracks immediately.
let recordingSession
function cancelMicrophone(){
  recordingSession?.cancel()
}
function bindMicrophone(button,feedback,lock,accept){
  const caption=button.querySelector('span')
  button.onclick=async()=>{
    if(recordingSession){
      if(recordingSession.button===button)recordingSession.stop()
      return
    }
    stopTest()
    audio.pause()
    resumeAfterEdit=false
    sample.pause()
    clipPlayer?.pause()
    lock(true)
    feedback.textContent='Waiting for microphone access…'
    let stream,recorder,timer
    const chunks=[]
    const session={button,stop,cancel}
    recordingSession=session
    function release(){
      clearInterval(timer)
      if(recorder?.state==='recording')recorder.stop()
      stream?.getTracks().forEach(t=>t.stop())
      stream=null
      button.classList.remove('live')
      caption.textContent='Record'
      button.setAttribute('aria-label','Record')
    }
    function cancel(){
      if(recordingSession!==session)return
      recordingSession=null
      release()
      lock(false)
      feedback.textContent=''
    }
    function stop(){
      if(recordingSession!==session||!recorder)return
      button.disabled=true
      release()
    }
    function unavailable(){
      if(recordingSession!==session)return
      cancel()
      feedback.textContent='Microphone unavailable. Allow microphone access in your browser settings, choose an audio file, or write a line.'
    }
    try{
      if(!navigator.mediaDevices?.getUserMedia||!window.MediaRecorder)throw Error()
      try{if('audioSession' in navigator)navigator.audioSession.type='auto'}catch{}
      stream=await navigator.mediaDevices.getUserMedia({audio:true})
      if(recordingSession!==session){stream.getTracks().forEach(t=>t.stop());return}
      recorder=new MediaRecorder(stream)
      recorder.ondataavailable=e=>{if(e.data.size)chunks.push(e.data)}
      recorder.onerror=unavailable
      recorder.onstop=()=>{
        if(recordingSession!==session)return
        recordingSession=null
        release()
        accept(new Blob(chunks,{type:recorder.mimeType}))
      }
      recorder.start()
      const start=performance.now()
      button.disabled=false
      button.classList.add('live')
      button.setAttribute('aria-label','Stop recording')
      feedback.textContent='Recording… Tap Stop when you’re ready.'
      function tick(){
        const elapsed=(performance.now()-start)/1000
        if(elapsed>=9.85)stop()
        else caption.textContent='Stop · '+Math.ceil(10-elapsed)+'s'
      }
      tick();timer=setInterval(tick,100)
    }catch{unavailable()}
  }
}
window.addEventListener('pagehide',cancelMicrophone)
bindMicrophone($('record'),$('voiceStatus'),on=>{
  if(on)$('warning').textContent=''
  lockForm(on)
},blob=>useFile(blob,++attempt))
$('ownEnding').ontoggle=()=>{if(!$('ownEnding').open&&panel.open)cancelMicrophone()}
$('close').onclick=()=>panel.close()
panel.onclose=()=>{stopTest();++attempt;cancelMicrophone();sample.pause();showDraft('');$('words').value=''}
panel.onclick=e=>{if(e.target===panel){const r=panel.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)panel.close()}}
let settings
const audition=$('audition')
function paintSettings(){
  document.querySelectorAll('[data-place]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.place===settings.place))
  document.querySelectorAll('[data-person]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.person===doors[settings.door].person))
  $('example').textContent='“'+sampleMessage(settings)+'”'
}
let sampleVersion=0, exchangeURL=''
function stopTest(){
  ++sampleVersion
  audition.pause()
  audition.removeAttribute('src')
  if(exchangeURL)URL.revokeObjectURL(exchangeURL)
  exchangeURL=''
  $('hearDoor').querySelector('span').textContent='Hear the exchange'
}
audition.onended=stopTest
sample.onplay=stopTest
$('hearDoor').onclick=async()=>{
  if(!audition.paused||exchangeURL||audition.hasAttribute('src')){stopTest();return}
  sample.pause()
  const token=++sampleVersion
  const view=makePlan(settings)
  const part=view.parts.find(x=>x.kind==='dialogue')
  $('hearDoor').querySelector('span').textContent='Stop preview'
  $('warning').textContent=''
  try{
    if(part&&part.tracks[0]?.[0]!==settings.door){
      // Audition the actual first exchange with this companion, including
      // both sides of the conversation and the selected background.
      const clip={...part,start:0,end:14,seconds:14}
      const render=await renderPieces(settings,{place:settings.place,total:14,parts:[clip]},[],()=>token!==sampleVersion)
      if(token!==sampleVersion)return
      exchangeURL=URL.createObjectURL(render.full)
    }
    audition.src=exchangeURL||'sounds/'+settings.door+'.mp3'
    await audition.play()
  }catch(e){
    if(token!==sampleVersion)return
    stopTest()
    if(e.name!=='AbortError')$('warning').textContent='Couldn’t play the sample.'
  }
}
document.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{
  settings.place=b.dataset.place;paintSettings()
})
document.querySelectorAll('[data-person]').forEach(b=>b.onclick=()=>{
  stopTest()
  if(doors[settings.door].person!==b.dataset.person){
    settings.door={alex:'alex',june:'gentle',wren:'soft'}[b.dataset.person]
    settings.ending=choosePhrase(settings)
    paintSettings()
  }
})
$('apply').onclick=()=>{
  if(waiting)return
  const next={...settings,note:draft,words:$('words').value.trim()}
  const voiceOnly=panel.classList.contains('voiceOnly')
  if(voiceOnly&&!hasNote(next)&&!hasNote(prefs)){
    $('warning').textContent='Record a message, choose audio, or write a line first.'
    return
  }
  if(hasNote(next)&&(voiceOnly||next.note!==prefs.note||next.words!==prefs.words)&&!next.pieces.some(x=>x.kind==='message')){
    const end=next.pieces.findIndex(x=>x.kind==='return')
    next.pieces=insertAt(next.pieces,end===-1?next.pieces.length:end,piece('message'))
    if(timeOf(next.pieces)>maxSeconds){$('warning').textContent='Leave 12 seconds for your message by shortening the session.';return}
  }
  panel.close()
  install(next)
  if(voiceOnly&&next.note){
    $('hearMessage').scrollIntoView({block:'nearest',behavior:reduce.matches?'instant':'smooth'})
  }
}

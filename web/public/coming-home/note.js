// The saved note never leaves the browser. Render to one continuous file so the
// voice, rain and silences stay in sync when seeking or downloading.
const $ = id => document.getElementById(id)
const prefKey = 'floviate.comingHome.1'
const blank = {feel:'relief',cc:true,note:'',words:''}
let prefs = {...blank}
try {
  const saved=JSON.parse(localStorage.getItem(prefKey))
  if(saved && ['relief','joy','belong'].includes(saved.feel)) prefs={...prefs,...saved}
} catch {}
function storePrefs() {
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
let draft='',recorder=null,mic=null,timer=0,attempt=0,waiting=false
function showDraft(value){
  draft=value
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
}
function openEditor(){
  if(!audio.paused)audio.pause()
  ++attempt
  $('warning').textContent=''
  $('words').value=prefs.words
  settings={...prefs}
  $('ownEnding').open=hasNote(prefs)
  paintSettings()
  showDraft(prefs.note)
  lockForm(false)
  panel.showModal();panel.scrollTop=0
}
$('edit').onclick=openEditor
$('words').oninput=()=>{if(!draft)showDraft('')}
$('remove').onclick=()=>{showDraft('');$('warning').textContent=''}
$('choose').onclick=()=>{$('file').value='';$('file').click()}
async function useFile(file,token){
  lockForm(true)
  $('warning').textContent=''
  sample.pause()
  try{const value=await prepareFile(file);if(token===attempt)showDraft(value)}
  catch(e){if(token===attempt)$('warning').textContent=e.message}
  finally{if(token===attempt)lockForm(false)}
}
$('file').onchange=()=>{if($('file').files[0])useFile($('file').files[0],++attempt)}
function stopMic(){
  clearInterval(timer)
  if(recorder && recorder.state!=='inactive')recorder.stop()
  if(mic)mic.getTracks().forEach(t=>t.stop())
  mic=null;recorder=null
  $('record').classList.remove('live')
  $('record').querySelector('span').textContent='Record'
}
$('record').onclick=async()=>{
  stopTest()
  if(recorder){stopMic();lockForm(true);return}
  if(waiting)return
  const token=++attempt
  lockForm(true)
  sample.pause()
  $('warning').textContent=''
  try{
    if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)throw Error()
    try{if('audioSession' in navigator)navigator.audioSession.type='auto'}catch{}
    const live=await navigator.mediaDevices.getUserMedia({audio:true})
    if(token!==attempt){live.getTracks().forEach(t=>t.stop());return}
    mic=live
    const rec=recorder=new MediaRecorder(live)
    const parts=[]
    rec.ondataavailable=e=>{if(e.data.size)parts.push(e.data)}
    rec.onstop=()=>{
      if(token!==attempt)return
      stopMic()
      useFile(new Blob(parts,{type:rec.mimeType}),token)
    }
    rec.start()
    const start=performance.now()
    $('record').disabled=false
    $('record').classList.add('live')
    function tick(){
      const elapsed=(performance.now()-start)/1000
      if(elapsed>=9.85)stopMic()
      else $('record').querySelector('span').textContent='Stop · '+Math.ceil(10-elapsed)+'s'
    }
    tick();timer=setInterval(tick,100)
  }catch{
    if(token!==attempt)return
    stopMic()
    lockForm(false)
    $('warning').textContent='The microphone is unavailable. Choose a voice note from your device or write a line instead.'
  }
}
$('close').onclick=()=>panel.close()
panel.onclose=()=>{stopTest();++attempt;stopMic();sample.pause();showDraft('');$('words').value=''}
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
  if(hasNote(next)&&(next.note!==prefs.note||next.words!==prefs.words)&&!next.pieces.some(x=>x.kind==='message')){
    const end=next.pieces.findIndex(x=>x.kind==='return')
    next.pieces=insertAt(next.pieces,end===-1?next.pieces.length:end,piece('message'))
    if(timeOf(next.pieces)>maxSeconds){$('warning').textContent='Leave 12 seconds for your message by shortening the session.';return}
  }
  panel.close()
  install(next)
}

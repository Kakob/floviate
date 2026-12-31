const audio=$('audio'), play=$('play'), field=lightField($('light'))
const reduce=matchMedia('(prefers-reduced-motion:reduce)')
const choices=[...document.querySelectorAll('[data-feel]')]
const shelf=$('library')
let mix=null,playingView=false,short=false,complete=false,ready=false,fault=false
let progress=0,dragging=false,requested=0,source='',shortUrl='',captions=[],lastCue=null,phase='',timerNotice
let favorites=[],saving=false,dbAvailable=true,provisional=false
const fmt=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const duration=()=>short?plan.brief:plan.total
const position=(time=progress)=>short?storyTime(time):time
const matching=()=>favorites.find(item=>sameVisit(item,prefs))
function notice(message){
  clearTimeout(timerNotice)
  if(typeof introNotice==='function')introNotice(message)
  $('status').textContent=message
  if(message)timerNotice=setTimeout(()=>{$('status').textContent=''},3900)
}
function controls(){
  const idle=audio.paused
  play.setAttribute('aria-label',fault?'Reload meditation':idle?complete?'Replay I Got It':playingView?'Resume':'Play I Got It':'Pause')
  play.querySelector('use').setAttribute('href',idle?'#playicon':'#pauseicon')
  syncOrderPlayback()
  if(typeof syncIntro==='function')syncIntro()
}
function favoriteState(){
  const saved=!!matching()
  for(const id of ['keep','savedPlaying']){
    $(id).setAttribute('aria-pressed',saved)
    $(id).setAttribute('aria-label',saved?'Remove from favorites':'Save to favorites')
    $(id).title=$(id).getAttribute('aria-label')
  }
  $('savedPlaying').querySelector('span').textContent=saved?'Saved':'Save'
  $('shelf').classList.toggle('hasSome',!!favorites.length)
}
function showSession(active){
  phase='';lastCue=null;playingView=active
  document.body.classList.toggle('inSession',active)
  document.body.classList.toggle('guided',active)
  $('listen').hidden=!active
  $('intro').inert=active
  $('caption').textContent=''
  $('chapters').hidden=!short
  $('back').querySelector('span').textContent=short?'End preview':'Back'
  if(!active)document.body.classList.remove('inside')
}
// Use the old mix as a piece-by-piece thumbnail while the new PCM renders.
let lastRender=null, resumeAfterEdit=false
const svgNS='http://www.w3.org/2000/svg'
function drawWave(view=plan, draft=false){
  const preview=!draft&&short
  const xs=preview?view.preview:view.parts, length=preview?view.brief:view.total
  const bars=draft?null:(preview?mix?.brief:mix?.wave)
  const groups=$('waveColors'), markers=$('divisions')
  groups.replaceChildren();markers.replaceChildren()
  let path=''
  for(const x of xs){
    const color=types[x.kind].color
    const from=x.start/length, to=x.end/length
    const el=item('i')
    el.style.setProperty('--tint',color)
    el.style.left=100*from+'%';el.style.width=100*(to-from)+'%'
    el.dataset.id=x.id
    markers.append(el)
    const old=bars?null:lastRender?.plan.parts.find(y=>y.id===x.id&&y.title===x.title)
    let group=''
    for(let i=Math.round(120*from);i<Math.round(120*to);i++){
      const local=Math.max(0,(i+.5)*length/120-x.start)
      const thumb=old&&local<old.seconds?lastRender.wave[Math.min(119,Math.floor((old.start+local)*120/lastRender.plan.total))]:null
      const value=x.kind==='still' ? .025 : (bars?.[i]??thumb??.16)
      const h=Math.round(value*45)
      group+='M'+(8*i+4)+' '+(50-h)+'v'+2*h
    }
    const line=document.createElementNS(svgNS,'path')
    line.setAttribute('stroke',color);line.setAttribute('opacity','.83')
    line.setAttribute('d',group);groups.append(line);path+=group
  }
  $('allBars').setAttribute('d',path)
  $('endAt').textContent=fmt(length);$('seek').max=length
  markSelected()
}
function displayHead(t,limit){
  $('now').textContent=fmt(t)
  if(!dragging)$('seek').value=t
  $('seek').setAttribute('aria-valuetext',fmt(t)+' of '+fmt(limit))
  $('cursor').style.left=100*t/limit+'%'
  $('done').setAttribute('width',t/limit*960)
}
function update(n){
  const limit=duration()
  progress=Math.min(limit,Math.max(0,n||0))
  displayHead(progress,limit)
  const t=position()
  const active=pieceAt(plan.parts,t)
  followHead(playingView&&!complete?active.id:null)
  syncOrderPlayback()
  if(!playingView)return
  const next=captions.find(([from,to,line,always])=>t>=from&&t<to&&line&&(prefs.cc||always))||null
  if(next!==lastCue){
    lastCue=next
    const el=$('caption')
    if(next){
      el.textContent=next[2];el.className='';void el.offsetWidth
      el.className='appear';el.removeAttribute('aria-hidden')
    }else{
      el.className='quiet';el.setAttribute('aria-hidden','true')
    }
  }
}
function chapters(){
  const box=$('chapters')
  box.replaceChildren()
  const totals={}, seen={}
  for(const x of plan.preview)totals[x.kind]=(totals[x.kind]||0)+1
  for(const x of plan.preview){
    const k=x.kind
    seen[k]=(seen[k]||0)+1
    const label=totals[k]>1?x.title:(k==='dialogue'?'Dialogue':isScene(x)?'Scene':types[k].label)
    const b=item('button',label)
    b.title=x.title
    b.dataset.id=x.id
    b.onclick=()=>{jump(x.start);if(audio.paused)start()}
    box.append(b)
  }
  $('preview').title='Preview · '+fmt(plan.brief)
}
function animate(now){
  // Reserve CPU for the microphone and the local mix under the dialog.
  if((window.FloviateShare?.active||$('narrate')?.open||$('conversation')?.open)){requestAnimationFrame(animate);return}
  if(!dragging&&!audio.paused&&Math.abs(audio.currentTime-progress)>.035)update(audio.currentTime)
  const t=position(), x=pieceAt(plan.parts,t)
  const style=types[x.kind], active=playingView?x.id:'home'
  const kind=playingView?style.light:'vision'
  const color=!playingView||isScene(x)?feelings[prefs.feel].color:style.rgb
  if(phase!==active){
    phase=active
    document.body.classList.toggle('inside',playingView&&['scene','dialogue','release','journey'].includes(x.kind))
    $('chapter').querySelector('span').textContent=(short?'Preview · ':'')+x.title
    $('chapter').style.color='rgb('+color.join(',')+')'
    if(short)for(const b of $('chapters').children){
      b.setAttribute('aria-pressed',b.dataset.id===active)
      if(b.dataset.id===active)b.parentNode.scrollLeft=b.offsetLeft-b.parentNode.clientWidth/2+b.clientWidth/2
    }
  }
  field.draw(now,{kind,color,intensity:!playingView?83:kind==='still'?46:kind==='breath'?60:79},t,!audio.paused,reduce.matches)
  requestAnimationFrame(animate)
}
function paint(){
  choices.forEach(b=>b.setAttribute('aria-pressed',b.dataset.feel===prefs.feel))
  document.documentElement.style.setProperty('--color','rgb('+feelings[prefs.feel].color.join(',')+')')
  $('edit').classList.toggle('saved',hasNote(prefs))
  $('edit').querySelector('span').textContent=hasNote(prefs)?'My version':'Make it mine'
  const count=sceneCount(prefs)
  $('sceneName').textContent=count?visitName(prefs):'Add a scene'
  $('pick').setAttribute('aria-label','Choose story. '+visitName(prefs)+', '+desc(prefs))
  $('meta').textContent=desc(prefs)
  if($('vignette').getAttribute('src')!==skies[prefs.place].image)$('vignette').src=skies[prefs.place].image
  $('captions').setAttribute('aria-pressed',prefs.cc)
  $('visit').classList.remove('changed')
  void $('visit').offsetWidth;$('visit').classList.add('changed')
  $('download').title=(plan.captions.some(c=>c[3]))?'Download audio only':'Download this meditation'
  captions=plan.captions
  const msg=plan.parts.find(x=>x.personal)
  $('ownEnding').querySelector('summary span').textContent=msg?fmt(msg.start+1):'Add to session'
  $('hearMessage').hidden=!(msg&&prefs.note)
  $('hearMessage').querySelector('span').textContent=msg?fmt(msg.start+1):''
  chapters()
  renderBuilder()
  favoriteState()
  field.refresh()
}
function setAudio(preview){
  clearTimeout(streamTimer)
  streamSeek=pendingPlay=null
  audio.pause()
  short=preview;complete=false;dragging=false
  audio.src=short?shortUrl:source
  audio.load()
  drawWave();showSession(false);update(0);controls()
}
function busy(value){
  ready=!value
  if(window.document)for(const b of document.querySelectorAll('[data-share-home]'))b.disabled=value
  $('back').disabled=value
  $('hearMessage').disabled=value
  play.classList.toggle('busy',value)
  for(const id of ['prev','next','play','seek','preview'])$(id).disabled=value
  $('download').setAttribute('aria-disabled',value)
  if(value)$('download').removeAttribute('href')
}
// One recent small mix makes undo fast. Exclude private takes and text,
// and drop it before switching to a longer session to limit peak memory.
let undoAudio=null, streamTimer, pendingPlay=null, streamSeek=null
function cacheKeyFor(p,t){
  if(t.total>180||hasNote(p)||p.pieces?.some(customContent)||isClassic(p))return null
  return JSON.stringify(introScore(t))
}
let editAnchor=null
async function install(next,{keep=false,history=true,recover=null}={}){
  const begun=performance.now()
  const serial=++requested
  clearTimeout(streamTimer)
  streamSeek=pendingPlay=null
  const view=(keep||!!recover)&&playingView
  // Rapid edits can supersede an unplayed draft. Follow the last audible
  // version until its replacement is ready, using full-session coordinates.
  if(!keep)editAnchor=null
  else if(!editAnchor){
    const clock=view&&ready&&!dragging&&audio.readyState?audio.currentTime:progress
    editAnchor={plan,time:position(clock),note:prefs.note}
  }
  resumeAfterEdit=recover?recover.resume:keep&&(resumeAfterEdit||!audio.paused)
  next=restore(next)
  if(history)rememberChange(prefs,next)
  const previous=mix?.full&&cacheKeyFor(prefs,plan)
  prefs=next;plan=makePlan(next)
  const at=keep?remapTime(editAnchor.plan,plan,editAnchor.time,editAnchor.note!==prefs.note):recover?.at||0
  const key=cacheKeyFor(prefs,plan)
  const reused=key&&(key===previous?mix:key===undoAudio?.key?undoAudio.file:null)
  if(!key)undoAudio=null
  else if(previous&&previous!==key)undoAudio={key:previous,file:mix}
  fault=false;complete=false;short=!!recover?.short;dragging=false
  audio.pause();audio.removeAttribute('src');audio.load()
  if(source.startsWith('blob:'))URL.revokeObjectURL(source)
  if(shortUrl.startsWith('blob:'))URL.revokeObjectURL(shortUrl)
  source='';shortUrl=''
  mix=null;busy(true);showSession(view);paint();drawWave();update(at);controls()
  notice('')
  if(!storePrefs())notice('For this visit only. Download to keep it.')
  try{
    // Coalesce rapid steps. A new edit supersedes pending fetches and renders.
    if(keep)await new Promise(done=>setTimeout(done,75))
    if(serial!==requested)return
    // Only exact, public defaults stream. A changed score or a failed
    // stream always uses the original editable piece engine.
    const preset=!recover&&!keep&&recordedIntro(next,plan)
    const file=preset||reused||(isClassic(next)&&!hasNote(next)
      ? await masterMix(next,plan)
      : await renderPieces(next,plan,plan.excerpts,()=>serial!==requested))
    if(serial!==requested)return
    mix=file
    lastRender={plan,wave:file.wave}
    source=file.track||(file.full?URL.createObjectURL(file.full):next.feel+'.mp3')
    shortUrl=file.preview||URL.createObjectURL(file.short)
    $('download').href=source
    $('download').download='Floviate-'+visitName(prefs).replaceAll(' ','-')+(file.full?'.wav':'.mp3')
    audio.src=short?shortUrl:source;audio.load()
    if(at)audio.currentTime=at
    editAnchor=null
    drawWave();update(at);busy(false);controls()
    globalThis.FloviatePerf?.mix?.(performance.now()-begun,preset?'preset':reused?'cached':'mix')
    if(held?.ghost){
      const draft=makePlan(arranged(prefs,held.xs))
      drawWave(draft,true);showSpan(draft);displayHead(remapTime(plan,draft,position()),draft.total)
    }
    if(mixGesture?.draft)displayDraft(mixGesture)
    const resume=resumeAfterEdit
    resumeAfterEdit=false
    if(resume)start()
    if(navigator.mediaSession && window.MediaMetadata)navigator.mediaSession.metadata=new MediaMetadata({
      title:'I Got It · '+visitName(prefs),artist:'Floviate',album:feelings[prefs.feel].name
    })
  }catch(e){
    if(serial!==requested)return
    editAnchor=null
    resumeAfterEdit=false
    failed()
  }
}
function failed(){
  busy(false);fault=true
  $('hearMessage').disabled=true
  for(const id of ['prev','next','seek','preview'])$(id).disabled=true
  $('download').removeAttribute('href');$('download').setAttribute('aria-disabled','true')
  controls();notice('Couldn’t load this visit. Tap play to try again.')
}
// A failed or stalled public recording gets one fallback to the on-device
// mixer. Retain the selected preview, position, and playback intent. Changes
// during recovery invalidate this render through the normal serial guard.
function recoverStream(resume){
  if(!mix?.track||!ready)return
  const at=streamSeek??Math.max(progress,audio.currentTime||0)
  return install(prefs,{history:false,recover:{at,short,resume}})
}
function watchStream(){
  clearTimeout(streamTimer)
  if(!mix?.track)return
  const serial=requested, at=audio.currentTime
  streamTimer=setTimeout(()=>{
    if(serial===requested&&!audio.paused&&audio.currentTime===at&&!document.hidden)recoverStream(true)
  },12000)
}
async function start(){
  if(window.FloviateShare?.active)return
  if(!ready)return
  if(fault){await install(prefs);if(fault)return}
  if(complete||audio.ended||progress>=duration()){audio.currentTime=0;update(0);complete=false}
  notice('')
  try{if('audioSession' in navigator)navigator.audioSession.type='playback'}catch{}
  const attempt=pendingPlay={serial:requested}
  watchStream()
  globalThis.FloviatePerf?.playRequest?.()
  try{await audio.play()}catch(e){
    if(attempt!==pendingPlay||e.name==='AbortError')return
    if(mix?.track&&e.name!=='NotAllowedError')return recoverStream(true)
    notice('Tap play to start the audio.')
  }finally{if(pendingPlay===attempt)pendingPlay=null}
}
function jump(n){
  if(($('narrate')?.open||$('conversation')?.open))return
  if(!ready||fault)return
  complete=false
  const to=Math.max(0,Math.min(duration(),n))
  if(to>=duration()){finish();return}
  if(!playingView)showSession(true)
  if(mix?.track)streamSeek=to
  audio.currentTime=to;update(to);controls()
}
function finish(){
  audio.pause()
  if(short){setAudio(false);return}
  complete=true;showSession(false);update(plan.total);controls()
}
play.onclick=()=>audio.paused?start():audio.pause()
audio.onplay=()=>{showSession(true);controls();update(audio.currentTime)}
audio.onpause=()=>{clearTimeout(streamTimer);controls()}
audio.onended=finish
audio.onseeked=()=>{
  // Some media hosts silently clamp an unbuffered seek to zero. Prefer
  // a seekable local mix over replaying the wrong passage.
  if(!mix?.track||streamSeek===null||audio.seeking)return
  if(Math.abs(audio.currentTime-streamSeek)>.5)return recoverStream(!audio.paused)
  streamSeek=null
}
audio.onwaiting=()=>{if(!audio.paused){play.classList.add('busy');watchStream()}}
audio.oncanplay=()=>{if(ready)play.classList.remove('busy')}
audio.onplaying=()=>{clearTimeout(streamTimer);audio.oncanplay()}
audio.onerror=()=>{
  if(!audio.error||!audio.getAttribute('src'))return
  if(mix?.track)return recoverStream(!audio.paused||pendingPlay?.serial===requested)
  failed()
}
audio.ontimeupdate=()=>{if(ready&&!dragging&&!complete&&playingView)update(audio.currentTime)}
$('prev').onclick=()=>jump(progress-10)
$('next').onclick=()=>jump(progress+10)
$('back').onclick=()=>setAudio(false)
$('preview').onclick=()=>{if(ready&&!fault){setAudio(true);start()}}
$('captions').onclick=()=>{
  prefs.cc=!prefs.cc
  $('captions').setAttribute('aria-pressed',prefs.cc)
  if(!prefs.cc){$('caption').textContent='';lastCue=null}
  update(progress);storePrefs()
}
$('seek').oninput=e=>{dragging=true;if(!playingView)showSession(true);update(+e.target.value)}
$('seek').onchange=e=>{dragging=false;jump(+e.target.value)}
$('seek').onpointercancel=()=>{dragging=false;update(audio.currentTime)}
document.addEventListener('keydown',e=>{
  if(globalThis.FloviatePerf?.open)return
  if(($('narrate').open||$('conversation')?.open)||panel.open||shelf.open||$('welcome').open||$('composePanel')?.open||e.target.closest('input,select,textarea,#builder')||e.altKey||e.ctrlKey||e.metaKey)return
  if(e.code==='Space'&&e.target.tagName!=='BUTTON'){e.preventDefault();play.click()}
  if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();jump(progress+(e.key==='ArrowLeft'?-10:10))}
  if(e.key==='Escape'&&ready&&playingView)setAudio(false)
})
if(navigator.mediaSession)for(const [action,fn] of Object.entries({
  play:()=>{if(!($('narrate').open||$('conversation')?.open))start()},pause:()=>audio.pause(),seekbackward:()=>jump(progress-10),seekforward:()=>jump(progress+10),seekto:x=>jump(x.seekTime)
})){try{navigator.mediaSession.setActionHandler(action,fn)}catch{}}
for(const b of choices)b.onclick=()=>{
  if(b.dataset.feel!==prefs.feel){
    if(quickMode)pickIntro(b.dataset.feel,plan.total/60)
    else install(evolve(prefs,false,b.dataset.feel))
  }
}
$('little').onclick=()=>{
  const next=evolve(prefs,false)
  if(next===prefs)return notice('Add an Arrival or Breath to hear another version.')
  install(next)
}
$('surprise').onclick=()=>install(evolve(prefs,true))
reduce.addEventListener?.('change',()=>field.refresh())

// Text for personal notes and editable input is always assigned through textContent.
function item(tag,text,cls){
  const n=document.createElement(tag)
  if(cls)n.className=cls
  if(text)n.textContent=text
  return n
}
function row(title,detail,select,place,selected){
  const line=item('div','','choiceRow'),button=item('button','','entry'),info=item('span')
  if(place){
    const img=item('img');img.src=skies[place].image;img.alt=''
    button.append(img)
  }
  info.append(item('b',title),item('small',detail))
  button.append(info)
  if(selected)button.append(item('span','✓','tick'))
  button.onclick=()=>{shelf.close();select()}
  line.append(button);$('list').append(line)
  return line
}
function openShelf(type){
  audio.pause()
  const mood=feelings[prefs.feel], list=$('list')
  list.replaceChildren()
  if(type==='saved'){
    $('listtag').textContent='Coming home'
    $('listhead').textContent='My favorites'
    $('listhelp').textContent=!favorites.length?'Tap the heart beside a scene to save its exact mix here.':'Choose a version to load it. Each favorite keeps its own settings and personal message in this browser.'
    if(!dbAvailable)$('listhelp').textContent='Browser storage is unavailable. Download your audio to keep it.'
    for(const f of favorites){
      const line=row(visitName(f),fmt(timeOf(partsOf(f)))+' · '+partsOf(f).length+' pieces · '+desc(f),()=>{
        if(quickMode)studioMode()
        const {id,...visit}=f
        install({...visit,cc:prefs.cc})
      },f.place,sameVisit(f,prefs))
      const words=item('small',f.note?(f.words||'Personal voice note'):f.words||sampleMessage(f),'savedQuote')
      if(partsOf(f).some(x=>x.kind==='message'))line.querySelector('.entry span').append(words)
      const remove=item('button','Remove','unlink')
      remove.setAttribute('aria-label','Remove '+visitName(f)+' from favorites')
      remove.onclick=async()=>{
        if(remove.textContent==='Remove'){remove.textContent='Confirm';return}
        if(await dropFavorite(f))openShelf('saved')
      }
      line.append(remove)
    }
    if(!favorites.length&&dbAvailable){
      const b=item('button','Save '+visitName(prefs),'pill')
      b.onclick=async()=>{await toggleFav();openShelf('saved')};list.append(b)
    }
  }else{
    $('listtag').textContent=mood.name
    $('listhead').textContent='Choose a story'
    $('listhelp').textContent=sceneCount(prefs)?'Each new scene continues this story. Choose another here to change the whole session.':'Choose a guided scene to add to this session.'
    for(const reading of [false,true]){
      list.append(item('h3',reading?'Read along':'Narrated'))
      if(!reading)list.append(item('p','The first story has six narrated scenes. The others continue in writing over the sound.','mininote'))
      if(reading)list.append(item('p','These scenes appear as words over ambient sound. Downloads include the sound only.','mininote'))
      for(const id of mood.scenes.filter(k=>!!moments[k].reading===reading)){
        const m=moments[id]
        row(m.title,serialStories[id]?.synopsis||m.lines[0][1],()=>{chooseFirst(id)},null,!isClassic(prefs)&&sceneCount(prefs)>0&&prefs.moment===id)
      }
    }
    list.append(item('h3','First edition'))
    row('Original '+mood.name,'3:00 · Rain · Alex · '+moments[mood.original].title,()=>install(classic(prefs.feel,prefs)),'rain',isClassic(prefs))
  }
  if(!shelf.open)shelf.showModal()
  shelf.scrollTop=0
}
$('dismiss').onclick=()=>shelf.close()
shelf.onclick=e=>{
  if(e.target!==shelf)return
  const r=shelf.getBoundingClientRect()
  if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)shelf.close()
}
$('shelf').onclick=()=>openShelf('saved')
$('pick').onclick=()=>openShelf('scenes')
async function dropFavorite(found){
  try{
    await libraryOp('delete',found.id)
    favorites=favorites.filter(f=>f.id!==found.id)
    favoriteState();return true
  }catch{notice('Couldn’t change favorites.');return false}
}
async function toggleFav(){
  if(saving||provisional)return
  saving=true
  try{
    const found=matching()
    if(found){
      if(await dropFavorite(found))notice('Removed from favorites')
    }else{
      const f={...prefs,scoreVersion:10,id:Date.now()}
      await libraryOp('put',f)
      favorites.unshift(f);favoriteState();notice('Saved to My favorites')
    }
  }catch{notice('Couldn’t save in this browser. Try downloading the audio.')}
  finally{saving=false}
}
$('keep').onclick=$('savedPlaying').onclick=toggleFav
provisional=true
libraryOp('getAll').then(list=>{favorites=list.filter(valid).map(restoreFavorite).sort((a,b)=>b.id-a.id);favoriteState()}).catch(()=>dbAvailable=false).finally(()=>provisional=false)

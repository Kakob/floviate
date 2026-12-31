'use strict'
const byId=id=>document.getElementById(id)
const all=selector=>[...document.querySelectorAll(selector)]
const reduced=matchMedia('(prefers-reduced-motion: reduce)')
const draw=createField(byId('field'))
const nodes=[], list=[], spectrum=[], goals=[], topics=new Map()
const ambient=byId('background'),studio=window.MandalaStudio.create(byId('studio'))
let preferredVoice='studio',localeVoices=[],loadingNotice=0,attempt=0
const recorded=()=>chosenVoice==='studio'
const reflections={
 alignment:'What can you do next that makes room for both feelings?',
 relief:'Is there one thing you can leave here for a little longer?',
 belonging:'Whose day could you make a little warmer with a few words?',
 joy:'Which detail would you like to take with you?',
 confidence:'What is the first small move you rehearsed?',
 focus:'You can return to that blue point whenever your attention wanders.',
 rest:'Let the screen go dark whenever you’re ready. Nothing more is needed.'
}
const callouts={
 mandala:[['Halo',8,0,10],['Crown',22,1,13],['Merkaba',42,0,8],['Heart',39,1,12],['Golden shield',69,1,5],['Base',87,0,11]],
 currents:[['Return',27,0,5],['Rising',54,1,5],['Axis',67,0,12]],
 shields:[['Halo',8,1,7],['Crown shield',22,0,3],['Middle shield',48,1,2],['Golden shield',69,0,2],['Base',96,1,8]]
}
let goal=journeys[0],point=0,seconds=180,view='mandala',preferredView='mandala',still=reduced.matches
let playing=false,active=false,session=[],length=0,elapsed=0,startAt=0,index=-1,ticker=0,muted=false
let resumeCue=false
let chosenVoice='',ambientKind='',notice=0,voiceBusy=false
const icon=(button,name)=>button.querySelector('use').setAttribute('href','#'+name)
const pressed=(b,on)=>b.setAttribute('aria-pressed',String(on))
const button=(label,fn)=>{const b=document.createElement('button');b.type='button';b.textContent=label;b.onclick=fn;return b}
const fmt=secs=>Math.floor(secs/60)+':'+String(Math.ceil(secs)%60).padStart(2,'0')
function message(text,persist=false){
  clearTimeout(notice)
  byId('message').textContent=text
  if(text&&!persist)notice=setTimeout(()=>message(''),6600)
}
function setView(v){
  view=v
  all('[data-view]').forEach(b=>pressed(b,b.dataset.view===v))
  byId('callouts').replaceChildren(...callouts[v].map(([name,y,right,w])=>{
    const l=document.createElement('span')
    l.className=right?'east':'west'
    l.style.setProperty('--h',y+'%');l.style.setProperty('--w',w+'cqw')
    l.textContent=name
    return l
  }))
  draw({view:v})
}
function focusOn(n,trail=[],dim=0){
  nodes.forEach((b,i)=>{
    pressed(b,n===i+1)
    pressed(list[i],n===i+1)
    pressed(spectrum[i],n===i+1)
    b.classList.toggle('visited',trail.includes(i+1))
  })
  document.body.classList.toggle('dimming',dim>.6)
  document.documentElement.style.setProperty('--tone',n?points[n-1].color:'#abdedb')
  draw({selected:n,trail,dim})
}
function updateMotion(){
  const listen=!!globalThis.FloviatePerf?.still
  byId('freeze').checked=still||listen
  byId('freeze').disabled=listen
  byId('motion').hidden=listen
  const b=byId('motion')
  b.title=still?'Animate mandala':'Pause motion'
  b.setAttribute('aria-label',b.title)
  icon(b,still?'still':'pause')
  draw({still:listen||still||(active&&!playing)})
}
function renderSetup(){
  syncVoice()
  goals.forEach((b,i)=>pressed(b,journeys[i]===goal))
  byId('topic').placeholder=goal.placeholder
  byId('topic').value=topics.get(goal.id)||''
  byId('clearPoint').hidden=!point
  byId('duration').hidden=!!point
  const p=points[point-1]
  byId('type').textContent=p?'Point '+point+' · '+goal.goal:'Guided meditation'
  byId('journey').textContent=p?p.name:goal.title
  byId('summary').textContent=p?p.prompts[goal.id]:goal.summary
  byId('begin').querySelector('span').textContent=p?'Practice here · 1 min':'Begin meditation'
  focusOn(point)
}
function revealSetup(){
  if(matchMedia('(max-width:790px)').matches){
    byId('setup').scrollIntoView({behavior:reduced.matches?'instant':'smooth',block:'nearest'})
  }
}
function selectPoint(n,source){
  if(active)return
  if(byId('reference').open)byId('reference').close()
  if(!byId('finished').hidden)setup()
  point=n===point&&source==='node'?0:n
  renderSetup()
  if(point)revealSetup()
}
for(const [i,p] of points.entries()){
  const n=i+1,[x,y]=fieldCoords[i]
  const b=button('',()=>selectPoint(n,'node'))
  b.className='node'+(n>12?' outer':'')
  b.style.setProperty('--x',x/6+'%');b.style.setProperty('--y',y/7.6+'%')
  b.setAttribute('aria-label','Point '+n+', '+p.name)
  b.title=n+' · '+p.name
  const bubble=document.createElement('span');bubble.textContent=n;b.append(bubble)
  const l=button(p.name,()=>selectPoint(n,'list'))
  const num=document.createElement('i');num.textContent=n;l.prepend(num)
  const chip=button('',()=>selectPoint(n,'node'))
  const disc=document.createElement('span');disc.textContent=n;chip.append(disc)
  chip.setAttribute('aria-label','Select '+p.name+', '+n)
  chip.title=b.title
  spectrum.push(chip);byId('spectrum').append(chip)
  for(const el of [l,b,chip]){
    el.style.setProperty('--c',p.color)
    if(n===6||n===10)el.style.setProperty('--txt','#fff')
  }
  nodes.push(b);list.push(l);byId('nodes').append(b);byId('pointList').append(l)
}
for(const j of journeys){
  const b=button(j.goal,()=>{goal=j;renderSetup();revealSetup()})
  goals.push(b);byId('goals').append(b)
}
byId('topic').oninput=e=>topics.set(goal.id,e.target.value)
byId('topic').onkeydown=e=>{if(e.key==='Enter')e.target.blur()}
byId('clearPoint').onclick=()=>selectPoint(0)
for(const b of all('[data-time]'))b.onclick=()=>{
  seconds=+b.dataset.time;prepareRecording();all('[data-time]').forEach(t=>pressed(t,b===t))
}
for(const b of all('[data-view]'))b.onclick=()=>{
  if(!active)preferredView=b.dataset.view
  setView(b.dataset.view)
}
globalThis.FloviatePerf?.onChange(updateMotion)
byId('motion').onclick=()=>{still=!still;updateMotion()}
byId('freeze').onchange=e=>{still=e.target.checked;updateMotion()}
byId('labels').checked=true
byId('labels').onchange=e=>{byId('callouts').hidden=!e.target.checked}
reduced.addEventListener('change',e=>{still=e.matches;updateMotion()})
function showDialog(d){
  if(playing)pause()
  byId('listenDirect').href=lakeFile()
  byId('pointList').hidden=active
  byId(d).showModal()
  byId(d).scrollTop=0
}
byId('guide').onclick=()=>showDialog('reference')
byId('mix').onclick=byId('audioSummary').onclick=()=>showDialog('settings')
for(const b of all('[data-close]'))b.onclick=()=>b.closest('dialog').close()

// Only explicitly local voices may read the personal focus.
function soundSummary(){
  const sound=byId('ambience'),hasSound=!!chosenVoice||!!sound.value
  const label=(recorded()?'Studio voice':chosenVoice?'Device voice':'Text only')+(sound.value?' · '+sound.selectedOptions[0].textContent:'')
  byId('audioSummary').querySelector('span').textContent=label
  icon(byId('audioSummary'),hasSound?'sound':'silent')
  byId('mute').hidden=!hasSound
  prepareRecording()
  byId('focusNote').textContent=recorded()?'Optional · shown only':chosenVoice?'Optional · read aloud':'Optional'
}
function syncVoice(){
  const select=byId('voice')
  select.replaceChildren(new Option('Studio voice','studio'),new Option('Text only',''))
  for(const v of localeVoices)select.add(new Option(v.name+' · '+v.lang,DeviceSpeech.key(v)))
  chosenVoice=preferredVoice==='studio'||localeVoices.some(v=>DeviceSpeech.key(v)===preferredVoice)?preferredVoice:''
  select.value=chosenVoice
  byId('voiceHelp').textContent=recorded()?'Prerecorded AI guidance for every point and full meditation.':chosenVoice?'A voice on this device reads the prompts and your personal focus.':'Follow the written prompts at your own pace.'
  soundSummary()
}
DeviceSpeech.subscribe(voices=>{
  localeVoices=voices.filter(v=>/^en([-_]|$)/i.test(v.lang))
  syncVoice()
})
function refreshLabels(){
  Array.from(byId('timeline').children).forEach((b,i)=>b.setAttribute('aria-label','Step '+(i+1)+', '+session[i].name))
}
byId('voice').onchange=e=>{
  preferredVoice=e.target.value
  if(active){
    syncVoice()
    session=makeSteps()
    resumeCue=!!chosenVoice&&!recorded()
    byId('recovery').hidden=true
    refreshLabels()
    showStep(index)
  }else renderSetup()
}
byId('ambience').value='lake'
byId('ambience').onchange=soundSummary
function lakeFile(){
  return 'listen/'+(point?'p'+point+'-'+goal.id:'j-'+goal.id+'-'+seconds)+'.mp3'
}
function reportFailure(reason){
  if(!active||!playing)return
  running(false)
  silence()
  message('')
  const retry=byId('retry')
  const interrupted=reason==='interrupted'||reason==='gesture'
  byId('problem').textContent=interrupted?'Audio paused. Tap Play to resume.':'Audio couldn’t load. Your place is saved.'
  retry.textContent=interrupted?'Play':'Retry audio'
  byId('useLake').hidden=byId('ambience').value==='lake'
  byId('openTrack').href=lakeFile()
  byId('recovery').hidden=false
  retry.focus({preventScroll:true})
}
byId('retry').onclick=()=>{if(active&&!playing)resume()}
byId('useLake').onclick=()=>{
  if(!active||playing)return
  byId('ambience').value='lake'
  soundSummary()
  resume()
}
byId('readOnly').onclick=()=>{
  if(!active||playing)return
  preferredVoice=''
  byId('ambience').value=''
  syncVoice()
  session=makeSteps()
  refreshLabels()
  showStep(index)
  resume()
}
function studioFile(ambience){
  if(ambience==='lake')return lakeFile()
  if(point===5)return 'belly/'+goal.id+'-'+(ambience||'quiet')+'.mp3'
  return null
}
function prepareRecording(){
  studio.prepare?.(recorded()?studioFile(byId('ambience').value):null)
}
function studioCues(steps,duration){
  const names=point?['p'+point+'-intro','p'+point+'-'+goal.id,'close']:
    steps.map((_,i)=>'j-'+goal.id+'-'+(i+1))
  return names.map((name,i)=>({
    src:'voice/'+name+'.mp3',at:point&&i===2?46.5:i*duration/names.length+.5
  }))
}
function startRecording(){
  ambient.pause()
  DeviceSpeech.cancel()
  const id=++attempt
  const ambience=byId('ambience').value
  const track=studioFile(ambience)
  const cues=studioCues(session,length/1000)
  clearTimeout(loadingNotice)
  loadingNotice=setTimeout(()=>{if(id===attempt)message('Loading studio voice…',true)},650)
  const requestedAt=performance.now()
  studio.play({
    cues,track,seconds:length/1000,ambience,offset:elapsed/1000,muted,
    onReady(){if(id===attempt){globalThis.FloviatePerf?.audioStart(performance.now()-requestedAt);clearTimeout(loadingNotice);message('')}},
    onAmbientError(){if(id===attempt)message('Background unavailable. The guide will continue in quiet.')},
    onEnded(){if(id===attempt&&active&&playing)finish()},
    onError(reason){if(id===attempt)reportFailure(reason)}
  })
}
function silence(){
  ++attempt
  clearTimeout(loadingNotice)
  studio.stop()
  DeviceSpeech.cancel();voiceBusy=false;ambient.pause()
}
function startAmbience(){
  const kind=byId('ambience').value
  if(!kind||muted||!playing){ambient.pause();return}
  if(ambientKind!==kind){
    ambientKind=kind
    ambient.src='../sounds/'+kind+'.mp3'
  }
  ambient.volume=.21
  ambient.play().catch(e=>{if(e.name!=='AbortError'&&playing&&!muted)message('Background sound unavailable. You can continue with the prompts.')})
}
function speak(){
  DeviceSpeech.cancel();voiceBusy=false
  if(!playing||muted||!chosenVoice||recorded())return
  voiceBusy=true
  DeviceSpeech.speak({text:session[index].text,voice:chosenVoice,rate:.9},{
    onEnd(){voiceBusy=false},
    onError(){voiceBusy=false;message('Voice unavailable. Continue with the text or choose another voice in Settings.')}
  })
}
function updateMute(){
  icon(byId('mute'),muted?'silent':'sound')
  byId('mute').querySelector('span').textContent=muted?'Unmute':'Mute'
}
byId('mute').onclick=()=>{
  muted=!muted
  if(recorded())studio.mute(muted)
  else if(muted)silence()
  else if(playing){startAmbience();speak()}
  updateMute()
}
function makeSteps(){
  const focus=byId('topic').value.trim()
  const topic=focus||goal.fallback
  const prefix=recorded()&&focus?'“'+focus+'” · ':''
  if(!point)return goal.steps.map(step=>({
    ...step,text:(step.text.includes('{focus}')?prefix:'')+step.text.replace('{focus}',()=>recorded()?goal.fallback:topic)
  }))
  if(recorded()){
    const p=points[point-1]
    return [
      {point,name:p.name,text:point===5?'Let your eyes rest on the blue point at your belly. Feel one breath move through you.':p.studio?.intro||p.detail},
      {point,name:goal.goal,text:prefix+(p.studio?p.studio[goal.id]+' ':'')+p.prompts[goal.id]},
      {point,name:'Take your time',text:'Feel what’s holding you up. Take your time coming back.'}
    ]
  }
  const p=points[point-1]
  return [
    {point,name:p.name,text:p.detail+' Let your breathing find an easy pace.'},
    {point,name:goal.goal,text:'Bring '+topic+' to mind. '+p.prompts[goal.id]},
    {point,name:'Take it with you',text:'Let the outline fade. Notice the surface holding you. '+reflections[goal.id]}
  ]
}
function progress(){
  const remain=Math.ceil(Math.max(0,length-elapsed)/1000)
  document.querySelector('time').textContent=fmt(remain)
  const fraction=elapsed/length*session.length
  for(const [i,b] of [...byId('timeline').children].entries()){
    b.style.setProperty('--played',Math.min(100,Math.max(0,(fraction-i)*100))+'%')
  }
}
function stepView(i,n){
  let v=preferredView
  if(!point){
    if(goal.id==='alignment')v=['shields','currents','shields','mandala','mandala','mandala'][i]
    else if([9,10,13].includes(n))v='currents'
    else if([1,2,12,14].includes(n))v='shields'
    else if(n===8)v='mandala'
  }
  return v
}
function showStep(i){
  index=i
  const step=session[i],n=step.point
  const trail=session.slice(0,i+1).map(s=>s.point)
  const dim=goal.id==='rest'?i/(session.length-1):0
  const v=stepView(i,n)
  setView(v);focusOn(n,trail,dim)
  byId('now').textContent=goal.goal+' · '+points[n-1].name
  byId('stepName').textContent=step.name;byId('words').textContent=step.text
  byId('counter').textContent='Step '+(i+1)+' of '+session.length
  Array.from(byId('timeline').children).forEach((b,j)=>{if(j===i)b.setAttribute('aria-current','step');else b.removeAttribute('aria-current')})
  byId('nextStep').setAttribute('aria-label',i===session.length-1?'Finish meditation':'Next step')
  speak()
}
function tick(){
  if(!playing)return
  if(recorded()){
    const position=studio.time()
    if(position==null)return
    elapsed=Math.round(position*1000)
  }else elapsed=Math.max(0,performance.now()-startAt)
  if(elapsed>=length){finish();return}
  const i=Math.floor(elapsed/length*session.length)
  if(index!==i)showStep(i)
  progress()
}
function go(i){
  byId('recovery').hidden=true
  if(i>=session.length){finish();return}
  i=Math.max(0,i)
  elapsed=length*i/session.length
  if(recorded()&&playing)startRecording()
  startAt=performance.now()-elapsed
  showStep(i);progress()
}
function running(value){
  playing=value
  clearInterval(ticker)
  icon(byId('toggle'),value?'pause':'play')
  byId('toggle').setAttribute('aria-label',value?'Pause meditation':'Resume meditation')
  updateMotion()
}
function pause(){
  tick()
  if(!active)return
  resumeCue=voiceBusy
  running(false);silence();message('')
}
function resume(){
  byId('recovery').hidden=true
  message('')
  startAt=performance.now()-elapsed
  running(true)
  ticker=setInterval(tick,150)
  if(recorded())startRecording()
  else startAmbience()
  if(index<0){showStep(0);progress()}
  else if(!recorded()&&(resumeCue||elapsed-length*index/session.length<900))speak()
  resumeCue=false
}
function begin(){
  session=makeSteps();length=point?60000:seconds*1000
  elapsed=0;index=-1;muted=false;active=true
  byId('timeline').replaceChildren(...session.map((step,i)=>{
    const b=button('',()=>go(i))
    b.setAttribute('aria-label','Step '+(i+1)+', '+step.name)
    b.style.setProperty('--step',points[step.point-1].color);return b
  }))
  message('');updateMute()
  document.body.classList.add('active')
  byId('setup').hidden=byId('finished').hidden=true
  byId('reading').hidden=false
  byId('guide').hidden=true
  byId('nodes').inert=true
  resume()
  byId('toggle').focus({preventScroll:true})
  window.scrollTo(0,0)
}
function closeSession(){
  resumeCue=false
  active=false;running(false);silence();message('')
  byId('recovery').hidden=true
  byId('reading').hidden=true
  byId('guide').hidden=false
  byId('nodes').inert=false
  document.body.classList.remove('active','dimming')
  setView(preferredView)
}
function finish(){
  closeSession()
  byId('finished').hidden=false
  byId('doneLabel').textContent=goal.goal+' · Practice complete'
  byId('reflect').textContent=reflections[goal.id]
  focusOn(0,[],goal.id==='rest'?.86:0)
  if(goal.id==='rest')draw({still:true})
  byId('again').focus({preventScroll:true})
  window.scrollTo(0,0)
}
function setup(){
  closeSession()
  byId('finished').hidden=true;byId('setup').hidden=false
  renderSetup()
  window.scrollTo(0,0)
}
byId('exit').onclick=setup
byId('return').onclick=()=>{point=0;setup()}
byId('begin').onclick=byId('again').onclick=begin
byId('previous').onclick=()=>go(index-1)
byId('nextStep').onclick=()=>go(index+1)
byId('toggle').onclick=()=>playing?pause():resume()
document.addEventListener('visibilitychange',()=>{if(document.hidden&&playing)pause()})
window.addEventListener('pagehide',()=>{if(playing)pause();silence()})
if(window.location?.hash==='#belly')point=5
setView(view);renderSetup();updateMotion();soundSummary()

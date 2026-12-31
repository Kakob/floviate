import {hero,thumb} from './art.js'
import {engineering} from './engineering.mjs'
import {weave} from './weave.mjs'
import {makeBrief,parseScript,toScript,readGuide} from './author.mjs'
import {total,distribute,sizing,locate,revise,deviceReady,writeHere} from './session.mjs'

const $=id=>document.getElementById(id)
const value=id=>$(id).value.trim()
const choice=name=>document.querySelector('input[name="'+name+'"]:checked').value
const text=(id,s)=>$(id).textContent=s
const icon=(id,s)=>$(id).querySelector('use').setAttribute('href','#'+s)
const set=(id,onClick)=>$(id).onclick=onClick
const el=(tag,content)=>{const element=document.createElement(tag);element.textContent=content;return element}
const clock=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
const seed=()=>Math.floor(Math.random()*4294967296)
const tab=()=>['setup','review','player','complete'].find(id=>!$(id).hidden)

let quietMotion=matchMedia('(prefers-reduced-motion: reduce)').matches
let rows=[], notes=[], brief, authored=false, mode='', wasPlaying=false
let current=0, position=0, origin=0, timer=null, request=null
let localVoices=[], readAloud=true, previewing=false, pausedVoice=false
let log=[], editing=null
function motion(){
  document.body.classList.toggle('still',quietMotion)
  const label=quietMotion?'Enable ambient motion':'Pause ambient motion'
  $('motion').title=label
  $('motion').setAttribute('aria-label',label)
  $('motion').setAttribute('aria-pressed',quietMotion)
}
set('motion',()=>{quietMotion=!quietMotion;motion()})
motion()

// Only one artwork is in the DOM at a time, so SVG references stay unique.
const art=$('bloomArt')
art.innerHTML=hero()
const artwork=art.firstChild
function show(id){
  cancelSpeech()
  const preset=Boolean(brief?.preset)
  $('leaveGuide').hidden=!preset
  $('change').hidden=$('fresh').hidden=preset
  text('clear',preset?'All meditations':'Clear session')
  for(const section of ['setup','review','player','complete'])$(section).hidden=section!==id
  for(const title of document.querySelectorAll('.subject'))title.textContent=brief?.task||''
  $('nav').hidden=id!=='setup'
  const holder=({setup:art,player:$('liveArt'),complete:$('restArt')})[id]
  if(holder&&holder!==artwork.parentElement)holder.replaceChildren(artwork)
  window.scrollTo(0,0)
  $(id).querySelector('[tabindex="-1"]')?.focus({preventScroll:true})
}
function config(){
  const seconds=Math.round(Number($('minutes').value)*60)||900
  const pace=Number($('pace').value)
  return {task:value('task'),context:value('context'),touchstone:value('touchstone'),kind:value('kind'),style:choice('style'),seconds,
    minutes:seconds/60,pace,signal:'start',note:'',...sizing(seconds,pace)}
}
function settings(){
  const c=config()
  text('styleHint',({mixed:'Move between the technical question and the feeling of thinking it through.',
    technical:'Explore the evidence, relationships and decisions in front of you.',
    sensory:'Stay with your hands, gaze and breath as you think.'})[c.style])
  text('durationHint',c.minutes>=3&&c.minutes<=120?c.count+' prompts · about '+clock(c.interval)+' apart':'Choose 3 to 120 minutes.')
}
$('brief').oninput=()=>{$('task').setCustomValidity('');settings()}
settings()
function valid(){
  $('task').setCustomValidity(value('task')?'':'Describe the question you want to stay with.')
  return $('brief').reportValidity()
}
function composer(open){
  $('brief').hidden=!open
  $('guides').hidden=open
}
set('custom',()=>{composer(true);$('task').focus()})
set('all',()=>{composer(false);$('custom').focus()})
for(const item of engineering){
  const button=el('button','')
  button.type='button'
  button.style.setProperty('--tone',item.tone)
  button.innerHTML=thumb(item)+'<span><b></b><small></small></span><span class="go"><svg aria-hidden="true"><use href="#play"/></svg>6 min</span>'
  button.querySelector('b').textContent=item.title
  button.querySelector('small').textContent=item.subtitle
  button.onclick=()=>{
    $('brief').reset()
    $('task').setCustomValidity('')
    $('task').value=item.title
    $('kind').value=item.kind
    $('minutes').value=6
    $('pace').value=60
    settings()
    build({...config(),preset:true},item.cues.map(([title,text])=>({title,text})))
    start()
  }
  $('list').append(button)
}
function compose(options,history=[]){
  const cues=weave({...options,seed:seed(),history:[...log,...history]})
  if(options.touchstone&&cues.length>2&&options.signal!=='flow'){
    const where=Math.floor(cues.length/2)
    const words=options.touchstone+' '+cues[where].text
    cues[where]={title:'Your reminder',text:words.length<=260?words:options.touchstone}
  }
  return cues
}
function build(options,custom){
  brief=options
  editing=null
  document.querySelector('[name=signal][value=stuck]').checked=true
  notes=[]
  log=[]
  position=current=0
  authored=Boolean(custom)
  rows=distribute(custom||compose(brief),brief.seconds)
  $('returnNote').value=''
  $('observation').value=''
  $('log').open=false
  $('log').hidden=true
  text('noteStatus','')
  review()
}
$('brief').onsubmit=e=>{
  e.preventDefault()
  if(valid())build(config())
}
set('return',()=>{
  composer(true)
  $('draft').hidden=false
  text('make','Replace draft with new session')
  show('setup')
})
set('draft',()=>review())
set('variation',()=>{
  editing=null
  const other=compose({...brief,count:Math.min(24,rows.length)},rows.map(c=>c.text))
  rows=distribute(other,total(rows))
  authored=false
  review()
})

function summary(){
  const minutes=total(rows)
  text('summary',clock(minutes)+' · '+rows.length+(rows.length===1?' prompt':' prompts'))
  $('variation').hidden=authored
  $('insert').disabled=rows.length>=24
  let start=0
  for(const [i,label] of Array.from($('timeline').querySelectorAll('time')).entries()){
    label.textContent=clock(start)
    start+=rows[i].seconds
  }
}
function review(){
  show('review')
  renderRows()
  text('reviewStatus','')
  $('restart').hidden=!editing
  text('begin',editing?'Resume meditation':'Begin meditation')
}
function renderRows(){
  const target=$('timeline')
  target.replaceChildren()
  for(const [i,cue] of rows.entries()){
    const row=el('div','')
    row.className='cueRow'
    const head=el('div',''), foot=el('div','')
    head.className=foot.className='flex'
    const title=el('b',cue.title||'Pause')
    const words=el('textarea','')
    words.className='field'
    words.setAttribute('aria-label','Prompt '+(i+1))
    words.value=cue.text
    words.rows=3
    words.maxLength=260
    words.oninput=()=>{cue.text=words.value;words.setCustomValidity('')}
    const length=el('input','')
    length.type='number'
    length.min=35
    length.max=7200
    length.step=1
    length.inputMode='numeric'
    length.value=cue.seconds
    length.setAttribute('aria-label','Seconds for prompt '+(i+1))
    length.onchange=()=>{
      cue.seconds=Math.min(7200,Math.max(35,Math.round(length.valueAsNumber)||cue.seconds))
      length.value=cue.seconds
      summary()
    }
    const label=el('label','')
    label.append(length,' sec')
    const reviseOne=el('button','New prompt')
    reviseOne.onclick=()=>{
      const variants=compose({...brief,count:Math.min(24,Math.max(rows.length,4))},rows.map(c=>c.text))
      const replacement=variants[i===rows.length-1&&rows.length>1?variants.length-1:Math.min(i,variants.length-2)]
      cue.title=title.textContent=replacement.title
      words.value=cue.text=replacement.text
      words.setCustomValidity('')
    }
    const remove=el('button','Remove')
    remove.disabled=rows.length===1
    remove.onclick=()=>{rows.splice(i,1);renderRows()}
    head.append(el('time',''),title)
    if(!authored)head.append(reviseOne)
    foot.append(label,remove)
    row.append(head,words,foot)
    target.append(row)
  }
  summary()
}
set('insert',()=>{
  if(rows.length>=24)return
  rows.push({title:'My prompt',text:'',seconds:brief.interval})
  renderRows()
  $('timeline').lastElementChild.querySelector('textarea').focus()
})

// The existing Floviate speech helper restricts playback to installed voices.
// A missing voice leaves the clock and full text available.
function controls(){
  const voice=localVoices.length&&readAloud
  $('speak').setAttribute('aria-pressed',Boolean(voice))
  icon('speak',voice?'voice':'quiet')
  $('speak').querySelector('span').textContent=voice?'Voice on':'Text only'
  $('preview').disabled=!voice
  $('voiceList').disabled=!localVoices.length
  $('speak').disabled=!localVoices.length
  text('voiceNote',!localVoices.length?'No local voice is available. The meditation will run with timed text.':
    voice?'Uses your device voice. Keep this page open while you work.':'Voice is off. Prompts will appear on screen.')
}
function cancelSpeech(){
  DeviceSpeech.cancel()
  previewing=false
  text('preview','Listen')
}
function speak(line,preview=false){
  cancelSpeech()
  const voice=$('voiceList').value
  if(!readAloud||!voice||!line.trim())return
  if(preview){previewing=true;text('preview','Stop')}
  DeviceSpeech.speak({text:line,voice,rate:.9},{
    onError:()=>{
      cancelSpeech()
      text(preview?'voiceNote':'voiceError','Voice playback stopped. You can read the words or choose another device voice.')
    },
    onEnd:()=>{if(preview)cancelSpeech()}
  })
}
DeviceSpeech.subscribe(voices=>{
  const selected=$('voiceList').value
  localVoices=voices.filter(v=>/^en\b/i.test(v.lang))
  $('voiceList').replaceChildren()
  if(!localVoices.length)$('voiceList').append(new Option('Timed text',''))
  for(const voice of localVoices)$('voiceList').append(new Option(voice.name+' · '+voice.lang,DeviceSpeech.key(voice)))
  if(selected){
    if(localVoices.some(v=>DeviceSpeech.key(v)===selected))$('voiceList').value=selected
    else{cancelSpeech();readAloud=false}
  }
  controls()
})
set('preview',()=>previewing?cancelSpeech():speak(rows[0].text,true))
$('voiceList').onchange=()=>{cancelSpeech();readAloud=true;controls()}
set('speak',()=>{
  cancelSpeech()
  readAloud=!readAloud
  controls()
  if(timer&&readAloud)speak(rows[current].text)
})

function transport(){
  icon('toggle',timer?'pause':'play')
  $('toggle').setAttribute('aria-label',timer?'Pause':'Resume')
  document.body.classList.toggle('paused',!timer&&tab()==='player')
}
function display(){
  const end=total(rows)
  const seconds=Math.floor(position)
  text('elapsed',clock(seconds))
  text('total',clock(end))
  $('seek').max=end
  $('seek').value=seconds
  $('seek').style.setProperty('--played',100*seconds/end+'%')
  $('seek').setAttribute('aria-valuetext',clock(seconds)+' of '+clock(end))
  $('next').disabled=current===rows.length-1
  const remaining=total(rows.slice(0,current+1))-seconds
  text('until',(timer?'':'Paused · ')+(current===rows.length-1?'Ends in ':'Next prompt in ')+clock(remaining))
}
function introduce(read=true){
  const cue=rows[current]
  text('phase',cue.title)
  text('words',cue.text)
  text('voiceError','')
  if(read&&timer){
    log.push(cue.text)
    speak(cue.text)
  }
  display()
}
function pause(){
  clearInterval(timer)
  timer=null
  cancelSpeech()
  transport()
}
function tick(){
  position=(performance.now()-origin)/1000
  const where=locate(rows,position)
  if(where.index===rows.length){finish();return}
  if(where.index!==current){
    current=where.index
    introduce()
  }else display()
}
function play(read=true){
  pause()
  origin=performance.now()-position*1000
  timer=setInterval(tick,250)
  transport()
  introduce(read)
}
function go(t){
  if(t>=total(rows)){finish();return}
  cancelSpeech()
  position=Math.max(0,t)
  origin=performance.now()-position*1000
  current=locate(rows,position).index
  introduce()
}
function start(fromStart=false){
  for(const a of $('timeline').querySelectorAll('textarea')){
    if(!a.value.trim()){
      a.setCustomValidity('Write a prompt or remove this one.')
      a.reportValidity()
      return
    }
  }
  if(editing&&!fromStart){
    const original=rows.indexOf(editing.row)
    current=original>=0?original:Math.min(rows.length-1,editing.index)
    position=total(rows.slice(0,current))+(original>=0?Math.min(rows[current].seconds-1,editing.offset):0)
  }else{
    current=position=0
    log=[]
  }
  editing=null
  show('player')
  play()
}
set('begin',()=>start())
set('restart',()=>start(true))
set('toTop',()=>window.scrollTo(0,0))
set('toggle',()=>{
  if(timer){
    pause()
    display()
  }else play()
})
set('back',()=>go(total(rows.slice(0,Math.max(0,current-1)))))
set('next',()=>go(total(rows.slice(0,current+1))))
$('seek').oninput=()=>{
  if(timer){pausedVoice=true;pause()}
  go(Number($('seek').value))
}
$('seek').onchange=()=>{
  if(pausedVoice&&tab()==='player')play()
  pausedVoice=false
}
set('editGuide',()=>{
  pause()
  editing={row:rows[current],index:current,offset:position-total(rows.slice(0,current))}
  review()
  transport()
})
set('space',()=>{
  rows[current].seconds+=180
  cancelSpeech()
  display()
})
set('fresh',()=>{
  const plan=compose({...brief,count:7},[...rows.map(r=>r.text),$('words').textContent])
  const cue=plan[[1,3,4][seed()%3]]
  Object.assign(rows[current],cue)
  const left=total(rows.slice(0,current+1))-position
  if(left<35)rows[current].seconds+=Math.ceil(35-left)
  introduce()
})

function noteList(id){
  $(id).replaceChildren(...notes.map(item=>el('p',item)))
}
function remaining(){
  return Math.max(180,Math.ceil(total(rows)-position))
}
function nextBrief(){
  const signal=choice('signal')
  const seconds=remaining()
  return {...brief,signal,note:value('observation'),seconds,minutes:Number((seconds/60).toFixed(1)),...sizing(seconds,brief.pace,signal)}
}
function changeHint(){
  const c=nextBrief()
  const time=total(rows)-position<180?' The guide will leave at least 3 minutes for this turn.':''
  const explanation=c.signal==='flow'?'Let this thought unfold in quiet, then return gently.':'Keep the past prompts and replace the rest using your observation.'
  text('changeHint',explanation+time)
}
for(const input of document.querySelectorAll('[name=signal]'))input.onchange=changeHint
function openCheck(){
  wasPlaying=Boolean(timer)
  pause()
  display()
  changeHint()
  $('check').showModal()
}
set('change',openCheck)
function cancelCheck(){
  $('check').close()
  if(wasPlaying)play(false)
}
$('check').querySelector('.close').onclick=cancelCheck
$('check').oncancel=e=>{e.preventDefault();cancelCheck()}
function adapt(cues){
  const next=nextBrief()
  const state=document.querySelector('[name=signal]:checked').parentElement.textContent
  notes.push(clock(position)+' · '+state+(next.note?' — '+next.note:''))
  $('log').hidden=false
  noteList('notes')
  let plan=distribute(cues||compose(next),next.seconds)
  const now=Math.floor(position)
  const flow=next.signal==='flow'&&!cues
  if(flow){
    const quiet=Math.floor(next.seconds*.82)
    plan=[{...plan[0],seconds:quiet},{...plan.at(-1),seconds:next.seconds-quiet}]
  }
  rows=revise(rows,now,plan)
  position=now
  current=locate(rows,position).index
  brief={...next,context:[brief.context,...notes.slice(-1)].join('\n').slice(-10000)}
  $('observation').value=''
  $('check').close()
  authored=Boolean(cues)
  if(wasPlaying)play(!flow)
  else introduce(false)
}
set('adapt',()=>adapt())

// The chat path is explicit. Only a user copy/paste transfers a brief.
// Installed browser models, when present, run on device after a button press.
function author(which){
  cancelSpeech()
  mode=which
  const input=which==='follow'?nextBrief():which==='edit'?brief:config()
  $('modelChoices').hidden=which==='edit'
  $('briefText').value=makeBrief({...input,history:which==='follow'?log.slice(-8):[]})
  try{
    $('script').value=which==='edit'?toScript(rows):''
  }catch(error){
    text('reviewStatus',rows.length>24?'This extended session has more than 24 prompts. Edit individual prompts below.':error.message)
    return
  }
  text('authorStatus','')
  text('authorTitle',which==='follow'?'Adapt with your own script':which==='edit'?'Edit full script':'Your own guidance')
  text('apply',which==='follow'?'Replace remaining prompts':'Review script')
  $('author').showModal()
}
set('authorOpen',()=>author('new'))
set('scriptEdit',()=>author('edit'))
set('authorFollow',()=>author('follow'))
function closeAuthor(){
  request?.abort()
  request=null
  $('author').close()
  $('model').disabled=false
  $('briefText').value=''
  $('script').value=''
}
$('author').querySelector('.close').onclick=closeAuthor
$('author').oncancel=e=>{e.preventDefault();closeAuthor()}
async function copy(contents,status,success,field){
  try{
    await navigator.clipboard.writeText(contents)
    text(status,success)
  }catch{
    if(field){
      const detail=field.closest('details')
      if(detail)detail.open=true
      field.focus()
      field.select()
      text(status,'Select Copy to copy the highlighted text.')
    }else text(status,'Clipboard unavailable. Select the notes on this page to copy them.')
  }
}
set('copyBrief',()=>copy($('briefText').value,'authorStatus','Brief copied. Paste it into ChatGPT, then bring the reply back here.',$('briefText')))
set('copyScript',()=>{
  if(!value('script'))return text('authorStatus','Enter the script you’d like to copy.')
  copy($('script').value,'authorStatus','Script copied.',$('script'))
})
deviceReady().then(ok=>{$('model').hidden=!ok})
set('model',async()=>{
  const ctrl=request=new AbortController()
  $('model').disabled=true
  text('authorStatus','Writing with your device model…')
  const expiry=setTimeout(()=>ctrl.abort(),60000)
  try{
    const answer=await writeHere(value('briefText'),ctrl.signal)
    if(request!==ctrl)return
    $('script').value=answer
    parseScript(answer)
    text('authorStatus','Draft ready. Read it through before playing.')
  }catch{
    if(request===ctrl)text('authorStatus','Couldn’t generate a complete script. You can edit the text or use ChatGPT.')
  }finally{
    clearTimeout(expiry)
    if(request===ctrl){request=null;$('model').disabled=false}
  }
})
set('apply',()=>{
  let cues
  try{cues=parseScript(value('script'))}catch(error){text('authorStatus',error.message);return}
  closeAuthor()
  if(mode==='follow')adapt(cues)
  else if(mode==='edit'){
    if(cues.length===rows.length)cues.forEach((cue,i)=>Object.assign(rows[i],cue))
    else{rows=distribute(cues,total(rows));editing=null}
    authored=true
    review()
  }else{
    const options=config()
    if(!options.task)options.task='My engineering meditation'
    if(options.minutes<3||options.minutes>120)options.seconds=900
    build(options,cues)
  }
})

function finish(){
  pause()
  noteList('recap')
  show('complete')
  transport()
}
set('end',finish)
set('copyNotes',()=>copy([brief.task,...notes,value('returnNote')].filter(Boolean).join('\n\n'),'noteStatus','Notes copied.'))
set('carry',()=>{
  const note=value('returnNote')||notes.at(-1)||''
  $('context').value=[value('context'),...notes,value('returnNote')].filter(Boolean).join('\n').slice(-9000)
  const options={...config(),task:brief.task,signal:note?'insight':'start',note}
  $('task').value=brief.task
  const old=rows.map(row=>row.text)
  build(options,compose(options,old))
  authored=false
  review()
})
set('againWork',()=>{current=position=0;log=[];show('player');play()})
function clearSession(){
  pause()
  $('brief').reset()
  $('draft').hidden=true
  text('make','Compose meditation')
  editing=null
  $('task').setCustomValidity('')
  for(const id of ['task','context','touchstone','returnNote','observation','briefText','script'])$(id).value=''
  for(const id of ['timeline','words','phase','notes','recap','summary','noteStatus'])$(id).replaceChildren()
  brief=null
  log=[];notes=[];rows=[]
  $('background').open=false
  composer(false)
  settings()
  show('setup')
  transport()
}
set('clear',clearSession)
set('leaveGuide',clearSession)
window.addEventListener('pagehide',()=>{pause();request?.abort()})

// Only process a link on page load so navigation cannot replace live work.
if(location.hash.startsWith('#guide=')){
  const hash=location.hash
  try{history.replaceState(null,'',location.pathname+location.search)}catch{}
  try{
    const guide=readGuide(hash)
    $('task').value=guide.task
    $('minutes').value=guide.minutes
    settings()
    build(config(),guide.cues)
    text('reviewStatus','Opened from a link. Review the words before you begin.')
  }catch(error){
    composer(true)
    text('durationHint','Couldn’t open this meditation. '+error.message)
  }
}

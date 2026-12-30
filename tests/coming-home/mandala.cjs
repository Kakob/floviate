// From the project root, run node tests/coming-home/mandala.cjs. No network or hardware required.
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm')
const dir=path.join(__dirname,'../../web/public/coming-home/mandala')
const read=name=>fs.readFileSync(path.join(dir,name),'utf8')
const html=read('index.html')
const check=file=>assert.ok(fs.existsSync(path.join(dir,file.split(/[?#]/)[0])),file)
for(const [,file] of html.matchAll(/(?:src|href)="(?!#|https?:)([^"]+)"/g))check(file)
for(const [,file] of read('style.css').matchAll(/url\(['"]?([^'")]+)['"]?\)/g))check(file)
for(const [,kind] of html.match(/<select id="ambience"[\s\S]*?<\/select>/)[0].matchAll(/value="([^"]+)"/g))check('../sounds/'+kind+'.mp3')
assert.match(read('../index.html'),/href="mandala\/(?:\?[^"]*)?"/)
assert.match(html,/<script src="studio\.js[?"]/)
const max=+html.match(/id="topic"[^>]*maxlength="(\d+)"/)[1]
const topic='$& <sunrise> '.padEnd(max,'x')
const dom={},events={},light={},clock={textContent:''}
function element(id){
  const childrenByName={}
  return {
    id,children:[],dataset:{},hidden:false,open:false,value:'',paused:true,textContent:'',
    style:{setProperty(k,v){this[k]=v}},classList:{add(){},remove(){},toggle(){}},
    selectedOptions:[{textContent:'Lake'}],querySelector(key){return childrenByName[key]??=element(key)},
    focus(){},blur(){},scrollIntoView(){},showModal(){this.open=true},close(){this.open=false},
    add(b){this.append(b)},append(...items){this.children.push(...items)},prepend(...items){this.children.unshift(...items)},
    replaceChildren(...items){this.children=items},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},
    getAttribute(k){return this[k]},click(){assert.ok(this.onclick,id);this.onclick({target:this})},
    pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()}
  }
}
for(const [tag,id] of html.matchAll(/<[^>]*\bid="([^"]+)"[^>]*>/g)){
  dom[id]=element(id);dom[id].hidden=/\bhidden\b/.test(tag)
}
const groups={}
for(const key of ['time','view','close']){
  groups['[data-'+key+']']=Array.from(html.matchAll(new RegExp('data-'+key+'="([^"]+)"','g')),([,v])=>{
    const b=element(v);b.dataset[key]=v;return b
  })
}
let now=0,serial=0
const timers=new Map(),spoken=[]
const local={name:'Local',voiceURI:'local',localService:true,lang:'en-US'}
// Advance simulated media time independently of performance.now() so loading,
// pause, resume and seeking must be driven by the recorded track's clock.
const player={
  request:null,position:0,muted:false,loading:false,
  play(options){this.request=options;this.position=options.offset;this.muted=options.muted},
  mute(value){this.muted=value},
  stop(){this.request=null},
  time(){return this.request&&!this.loading?this.position:null}
}
const MandalaStudio={create:()=>player}
const sandbox={MandalaStudio,
  performance:{now:()=>now},setInterval(fn){timers.set(++serial,fn);return serial},
  clearInterval(id){timers.delete(id)},setTimeout(){},clearTimeout(){},
  createField:()=>state=>Object.assign(light,state),
  matchMedia:()=>({matches:false,addEventListener(){}}),
  Option:class{constructor(text,value){this.textContent=text;this.value=value}},
  document:{
    body:element('body'),documentElement:element('html'),createElement:element,
    getElementById(id){assert.ok(dom[id],id);return dom[id]},
    querySelectorAll:s=>groups[s]||[],querySelector:s=>s==='time'?clock:null,
    addEventListener(k,f){events[k]=f}
  },
  window:{MandalaStudio,scrollTo(){},addEventListener(k,f){events[k]=f},
    SpeechSynthesisUtterance:class{constructor(text){this.text=text}},
    speechSynthesis:{
      getVoices:()=>[{...local,localService:false,voiceURI:'remote',default:true},local],
      cancel(){},speak(line){assert.equal(line.voice.localService,true);spoken.push(line.text);line.onstart();line.onend()}
    }}
}
// Load the scripts in the same order as the page. Only rendering and audio
// output are simulated. Exercise the production controller and voice filter.
const ctx=vm.createContext(sandbox)
for(const [,f] of html.matchAll(/<script src="([^"?]+)(?:\?[^"]*)?"/g)){
  if(f==='studio.js')continue
  const src=read(f)
  vm.runInContext(f==='mandala.js'?src.split('function createField(')[0]:src,ctx,{filename:f})
}
const {points,journeys,fieldCoords,makeSteps,state}=vm.runInContext(
  '({points,journeys,fieldCoords,makeSteps,state:()=>({playing,active,elapsed,index,length})})',ctx)
function advance(ms){now+=ms;for(const fn of [...timers.values()])fn()}
const click=id=>dom[id].click()
const input=value=>{dom.topic.value=value;dom.topic.oninput({target:dom.topic})}
const seek=step=>dom.timeline.children[step-1].click()
const narration=value=>{
  assert.ok(dom.voice.children.some(o=>o.value===value),'Narration option '+value)
  dom.voice.value=value
  dom.voice.onchange({target:dom.voice})
}
const deviceKey=vm.runInContext('DeviceSpeech.key(DeviceSpeech.voices()[0])',ctx)
const keys=['alignment','belonging','confidence','focus','joy','relief','rest']
assert.deepEqual(Array.from(journeys,j=>j.id).sort(),keys)
assert.equal(dom.goals.children.length,7)
assert.equal(dom.voice.value,'studio','Default to Studio even when a local voice is available')
assert.equal(points.length,15)
assert.equal(new Set(points.map(p=>p.name)).size,15)
assert.equal(fieldCoords.length,15)
assert.equal(dom.nodes.children.length,15)
assert.equal(dom.pointList.children.length,15)
assert.equal(dom.spectrum.children.length,15)
dom.spectrum.children[13].click()
assert.equal(dom.journey.textContent,'Halo')
assert.equal(dom.voice.value,'studio')
assert.equal(dom.nodes.children[13]['aria-pressed'],'true')
click('clearPoint')
const cues=new Set()
for(const [i,p] of points.entries()){
  const [x,y]=fieldCoords[i]
  assert.ok(x>0&&x<600&&y>0&&y<760)
  assert.match(p.color,/^#[a-f0-9]{6}$/i)
  assert.ok(p.detail.trim())
  assert.deepEqual(Object.keys(p.prompts).sort(),keys)
  for(const t of Object.values(p.prompts)){assert.ok(t.trim());cues.add(t)}
}
assert.equal(cues.size,105)
function valid(steps){
  for(const s of steps){
    assert.ok(s.name.trim()&&s.text.trim()&&s.text.length<=280,s.text)
    assert.ok(Number.isInteger(s.point)&&points[s.point-1])
    assert.ok(!s.text.includes('{focus}'))
  }
}
// Device mode reads the focus literally and only via a local voice.
narration(deviceKey)
for(const [j,g] of journeys.entries()){
  dom.goals.children[j].click()
  assert.equal(dom.journey.textContent,g.title)
  assert.equal(dom.topic.value,'','Keep topics separate across goals')
  assert.ok(g.placeholder&&g.fallback&&g.summary)
  assert.equal(g.steps.length,6)
  assert.ok(makeSteps().some(s=>s.text.includes(g.fallback)))
  input(topic)
  valid(makeSteps())
  assert.ok(makeSteps().some(s=>s.text.includes(topic)),'Keep user punctuation literal')
  for(const [i,p] of points.entries()){
    dom.nodes.children[i].click()
    assert.equal(dom.summary.textContent,p.prompts[g.id])
    const steps=makeSteps()
    valid(steps);assert.equal(steps.length,3)
    assert.ok(steps.every(s=>s.point===i+1))
    assert.ok(steps[1].text.includes(topic))
    click('clearPoint')
  }
}
dom.goals.children[0].click()
assert.equal(dom.topic.value,topic)
for(const b of groups['[data-time]']){
  b.click();click('begin')
  assert.equal(state().length,+b.dataset.time*1000)
  assert.equal(dom.timeline.children.length,6)
  click('exit');assert.equal(timers.size,0)
}
groups['[data-time]'].find(b=>b.dataset.time==='90').click()
click('begin')
assert.ok(state().playing&&!dom.background.paused)
assert.equal(player.request,null)
assert.equal(clock.textContent,'1:30')
assert.equal(spoken.at(-1),dom.words.textContent)
advance(15000);assert.equal(state().index,1)
assert.equal(light.selected,journeys[0].steps[1].point)
click('toggle');advance(9000)
assert.equal(state().elapsed,15000)
assert.ok(dom.background.paused)
const n=spoken.length
dom.timeline.children[2].click()
assert.equal(state().elapsed,30000)
assert.equal(spoken.length,n)
assert.ok(dom.words.textContent.includes(topic))
click('toggle')
assert.equal(spoken.at(-1),dom.words.textContent)
click('mute');assert.ok(dom.background.paused)
click('nextStep');assert.equal(state().index,3)
click('previous');assert.equal(state().index,2)
click('mute');assert.ok(!dom.background.paused)
sandbox.document.hidden=true;events.visibilitychange()
assert.ok(!state().playing&&state().active&&dom.background.paused)
sandbox.document.hidden=false;click('toggle')
advance(59999);assert.ok(state().active)
advance(1)
assert.ok(!state().active&&!dom.finished.hidden&&dom.background.paused)
assert.equal(timers.size,0)
click('again');assert.equal(state().index,0);click('exit')
click('guide');dom.pointList.children[14].click()
assert.ok(!dom.reference.open&&dom.duration.hidden)
click('begin');assert.equal(clock.textContent,'1:00')
assert.equal(dom.timeline.children.length,3)
advance(20000);assert.ok(dom.words.textContent.includes(topic))
assert.equal(spoken.at(-1),dom.words.textContent)
advance(20000);assert.equal(state().index,2)
advance(20000);assert.ok(!dom.finished.hidden&&!state().active)
click('return');assert.ok(!dom.setup.hidden&&!dom.duration.hidden)
assert.equal(timers.size,0)
console.log('Mandala passed · 7 journeys, 15 points, 105 goal cues, links, topics, device narration, seeking and timed sessions')

// Exercise the real session plans, including the exact clip chosen per point,
// goal and step. No personal focus or device speech belongs in the studio mix.
narration('studio')
const heard=spoken.length,clips=new Set(),mixes=new Set()
function checkMix(name){
  assert.equal(player.request.track,'listen/'+name+'.mp3')
  mixes.add(player.request.track)
}
const sources=(seconds,steps)=>{
  assert.equal(dom.voice.value,'studio')
  assert.equal(state().length,seconds*1000)
  assert.equal(dom.timeline.children.length,steps.length)
  assert.ok(state().playing&&dom.background.paused&&player.request)
  assert.equal(player.request.seconds,seconds)
  assert.equal(player.request.ambience,dom.ambience.value)
  assert.equal(player.request.cues.length,steps.length)
  assert.equal(player.request.offset,0)
  assert.ok(!JSON.stringify(player.request).includes('sunrise'))
  assert.ok(steps.some(s=>s.text.includes(topic)),'Personal focus remains visible')
  valid(steps)
  const width=seconds/steps.length
  return Array.from(player.request.cues,({src,at},i)=>{
    assert.equal(at,steps.length===3&&i===2?46.5:i*width+.5,'Cue '+(i+1)+' timing')
    assert.match(src,/^voice\/[a-z0-9-]+\.mp3$/)
    clips.add(src)
    seek(i+1)
    assert.equal(light.selected,steps[i].point)
    assert.equal(dom.words.textContent,steps[i].text)
    assert.equal(player.time(),i*width)
    return src
  })
}
assert.deepEqual(groups['[data-time]'].map(b=>+b.dataset.time),[90,180,300])
for(const [j,g] of journeys.entries()){
  dom.goals.children[j].click()
  for(const b of groups['[data-time]']){
    b.click();click('begin')
    checkMix('j-'+g.id+'-'+b.dataset.time)
    const files=sources(+b.dataset.time,makeSteps())
    assert.deepEqual(files,Array.from(g.steps,(_,i)=>'voice/j-'+g.id+'-'+(i+1)+'.mp3'))
    click('exit')
  }
  for(const [i,p] of points.entries()){
    dom.spectrum.children[i].click()
    assert.equal(dom.journey.textContent,p.name)
    click('begin')
    checkMix('p'+(i+1)+'-'+g.id)
    const files=sources(60,makeSteps())
    const stem='voice/p'+(i+1)+'-'
    assert.deepEqual(files,[stem+'intro.mp3',stem+g.id+'.mp3','voice/close.mp3'])
    assert.ok(makeSteps()[1].text.includes(p.prompts[g.id]))
    click('exit');click('clearPoint')
  }
  assert.equal(player.request,null)
  assert.equal(timers.size,0)
  assert.equal(spoken.length,heard)
}

// The media clock can wait for a download without advancing the visuals.
function pass(ms){
  if(player.request&&!player.loading)player.position+=ms/1000
  advance(ms)
}
for(const point of [0,5,8]){
  if(point)dom.nodes.children[point-1].click()
  const step=point?20:50
  player.loading=true
  click('begin');pass(3200)
  assert.equal(state().elapsed,0)
  player.loading=false
  pass(3200);click('toggle')
  assert.ok(!player.request&&!state().playing)
  pass(9200)
  assert.equal(state().elapsed,3200)
  click('toggle')
  assert.equal(player.time(),3.2)
  seek(2)
  assert.equal(player.time(),step)
  click('mute');assert.ok(player.muted&&state().playing)
  pass(2400);click('mute')
  assert.ok(!player.muted&&Math.abs(player.time()-(step+2.4))<0.01)
  sandbox.document.hidden=true;events.visibilitychange()
  assert.ok(!player.request&&!state().playing&&state().active)
  sandbox.document.hidden=false
  seek(dom.timeline.children.length)
  assert.equal(player.request,null,'Seeking while paused must stay silent')
  click('toggle')
  assert.equal(player.time(),state().length/1000-step)
  pass(step*1000)
  assert.ok(!state().active&&!dom.finished.hidden&&!player.request)
  assert.equal(timers.size,0)
  click('again');assert.equal(player.time(),0)
  click('exit')
  if(point)click('clearPoint')
}
for(const kind of ['rain','snow','']){
  dom.ambience.value=kind;dom.ambience.onchange()
  click('begin')
  assert.equal(player.request.ambience,kind)
  assert.ok(dom.background.paused)
  click('exit')
}
// No silent countdown on failure. Preserve the position, make text optional
// and ignore a previous attempt that resolves after retry.
click('begin');pass(1300)
const failed=player.request
player.stop();failed.onError()
assert.ok(!dom.recovery.hidden&&dom.problem.textContent)
assert.ok(!state().playing&&state().active)
assert.equal(timers.size,0)
pass(500)
assert.equal(state().elapsed,1300)
assert.equal(spoken.length,heard)
click('retry')
assert.equal(player.request.offset,1.3)
assert.ok(dom.recovery.hidden)
failed.onError()
failed.onEnded()
assert.ok(state().active&&state().playing)
player.request.onError('interrupted')
assert.equal(dom.retry.textContent,'Play')
click('useLake')
assert.equal(player.request.track,'listen/j-rest-300.mp3')
assert.equal(player.request.ambience,'lake')
player.request.onError()
assert.ok(dom.useLake.hidden)
assert.equal(dom.openTrack.href,'listen/j-rest-300.mp3')
click('readOnly')
assert.equal(player.request,null)
assert.ok(dom.recovery.hidden&&state().playing)
pass(500);assert.equal(state().elapsed,1800)
assert.equal(spoken.length,heard)
click('exit')
narration('studio')
dom.ambience.value='lake';dom.ambience.onchange()
click('begin');player.request.onEnded()
assert.ok(!state().active&&!dom.finished.hidden)
click('return')
for(const kind of ['rain','snow','']){
  dom.ambience.value=kind;dom.ambience.onchange()
  dom.nodes.children[4].click();click('begin')
  assert.equal(player.request.track,'belly/rest-'+(kind||'quiet')+'.mp3')
  check(player.request.track)
  click('exit');click('clearPoint')
}

// Settings pause the practice. Switching to a local voice is explicit and
// returning to Studio resumes the original cue without losing the position.
dom.nodes.children[4].click()
click('begin');seek(2);pass(1500)
click('mix')
assert.equal(player.request,null)
narration(deviceKey);dom.settings.close();click('toggle')
assert.equal(spoken.length,heard+1)
assert.ok(spoken.at(-1).includes(topic))
click('mix');narration('studio');dom.settings.close();click('toggle')
assert.equal(player.time(),21.5)
click('exit');click('clearPoint')
const beforeText=spoken.length
narration('')
for(const point of [0,5,8]){
  if(point)dom.nodes.children[point-1].click()
  click('begin')
  for(let i=1;i<=dom.timeline.children.length;i++){
    seek(i)
    assert.ok(!player.request&&dom.words.textContent.trim())
    assert.equal(spoken.length,beforeText)
  }
  click('exit')
  if(point)click('clearPoint')
}
assert.equal(timers.size,0)
assert.equal(clips.size,163)
assert.equal(mixes.size,126)
for(const file of mixes)check(file)
for(const file of clips){
  check(file)
  assert.ok(fs.statSync(path.join(dir,file)).size>1000,file)
}
console.log('Studio passed · 105 point practices, 21 full practices, '+clips.size+' voice clips, media clock, controls and topic privacy')

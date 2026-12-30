// Run with node tests/coming-home/ig-session.cjs. No external packages or devices.
const assert=require('node:assert/strict')
const {readFileSync,existsSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const read=name=>readFileSync(join(__dirname,'../../web/public/coming-home/flight',name),'utf8')
const source=name=>read(name).replace(/^import .*$/gm,'').replace(/^export /gm,'')
const html=read('index.html')
for(const match of html.matchAll(/(?:src|href)="(?!#)([^"]+)"/g)){
  assert.ok(existsSync(join(__dirname,'../../web/public/coming-home/flight',match[1].split('?')[0])),match[1])
}
assert.ok(read('../index.html').includes('href="flight/"'))
const dom={}
function elem(id){
  return dom[id]={
    id,dataset:{},style:{},hidden:false,open:false,disabled:false,
    firstElementChild:{style:{}},textContent:'',readyState:4,paused:true,currentTime:0,
    insertAdjacentHTML(position,v){for(const [,key] of v.matchAll(/id="([^"]+)"/g))elem(key)},
    showModal(){this.open=true}, close(){this.open=false}, focus(){},replaceChildren(){},
    set innerHTML(v){this.html=v;for(const [,key] of v.matchAll(/id="([^"]+)"/g))elem(key)},
    get innerHTML(){return this.html},setAttribute(key,val){this[key]=val},getAttribute(key){return this[key]},
    pause(){this.paused=true},play(){this.paused=false;return Promise.resolve()},
    click(){assert.ok(!this.disabled && this.onclick,'No clickable '+id);this.onclick()}
  }
}
for(const [,id] of html.matchAll(/id="([^"]+)"/g))elem(id)
let chimes=0,ringing=false,prepares=0
let flashes=0,sim=0,readings={x:0,y:0,boost:false},cameraOpen=false,available,denied,raf,onhide
let notes=[],prepared=0,draws=0,rate=60,shown=0
const sandbox={
  prepareNotes(){prepared++},playNote(index){notes.push(index)},stopNotes(){},
  noteName:i=>'Note '+i,melodyMarkup:hits=>hits.some(Boolean)?'Play my melody':'',connectMelody(){},
  document:{getElementById:id=>dom[id],addEventListener(name,fn){if(name==='visibilitychange')onhide=fn},hidden:false},
  window:{addEventListener(){}},setTimeout(){},clearTimeout(){},
  performance:{now:()=>sim},requestAnimationFrame(fn){raf=fn},
  connectChime(){},prepareChime(){prepares++},playChime(){chimes++;ringing=true},hushChime(){ringing=false},
  FloviatePerf:{onChange(){},get rate(){return rate},suspend(){},frame(){},show(){shown++}},
  World:class{w=399;resize(){} flash(){flashes++} draw(p){draws++;sandbox.position=p}},input:()=>readings,
  bindControls(){},resetInput(){},instructions:'Test',settings:{count:2},
  setupMarkup(solo){assert.equal(solo,sandbox.test.get().type==='guided');return '<button id="start"></button>'},
  setupCamera(launch,touch,err,prepare){
    dom.start.onclick=()=>{prepare();available=launch}
    cameraOpen=true;denied=err
  },
  stopTracking(){cameraOpen=false},center:()=>true,movePreview(){}
}
vm.runInNewContext(['practice.js','flight.js','studio.js'].map(source).join('\n')+'\n;this.test={get:()=>({elapsed,mode,tracker,type,camera,prior,frozen}),cues,cueFor,length,stepAt}',sandbox)
const {get,cues,cueFor,length,stepAt}=sandbox.test
function advanceFrames(n){for(let i=0;i<n;i++){
  sim+=100
  if(!dom.guide.paused)dom.guide.currentTime+=.1
  raf(sim)
}}
const click=id=>dom[id].click()
assert.equal(cues.length,12)
assert.equal(length,180)
assert.equal(stepAt(14.999),0)
assert.equal(stepAt(15),1)
assert.equal(stepAt(180),11)
for(const [index,direction,leftFinger,rightFinger] of [
  [3,'left','Pinky','Thumb'],[4,'right','Thumb','Pinky'],
  [9,'left','Pinky','Thumb'],[10,'right','Thumb','Pinky']
]){
  const generic=cueFor(index,1)
  for(const [side,finger] of [['left',leftFinger],['right',rightFinger]]){
    const cue=cueFor(index,1,side)
    assert.ok(cue[2].includes(finger)&&cue[2].includes(direction))
    assert.equal(cue[1],generic[1],'spoken caption stays the same')
    assert.equal(cueFor(index,0,side),cues[index],'touch cues ignore camera settings')
    assert.equal(cueFor(index,2,side),cues[index],'two-hand cues are unchanged')
  }
  assert.deepEqual(cueFor(index,1,''),generic,'unidentified hands use the generic cue')
}
assert.match(cueFor(3,1)[2],/left edge/i)
assert.match(cueFor(4,1)[2],/right edge/i)
for(const side of ['left','right'])for(const [index,original] of cues.entries()){
  const personal=cueFor(index,1,side,true)
  assert.equal(personal[1],original[1],'personal captions follow the general guide')
  assert.equal(personal[4],original[4],'personal steering preserves goals')
  assert.doesNotMatch(personal[2],/wrist|finger|edge|thumb|pinky/i)
  assert.equal(cueFor(index,0,side,true),original,'touch ignores a prior camera profile')
  assert.equal(cueFor(index,2,side,true),original,'two-hand flight ignores one-hand training')
  const move={3:'left turn',4:'right turn',5:'climb',6:'dive',9:'left turn',10:'right turn'}[index]
  if(move)assert.ok(personal[2].includes(move))
}
// Simulate a cached page predating both tracking indicators.
delete dom.trackingHint
click('help')
assert.match(dom.body.innerHTML,/Either hand steers both wings/)
assert.match(dom.body.innerHTML,/Center to change hands/)
assert.match(dom.body.innerHTML,/teach Floviate/)
click('ok')
assert.equal(get().mode,'start')
click('useTouch')
advanceFrames(60)
assert.equal(get().mode,'flying')
assert.equal(cameraOpen,false)
assert.equal(dom.guide.paused,false)
click('pauseBtn')
const before=get().elapsed
advanceFrames(30)
assert.equal(get().elapsed,before)
assert.equal(dom.guide.paused,true)
click('swap')
assert.equal(cameraOpen,true)
assert.equal(dom.start.disabled,false)
denied(Error('Denied'))
assert.equal(cameraOpen,false)
assert.equal(get().mode,'denied')
click('instead')
assert.equal(get().elapsed,before)
advanceFrames(390)
click('pauseBtn')
click('swap')
click('start')
assert.equal(dom.guide.src,'golden-rings.mp3')
assert.ok(dom.guide.paused)
sandbox.settings.side='left'
available()
assert.ok(get().camera)
readings=null
advanceFrames(10)
assert.equal(get().frozen,true)
assert.equal(chimes,1)
assert.ok(ringing)
assert.equal(dom.trackingHint.textContent,'Show your left palm and wrist, or tap Center to switch hands')
assert.ok(dom.guide.paused)
const held=get().elapsed
advanceFrames(6)
assert.equal(get().elapsed,held)
assert.equal(chimes,1)
readings={x:-.45,y:0,boost:false}
advanceFrames(8)
assert.equal(dom.guide.paused,false)
assert.ok(get().tracker.seen.has('left'))
assert.equal(dom.trackingHint.textContent,'')
assert.ok(!ringing)
assert.ok(sandbox.position.bank<0)
assert.ok(dom.words.textContent.includes('left edge'))
assert.match(dom.cue.textContent,/Pinky.*left/)
assert.equal(sandbox.settings.count,1)
assert.equal(sandbox.position.ring.index,3)
assert.equal(flashes,3)
assert.deepEqual(notes,[0,1,2])
assert.ok(prepared>0)
readings.edgeHint='right'
advanceFrames(1)
assert.equal(dom.mini.dataset.drift,'→')
assert.equal(dom.height.textContent,'Slide hand right')
readings.edgeHint=''
advanceFrames(1)
assert.equal(dom.mini.dataset.drift,'')
click('recenter')
sandbox.settings.count=1
click('start')
sandbox.settings.side='right'
available()
assert.equal(dom.guide.src,'golden-rings.mp3')
assert.match(dom.cue.textContent,/Thumb.*left/,'recalibration updates the same cue for the other hand')
// The same ring can continue under a different steering profile. Audio is
// unlocked on the start gesture, then checked again at takeoff.
const pausedAt=get().elapsed
click('recenter')
sandbox.settings.personal=true
click('start')
assert.equal(dom.guide.src,'internal-gymnastics.mp3')
assert.ok(dom.guide.paused)
available()
assert.equal(dom.guide.src,'internal-gymnastics.mp3')
assert.equal(dom.words.textContent,cues[3][1])
assert.match(dom.cue.textContent,/Use your left turn/)
assert.equal(get().elapsed,pausedAt)
click('pauseBtn');click('learn')
assert.match(dom.body.innerHTML,/taught Floviate/)
assert.doesNotMatch(dom.body.innerHTML,/edge of your palm/)
click('ok');click('resume')
click('start')
assert.equal(dom.guide.src,'internal-gymnastics.mp3')
sandbox.settings.personal=false
available()
assert.equal(dom.guide.src,'golden-rings.mp3','launch honors a different profile after preparation')
assert.match(dom.cue.textContent,/Thumb.*left/)
assert.equal(get().elapsed,pausedAt)
click('recenter');click('start')
sandbox.settings.personal=true
available()
assert.equal(dom.guide.src,'internal-gymnastics.mp3')
assert.match(dom.cue.textContent,/Use your left turn/)
sandbox.document.hidden=true
onhide()
assert.ok(!cameraOpen&&dom.guide.paused)
sandbox.document.hidden=false
click('swap')
assert.equal(get().camera,false)
assert.equal(dom.cue.textContent,cues[3][3])
assert.equal(dom.guide.src,'internal-gymnastics.mp3')
sandbox.settings.personal=false
click('pauseBtn');click('next')
assert.equal(get().elapsed,60)
assert.equal(dom.guide.currentTime,60)
assert.equal(sandbox.position.ring.index,4)
assert.ok(sandbox.position.ring.x>sandbox.position.x)
click('pauseBtn');click('previous')
assert.equal(sandbox.position.ring.index,3)
assert.ok(sandbox.position.ring.x<sandbox.position.x)
click('pauseBtn');click('next')
assert.equal(dom.guide.src,'internal-gymnastics.mp3')
click('sound')
assert.ok(dom.guide.paused)
advanceFrames(16)
click('sound')
assert.equal(dom.guide.currentTime,get().elapsed)
for(const [x,y,boost] of [[1,0,false],[0,1,false],[0,-1,false],[0,0,true],[0,0,false]]){
  readings={x,y,boost}
  advanceFrames(6)
}
assert.equal(get().tracker.seen.size,6)
advanceFrames(1200)
assert.equal(get().mode,'finished')
assert.ok(!cameraOpen&&dom.guide.paused)
assert.ok(dom.body.innerHTML.includes('Bank right'))
assert.ok(dom.body.innerHTML.includes('Play my melody'))
const heard=notes.length
click('rings')
advanceFrames(580)
assert.equal(get().mode,'finished')
assert.equal(get().type,'rings')
assert.ok(sandbox.position.hits>=1)
assert.equal(notes.length-heard,sandbox.position.hits)
assert.deepEqual(notes.slice(heard),Array.from(sandbox.position.results,(hit,i)=>hit?i:-1).filter(i=>i!==-1))
click('free')
advanceFrames(2000)
assert.equal(get().mode,'flying')
assert.equal(get().type,'free')
click('pauseBtn');click('guided')
assert.equal(get().elapsed,0)
assert.equal(get().tracker.seen.size,0)
click('pauseBtn');click('quit')
click('useCamera')
click('closeBtn')
assert.equal(cameraOpen,false)
assert.equal(get().mode,'start')
click('useCamera');click('start');available()
readings={x:0,y:0,boost:false}
notes=[]
advanceFrames(1660)
assert.deepEqual(notes,[0,1,2,7,8],'gliding earns only the five straight rings')
assert.equal(get().mode,'flying')
assert.equal(sandbox.position.ring,null)
assert.equal(dom.phase.textContent,'Come back')
const beforeRest=chimes
readings=null
advanceFrames(141)
assert.equal(chimes,beforeRest,'no alert while the voice asks the flyer to rest')
assert.equal(get().mode,'finished')
assert.equal(cameraOpen,false)
assert.ok(dom.guide.paused)
click('closeBtn')
click('useCamera');click('start');available()
const neutral={x:0,y:0,boost:false}
readings=neutral
advanceFrames(21)
readings=null
advanceFrames(6)
assert.ok(!get().frozen)
assert.equal(chimes,beforeRest,'brief occlusion is ignored')
advanceFrames(5)
assert.ok(get().frozen&&ringing)
assert.equal(chimes,beforeRest+1,'even the opening ring can pause')
const place=get().elapsed
advanceFrames(70)
assert.equal(chimes,beforeRest+1,'no repeat during sustained loss')
assert.equal(get().elapsed,place)
readings=neutral
advanceFrames(2)
assert.ok(!get().frozen&&!ringing)
readings=null
advanceFrames(11)
assert.equal(chimes,beforeRest+1,'a flicker of tracking must not trigger another chime')
readings=neutral
advanceFrames(22)
readings=null
advanceFrames(10)
assert.equal(chimes,beforeRest+2,'stable tracking rearms the chime')
click('sound')
assert.equal(ringing,false)
click('sound')
assert.equal(chimes,beforeRest+2,'unmute does not play a delayed cue')
assert.ok(dom.guide.paused)
readings=neutral
advanceFrames(70)
click('sound')
readings=null
advanceFrames(12)
assert.ok(get().frozen)
assert.equal(chimes,beforeRest+2,'muted flight remains visual only')
assert.equal(dom.app.dataset.tracking,'lost')
advanceFrames(130)
assert.equal(get().mode,'paused')
assert.equal(dom.app.dataset.tracking,'')
assert.ok(!cameraOpen)
click('sound')
click('swap')
advanceFrames(26)
assert.ok(!get().frozen)
assert.equal(chimes,beforeRest+2)
assert.ok(prepares>0)
click('pauseBtn');click('quit')
click('useTouch');click('pauseBtn');click('toggleNotes')
assert.equal(dom.toggleNotes['aria-pressed'],'false')
const silentStart=notes.length
click('resume');advanceFrames(145)
assert.equal(notes.length,silentStart,'ring notes can be disabled independently')
assert.ok(!dom.guide.paused)
click('pauseBtn');click('toggleNotes');click('resume');click('sound')
advanceFrames(143)
assert.equal(notes.length,silentStart,'master mute suppresses notes')
click('sound')
advanceFrames(148)
assert.deepEqual(notes.slice(silentStart),[2],'unmute does not replay missed notes')
console.log('Quiet tracking loss, opening and closing cues, mute, rearm and timeout passed.')
console.log('Guided flight passed · 12 cues, timing, pause, camera changes, audio, 6 movements, free flight and rings')

// Rendering limits should not change cue offsets, elapsed time or audio.
for(const hz of [60,90,120])for(rate of [30,60]){
  click('pauseBtn');click('quit');click('useTouch')
  draws=0
  for(let i=0;i<4*hz;i++){
    sim+=1000/hz
    dom.guide.currentTime+=1/hz
    raf(sim)
  }
  assert.ok(Math.abs(draws-rate*4)<=1, hz+' Hz at '+rate+' fps drew '+draws)
  assert.ok(Math.abs(get().elapsed-4)<.04)
  assert.ok(Math.abs(dom.guide.currentTime-get().elapsed)<.04)
  click('pauseBtn');click('flightStats')
  assert.equal(get().mode,'paused')
  assert.ok(dom.guide.paused)
  click('resume')
}
assert.equal(shown,6)
console.log('30/60 fps pacing with 60/90/120 Hz displays, diagnostics and clock sync passed.')

// Deterministic, offline frame pacing, telemetry and storage checks.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const vm=require('node:vm')
const path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,'../../web/public/coming-home',file),'utf8')
const script=read('performance.js')
function run(practice,stored,blocked=false){
  const events={}, mediaEvents={}, writes=[]
  let t=0, raf
  const media={paused:false,addEventListener(k,f){mediaEvents[k]=f}}
  const document={
    currentScript:{dataset:{practice}},documentElement:{dataset:{}},
    hidden:false,addEventListener(k,f){events[k]=f},getElementById(){return media},
    querySelectorAll(){return []}
  }
  const env={
    document,performance:{now:()=>t},location:{hash:''},
    requestAnimationFrame(f){raf=f},
    localStorage:{
      getItem(){if(blocked)throw Error('No storage');return stored},
      setItem(key,value){if(blocked)throw Error('No storage');writes.push([key,value])}
    }
  }
  vm.runInNewContext(script,env)
  const perf=env.FloviatePerf
  return {perf,media,mediaEvents,document,writes,events,
    tick(n){t+=n;perf.frame(t)},tap(){events.pointerdown({});t+=19;raf()}}
}

const {perf,media,mediaEvents,document,writes,events,tick,tap}=run('flight','unexpected')
assert.equal(perf.profile,'balanced')
let changes=0
perf.onChange(()=>changes++)
tick(0)
for(let i=0;i<25;i++)tick(40)
assert.equal(perf.detail,0,'one slow second is transient')
for(let i=0;i<25;i++)tick(40)
assert.equal(perf.detail,1,'25 fps triggers sustained adaptation')
for(let i=0;i<62;i++)tick(100)
assert.equal(perf.detail,4,'extreme frame pressure lowers the canvas budget')
assert.equal(changes,4)
for(let i=0;i<640;i++)tick(1000/60)
assert.equal(perf.detail,3,'quality recovers gradually')
document.hidden=true
events.visibilitychange()
tick(4000)
document.hidden=false
events.visibilitychange()
tick(2000)
assert.equal(perf.snapshot().slow,0)
assert.equal(writes.length,0)
perf.select('audio')
assert.equal(perf.profile,'balanced','interactive flight must keep visual navigation')
perf.select('recording')
assert.equal(perf.rate,30)
assert.equal(perf.detail,2)
for(let i=0;i<1200;i++)tick(1000/30)
assert.equal(perf.snapshot().samples.length,30)
assert.equal(perf.snapshot().samples.at(-1),30)
perf.select('cinematic')
tick(0)
for(let i=0;i<50;i++)tick(110)
assert.equal(perf.detail,0)
assert.equal(perf.snapshot().slow,50)
tap()
perf.playRequest()
tick(35)
mediaEvents.play()
tick(62)
mediaEvents.playing()
mediaEvents.waiting();mediaEvents.waiting()
mediaEvents.playing()
media.seeking=true
mediaEvents.waiting()
mediaEvents.pause()
mediaEvents.waiting()
mediaEvents.error()
perf.tracking(17,'worker')
perf.tracking(19,'worker')
perf.mix(29,'preset')
const r=perf.snapshot()
assert.equal(r.audio,97)
assert.equal(r.response,19)
assert.equal(r.trackMs/r.trackN,18)
assert.equal(r.stalls,1)
assert.equal(r.errors,1)
assert.equal(r.mix,29)
assert.deepEqual(writes,[['floviate.graphics.flight','recording'],['floviate.graphics.flight','cinematic']])
assert.doesNotMatch(script,/sendBeacon|fetch\(|XMLHttpRequest|indexedDB|sessionStorage/)
perf.reset()
assert.equal(perf.snapshot().samples.length,0)
assert.equal(perf.snapshot().audio,undefined)
assert.equal(perf.snapshot().errors,0)
assert.equal(perf.profile,'cinematic')
for(const kind of ['home','mandala']){
  const a=run(kind,'audio')
  assert.equal(a.perf.still,true)
  a.tick(1000);a.tick(4000)
  assert.equal(a.perf.snapshot().slow,0)
  const b=run(kind,'light',true)
  assert.equal(b.perf.profile,'balanced')
  b.perf.select('recording')
  assert.equal(b.perf.rate,20)
  assert.equal(b.writes.length,0)
}
for(const [dir,kind] of [['','home'],['mandala/','mandala'],['flight/','flight']]){
  const html=read(dir+'index.html')
  assert.match(html,new RegExp('data-practice="'+kind+'"'))
  assert.ok(html.includes('data-performance'))
  assert.ok(html.includes('performance.css'))
}
console.log('Adaptive detail, bounded readings, audio and tap timers, privacy and storage fallback passed.')

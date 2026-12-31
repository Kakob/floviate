// Run with node tests/coming-home/ig-share.cjs. No media or device required.
const assert=require('node:assert/strict')
const {readFileSync}=require('node:fs')
const {join}=require('node:path')
const vm=require('node:vm')
const read=name=>readFileSync(join(__dirname,'../../web/public/coming-home/flight',name),'utf8')
const document={currentScript:{src:'https://example.test/flight/share-flight.js'}}
let opened
const window={document,FloviateShare:{open(spec){opened=spec}}}
const context={window,document}
vm.runInNewContext(read('share-flight.js'),context)
vm.runInNewContext(['flight.js','practice.js'].map(k=>read(k).replace(/^export /gm,'')).join('\n')+
  '\nthis.flight={advance,placeRing,cueFor,reset}',context)
const {advance,placeRing,cueFor,reset}=context.flight
const {FlightReplay,cleanFlightReplay}=window
const flight=new FlightReplay('guided','Internal Gymnastics',cueFor)
const p=reset(true)
p.privateExample='must stay out'
placeRing(p,0)
flight.section(p,0,true,true,0)
for(let i=1;i<=180*60;i++){
  const dt=1/60
  flight.time=i/60
  advance(p,{x:0,y:0,boost:false},dt)
  if(placeRing(p,i/60)==='through')flight.hit(p.ring.index,true)
  flight.capture(p)
}
assert.ok(flight.available)
flight.share()
assert.equal(opened.duration,180)
assert.equal(opened.cues.length,12)
assert.equal(opened.visual.hits.length,5)
assert.equal(opened.cues[3].text,cueFor(3,1)[1])
const cleaned=cleanFlightReplay(opened.visual,opened.duration)
assert.ok(cleaned.frames.length<=3601)
assert.ok(!JSON.stringify(cleaned).includes('must stay out'))
assert.ok(!JSON.stringify(cleaned).includes('camera'))
const copy=()=>JSON.parse(JSON.stringify(cleaned))
for(const corrupt of [
  v=>v.frames[1].t=0,
  v=>v.frames[1].p.z=NaN,
  v=>v.frames[1].p.ring.index=99,
  v=>v.frames[1].p.results.length=2.2,
  v=>v.hits.push(181)
]){
  const v=copy()
  corrupt(v)
  assert.throws(()=>cleanFlightReplay(v,180))
}
// A cue skip/switch of controls changes the voice and text, never the
// duration of the actual flight or the time spent in a pause sheet.
const edit=new FlightReplay('guided','Internal Gymnastics',cueFor)
edit.section(p,0,true,true,0)
edit.time=4
edit.section(p,90,false,false,0)
edit.time=14
edit.capture(p)
edit.share()
assert.equal(opened.duration,14)
assert.equal(opened.cues[1].start,4)
assert.equal(opened.cues[1].text,cueFor(6,0)[1])
assert.equal(opened.requiresCaptions,true)
const free=new FlightReplay('free','Free flight',cueFor)
free.section(p,0,false,false,0)
for(let i=1;i<=60*500;i++){
  free.time=i/60
  free.capture(p)
}
free.share()
assert.equal(opened.duration,180)
assert.equal(cleanFlightReplay(opened.visual,180).frames[0].t,0)
assert.ok(free.frames.length<=3602)
assert.equal(opened.cues.length,0)
opened.audio().then(blob=>assert.equal(blob,null))
console.log('Flight replay passed · guided path, switches, captions, muted flight, privacy, invalid data and rolling window.')

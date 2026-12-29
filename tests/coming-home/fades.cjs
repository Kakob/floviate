// Run with node tests/coming-home/fades.cjs. Add --recordings to check all three
// soundscapes and a spoken cue from the actual MP3 files via ffmpeg.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {execFileSync} = require('node:child_process')
const {join} = require('node:path')
const root = join(__dirname,'..','..','web','public','coming-home')
const hz = 24000
const renderer = new Function('hz','loadPart','reader',readFileSync(join(root,'piece-engine.js'),'utf8')+'\nreturn renderPieces')
function source(left,right=left) {
  return {length:left.length,numberOfChannels:2,getChannelData:i=>i?right:left}
}
async function pcm(blob,seconds) {
  const data = await blob.arrayBuffer()
  assert.equal(data.byteLength,44+4*hz*seconds)
  assert.equal(new DataView(data).getUint32(40,true),4*hz*seconds)
  return new Int16Array(data,44)
}
function plan(...rows) {
  let total=0
  const parts=rows.map(([kind,seconds,tracks])=>{
    const start=total
    total+=seconds
    return {start,kind,seconds,tracks}
  })
  return {total,parts}
}
const amb = n=>['sound',n]
const quiet = n=>['still',n]
const span = (samples,a,b)=>samples.subarray(Math.round(2*hz*a),Math.round(2*hz*b))
function silent(samples,a,b) {
  assert.ok(span(samples,a,b).every(v=>v===0),'Silence must contain no audio at '+a)
}
function approx(actual,expected,margin=.001) {
  assert.ok(Math.abs(actual-expected)<margin,actual+' differs from '+expected)
}
async function synthetic() {
  // Constant L ambience and R voice separate level changes from source dynamics.
  const bed=source(new Float32Array(hz).fill(.5),new Float32Array(hz))
  const voice=source(new Float32Array(hz*15),new Float32Array(hz*15).fill(.25))
  const render=renderer(hz,async key=>key==='cue'?voice:bed)
  const test=plan(amb(20),amb(10),quiet(5),quiet(5),amb(5),quiet(5),amb(12),amb(8))
  const out=await render({place:'fixture'},test,[[0,20],[20,30],[40,45],[50,62],[62,70]])
  const full=await pcm(out.full,70),preview=await pcm(out.short,55)
  const level=(t,src=full)=>src[2*Math.round(t*hz)]/(32767*.5*.109)
  silent(full,30,40)
  silent(full,45,50)
  // No dips at piece edges or block boundaries inside continuous ambience.
  for(let t=2;t<25;t+=.125)approx(level(t),1)
  for(let t=55;t<66;t+=.125)approx(level(t),1)
  for(const [a,b,rising] of [[25,30,false],[40,42.5,true],[42.5,45,false],[50,54.5,true]]) {
    for(let i=0;i<=100;i++){
      const u=(rising?i:100-i)/100
      approx(level(a+(b-a)*i/100),u*u*(3-2*u))
    }
  }
  assert.equal(full[2*30*hz-2],0)
  assert.equal(full[2*50*hz],0)
  assert.equal(full.at(-2),0)
  // Preview skipped only actual silence, so nothing else should change.
  assert.deepEqual(span(preview,0,30),span(full,0,30))
  assert.deepEqual(span(preview,30,35),span(full,40,45))
  assert.deepEqual(span(preview,35,55),span(full,50,70))
  for(const bins of [out.wave,out.brief]) {
    assert.equal(bins.length,120)
    assert.ok(bins.every(x=>Number.isFinite(x)&&x>0&&x<=1))
  }
  assert.equal(out.wave[60],.03)
  assert.ok(out.wave[44]>out.wave[49])
  // Keep a continuous, full-volume cue through background fades and
  // preview jumps. Only the very edges use a de-click taper.
  const spoken=plan(quiet(5),['breath',15,[['cue',0,1]]],quiet(5))
  const cut=await render({place:'fixture'},spoken,[[6,8.5],[8.5,11],[13,19]])
  const all=await pcm(cut.full,25),edits=await pcm(cut.short,11)
  silent(all,0,5)
  silent(all,20,25)
  for(const [start,end,p] of [[5,20,all],[0,5,edits],[5,11,edits]]){
    for(let n=Math.round(hz*(start+.03));n<hz*(end-.03);n+=128)assert.equal(p[n*2+1],8192)
  }
  approx(level(2.5,edits),level(8.5,all))
  approx(level(3.875,edits),.5*level(9.875,all))
  approx(level(5,edits),0)
  approx(level(6.125,edits),.5*level(14.125,all))
  const long=await render({place:'fixture'},plan(amb(120),quiet(15),amb(90)),[[0,120],[120,135],[135,225]])
  assert.strictEqual(long.full,long.short)
  const data=await pcm(long.full,225)
  silent(data,120,135)
  approx(level(117.5,data),.5)
  approx(level(137.25,data),.5)
  const empty=await render({},plan(quiet(5),quiet(5)),[[0,5]])
  silent(await pcm(empty.full,10),0,10)
  silent(await pcm(empty.short,5),0,5)
  // A per-piece voice clip and an existing Message may play in the same
  // session. Stub only the audio decoder, with the byte selecting the level.
  const reader=()=>({decodeAudioData:async buffer=>{
    const level=new Uint8Array(buffer)[0]/256
    return source(new Float32Array(hz),new Float32Array(hz).fill(level))
  }})
  const personal=renderer(hz,async key=>{
    assert.equal(key,'fixture')
    return bed
  },reader)
  const url=n=>'data:audio/wav;base64,'+Buffer.from([n]).toString('base64')
  const settings={place:'fixture',note:url(64),pieces:[{id:'one',clip:url(8)},{id:'two',clip:url(32)}]}
  const trial=plan(['breath',5,[['@clip/two',1]]],quiet(5),['message',5,[['@note',1]]],['breath',5,[['@clip/one',1]]])
  const mixed=await personal(settings,trial,[[0,5],[10,20]])
  const words=await pcm(mixed.full,20),short=await pcm(mixed.short,15)
  for(const [start,at,n] of [[0,0,32],[10,5,64],[15,10,8]]){
    assert.equal(words[(start+1.5)*2*hz+1],Math.round(32767*n/256*.92))
    assert.deepEqual(span(words,start,start+5),span(short,at,at+5))
  }
  console.log('Full and preview fades passed, including short runs, adjacent cuts, exact silence, custom recordings, voice levels and waveform.')
}
async function recordings() {
  const files=new Map()
  const render=renderer(hz,async name=>{
    if(files.has(name))return files.get(name)
    const buffer=execFileSync('ffmpeg',['-v','error','-i',join(root,'sounds',name+'.mp3'),
      '-f','f32le','-ar',String(hz),'-ac','2','pipe:1'],{maxBuffer:40e6})
    const data=new Float32Array(buffer.buffer,buffer.byteOffset,buffer.byteLength/4)
    const clip=source(data.filter((_,i)=>!(i%2)),data.filter((_,i)=>i%2))
    files.set(name,clip)
    return clip
  })
  function energy(data,a,b) {
    let sum=0
    for(const v of span(data,a,b))sum+=v*v
    return sum
  }
  for(const place of ['rain','lake','snow']){
    const config={place}
    const session=plan(amb(14),quiet(5),amb(14),quiet(5),['breath',16,[['guide/h0',.5,.86]]])
    const {full,short}=await render(config,session,[[0,14],[19,33],[38,54]])
    const audio=await pcm(full,54),preview=await pcm(short,44)
    const baseline=await pcm((await render(config,plan(amb(54)))).full,54)
    silent(audio,14,19)
    silent(audio,33,38)
    const ratio=t=>Math.sqrt(energy(audio,t-.05,t+.05)/energy(baseline,t-.05,t+.05))
    approx(ratio(11.5),.5,.025)
    approx(ratio(21.25),.5,.025)
    approx(ratio(13.5),.028,.015)
    approx(ratio(19.45),.028,.015)
    assert.deepEqual(span(preview,28,44),span(audio,38,54))
    assert.ok(energy(audio,39,42)>energy(baseline,39,42)*2)
    console.log(place,'RMS as a percentage of unfaded ambience, before and after silence',
      [11.5,13.5,19.45,21.25].map(t=>(100*ratio(t)).toFixed(1)))
  }
}
synthetic().then(()=>process.argv.includes('--recordings')&&recordings()).catch(error=>{
  console.error(error)
  process.exitCode=1
})

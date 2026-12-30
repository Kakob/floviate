// node tests/coming-home/voice-track.cjs. Capture uses a fake MediaRecorder. FFmpeg decodes
// the bundled backgrounds and companions, never external audio or microphone.
const fs = require('node:fs')
const assert = require('node:assert/strict')
const path = require('node:path')
const {execFileSync} = require('node:child_process')
const root = path.join(__dirname, '..', '..', 'web', 'public', 'coming-home')
const read = name => fs.readFileSync(path.join(root,name), 'utf8')
const rate = 24000
const audio = data => ({length:data.length, sampleRate:rate, duration:data.length/rate, numberOfChannels:1, getChannelData:() => data})
const phrases = new Function(read('visits.js').split('const lastLine')[0] + 'return phrases')()
const tasks = []
async function loadPart(key) {
  tasks.push(key)
  const f = path.join(root,'sounds',key+'.mp3')
  const b = execFileSync('ffmpeg',['-v','error','-i',f,'-f','f32le','-ar',String(rate),'-ac','1','pipe:1'],{maxBuffer:5e6})
  return audio(new Float32Array(b.buffer,b.byteOffset,b.length/4))
}
const document = new EventTarget(), window = new EventTarget()
let track, latest, granted = 0, released = 0
const navigator = {
  mediaDevices:{getUserMedia:async () => newStream()},
  audioSession:{type:'playback'},
  wakeLock:{request:async () => ({release:async()=>{}})}
}
function newStream(){
  granted++
  const t = track = new EventTarget()
  t.readyState = 'live'
  t.stop = () => { assert.equal(t.readyState,'live'); t.readyState='ended'; released++ }
  const tracks = () => [t]
  return {getAudioTracks:tracks, getTracks:tracks}
}
class Recorder {
  constructor(){ latest=this; this.state='inactive'; this.mimeType='audio/mp4' }
  start(){ this.state='recording'; this.ondataavailable({data:new Blob(['abc'])}) }
  stop(){
    assert.equal(this.state,'recording')
    this.state='inactive'
    queueMicrotask(()=>{
      this.ondataavailable?.({data:new Blob(['def'])})
      this.onstop?.()
    })
  }
}
window.MediaRecorder = Recorder
let data
class Decoder {
  constructor(channels,len,hz){ assert.equal(hz,rate) }
  decodeAudioData(){return audio(data)}
}
window.webkitOfflineAudioContext = Decoder
const Voice = new Function('window','document','navigator','phrases','loadPart',read('voice-track.js')+'; return VoiceTrack')(window,document,navigator,phrases,loadPart)
const flush = () => new Promise(resolve => setImmediate(resolve))

async function testCapture() {
  const results=[], errors=[], ticks=[]
  const opts={seconds:180,onTick:x=>ticks.push(x),onFinish:b=>results.push(b),onError:e=>errors.push(e)}
  const recording=await Voice.capture(opts)
  assert.deepEqual(ticks,[0])
  assert.equal(navigator.audioSession.type,'auto')
  await assert.rejects(Voice.capture(opts),/current recording/)
  recording.stop(); recording.stop()
  await flush()
  assert.equal(navigator.audioSession.type,'playback')
  assert.equal(results[0].type,'audio/mp4')
  assert.equal(await results[0].text(),'abcdef')

  const second=await Voice.capture(opts)
  second.stop(); second.cancel()
  await flush()
  assert.equal(results.length,1)
  await Voice.capture(opts)
  window.dispatchEvent(new Event('pagehide'))
  await flush()
  assert.equal(results.length,1)
  await Voice.capture(opts)
  latest.onerror()
  await flush()
  assert.equal(errors.length,1)
  assert.equal(results.length,1)

  await Voice.capture(opts)
  track.dispatchEvent(new Event('mute'))
  await flush()
  assert.equal(results.length,2)
  await Voice.capture(opts)
  document.hidden=true
  document.dispatchEvent(new Event('visibilitychange'))
  document.hidden=false
  await flush()
  assert.equal(results.length,3)
  await new Promise((resolve,reject)=>Voice.capture({...opts,seconds:.05,onFinish:resolve,onError:reject}).catch(reject))
  const ctrl=new AbortController()
  let allow
  navigator.mediaDevices.getUserMedia=()=>new Promise(resolve=>{allow=resolve})
  const pending=Voice.capture({...opts,signal:ctrl.signal})
  ctrl.abort()
  await assert.rejects(pending,{name:'AbortError'})
  allow(newStream())
  await flush()
  navigator.mediaDevices.getUserMedia=async()=>{throw new DOMException('No','NotAllowedError')}
  await assert.rejects(Voice.capture(opts),/Allow microphone/)
  await assert.rejects(Voice.capture({...opts,seconds:3601}),/one hour/)
  assert.equal(granted,released)
  console.log('Recorder stop, final chunk, cancellation, background, mute, busy, auto-stop, errors and permission lifecycle passed')
}
async function testRender() {
  const blob=()=>new Blob(['test'])
  const source=blob()
  data=new Float32Array(rate*13)
  data.fill(.1,0,12*rate)
  const sampleAt=async(b,t)=>new Int16Array(await b.slice(44+2*rate*t,44+2*rate*t+2).arrayBuffer())[0]
  const check=async(res,seconds)=>{
    URL.revokeObjectURL(res.url)
    assert.equal(res.duration,seconds)
    const view=new DataView(await res.blob.slice(0,44).arrayBuffer())
    assert.equal(view.getUint32(24,true),rate)
    assert.equal(view.getUint16(22,true),1)
    assert.equal(view.getUint32(40,true),seconds*rate*2)
    assert.equal(res.blob.size,44+seconds*rate*2)
  }
  const raw=await Voice.render(source)
  await check(raw,13)
  assert.equal(raw.replyAt,null)
  assert.deepEqual(tasks,[])
  assert.ok(await sampleAt(raw.blob,11)>2000)
  assert.equal(await sampleAt(raw.blob,12.5),0)
  for(const seconds of [180,300,600]) {
    const out=await Voice.render(source,{seconds})
    await check(out,seconds)
    assert.equal(await sampleAt(out.blob,seconds-1),0)
    assert.ok(await sampleAt(out.blob,11)>2000)
    assert.equal(out.recordedSeconds,13)
  }
  assert.deepEqual(tasks,[])
  const loud=async (b,sec)=>new Int16Array(await b.slice(44+2*rate*sec,44+2*rate*(sec+1)).arrayBuffer()).some(v=>Math.abs(v)>10)
  for(const place of ['rain','snow','lake']) {
    const mixed=await Voice.render(source,{ambience:true,place,seconds:180})
    await check(mixed,180)
    assert.ok(await loud(mixed.blob,150))
  }
  for(const reply of ['put','seat','laugh','beside']){
    const res=await Voice.render(source,{reply})
    URL.revokeObjectURL(res.url)
    assert.ok(res.replyAt>12.8 && res.replyAt<13)
    assert.ok(res.replyEnd>res.replyAt && res.duration>=res.replyEnd+.49)
    assert.equal(await sampleAt(res.blob,12.5),0)
    assert.ok(await loud(res.blob,13))
  }
  const padded=await Voice.render(source,{reply:'laugh',seconds:180})
  await check(padded,180)
  assert.ok(padded.replyEnd<25)
  assert.equal(await sampleAt(padded.blob,100),0)
  assert.deepEqual(tasks,['rain','snow','lake','put','seat','laugh','beside','laugh'])
  // The entire recording must survive across block boundaries, including
  // speech just before a full ten-minute cut and the last word before a reply.
  data=new Float32Array(600*rate)
  for(const t of [0,11,179,299,599])data.fill(.15,t*rate,(t+1)*rate)
  const long=await Voice.render(blob(),{seconds:600,reply:'put'})
  URL.revokeObjectURL(long.url)
  assert.equal(long.recordedSeconds,600)
  assert.equal(long.replyAt,600.8)
  assert.ok(long.duration>608)
  for(const t of [0,11,179,299,599]) assert.ok(await sampleAt(long.blob,t+.95)>2000)
  assert.equal(await sampleAt(long.blob,600.5),0)
  assert.ok(await loud(long.blob,601))
  data=new Float32Array(rate*13)
  await assert.rejects(Voice.render(source,{seconds:10}),/longer than your session/)
  await assert.rejects(Voice.render(source,{reply:'rain'}),/different reply/)
  await assert.rejects(Voice.render(source,{place:'put',ambience:true}),/background sound/)
  await assert.rejects(Voice.render({size:200e6}),/180 MB/)
  await assert.rejects(Voice.render(new Blob()),/Record a little/)
  data=new Float32Array(rate)
  await assert.rejects(Voice.render(blob()),/quiet/)
  const ctrl=new AbortController()
  ctrl.abort()
  await assert.rejects(Voice.render(source,{signal:ctrl.signal}),{name:'AbortError'})
  console.log('24 kHz WAV, 3/5/10 minute lengths, all backgrounds, dry narration, silence, optional replies, cancellation and length limits passed')
}
testCapture().then(testRender).catch(e=>{ console.error(e); process.exitCode=1 })

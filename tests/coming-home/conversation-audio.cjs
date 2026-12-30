// node tests/coming-home/conversation-audio.cjs. Add --all-replies to render every bundled response.
// All microphone data is synthetic.
// FFmpeg decodes only the locally bundled replies and ambience.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const {execFileSync} = require('node:child_process')
const root = path.join(__dirname, '..', '..', 'web', 'public', 'coming-home')
const read = name => fs.readFileSync(path.join(root,name),'utf8')
const rate = 24000
const fixture = (seconds=1,level=.1) => new Blob([new Float32Array(Math.round(seconds*rate)).fill(level)])
const buffer = samples => ({length:samples.length,sampleRate:rate,numberOfChannels:1,getChannelData:()=>samples})
class Decoder {
  constructor(channels,length,sampleRate) { assert.equal(sampleRate,rate) }
  async decodeAudioData(raw) { return buffer(new Float32Array(raw)) }
}
const files = new Map(), requests = []
const phrases = new Function(read('visits.js').split('const lastLine')[0]+';return phrases')()
const allowed = new Function('phrases',read('conversation-library.js')+';return ConversationLibrary')(phrases)
async function loadPart(key) {
  requests.push(key)
  assert.ok(allowed.has(key) || ['rain','lake','snow'].includes(key))
  if (!files.has(key)) {
    const mp3 = path.join(root,'sounds',key+'.mp3')
    const raw = execFileSync('ffmpeg',['-v','error','-i',mp3,'-ar',String(rate),'-ac','1','-f','f32le','pipe:1'],{maxBuffer:4e6})
    files.set(key,buffer(new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)))
  }
  return files.get(key)
}
const load = (loader=loadPart) => new Function('window','ConversationLibrary','loadPart',
  read('voice-track.js')+'\n'+read('conversation-audio.js')+'\nreturn ConversationAudio'
)({OfflineAudioContext:Decoder},allowed,loader)

async function check(out) {
  const view = new DataView(await out.blob.slice(0,44).arrayBuffer())
  assert.equal(out.blob.type,'audio/wav')
  assert.equal(view.getUint32(24,true),rate)
  assert.equal(view.getUint16(22,true),1)
  assert.equal(view.getUint16(34,true),16)
  assert.equal(view.getUint32(4,true),out.blob.size-8)
  assert.equal(view.getUint32(40,true),out.blob.size-44)
  assert.equal(out.blob.size,44+Math.round(out.duration*rate)*2)
}
async function run() {
  const mixer = load()
  const a = {blob:fixture(2.5,.04),reply:'seat'}
  const b = {blob:fixture(1.25,-.2),reply:'talk/june3'}
  assert.deepEqual(await mixer.inspect(a.blob),{duration:2.5})
  assert.equal((await mixer.inspect(fixture(60.25))).duration,60.25)
  await assert.rejects(mixer.inspect(fixture(60.6)),/60 seconds/)
  await assert.rejects(mixer.inspect(fixture(2,0)),/quiet/)
  await assert.rejects(mixer.inspect(fixture(.05)),/quiet/)
  await assert.rejects(mixer.render([]),/eight/)
  await assert.rejects(mixer.render(Array(9).fill(a)),/eight/)
  await assert.rejects(mixer.render([a,{...b,reply:'../../file'}]),/reply/)
  await assert.rejects(mixer.render([a,{...b,blob:new Blob()}]),/voice/)
  await assert.rejects(mixer.render([a],{place:'seat'}),/background/)
  for (const gap of [-1,61,NaN]) await assert.rejects(mixer.render([a],{gap}),/pause/)
  assert.deepEqual(requests,[])

  const custom = {kind:'device',feel:'belong',voice:'local-id',name:'Test',rate:.9,text:'I saved a seat for you.'}
  assert.deepEqual(allowed.get(custom),custom)
  for(const fail of [{kind:'url'},{text:' '},{text:'x'.repeat(281)},{rate:Infinity},{rate:0},{voice:null},{name:''},{feel:'__proto__'}]){
    await assert.rejects(mixer.render([{...a,reply:{...custom,...fail}}]),/reply/)
  }
  const privateMix = load(key=>assert.fail('Unexpected audio request '+key))
  const device = await privateMix.render([{...a,reply:custom}],{ambience:false})
  const slot = device.cues[1]
  assert.deepEqual(slot.speech,custom)
  assert.equal(slot.start,5)
  assert.ok(slot.end>slot.start+1)
  const frames = new Int16Array(await device.blob.slice(44).arrayBuffer())
  assert.ok(frames.subarray(slot.start*rate).every(n=>n===0))
  const mixed = await load(key=>{assert.equal(key,'seat');return buffer(new Float32Array(rate).fill(.1))})
    .render([a,{...a,reply:custom},a],{gap:.5,ambience:false})
  assert.deepEqual(mixed.cues.map(c=>!!c.speech),[false,false,false,true,false,false])
  assert.equal(mixed.cues[4].start,mixed.cues[3].end+.5)
  assert.deepEqual(requests,[])

  const dry = await mixer.render([a,b],{ambience:false,gap:.75})
  await check(dry)
  assert.deepEqual(requests,['seat','talk/june3'])
  const {cues} = dry
  assert.deepEqual(cues.map(c=>[c.turn,c.role]),[[0,'me'],[0,'reply'],[1,'me'],[1,'reply']])
  const expected = [2.5,files.get(a.reply).length/rate,1.25,files.get(b.reply).length/rate]
  assert.equal(cues[0].start,1)
  assert.equal(dry.duration,cues.at(-1).end+2)
  const values = new Int16Array(await dry.blob.slice(44).arrayBuffer())
  const at = t => Math.round(rate*t)
  for (const [i,cue] of cues.entries()) {
    const l = at(cue.start), r = at(cue.end)
    assert.equal(r-l,at(expected[i]))
    assert.equal(values[l],0)
    assert.equal(values[r-1],0)
    assert.ok(values.subarray(l,r).some(x=>Math.abs(x)>1000))
    if (i) {
      const prev = at(cues[i-1].end)
      assert.equal(l-prev,at(.75))
      assert.ok(values.subarray(prev,l).every(x=>x===0))
    }
  }
  assert.ok(values[at(3.25)]>3000)
  assert.equal(values[at(3.25)],-values[at(cues[2].start+.4)])
  for (const place of ['lake','rain','snow']) {
    const wet = await mixer.render([{blob:fixture(34),reply:'laugh'}],{place})
    await check(wet)
    const samples = new Int16Array(await wet.blob.slice(44).arrayBuffer())
    assert.equal(samples[0],0)
    assert.equal(samples.at(-1),0)
    assert.ok(samples.slice(at(35.1),at(36.4)).some(v=>Math.abs(v)>15))
    assert.equal(wet.cues[1].start,36.5)
  }
  const long = await mixer.render(Array(8).fill({blob:fixture(60),reply:'put'}),{gap:0,ambience:false})
  await check(long)
  assert.equal(long.cues.length,16)
  assert.ok(long.duration>480)
  assert.equal(long.cues[14].end,long.cues[15].start)
  const keys = new Set(), levels = []
  for (const mood of ['relief','joy','belong']) {
    for (const voice of Object.keys(allowed.voices)) {
      const choices = allowed.choices(mood,voice)
      assert.ok(choices.length>=3)
      for (const {key} of choices) {
        assert.ok(allowed.has(key))
        assert.ok(fs.statSync(path.join(root,'sounds',key+'.mp3')).size>1000)
        keys.add(key)
      }
      if (process.argv.includes('--all-replies')) {
        const mix = await mixer.render(choices.map(({key})=>({blob:a.blob,reply:key})),{ambience:false})
        await check(mix)
        assert.equal(mix.cues.length,choices.length*2)
        const pcm = new Int16Array(await mix.blob.slice(44).arrayBuffer())
        for (const cue of mix.cues.filter(c=>c.role==='reply')) {
          const samples = pcm.subarray(at(cue.start),at(cue.end))
          const rms = Math.sqrt(samples.reduce((sum,v)=>sum+v*v,0)/samples.length)/32767
          assert.ok(rms>.025 && rms<.13,choices[cue.turn].key+' has unusual RMS '+rms)
          levels.push(rms)
        }
      }
    }
  }
  if (process.argv.includes('--all-replies')) {
    assert.equal(keys.size,levels.length)
    console.log('Decoded and rendered '+keys.size+' distinct replies. RMS range',Math.min(...levels),Math.max(...levels))
  }
  const ctrl = new AbortController(), signal = ctrl.signal
  const interrupted = load(async key=>{ctrl.abort();return loadPart(key)})
  await assert.rejects(interrupted.render([a],{signal,ambience:false}),{name:'AbortError'})
  await assert.rejects(mixer.render([a],{signal}),{name:'AbortError'})
  await assert.rejects(mixer.inspect(a.blob,{signal}),{name:'AbortError'})
  const unavailable = load(async()=>{throw Error('offline')})
  await assert.rejects(unavailable.render([a],{ambience:false}),/connection/)
  console.log('Conversation audio passed. Turn validation, 60s takes, eight exchanges, real reply files, three backgrounds, timing, levels, WAV and cancellation.')
}
run().catch(e=>{console.error(e);process.exitCode=1})

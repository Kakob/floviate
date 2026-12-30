// Synthetic audio and a stubbed installed-model API only. No microphone,
// network, accounts, or special hardware are needed for these checks.
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict')
const root=path.join(__dirname, '..', '..', 'web', 'public', 'coming-home')
const read=name=>fs.readFileSync(path.join(root,name),'utf8')
const phrases=new Function(read('visits.js').split('const lastLine=')[0]+';return phrases')()
class AudioBuffer{
  constructor({sampleRate=24000,numberOfChannels=1,length}){
    this.sampleRate=sampleRate;this.numberOfChannels=numberOfChannels;this.length=length
    this.data=Array.from({length:numberOfChannels},()=>new Float32Array(length))
  }
  getChannelData(i){return this.data[i]}
}
const sound=(segments,tail=0,channels=1)=>{
  const unit=24000
  const track=new AudioBuffer({numberOfChannels:channels,length:(segments.at(-1)[1]+tail)*unit})
  const pcm=track.getChannelData(channels-1)
  for(const [start,end] of segments)for(let i=Math.round(start*unit);i<end*unit;i++)pcm[i]=.15*Math.sin(2*Math.PI*449*i/unit)
  return track
}
const flow=sound([[0,3]]),pauses=sound([[0,1.5],[3,4.25]],10,2)
const decode=async buffer=>buffer
const load=(window={},decoder=decode,timer=setTimeout)=>new Function('window','VoiceTrack','phrases','setTimeout',
  read('companion.js')+';return Companion')(window,{decode:decoder},phrases,timer)
async function run(){
  const offline=load()
  for(const feel of ['relief','joy','belong']){
    const x=await offline.choose(flow,{feel}),y=await offline.choose(pauses,{feel})
    assert.equal(x.method,'pace');assert.equal(y.method,'pace')
    assert.notEqual(x.key,y.key);assert.match(y.reason,/pauses/)
    assert.ok(phrases[x.key]&&phrases[y.key])
    const silence=await offline.choose(new AudioBuffer({length:48000}),{feel})
    assert.equal(silence.method,'feeling')
    assert.ok(phrases[silence.key])
  }
  const broken=load({},async()=>{throw Error('decoder not available')})
  assert.equal((await broken.choose(flow,{feel:'__proto__'})).method,'feeling')
  const cases={
    'I’m so tired':'evening','I want to BELONG.':'seat','I’ve got it':'put',
    'I laughed out loud!':'laugh','Could you listen?':'beside','A moment of peace':'nothing',
    'Can someone help me carry this?':'put','I’m home.':'key','I love you.':'together'
  }
  let calls=0
  const wordsOnly=load({},()=>{calls++;return flow})
  for(const [words,key] of Object.entries(cases)){
    const answer=await wordsOnly.choose(flow,{words})
    assert.equal(answer.method,'words',words)
    assert.equal(answer.key,key,words)
    assert.ok(!answer.reason.includes(words))
  }
  assert.equal(calls,0)
  const unknown=await offline.choose(flow,{words:'Even the light changed.'})
  assert.equal(unknown.method,'pace')
  assert.match(unknown.reason,/No matching keyword/)
  for(const key of Object.keys(phrases)){
    assert.ok(fs.statSync(path.join(root,'sounds',key+'.mp3')).size>1000)
  }
  const tail=sound([[0,17]],25,2)
  let create=0,destroy=0,options,content,output='{"key":"turn"}',checked,called
  const api={
    async availability(opts){options=opts;return 'available'},
    async create({signal,...opts}){
      create++
      checked=opts
      return {
        async prompt(prompt,params){
          called={...params,signalMatches:signal===params.signal}
          content=prompt[0].content
          return output
        },
        destroy(){destroy++}
      }
    }
  }
  const ai=load({AudioBuffer,LanguageModel:api})
  const result=await ai.choose(tail,{feel:'joy'})
  assert.equal(result.method,'model')
  assert.equal(result.key,'turn')
  assert.equal(destroy,1)
  assert.deepEqual(checked,options)
  assert.ok(options.expectedInputs.some(x=>x.type==='audio'))
  assert.equal(content[1].type,'audio')
  const excerpt=content[1].value
  assert.equal(excerpt.sampleRate,16000);assert.equal(excerpt.numberOfChannels,1)
  assert.ok(excerpt.length<=16000*12)
  assert.ok(excerpt.getChannelData(0).some(v=>Math.abs(v)>.04))
  assert.match(content[0].value,/Joy/)
  assert.ok(called.signalMatches)
  assert.deepEqual(called.responseConstraint.properties.key.enum,[...Object.keys(phrases),'skip'])
  for(output of ['{}','{"key":"__proto__"}','{"key":"skip"}','{"key":"toString"}','bad JSON']){
    assert.equal((await ai.choose(flow)).method,'pace')
  }
  assert.equal(create,destroy)
  const before=create
  for(const state of ['downloadable','downloading','unavailable']){
    const unready=load({AudioBuffer,LanguageModel:{...api,availability:async()=>state}})
    assert.equal((await unready.choose(flow)).method,'pace')
  }
  assert.equal(create,before)
  const failed=load({AudioBuffer,LanguageModel:{...api,create:async()=>{throw Error('unavailable')}}})
  assert.equal((await failed.choose(flow)).method,'pace')
  const ac=new AbortController()
  ac.abort()
  await assert.rejects(ai.choose(flow,{signal:ac.signal,words:'hi'}),{name:'AbortError'})
  const controller=new AbortController()
  let unblock,late=0
  const pending=load({AudioBuffer,LanguageModel:{...api,create:async()=>new Promise(resolve=>{unblock=resolve})}})
  const cancelled=pending.choose(flow,{signal:controller.signal})
  await new Promise(resolve=>setImmediate(resolve))
  controller.abort()
  await assert.rejects(cancelled,{name:'AbortError'})
  unblock({destroy(){late++}})
  await new Promise(resolve=>setImmediate(resolve))
  assert.equal(late,1)
  const slow=load({AudioBuffer,LanguageModel:{...api,availability:()=>new Promise(()=>{})}},decode,fn=>setTimeout(fn,5))
  assert.equal((await slow.choose(flow)).method,'pace')
  console.log('Companion passed • keyword matching, pauses and silence, three feelings, bounded local audio, model guardrails and cancellation')
}
run().catch(err=>{console.error(err);process.exitCode=1})

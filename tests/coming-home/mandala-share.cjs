// Run node tests/coming-home/mandala-share.cjs without network, audio or a camera.
const assert=require('node:assert/strict')
const path=require('node:path'),fs=require('node:fs')
const root=path.resolve(__dirname,'../../web/public/coming-home/mandala')
const read=file=>fs.readFileSync(path.join(root,file),'utf8')
const practice=read('practice.js')
const controller=['lakeFile','studioFile','studioCues','stepView','makeSteps'].map(name=>{
  const start=practice.indexOf('function '+name+'(')
  return practice.slice(start,practice.indexOf('\n}',start)+2)
}).join('\n')
const html=read('index.html')
const dom={topic:{value:''},ambience:{value:'lake'},finished:{hidden:true}}
for(const id of ['shareSetup','shareLive','shareFinished']){
  assert(html.includes('id="'+id+'"'))
  dom[id]={}
}
let spec,url='',missing=false
const signal=new AbortController().signal
const fetch=async path=>{
  url=path
  return {ok:!missing,blob:async()=>new Blob([new Uint8Array(1500)],{type:'audio/mpeg'}),
    arrayBuffer:async()=>new ArrayBuffer(100)}
}
const starts=[]
class FakeOffline{
  constructor(channels,count,rate){
    assert.equal(channels,1);assert.equal(rate,24000)
    this.currentTime=0;this.frames=count;this.destination={}
  }
  decodeAudioData(){return {duration:8}}
  createBufferSource(){return {connect(){},start(t){starts.push(t)},stop(){}}}
  createGain(){return {gain:{setValueAtTime(){},linearRampToValueAtTime(){}},connect(){}}}
  startRendering(){return {getChannelData:()=>new Float32Array(this.frames)}}
}
const win={FloviateShare:{open:s=>{spec=s}},OfflineAudioContext:FakeOffline}
const build=new Function('window','byId','fetch',[
  read('journeys.js'),read('points.js'),read('studio.js'),controller,
  "let goal,point,seconds,chosenVoice,playing,muted,active,still=false,preferredView='mandala',elapsed=1300",
  "const recorded=()=>chosenVoice==='studio',reflections={},pause=()=>{playing=false}",
  read('share-practice.js'),
  "return (g,p,d,voice='studio',mute=false,live=false)=>{goal=journeys[g];point=p;seconds=d;chosenVoice=voice;muted=mute;playing=active=live;return ()=>playing}"
].join('\n'))(win,id=>dom[id],fetch)
async function run(){
  let n=0
  for(let g=0;g<7;g++)for(let p=0;p<=15;p++)for(const d of p?[60]:[90,180,300]){
    build(g,p,d)
    dom.topic.value='private $&'
    dom.shareSetup.onclick()
    assert.equal(spec.kind,'mandala');assert.equal(spec.duration,d)
    assert.equal(spec.cues[0].start,0);assert.equal(spec.cues.at(-1).end,d)
    assert.equal(spec.visual.trail.length,p?3:6)
    assert(spec.cues.some(c=>c.text.includes('private $&')))
    assert(spec.requiresCaptions&&spec.privateItems.length===1)
    assert(!spec.title.includes('private'))
    assert.equal((await spec.audio(signal)).type,'audio/mpeg')
    assert(url.startsWith('listen/'+(p?'p'+p+'-':'j-'))&&!url.includes('private'))
    n++
  }
  assert.equal(n,126)
  dom.topic.value=''
  const playing=build(2,3,60,'studio',true,true)
  dom.shareLive.onclick()
  assert(!playing());assert.equal(spec.position,1.3)
  assert.equal(await spec.audio(signal),null)
  build(0,0,90,'device')
  dom.ambience.value=''
  dom.shareSetup.onclick()
  assert(spec.requiresCaptions);assert.equal(await spec.audio(signal),null)
  build(1,2,60)
  dom.ambience.value='rain'
  dom.finished.hidden=false
  dom.shareFinished.onclick()
  assert.equal(spec.position,0)
  assert(!spec.requiresCaptions&&!spec.privateItems.length)
  const audio=await spec.audio(signal)
  assert.equal(audio.type,'audio/wav');assert.equal(audio.size,60*24000*2+44)
  assert.equal(await audio.slice(0,4).text(),'RIFF')
  assert.deepEqual(starts,[.5,20.5,46.5,0])
  console.log('Passed 126 Mandala replay choices, private text, mute, device captions and custom background rendering')
}
run().catch(e=>{console.error(e);process.exitCode=1})

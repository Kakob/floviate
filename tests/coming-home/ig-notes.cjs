// A clock and Web Audio graph double verify timing without a microphone.
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const root=path.resolve(__dirname,'../../web/public/coming-home/flight')
const script=fs.readFileSync(path.join(root,'notes.js'),'utf8').replace(/^import .*$/gm,'').replace(/^export /gm,'')
const events=[],elements={}
let frame,fetches=0
const context={
  currentTime:1.5,state:'running',destination:{},
  async decodeAudioData(bytes){assert.ok(bytes.length>10000);return {}},
  createBufferSource(){
    return {connect(){},disconnect(){},playbackRate:{},start(t){this.at=t;events.push(this)},stop(t=0){this.until=t}}
  },
  createGain(){return {connect(){},disconnect(){},gain:{setValueAtTime(){},linearRampToValueAtTime(){},cancelScheduledValues(){}}}}
}
const api=vm.runInNewContext(script+'\n;({noteName,prepareNotes,playNote,stopNotes,melodyMarkup,connectMelody})',{
  unlockAudio:()=>context,
  fetch:async file=>{fetches++;return {ok:true,arrayBuffer:async()=>fs.readFileSync(path.join(root,file))}},
  document:{getElementById:id=>elements[id]??={dataset:{},setAttribute(k,x){this[k]=x}}},
  requestAnimationFrame:fn=>{frame=fn}
})
async function run(){
  api.prepareNotes();api.playNote(0)
  await new Promise(res=>setImmediate(res))
  assert.equal(events.length,0,'no delayed playback')
  const names=[]
  for(let i=0;i<11;i++){
    names.push(api.noteName(i));api.playNote(i)
  }
  assert.equal(new Set(names).size,11)
  assert.equal(events.length,11)
  const hz=events.map(n=>Math.round(n.playbackRate.value*392))
  assert.deepEqual(hz,[220,277,330,247,370,554,440,659,494,740,880])
  api.stopNotes()
  assert.ok(events.every(n=>n.until<=1.56),'stop tails on mute')
  assert.equal(api.melodyMarkup([false,false]),'')
  const hits=[false,true,false,true,true,false]
  assert.match(api.melodyMarkup(hits),/Play my melody/)
  const stop=api.connectMelody(hits)
  await elements.melody.onclick()
  assert.equal(fetches,1,'reuse instrument')
  assert.equal(elements.melodyLabel.textContent,'Stop melody')
  assert.deepEqual(events.slice(11).map(n=>Math.round(n.at*100)),[155,243,287],'start at first hit, keep internal rests')
  context.currentTime=1.6;frame()
  assert.equal(elements.tone1.dataset.current,'true')
  context.currentTime=2.1;frame()
  assert.equal(elements.tone2.dataset.current,'false')
  stop()
  assert.ok(events.slice(11).every(n=>n.until<=2.16),'cancel scheduled sources on exit')
  assert.equal(elements.melodyLabel.textContent,'Play my melody')
  await elements.melody.onclick()
  context.currentTime+=8;frame()
  assert.equal(elements.melodyLabel.textContent,'Play my melody')
  console.log('11 distinct notes, hit-only replay, rests, mute, cancellation and finish passed.')
}
run().catch(err=>{console.error(err);process.exitCode=1})

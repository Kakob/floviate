// Playback and preference handling are independent of the flight clock.
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const assert=require('node:assert/strict')
const dir=path.resolve(__dirname,'../../web/public/coming-home/flight')
const code=fs.readFileSync(path.join(dir,'chime.js'),'utf8').replace(/^export /gm,'')
const wait=()=>new Promise(resolve=>setImmediate(resolve))
let start=0,stop=0,requests=0,disabled=false,allow=true
class Context{
  state='suspended';currentTime=1.5
  async resume(){this.state='running'}
  async decodeAudioData(bytes){assert.ok(bytes.length>1000);return {}}
  createBufferSource(){return {connect(){},disconnect(){},start(){start++},stop(){stop++;this.onended()}}}
  createGain(){return {connect(){},disconnect(){},gain:{value:1,setValueAtTime(){},linearRampToValueAtTime(){}}}}
}
const setup=(AudioContext=Context)=>vm.runInNewContext(code+'\n;({connectChime,prepareChime,playChime,hushChime})',{
  window:{AudioContext},localStorage:{
    getItem(){return disabled?'off':'on'},setItem(k,v){disabled=v==='off'}
  },
  fetch:async file=>{requests++;return {ok:allow,arrayBuffer:async()=>fs.readFileSync(path.join(dir,file))}}
})
async function run(){
 const api=setup(),field={}
 api.connectChime(field)
 assert.ok(field.checked)
 api.prepareChime();api.playChime()
 await wait()
 assert.equal(start,0,'never play late after a slow load')
 api.playChime();api.playChime()
 assert.equal(start,1)
 api.hushChime()
 assert.equal(stop,1)
 field.checked=false;field.onchange()
 api.playChime()
 assert.equal(start,1)
 const next=setup()
 next.connectChime(field);assert.equal(field.checked,false)
 next.prepareChime()
 assert.equal(requests,1,'do not fetch a disabled chime')
 field.checked=true;field.onchange()
 allow=false;next.prepareChime();await wait();next.playChime()
 assert.equal(start,1)
 const unsupported=setup(null)
 unsupported.prepareChime();unsupported.playChime()
 assert.equal(start,1)
 console.log('Cue decoding, fade, off setting, slow loads and unavailable audio passed.')
}
run().catch(err=>{console.error(err);process.exitCode=1})

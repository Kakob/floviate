// node tests/coming-home/device-speech.cjs. Deterministic browser and clock substitutes.
// This never starts a microphone, uses a real speech service, or makes requests.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const root = path.join(__dirname, '..', '..', 'web', 'public', 'coming-home')
const code=fs.readFileSync(path.join(root,'device-speech.js'),'utf8')
const load=new Function('window','setTimeout','clearTimeout',code+'; return DeviceSpeech')
const timers=new Map()
let seq=0
const use=window=>load(window,(fn,ms)=>{timers.set(++seq,{fn,ms});return seq},id=>timers.delete(id))
function next(){
  const [id,{fn,ms}]=timers.entries().next().value
  timers.delete(id);fn()
  return ms
}
const absent=use({})
assert.equal(absent.available(),false)
assert.deepEqual(absent.voices(),[])
let unsupported=0
absent.subscribe(list=>{assert.deepEqual(list,[]);unsupported++})()
assert.equal(absent.speak({text:'Hi'},{onError:e=>{assert.ok(e instanceof Error);unsupported++}}),false)
assert.equal(unsupported,2)
assert.equal(timers.size,0)
assert.equal(use({get speechSynthesis(){throw Error()}}).available(),false)
assert.deepEqual(use().voices(),[])

const v=(name,lang,uri=name)=>({name,lang,voiceURI:uri,localService:true,default:false})
const local=v('Ari','en-US')
const french=v('Zoe','fr_CA'),other=v('Aaron','fr-FR')
const defaultVoice={...v('Cal','it-IT'),default:true}
const mandarin=v('玲','zh-CN'),british=v('Ari','en-GB'),duplicate={...local}
const remote={...v('Cloud','fr-CA'),localService:false,default:true}
const unclear={...v('Unknown','fr-CA'),localService:undefined}
const list=[remote,mandarin,local,other,defaultVoice,unclear,french,british,duplicate]
let inventory=[], requests=[],stopped=0,events=[],listener,resumes=0
class Utterance {constructor(text){this.text=text}}
const synth={
  getVoices:()=>inventory,
  speak(line){requests.push(line)},
  cancel(){stopped++;requests.at(-1)?.onerror?.({error:'canceled'})},
  addEventListener(name,fn){assert.equal(name,'voiceschanged');listener=fn},
  removeEventListener(name,fn){assert.equal(fn,listener);listener=null},
  resume(){resumes++;this.paused=false}
}
const win={speechSynthesis:synth,SpeechSynthesisUtterance:Utterance,navigator:{language:'fr-CA'}}
const api=use(win)
assert.ok(api.available())
const seen=[]
const unsub=api.subscribe(voices=>seen.push(voices))
assert.deepEqual(seen,[[]])
next()
inventory=list
next()
assert.equal(seen.length,2)
assert.deepEqual(seen[1],[defaultVoice,french,other,british,local,mandarin])
const key=api.key(local)
assert.notEqual(api.key(british),key)
assert.equal(api.key(duplicate),key)
assert.equal(api.resolve(key),local)
assert.equal(api.resolve(api.key(remote)),null)
assert.equal(api.resolve(api.key(unclear)),null)
inventory=[...list].reverse()
listener()
assert.equal(seen.length,2)
inventory=[local]
listener()
assert.deepEqual(seen.at(-1),[local])
let retries=0
while(timers.size){next();assert.ok(++retries<10)}
const stale=listener
unsub()
inventory=list;stale()
assert.equal(seen.length,3)
assert.equal(listener,null)
api.subscribe(()=>{})()
assert.equal(timers.size,0)

const options={text:'  I saved you a seat.  ',voice:key,rate:.85}
const callbacks={
  onStart:()=>events.push('start'),onEnd:()=>events.push('end'),
  onError:e=>{assert.ok(e instanceof Error);events.push('error')}
}
for(const invalid of [{voice:api.key(remote)},{voice:null},{text:'  '},{text:'A'.repeat(281)},{rate:.74},{rate:1.26},{rate:NaN}]){
  assert.equal(api.speak({...options,...invalid},callbacks),false)
  assert.deepEqual(events.splice(0),['error'])
}
assert.equal(requests.length,0)
synth.paused=true
assert.ok(api.speak(options,callbacks))
const first=requests[0]
assert.equal(first.voice,local)
assert.equal(first.lang,'en-US')
assert.equal(first.rate,.85)
assert.equal(first.text,options.text.trim())
assert.equal(resumes,1)
const late=[first.onstart,first.onend,first.onerror]
first.onstart();first.onstart()
assert.deepEqual(events.splice(0),['start'])
assert.equal(timers.size,1)
assert.ok(api.speak({...options,text:'A'.repeat(280),rate:.75},callbacks))
assert.equal(stopped,1)
late.forEach(fn=>fn())
assert.equal(events.length,0)
const second=requests[1]
const end=second.onend
second.onstart();end();end()
assert.deepEqual(events.splice(0),['start','end'])
assert.equal(timers.size,0)
api.speak(options,callbacks)
const error=requests.at(-1).onerror
api.cancel();api.cancel();error()
assert.equal(stopped,2)
assert.equal(events.length,0)
assert.equal(timers.size,0)
api.speak(options,callbacks)
requests.at(-1).onerror({error:'not-allowed'})
assert.deepEqual(events.splice(0),['error'])
assert.equal(timers.size,0)
api.speak(options,callbacks)
assert.equal(next(),12000)
api.speak(options,callbacks)
requests.at(-1).onstart()
assert.equal(next(),120000)
assert.deepEqual(events.splice(0),['error','start','error'])
inventory=[{...local,localService:false}]
assert.equal(api.speak(options,callbacks),false)
assert.deepEqual(events.splice(0),['error'])
inventory=list
synth.speak=()=>{throw Error()}
assert.equal(api.speak(options,callbacks),false)
assert.deepEqual(events.splice(0),['error'])
assert.equal(timers.size,0)
synth.getVoices=()=>{throw Error()}
assert.deepEqual(api.voices(),[])
console.log('Device speech passed. Local selection, late voices, cleanup, speed, length, missing voices, event races and timeouts.')

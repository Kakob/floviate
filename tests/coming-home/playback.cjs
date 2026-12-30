// Exercise install() with a simulated media element. Exercise renderPieces separately in replay-audio.cjs.
const fs=require('fs'), assert=require('assert/strict'),path=require('path')
const root=path.join(__dirname, '..', '..', 'web', 'public', 'coming-home')
const scripts=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script\s+src="([^"]+)"/g)].map(x=>x[1].split('?')[0]).filter(f=>!['light.js','waves.js'].includes(f)).map(f=>{
  const s=fs.readFileSync(path.join(root,f),'utf8')
  if(f==='player.js')return s.split("$('prev').onclick=")[0]
  if(f==='note.js')return s.split('const panel=')[0]
  if(f==='builder.js')return s.split('setupMix()')[0]
  return s
})
const header=`
let calls=0
const fakeAudio={currentTime:0,readyState:4,paused:true,pause(){this.paused=true},async play(){calls++;this.paused=false;this.onplaying?.()},load(){this.currentTime=0;this.error=null},getAttribute(k){return this[k]},removeAttribute(k){delete this[k]}}
const buttons={}
const navigator={},window={addEventListener(){}},document={getElementById(id){return id==='audio'?fakeAudio:(buttons[id]??={})},querySelectorAll(){return[]},addEventListener(){}},localStorage={getItem(){return null},setItem(){}}
const lightField=()=>({}),matchMedia=()=>({})
`
new Function("assert",header+"\n"+scripts.join('\n')+"\nreturn ("+exercise.toString()+")()")(assert)
async function exercise(){
  let renders=0
  renderPieces=async()=>{renders++;return {full:new Blob([]),short:new Blob([]),wave:[]}}
  showSession=x=>{playingView=x}
  busy=x=>ready=!x
  paint=drawWave=controls=notice=()=>{}
  update=t=>progress=t
  failed=()=>{throw new Error('Unexpected failure')}

  play.classList={remove(){},add(){}}
  const defaultVisit=restore(firstVisit('relief',blank))
  const withCount=n=>arranged(defaultVisit,resizedPieces('scene',n,defaultVisit.pieces))
  for(const preview of [true,false])for(const paused of [true,false]){
    await install(withCount(6))
    short=preview;playingView=true;audio.paused=paused
    const scene=plan.preview.find(x=>isScene(x)&&x.ordinal===2)
    audio.currentTime=preview?scene.start+5:135
    progress=audio.currentTime-.1
    const start=renders
    await Promise.all([install(withCount(0),{keep:true}),install(withCount(5),{keep:true})])
    assert.equal(renders,start+1)
    assert.equal(short,false)
    assert.equal(progress,103)
    assert.equal(audio.currentTime,103)
    assert.equal(audio.paused,paused)
    assert.equal(playingView,true)
    await install(withCount(6),{keep:true,history:false})
    assert.equal(audio.currentTime,130)
    assert.equal(audio.paused,paused)
    audio.currentTime=135.783
    await install({...prefs,pieces:prefs.pieces.map((x,i)=>i?x:{...x,seconds:x.seconds+5})},{keep:true})
    assert.equal(audio.currentTime,140.783)
    assert.equal(audio.paused,paused)
  }
  const modes=[]
  globalThis.FloviatePerf={mix:(ms,mode)=>{assert.ok(ms>=0);modes.push(mode)}}
  const standard=()=>introVisit('relief',3)
  const before=renders
  await install(standard())
  assert.equal(source,'intro-audio/relief-180.mp3')
  assert.equal(renders,before)
  assert.match($('download').download,/\.mp3$/)
  setAudio(true)
  assert.equal(audio.src,'intro-audio/relief-180-preview.mp3')
  await start()
  audio.currentTime=12.34
  audio.error={code:4}
  await audio.onerror()
  assert.equal(renders,before+1)
  assert.match(source,/^blob:/)
  assert.match($('download').download,/\.wav$/)
  assert.equal(audio.currentTime,12.34)
  assert.equal(audio.paused,false)
  assert.equal(short,true)
  assert.equal(recoverStream(true),undefined,'no retry loop')
  const a={...standard(),place:'lake'},b={...standard(),place:'snow'}
  await install(a)
  await install(b)
  const aCount=renders
  await install(a,{keep:true,history:false})
  assert.equal(renders,aCount,'undo reused the previous render')
  assert.equal(modes.at(-1),'cached')
  await install({...a,words:'private'})
  assert.equal(undoAudio,null)
  assert.equal(modes.at(-1),'mix')
  await install(standard())
  jump(94)
  audio.currentTime=0
  await audio.onseeked()
  assert.equal(audio.currentTime,94,'recover a silently clamped seek')
  assert.equal(audio.paused,true,'recovery does not resume a paused session')
  assert.equal(modes.at(-1),'mix')
  // A late fallback must never replace or resume a more recent selection.
  await install(standard())
  let done
  renderPieces=()=>new Promise(resolve=>done=resolve)
  const late=recoverStream(true)
  await install(introVisit('joy',5))
  done({})
  await late
  assert.equal(source,'intro-audio/joy-300.mp3')
  assert.equal(audio.paused,true)
  assert.equal(modes.at(-1),'preset')
  delete globalThis.FloviatePerf
  console.log('Passed preview/full × paused/playing × rapid edit + undo + exact offsets', {renders,calls})
}

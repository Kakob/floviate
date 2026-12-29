// Exercise install() with a simulated media element. Exercise renderPieces separately in replay-audio.cjs.
const fs=require('fs'), assert=require('assert/strict'),path=require('path')
const root=path.join(__dirname,'..','..','web','public','coming-home')
const scripts=[...fs.readFileSync(path.join(root,'index.html'),'utf8').matchAll(/<script\s+src="([^"]+)"/g)].map(x=>x[1].split('?')[0]).filter(f=>!['light.js','waves.js'].includes(f)).map(f=>{
  const s=fs.readFileSync(path.join(root,f),'utf8')
  if(f==='player.js')return s.split('play.onclick=')[0]
  if(f==='note.js')return s.split('const panel=')[0]
  if(f==='builder.js')return s.split('setupMix()')[0]
  return s
})
const header=`
let calls=0
const fakeAudio={currentTime:0,readyState:4,paused:true,pause(){this.paused=true},async play(){calls++;this.paused=false},load(){this.currentTime=0},removeAttribute(){}}
const navigator={},window={addEventListener(){}},document={getElementById(id){return id==='audio'?fakeAudio:{}},querySelectorAll(){return[]},addEventListener(){}},localStorage={getItem(){return null},setItem(){}}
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
  console.log('Passed preview/full × paused/playing × rapid edit + undo + exact offsets', {renders,calls})
}

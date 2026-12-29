// Exercise the actual row buttons, transport events and session order
// controls with a minimal in-memory DOM and a deterministic media clock.
const fs=require('node:fs'), path=require('node:path'), assert=require('node:assert/strict')
const read=name=>fs.readFileSync(path.join(__dirname,'..','..','web','public','coming-home',name),'utf8')
const scripts=[...read('index.html').matchAll(/<script\s+src="([^"]+)"/g)].map(m=>m[1].split('?')[0])
  .filter(f=>!['light.js','waves.js'].includes(f)).map(f=>{
    const s=read(f)
    if(f==='player.js')return s.split('async function dropFavorite')[0]
    if(f==='note.js')return s.split('const panel=')[0]
    if(f==='builder.js')return s.split(/^setupMix\(\)\s*$/m)[0]
    return s
  })
class Element {
  constructor(name){
    this.name=name
    this.children=[]
    this.attrs={}
    this.className=''
    this.dataset={}
    this.style={setProperty:(key,x)=>this.style[key]=x}
    this.classList={toggle:(key,on)=>this.attrs[key]=!!on,remove:()=>{},add:()=>{}}
  }
  append(...nodes){for(const node of nodes){this.children.push(node);node.parent=this}}
  replaceChildren(...nodes){this.children=[];this.append(...nodes)}
  remove(){this.parent.children=this.parent.children.filter(x=>x!==this)}
  setAttribute(k,v){this.attrs[k]=String(v)}
  removeAttribute(k){delete this.attrs[k]}
  getAttribute(k){return this.attrs[k]}
  querySelector(sel){
    for(const child of this.children){
      if(sel===child.name||child.className.split(' ').some(cls=>sel==='.'+cls))return child
      const inside=child.querySelector(sel)
      if(inside)return inside
    }
    return null
  }
  showModal(){this.open=true}
  close(){this.open=false}
  click(){if(!this.disabled)this.onclick()}
  focus(){this.focused=true}
  scrollIntoView(){this.scrolled=true}
}
const doc=new Element('document'),nodes={}
doc.body=new Element('body')
doc.documentElement=new Element('html')
doc.getElementById=id=>id.startsWith('row-')?nodes.stack.children.find(row=>row.id===id):nodes[id]??=new Element(id)
doc.createElement=name=>new Element(name)
doc.createElementNS=(_,name)=>new Element(name)
doc.querySelectorAll=()=>[]
doc.addEventListener=()=>{}
doc.getElementById('play').append(new Element('use'))
doc.getElementById('back').append(new Element('span'))
Object.assign(doc.getElementById('audio'),{
  currentTime:0,paused:true,readyState:4,
  pause(){if(!this.paused){this.paused=true;this.onpause()}},
  async play(){this.paused=false;this.onplay()},
  load(){this.currentTime=0}
})
const stubs=`
const navigator={},window={addEventListener(){}},localStorage={getItem(){return null},setItem(){}}
const lightField=()=>({}),matchMedia=()=>({}),getComputedStyle=()=>({position:'sticky'})
`
new Function('document','assert',stubs+'\n'+scripts.join('\n')+'\nreturn ('+exercise.toString()+')()')(doc,assert)
function exercise(){
  drawWave=displayHead=notice=()=>{}
  const refresh=()=>{
    stack.replaceChildren(...plan.parts.map(makeRow))
    syncOrderPlayback(true)
  }
  const row=x=>$('row-'+x.id),hear=x=>row(x).querySelector('.hear')
  const check=(x,state)=>{
    assert.equal(orderDisplay.id,x.id)
    assert.equal(orderDisplay.stateText,state)
    assert.equal(orderDisplay.title.textContent,x.title)
    assert.equal(row(x).getAttribute('aria-current'),'true')
    assert.equal(row(x).querySelector('.orderState').textContent,state)
    assert.equal(hear(x).querySelector('use').getAttribute('href'),state==='Playing'?'#pauseicon':'#playicon')
    assert.equal(hear(x).getAttribute('aria-label'),(state==='Playing'?'Pause ':'Resume ')+x.title)
  }
  ready=true
  refresh()
  const first=plan.parts[0],target=plan.parts[2],next=plan.parts[3]
  assert.equal(orderDisplay.stateText,'Ready')
  hear(target).click()
  assert.equal(audio.currentTime,target.start)
  check(target,'Playing')
  audio.currentTime+=3.75
  audio.ontimeupdate()
  const at=audio.currentTime
  hear(target).click()
  check(target,'Paused')
  assert.equal(audio.currentTime,at)
  refresh()
  check(target,'Paused')
  hear(target).click()
  check(target,'Playing')
  assert.equal(audio.currentTime,at)
  orderDisplay.toggle.click()
  check(target,'Paused')
  play.click()
  check(target,'Playing')
  assert.equal(audio.currentTime,at)
  audio.currentTime=next.start+.1
  audio.ontimeupdate()
  check(next,'Playing')
  assert.equal(row(target).getAttribute('aria-current'),undefined)
  assert.equal(hear(target).querySelector('use').getAttribute('href'),'#playicon')
  assert.equal(hear(target).title,'Play from '+target.title+' at '+fmt(target.start))
  hear(first).click()
  check(first,'Playing')
  assert.equal(audio.currentTime,0)
  assert.ok(!row(first).querySelector('.unitMain').scrolled)
  orderDisplay.locate.click()
  assert.ok(row(first).querySelector('.unitMain').scrolled)
  audio.onended()
  assert.equal(orderDisplay.stateText,'Replay')

  $('preview').click()
  const clip=plan.preview[0]
  audio.currentTime=clip.start+1.25
  audio.ontimeupdate()
  check(clip,'Playing')
  hear(clip).click()
  check(clip,'Paused')
  hear(clip).click()
  assert.ok(short)
  assert.equal(audio.currentTime,clip.start+1.25)
  const other=plan.parts.find(x=>x.id!==clip.id)
  hear(other).click()
  assert.ok(!short)
  check(other,'Playing')
  assert.equal(audio.currentTime,other.start)

  ready=false
  resumeAfterEdit=true
  audio.pause()
  orderDisplay.toggle.click()
  assert.equal(resumeAfterEdit,false)
  assert.equal(audio.paused,true)
  // Exercise the actual placement dialog without a live audio renderer.
  // A narrative part offers both timelines. Opening and cancelling do not
  // commit. Free-standing cues always spread with one action.
  prefs=arranged(prefs,examplePieces('deep',prefs))
  let commits=0
  commit=xs=>{prefs=arranged(prefs,xs);plan=makePlan(prefs);commits++}
  focusOccurrence=()=>{}
  const original=prefs.pieces
  const dialog=$('composePanel'),body=$('composeBody')
  repositionKind('dialogue','spread')
  assert.ok(dialog.open)
  assert.equal(commits,0)
  const choices=body.children.filter(x=>x.className==='composeOption')
  assert.equal(choices.length,2)
  assert.equal(choices[0].title,'Keep story order')
  assert.ok(choices[0].querySelector('.spreadTimes').textContent.includes(':'))
  choices[0].click()
  assert.ok(!dialog.open)
  assert.equal(commits,1)
  assert.deepEqual(prefs.pieces.filter(x=>chapter(x)>=0).map(x=>x.id),original.filter(x=>chapter(x)>=0).map(x=>x.id))
  assert.ok(runCount(prefs.pieces,'dialogue')>1)
  repositionKind('breath','together')
  assert.equal(runCount(prefs.pieces,'breath'),1)
  repositionKind('breath','spread')
  assert.equal(commits,3)
  assert.equal(runCount(prefs.pieces,'breath'),6)
  assert.equal(prefs.pieces.length,original.length)
  for(const kind in types){
    const before=prefs.pieces
    addAt(kind)
    assert.ok(dialog.open)
    const select=body.querySelector('select')
    select.value='2'
    select.onchange()
    assert.equal(prefs.pieces,before)
    body.querySelector('.confirmEdit').click()
    assert.equal(prefs.pieces[2].kind,kind)
    assert.equal(prefs.pieces.length,before.length+1)
    assert.ok(!dialog.open)
  }
  // Exercise actual menu actions and history with the same in-memory DOM.
  document.querySelectorAll=q=>q==='[data-shape]'?$('shortShapes').children:[]
  install=(next,{history=true}={})=>{
    if(history)rememberChange(prefs,next)
    prefs=restore(next)
    plan=makePlan(prefs)
    paintMix(plan)
  }
  setupPresets()
  const [bodyCut,storyCut,quietCut]=$('shortShapes').children
  const previous=plan
  for(const [button,n] of [[bodyCut,2],[storyCut,3],[quietCut,4]]){
    assert.equal(button.querySelector('.miniScore').children.filter(x=>x.className==='guided').length,n)
    button.click()
    assert.equal(button.getAttribute('aria-pressed'),'true')
    assert.equal(plan.total,180)
    const times=plan.parts.filter(isBreath).map(x=>fmt(x.start))
    assert.equal(times.length,n)
    assert.equal($('timingHint').textContent,'Guided breaths at '+times.join(' · '))
    const current=plan
    button.click()
    assert.equal(plan,current,'reselecting should not duplicate history')
    $('undo').click()
    assert.deepEqual(plan,previous)
    assert.equal(button.getAttribute('aria-pressed'),'false')
    $('redo').click()
    assert.deepEqual(plan,current)
    $('undo').click()
  }
  quietCut.click()
  editPiece=(id,patch)=>install(arranged(prefs,prefs.pieces.map(x=>x.id===id?{...x,...patch}:x)))
  for(const expected of [6,5]){
    const index=plan.parts.findIndex(x=>x.kind==='still')
    editPanel(plan.parts[index],index).querySelector('.shorten').click()
    assert.equal(plan.parts[index].seconds,expected)
    assert.equal(quietCut.getAttribute('aria-pressed'),'false')
  }
  $('reset').click()
  assert.equal(exampleShape(plan.parts),'original')
  console.log('Verified three-minute menu actions, times, undo, redo, silence and original.')
  console.log('Verified placement choices and precise insertions for all 11 types.')
  console.log('Session order passed row start, pause, resume, refresh, focus, boundary changes, preview, main transport and edit pause.')
}

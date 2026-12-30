// Each visit has a concrete arrangement. Only a new selection rolls the dice.
// A saved arrangement includes its message so it can be recalled independently.
const skies={
  rain:{label:'Rain',image:'home.svg'},
  lake:{label:'Lake',image:'lake.svg'},
  snow:{label:'Fireside',image:'snow.svg'}
}
const feelings={
 relief:{name:'Relief',color:[138,214,255],original:'r0',first:'r6',scenes:['r6','r7','r8','r9','r0','r1','r2','r3','r4','r5']},
 joy:{name:'Joy',color:[255,199,119],original:'j0',first:'b4',scenes:['b4','j0','b1','j1','j2','j3','j4','j6','j7','j9']},
 belong:{name:'Belonging',color:[236,162,231],original:'b0',first:'b0',scenes:['b0','b2','b3','b5','b6','b7','b8','b9','j5','j8']}
}
const doors={
 alex:{person:'alex',name:'Alex',greeting:'Hey. Can I take one?',reply:[2.7,6,8]},
 gentle:{person:'june',name:'June',greeting:'There you are. May I?',reply:[3.3,7,10.5]},
 warm:{person:'june',name:'June',greeting:'Here. Can I take one?',reply:[3.3,7,10.4]},
 light:{person:'june',name:'June',greeting:'Here. Can I take one?',reply:[3.3,7,10.5]},
 hush:{person:'wren',name:'Wren',greeting:'Hey there. Want a hand?',reply:[3.3,7,9.7]},
 soft:{person:'wren',name:'Wren',greeting:'Hey there. Want a hand?',reply:[3.3,7,9.3]}
}
const phrases={
 put:'You can put that down now. I’ll save you some for tomorrow.',
 laugh:'Oh, I missed that laugh. There it is.',
 seat:'I’m so glad you’re here. We saved you a seat.',
 evening:'You can take the rest of the evening off. I’ll be here.',
 together:'I like who I am when we’re together.',
 key:'I heard your key in the door, and I thought, oh, good. You’re home.',
 turn:'Just for a little while, let it be my turn to look after you.',
 hoping:'I was hoping we’d get a little time like this.',
 beside:'Come sit by me. You can tell me all about it, if you like.',
 tomorrow:'We can leave the rest till tomorrow. Come sit down with me.',
 best:'You know, I think this was the best part of my day.',
 saving:'I was saving this part of my day for you.',
 nothing:'Nothing needs fixing right now. We can just sit here.',
 silly:'I love that we still get to be silly together.',
 thing:'Hey, how’s that thing you’ve been working on? I’d love to see it.'
}
const lastLine={relief:'put',joy:'laugh',belong:'seat'}
const openers={
  relief:{place:'rain',door:'gentle',ending:'turn'},
  joy:{place:'snow',door:'light',ending:'together'},
  belong:{place:'lake',door:'soft',ending:'saving'}
}
const pickOne=items=>items[Math.floor(Math.random()*items.length)]
function another(list,avoid){
  const subset=list.filter(id=>id!==avoid)
  return pickOne(subset.length?subset:list)
}
function doorFor(person,old){
  return another(Object.keys(doors).filter(i=>doors[i].person===person),old)
}
function choosePhrase(p){
  return {r0:'put',r7:'turn',r8:'nothing',r9:'turn',j0:'laugh',b1:'together',b2:'together',b3:'seat'}[p.moment]||
    {relief:'turn',joy:'together',belong:'saving'}[p.feel]
}
function firstVisit(feel,base){
  return {...base,feel, ...openers[feel],edition:2,legacyScore:false,take:0,variation:0,moment:feelings[feel].first,breath:true,returning:false}
}
function classic(feel,p){
  return {...p,pieces:undefined,edition:1,legacyScore:false,take:0,variation:0,feel,place:'rain',door:'alex',moment:feelings[feel].original,ending:lastLine[feel],breath:false,returning:false}
}
function isClassic(p){
  return p.edition!==2 && originalOrder(p) && p.place==='rain' && p.door==='alex' && p.moment===feelings[p.feel].original && p.ending===lastLine[p.feel] && !p.breath && !p.returning
}
function valid(p){
  return p && feelings[p.feel] && Object.hasOwn(moments,p.moment) && !!skies[p.place] && !!doors[p.door] && !!phrases[p.ending]
}
// Each take keeps the story beats in place. A cue that sets up a later line
// can gain a short lead-in, but cannot be swapped out for an unrelated cue.
// Columns are the arrival, breath, bag description and closing gesture.
const replayTakes=[
  ['room','one','j3','move'],
  ['palms','h0','hands_7','time'],
  ['time','h14','j3','room'],
  ['ease','h7','hands_7','move'],
  ['room','h14','hands_7','time'],
  ['time','one','hands_7','move'],
  ['ease','h0','j3','room'],
  ['palms','h14','j3','time'],
  ['room','h7','j3','move'],
  ['time','h0','j3','room'],
  ['ease','one','hands_7','time'],
  ['palms','h7','hands_7','move']
]
function varyScore(score,{p}){
  const take=replayTakes[p.take-1]
  if(!take)return
  const [arrival,breath,bags,closing]=take
  const used=new Set(Object.values(score).flat().flatMap(entry=>entry?.keys||[]))
  function change(kind,i,ids,extra){
    const seconds=types[kind].length
    if(score[kind][i]?.fixed||used.has(extra)||ids.reduce((s,key)=>s+voiceBeat(key).len,0)>seconds-1.6)return
    score[kind][i]={...spokenGroup(ids,seconds),varied:true}
    used.add(extra)
  }
  function lead(kind,key,optional){
    const entry=score[kind]?.[0]
    if(entry?.keys?.length!==1)return
    const [first]=entry.keys
    const keep=entry.themed||!optional.includes(first)
    change(kind,0,keep?[key,first]:[key],key)
  }
  lead('arrive',arrival,['time','room','ease','one','phone','palms'])
  lead('breath',breath,['h0','h5','h7','h8','one'])
  // Preserve the clue and door sound when they share a single piece.
  const walk=score.journey?.[0]
  if(!walk?.themed&&walk?.keys?.some(k=>k==='j3'||k==='hands_7'))
    change('journey',0,walk.keys.map(k=>k==='j3'||k==='hands_7'?bags:k),bags)
  const close=score.return?.at(-1)
  if(!close?.themed&&close?.keys?.at(-1)==='received')
    change('return',score.return.length-1,[...close.keys.slice(0,-1),closing,'received'],closing)
}
// Compare what is actually performed. Piece IDs, alternate take numbers and
// unused voice settings have no bearing on the audio or read-along text.
// Edits install a new settings object. Toggling captions in place doesn't
// change the performance. Avoid rebuilding saved scores on every edit.
const performances=new WeakMap()
function performanceKey(p){
  if(performances.has(p))return performances.get(p)
  const t=makePlan(p)
  const key=JSON.stringify([isClassic(p)&&!hasNote(p)?p.feel:null,
    t.parts.some(x=>x.kind!=='still')?t.place:null,
    t.parts.map(x=>[x.kind,x.seconds,x.clip?['@clip']:x.tracks,x.reading||x.clip?x.script:null])])
  performances.set(p,key)
  return key
}
function evolve(p,surprise,feel=p.feel){
  const next={...p,feel,edition:2,legacyScore:false,take:0,variation:0}
  if(feel!==p.feel)next.moment=feelings[feel].first
  if(surprise){
    next.place=another(Object.keys(skies),p.place)
    next.door=doorFor(another(['alex','june','wren'],doors[p.door].person))
    next.breath=!p.breath
    next.variation=((p.variation||0)+1)%4
    next.returning=!p.returning
  }
  next.ending=choosePhrase(next)
  const base=varyPieces(next)
  if(surprise||feel!==p.feel)return base

  // Walk a stable cycle of distinct performances. Removing a section may
  // collapse several takes into one, or leave no possible audible change.
  const current=performanceKey(p),cycle=new Map()
  for(let take=0;take<=replayTakes.length;take++){
    const visit={...base,take}
    const key=performanceKey(visit)
    if(!cycle.has(key))cycle.set(key,visit)
  }
  const keys=[...cycle.keys()]
  const key=keys[(keys.indexOf(current)+1)%keys.length]
  return key===current?p:cycle.get(key)
}
if(!valid(prefs)){
  const initial=prefs.feel
  prefs=firstVisit(initial,prefs)
}
function sameVisit(a,b){
  if(performanceKey(a)!==performanceKey(b))return false
  if(a.pieces?.some((x,i)=>x.clip&&x.clip!==b.pieces?.[i]?.clip))return false
  // Compare personal recordings directly, without copying their base64
  // data into every key. A removed Message retains its draft for later.
  return !partsOf(a).some(x=>x.kind==='message')||
    (a.note||'')===(b.note||'')&&(a.words||'')===(b.words||'')
}
function originalCues(p){
  const door=doors[p.door], d=door.reply, story=moments[p.moment]
  return [
    ...(p.breath?[[2,6.3,'Let your breathing stay comfortable.'],[6.45,12.6,'There is no rhythm to achieve.']]:
      [[2.4,6,'Let both hands be empty for a moment.'],[6.1,13,'If you’re holding your phone, you can set it down.']]),
    [16.1,22.9,'Feel the weight of your hands, wherever they land.'],
    [23,29.2,'Let one breath come and go on its own.'],
    [32.1,35.9,'Imagine coming home in a light rain.'],
    [36,41.5,'You’ve got a bag of groceries in each hand.'],
    [41.6,46.7,'The handles press into your fingers.'],
    [49,54.2,'You’re trying to fish out your keys with one little finger,'],
    [54.3,59.8,'when the door opens from the inside.'],
    [62.1,62+d[0]-.05,'“'+door.greeting+'”'],
    [62+d[0],62+d[1]-.05,'“Oh, it’s okay. I got it.”'],
    [62+d[1],62+d[2]-.05,'“I know you do.”'],
    [62+d[2],75.5,'“I got it, too.”'],
    [76,79.35,'Let them take the heavier bag.'],
    [79.4,87.1,'Feel your fingers uncurl, one at a time.'],
    [90.25,93.9,'Notice how light that hand feels.'],
    [94,99.5,'Let your shoulder find out, too.'],
    ...story.lines.map(([at,line],i,lines)=>[104+at,104+(lines[i+1]?.[0]??22.2)-.06,line,story.reading]),
    [131,136.1,'Now, imagine someone asking what you needed to hear today.'],
    [136.2,143.3,'Let the words come in a voice you like.'],
    [147,157.4,p.words||(p.note?'':'“'+phrases[p.ending]+'”'),!!p.words&&!p.note],
    ...(p.returning?[[161,165,'Notice the room around you.'],[165.15,168.5,'Take your time.'],[168.7,172.8,'I got it.']]:
      [[160,165,'When you’re ready, let your fingers move again.'],[165.1,170.3,'And if you like, try saying it this way.'],[170.4,173.3,'I got it.']]),
    [173.35,179.9,'I received it.']
  ]
}

// Keep recently decoded public clips for edits without retaining a library
// of full-length PCM buffers. A 3-minute stereo master alone is ~35 MB.
const cache=new Map(), maxDecodedBytes=40*1024*1024
let decoder, decodedBytes=0
async function loadPart(name){
  if(!decoder)decoder=reader()
  if(cache.has(name)){
    const entry=cache.get(name)
    cache.delete(name);cache.set(name,entry)
    return entry.promise
  }
  const entry={promise:decoded(name.endsWith('.mp3')?name:'sounds/'+name+'.mp3',decoder),bytes:0}
  cache.set(name,entry)
  try{
    const clip=await entry.promise
    entry.bytes=clip.length*clip.numberOfChannels*4
    decodedBytes+=entry.bytes
    for(const [key,old] of cache){
      if(cache.size<=74&&decodedBytes<=maxDecodedBytes)break
      if(!old.bytes)continue // Keep in-flight requests shared.
      cache.delete(key)
      decodedBytes-=old.bytes
    }
    return clip
  }catch(e){cache.delete(name);throw e}
}

// Saved visits keep the original arrangement and any personal audio on this device.
let db
function libraryOp(action,value){
  return new Promise((resolve,reject)=>{
    const work=()=>{
      const tx=db.transaction('favorites',action==='getAll'?'readonly':'readwrite')
      const store=tx.objectStore('favorites')
      const req=action==='getAll'?store.getAll():store[action](value)
      tx.oncomplete=()=>resolve(req.result)
      tx.onabort=tx.onerror=()=>reject(tx.error)
    }
    if(db)return work()
    const open=indexedDB.open('floviate.coming-home',1)
    open.onupgradeneeded=()=>open.result.createObjectStore('favorites',{keyPath:'id'})
    open.onsuccess=()=>{db=open.result;work()}
    open.onerror=()=>reject(open.error)
  })
}


// Keep unedited First Edition playback and downloads on the original masters.
const stereo=seconds=>[new Float32Array(hz*seconds),new Float32Array(hz*seconds)]
function wave(line){
  const result=[]
  for(let p=0;p<120;p++){
    let power=0, start=line.length*p/120,end=line.length*(p+1)/120
    for(let n=start;n<end;n+=10)power+=line[n]*line[n]
    result.push(Math.max(.11,Math.min(1,3.4*Math.pow(power*10/(end-start),.334))))
  }
  return result
}

async function masterMix(p,timeline){
  const full=await loadPart(p.feel+'.mp3')
  const sample=stereo(timeline.brief)
  for(let c=0;c<2;c++){
    const channel=full.getChannelData(c)
    let at=0
    for(const [l,r] of timeline.excerpts)for(let i=l*hz;i<r*hz;i++){
      const fade=Math.min(1,(i-l*hz)/(hz*.37),(r*hz-i)/(hz*.37))
      sample[c][at++]=channel[i]*fade
    }
  }
  return {full:null,short:wav(sample),wave:wave(full.getChannelData(0).subarray(0,timeline.total*hz)),brief:wave(sample[0])}
}

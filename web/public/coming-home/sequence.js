// Cue offsets refer to the original 3:00 performance. A piece owns all
// of its lines and foley. Only the space after a complete performance stretches.
const types={
  arrive:  {label:'Arrival',        title:'Empty hands',      at:0,   length:15, color:'#81baff',light:'breath',icon:'lotus'},
  breath:  {label:'Breath',         title:'One easy breath',  at:15,  length:16, color:'#7dccff',light:'breath',icon:'wind',repeat:'spread'},
  journey: {label:'Visualization',  title:'Coming home',      at:31,  length:30, color:'#7ae5c5',light:'vision',icon:'home'},
  dialogue:{label:'Cinematic dialogue',       title:'At the door',      at:61,  length:14, color:'#c7a3ff',light:'dialogue',icon:'talk',linked:true},
  release: {label:'Body awareness', title:'Let go',           at:75,  length:28, color:'#83dfdf',light:'breath',icon:'hand'},
  scene:   {label:'Guided scene',                          at:103, length:27, color:'#ffbb83',light:'vision',icon:'film',linked:true},
  listen:  {label:'Reflection',     title:'Listen',           at:130, length:16, color:'#b4adff',light:'still',icon:'ear'},
  message: {label:'Message',        title:'For you',          at:146, length:12, color:'#ffda8c',light:'affirm',icon:'heart'},
  return:  {label:'Closing',        title:'I received it',    at:158, length:22, color:'#a9b5ff',light:'breath',icon:'spark',linked:true},
  sound:   {label:'Ambience',      title:'Room to breathe',         length:30, color:'#ff9eb6',light:'still',icon:'wave',repeat:'spread'},
  still:   {label:'Silence',       title:'Stillness',               length:15, color:'#ccd7eb',light:'still',icon:'moon',repeat:'spread'}
}
for(const t of Object.values(types))t.rgb=t.color.slice(1).match(/../g).map(v=>parseInt(v,16))
const originalKinds=Object.keys(types).filter(k=>types[k].at!=null)
const maxSeconds=3600
let serialPiece=0
const newId=()=>Date.now().toString(36)+'-'+(++serialPiece).toString(36)
function piece(kind,value){
  return {id:newId(),kind,seconds:types[kind].length,...(kind==='scene'?{value}:{})}
}
const defaultPieces=p=>originalKinds.map(kind=>piece(kind,p.moment))
const partsOf=p=>p.pieces||defaultPieces(p)
const minLength=k=>['sound','still'].includes(k)?5:types[k].length
const timeOf=pieces=>pieces.reduce((t,x)=>t+x.seconds,0)
const isScene=x=>x.kind==='scene'
const sceneCount=p=>partsOf(p).filter(isScene).length
function arranged(p, pieces=partsOf(p)){
  // A saved performance keeps its original takes until the score is edited.
  if(p.legacyScore&&p.pieces!==pieces)p={...p,legacyScore:false}
  // A drag can separate a paired instruction in a pre-spacing session.
  // Only upgrade its guidance at the edit that splits it.
  if(p.pieces&&p.pieces!==pieces&&runCount(pieces,'breath')>1&&runCount(p.pieces,'breath')<=1&&
    !pieces.some(x=>isBreath(x)&&x.spacing)){
    pieces=pieces.map(x=>isBreath(x)?{...x,spacing:'spread'}:x)
  }
  pieces=assignScenes(p,pieces)
  const first=pieces.find(isScene)
  return {...p,pieces,moment:first?.value||p.moment}
}
function restoreFavorite(p){
  return restore(p.scoreVersion?p:{...p,legacyScore:true})
}
function restore(p){
  // Versions before the story picker could store other moods in the later slots.
  // Preserve their positions and duration. The opening scene now supplies the story.
  const xs=p.pieces
  if(!feelings[p.feel].scenes.includes(p.moment)){
    const feel=Object.keys(feelings).find(k=>feelings[k].scenes.includes(p.moment))||p.feel
    p={...p,feel,moment:moments[p.moment]?p.moment:feelings[feel].first}
  }
  if(!Array.isArray(xs)||!xs.length||new Set(xs.map(x=>x?.id)).size!==xs.length||
    !xs.every(x=>x&&typeof x.id==='string'&&/^[a-z0-9-]+$/.test(x.id)&&Object.hasOwn(types,x.kind)&&
      Number.isInteger(x.seconds)&&x.seconds>=minLength(x.kind)&&(!isScene(x)||Object.hasOwn(moments,x.value)))||
      timeOf(xs)>maxSeconds)return arranged(p,defaultPieces(p))
  const clean=xs.some(customContent)?xs.map(normalizePiece):xs
  return arranged(p,clean)
}
const signature=xs=>JSON.stringify(xs.map(x=>[x.kind,x.seconds,x.value,!!x.follow,x.cue,x.line,!!x.clip]))
const arrangementKey=p=>signature(partsOf(p))
const originalOrder=p=>arrangementKey(p)===signature(defaultPieces(p))
const visitName=p=>partsOf(p).some(isScene)?moments[p.moment].title:'Coming home'
function voiceLimit(p,kind){
  if(kind==='breath'&&partsOf(p).some(x=>isBreath(x)&&(x.spacing==='spread'||customContent(x))))return Infinity
  if(!serialStories[p.moment]&&['scene','message'].includes(kind)&&sceneCount(p))return moments[p.moment].reading?0:1
  return voicedLimits[kind]??Infinity
}
function desc(p){
  const xs=partsOf(p),has=k=>xs.some(x=>x.kind===k)
  return [has('sound')||xs.some(x=>x.kind!=='still')?skies[p.place].label:'Silence',has('dialogue')?doors[p.door].name:'',
    originalKinds.some(k=>xs.filter(x=>x.kind===k).length>voiceLimit(p,k))?'Read along':'',
    has('message')?(p.note?'Voice note':p.words?'Your words':''):''].filter(Boolean).join(' · ')
}
function extraScene(p){return p.moment}
function varyPieces(p){
  return arranged(p,partsOf(p).map(x=>isScene(x)?{...x,value:p.moment}:x))
}
function titleOf(x,p){
  if(isScene(x))return moments[x.value].title
  if(x.kind==='sound')return skies[p.place].label
  if(x.kind==='message'&&hasNote(p))return p.note?'Your voice note':'Your words'
  if(x.kind==='arrive'&&p.breath)return 'Settle in'
  if(x.kind==='dialogue')return 'At the door with '+doors[p.door].name
  return types[x.kind].title
}
function tracksFor(p,x){
  switch(x.kind){
    case 'arrive': return [[p.breath?'breathe':'0',2]]
    case 'breath': return [['1',1]]
    case 'journey': return [['2',1],['3',18],['keys',21.4,1],['latch',27.3,1]]
    case 'dialogue': return [[p.door,1,.81]]
    case 'release': return [['4',1],['bag',3.3,1],['5',15]]
    case 'scene': return moments[x.value].reading?[]:[[x.value,1]]
    case 'listen': return [['6',1]]
    case 'message': return p.note?[['@note',1,.92]]:p.words?[]:[[p.ending,1,.8]]
    case 'return': return p.returning?[['return',3,.86],['7',15.18,.86,13.18]]:[['7',2]]
    default: return []
  }
}
function makePlan(p){
  const timeline={place:p.place,total:0,parts:[],captions:[],excerpts:[],preview:[],brief:0}
  const base=originalCues(p), xs=assignScenes(p,partsOf(p)), score=writeScore(p,xs)
  for(const [index,x] of xs.entries()){
    const style=types[x.kind], start=timeline.total
    const {entry,ordinal,count}=score[index]
    const part={...x,start,end:start+x.seconds,ordinal,count,tracks:entry?.tracks??tracksFor(p,x),
      title:entry?.title??titleOf(x,p),reading:entry?.reading||(!entry&&isScene(x)&&!!moments[x.value].reading),
      personal:x.kind==='message'&&ordinal===count,script:[]}
    timeline.parts.push(part)
    const prior=timeline.captions.length
    if(x.clip&&!entry?.fixed)delete part.clip
    if(entry){
      for(const [a,b,text,always] of entry.cues)timeline.captions.push([start+a,start+b,text,always])
    }else if(style.at!=null){
      const lines=isScene(x)?originalCues({...p,moment:x.value}):base
      for(const [a,b,text,always] of lines){
        if(a<style.at||a>=style.at+style.length)continue
        timeline.captions.push([start+(a-style.at),start+Math.min(b-style.at,x.seconds),text,always])
      }
    }
    part.script=timeline.captions.slice(prior).map(c=>c[2]).filter(Boolean)
    timeline.total=part.end
  }
  // Preview the actual scene in sequence, from the first story cue to its
  // resolution. Don't skip the setup or play a random isolated affirmation.
  let cuts=timeline.parts.filter(x=>['dialogue','scene','message'].includes(x.kind))
  if(!isClassic(p)&&xs.some(isScene)){
    const first=timeline.parts.find(isScene), finish=timeline.parts.findLast(isScene)
    const release=timeline.parts.findLast(x=>x.kind==='release'&&x.start<first.start)
    const pivot=timeline.parts.find(x=>x.start>=finish.end&&x.kind==='listen')
    const close=timeline.parts.findLast(x=>x.kind==='return'&&x.start>=finish.end)
    // Preserve the story's first clue, including the laugh heard outside
    // and the sound of the door, before replaying the scene at the table.
    const clues=new Set(['hands_7','r6_1','b4_1','b0_2'].map(k=>'serial/'+k).concat(['guide/j3','guide/j9']))
    // Keep the lighter bag with the line that puts it on the counter.
    const bag=x=>x.kind==='release'&&x.end<=first.start&&x.tracks.some(([id])=>id==='serial/jb1'||id==='serial/jb2')
    cuts=timeline.parts.filter(x=>isScene(x)||x===pivot||x===close||x.kind==='dialogue'||bag(x)||
      x===release||x.kind==='journey'&&x.tracks.some(([key])=>clues.has(key))||
      x.kind==='message'&&(x.personal&&hasNote(p)||x.tracks.some(([key])=>key==='serial/'+p.moment+'_11')))
  }
  if(!cuts.length)cuts=timeline.parts.slice(0,3)
  // Let Preview play the differences you just asked for, even when they
  // happen before the walk. Finish paired gestures such as curl and open.
  if(score.some(x=>x.entry?.varied||x.entry?.fixed)){
    const selected=new Set(cuts)
    for(const [i,{entry}] of score.entries()){
      if(!entry?.varied&&!entry?.fixed)continue
      const part=timeline.parts[i]
      selected.add(part)
      if(entry.keys?.some(key=>['hands_0','hands_4','h1'].includes(key))){
        const partner=timeline.parts.find(x=>x.kind===part.kind&&x.ordinal===part.ordinal+1)
        if(partner)selected.add(partner)
      }
    }
    cuts=timeline.parts.filter(x=>selected.has(x))
  }
  for(const x of cuts){
    let span=Math.min(x.seconds,isScene(x)&&isClassic(p)?24:types[x.kind].length)
    if(!isClassic(p)&&x.script.length&&!x.reading&&x.kind!=='dialogue'){
      const last=timeline.captions.findLast(([at])=>at>=x.start&&at<x.end)
      if(last)span=Math.min(span,Math.ceil(last[1]-x.start+1))
    }
    timeline.excerpts.push([x.start,x.start+span])
    timeline.preview.push({...x,start:timeline.brief,seconds:span,end:timeline.brief+span,original:x.start})
    timeline.brief+=span
  }
  return timeline
}
const pieceAt=(xs,t)=>xs.find(x=>x.end>t)||xs.at(-1)
function storyTime(t){
  const x=pieceAt(plan.preview,t)
  return x.original+t-x.start
}
// A piece ID identifies an editor slot. Shortening a story can move the
// sentence playing in that slot to a different row, even a different kind.
const isSpeech=([name])=>!['keys','latch','bag'].includes(name)
function remapTime(before,after,t,noteChanged=false){
  if(t<=0||t>=before.total)return 0
  const old=pieceAt(before.parts,t), kept=after.parts.find(x=>x.id===old.id)
  const offset=t-old.start
  const newNote=noteChanged&&old.tracks.some(([name])=>name==='@note')||!!old.clip&&old.clip!==kept?.clip
  if(kept&&!newNote&&JSON.stringify(old.tracks)===JSON.stringify(kept.tracks)&&
    JSON.stringify(old.script)===JSON.stringify(kept.script)){
    // Reordering and extending the pause after a take leave the take intact.
    return kept.start+Math.min(kept.seconds-.05,offset)
  }

  const speech=old.tracks.filter(isSpeech)
  // Compare absolute onsets so undo at the exact start of a joined take
  // does not round its fractional offset back into the preceding sentence.
  const active=speech.findLast(([,at])=>old.start+at<=t+1/hz)||speech[0]
  if(active&&!newNote){
    // Match the source slice, not its mix time, reading speed or volume.
    // Start at the actual audio boundary. Captions may lag the recording.
    const [file,,,skip=0,length]=active
    for(const part of after.parts){
      const lines=part.tracks.filter(isSpeech)
      const index=lines.findIndex(([name,,,from=0,len])=>name===file&&from===skip&&len===length)
      if(index>=0)return part.start+(index===0?0:lines[index][1])
    }
  }else if(!active&&old.script.length){
    const match=after.parts.find(x=>x.kind===old.kind&&x.script.includes(old.script[0]))
    if(match)return match.start
  }

  // A replacement starts from the beginning. If the whole section was
  // removed, follow the next surviving piece, even after a multi-row edit.
  if(kept)return kept.start
  const starts=new Map(after.parts.map(x=>[x.id,x.start]))
  for(const part of before.parts){
    if(part.start>=old.end&&starts.has(part.id))return starts.get(part.id)
  }
  return after.parts.at(-1).start
}
// New listeners get three moments to return to their breath. Preserve
// saved arrangements, including the original three-minute edition.
if(!prefs.pieces&&prefs.edition===2)prefs=arranged(prefs,guidedStart(prefs))
prefs=restore(prefs)
let plan=makePlan(prefs)

function sampleMessage(p){
  const line=makePlan({...p,note:'',words:''}).parts.find(x=>x.personal)?.script.at(-1)
  return line?.replace(/^[“]|[”]$/g,'')||phrases[p.ending]
}

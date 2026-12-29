// Placement operates on stable IDs, independent of the writer, cast and
// content of a piece. Only a count change or insertion creates new pieces.
const ofKind=(xs,k)=>xs.filter(x=>x.kind===k)
function runCount(xs,kind){
  return xs.reduce((n,x,i)=>n+Number(x.kind===kind&&xs[i-1]?.kind!==kind),0)
}
function limits(xs,k){
  const n=ofKind(xs,k).length
  return {min:n===xs.length?1:0,max:n+Math.floor((maxSeconds-timeOf(xs))/types[k].length),n}
}
function placementOf(xs,kind){
  const parts=ofKind(xs,kind)
  if(parts.length>1){
    if(runCount(xs,kind)===1)return 'together'
    return parts.every(x=>x.spacing==='story')?'story':'spread'
  }
  return parts[0]?.spacing||types[kind].repeat||'together'
}
function moveSet(xs,ids,destination,copy=false){
  const chunk=xs.filter(x=>ids.has(x.id))
  const rest=copy?xs.slice():xs.filter(x=>!ids.has(x.id))
  const inserted=copy?chunk.map(x=>({...x,id:newId()})):chunk
  rest.splice(destination,0,...inserted)
  return rest
}
function gapsIn(xs){
  let time=0
  return Array.from({length:xs.length+1},(_,i)=>{
    const a=xs[i-1]?.kind,b=xs[i]?.kind
    const cost=a&&a===b?(types[a].linked?75:20):0
    const gap={at:i,time,cost}
    if(b)time+=xs[i].seconds
    return gap
  })
}
// Narrative order comes from the session's original score. Free-standing
// cues may fit anywhere. For a story beat, find the span between the
// preceding and following chapters without changing any other pieces.
const chapter=x=>types[x.kind].repeat||customContent(x)?-1:originalKinds.indexOf(x.kind)
function storyRange(rest,parts){
  const indices=parts.map(chapter).filter(i=>i>=0)
  if(!indices.length)return
  const lo=Math.min(...indices),hi=Math.max(...indices)
  const first=rest.findLastIndex(x=>chapter(x)>=0&&chapter(x)<lo)+1
  const after=rest.findIndex(x=>chapter(x)>hi)
  return {first,last:after<0?rest.length:after}
}
function spreadSlots(rest,parts,start,end,keepStory){
  const gaps=gapsIn(rest)
  const range=keepStory&&storyRange(rest,parts)
  let pool
  if(range){
    if(range.first>=range.last)return
    pool=gaps.slice(range.first,range.last+1)
  }else{
    pool=gaps.filter(g=>g.at>0&&g.at<rest.length||start&&!g.at||end&&g.at===rest.length)
    if(pool.length<2)pool=gaps
  }
  const from=range?pool[0].time:0,to=range?pool.at(-1).time:timeOf(rest)
  const inset=range||start?0:.5,tail=range||end?0:.5
  const loads=new Map(),slots=[]
  for(let i=0;i<parts.length;i++){
    const target=from+(to-from)*(i+inset)/(parts.length-1+inset+tail)
    let best=Infinity,slot=0
    for(const {at,time,cost} of pool){
      const distance=Math.abs(target-time)+cost+(loads.get(at)||0)*(to-from+100)
      if(distance<best){best=distance;slot=at}
    }
    loads.set(slot,(loads.get(slot)||0)+1)
    slots.push(slot)
  }
  return slots.sort((a,b)=>a-b)
}
function spacePieces(xs,ids,mode){
  const parts=xs.filter(x=>ids.has(x.id))
  if(parts.length<2||parts.length===xs.length)return xs
  const rest=xs.filter(x=>!ids.has(x.id))
  const slots=mode==='together'
    ?Array(parts.length).fill(xs.findIndex(x=>ids.has(x.id)))
    :spreadSlots(rest,parts,ids.has(xs[0].id),ids.has(xs.at(-1).id),mode==='story')
  if(!slots)return xs
  const sameKind=parts.every(x=>x.kind===parts[0].kind)
  slots.forEach((at,i)=>{
    const part=parts[i]
    rest.splice(at+i,0,sameKind?{...part,spacing:mode}:part)
  })
  // A mixed selection may straddle several other chapters. Never
  // advertise a story-preserving layout that crosses one of them.
  if(mode==='story'){
    const anchors=list=>list.filter(x=>chapter(x)>=0)
    const before=anchors(xs)
    if(anchors(rest).some((x,i)=>x.id!==before[i].id))return xs
  }
  return rest.every((x,i)=>x.id===xs[i].id)?xs:rest
}
function arrangeKind(xs,kind,mode){
  return spacePieces(xs,new Set(ofKind(xs,kind).map(x=>x.id)),mode)
}
// A count increase never reshuffles existing pieces, including manual
// placements. Use the largest open interval for a distributed part.
function insertionIndex(xs,kind){
  const last=xs.findLastIndex(x=>x.kind===kind)
  if(last<0){
    const position=originalKinds.indexOf(kind)
    if(position>=0){
      const next=xs.findIndex(x=>originalKinds.indexOf(x.kind)>position)
      return next<0?xs.length:next
    }
  }else if(placementOf(xs,kind)==='together')return last+1
  const gaps=gapsIn(xs),total=timeOf(xs),places=[]
  for(const g of gaps)if(xs[g.at]?.kind===kind)places.push(g.time+xs[g.at].seconds/2)
  let score=-Infinity,at
  const range=last>=0&&placementOf(xs,kind)==='story'&&storyRange(xs,[xs[last]])
  for(const g of gaps){
    if(range&&(g.at<range.first||g.at>range.last))continue
    if(g.at===0||g.at===xs.length||xs[g.at-1].kind===kind||xs[g.at].kind===kind)continue
    const edge=Math.min(g.time,total-g.time)
    const distance=Math.min(...places.map(p=>Math.abs(p-g.time)))
    const value=Math.min(distance,edge*(places.length?1.65:1)+8)-g.cost
    if(value>score){score=value;at=g.at}
  }
  if(at!=null)return at
  if(last<0)return xs.length
  // All interior gaps are occupied. Extend the shortest run.
  let shortest=Infinity,length=0
  for(const [i,x] of xs.entries()){
    if(x.kind!==kind)continue
    length+=x.seconds
    if(xs[i+1]?.kind===kind)continue
    if(length<shortest){shortest=length;at=i+1}
    length=0
  }
  return at
}
function resizedPieces(kind,desired,xs=prefs.pieces,p=prefs){
  const {min,max,n}=limits(xs,kind)
  const count=Math.min(max,Math.max(min,desired))
  if(count===n)return xs
  if(count<n){
    // Reduce automatic material first. Keep personal takes and timings
    // until there are no untouched pieces left to remove.
    const ordered=ofKind(xs,kind).reverse()
    const priority=x=>customContent(x)?2:x.seconds!==types[kind].length?1:0
    ordered.sort((a,b)=>priority(a)-priority(b))
    const remove=new Set(ordered.slice(0,n-count).map(x=>x.id))
    return xs.filter(x=>!remove.has(x.id))
  }
  const out=xs.slice()
  for(let j=n;j<count;j++){
    const x={...piece(kind,p.moment),spacing:placementOf(out,kind)}
    out.splice(insertionIndex(out,kind),0,x)
  }
  return out
}

// The original performances are authored scores. Loading one never has to
// guess where its pauses go based on the current editor's insertion policy.
const arrangements={
  start:'arrive breath journey dialogue release breath scene listen breath message return',
  home:'arrive*6 breath still journey*2 breath journey*3 breath sound dialogue release scene breath listen message return',
  pair:'arrive*2 sound breath still journey*2 sound dialogue*2 still release*2 breath scene*2 listen*2 message*2 return*2',
  deep:'arrive*6 sound breath sound still journey*6 breath sound dialogue*6 still release*2 breath release*4 sound still breath scene*6 sound still listen*2 breath listen*4 still message*6 sound still breath return*6'
}
// Full-length cues, with room for a personal message before the closing.
// A time after a colon sets the length of an unvoiced piece.
const shortPresets={
  release:{title:'Body release',score:'arrive breath journey dialogue release breath scene message return'},
  story:{title:'Two scenes',score:'breath journey dialogue breath scene scene breath message return'},
  quiet:{title:'Quiet pause',score:'breath journey breath dialogue scene breath message still:11 breath return'}
}
function arrangementSteps(name){
  const score=shortPresets[name]?.score||arrangements[name]
  return score.split(' ').flatMap(token=>{
    const [part,n=1]=token.split('*')
    const [kind,duration]=part.split(':')
    const seconds=duration===undefined?types[kind].length:Number(duration)
    return Array.from({length:Number(n)},()=>({kind,seconds}))
  })
}
function examplePieces(name,p){
  const parts=arrangementSteps(name).map(({kind,seconds})=>{
    const x=piece(kind,p.moment)
    x.seconds=seconds
    if(types[kind].repeat)x.spacing=types[kind].repeat
    return x
  })
  return assignScenes(p,parts)
}
function guidedStart(p){return examplePieces('start',p)}

// Match the actual order, including pauses, after a move, undo or restore.
// Build the index lazily because the piece catalog loads after this file.
const presetOrders=new Map()
const orderKey=xs=>xs.map(x=>x.kind+':'+x.seconds).join(' ')
function exampleShape(xs){
  if(xs.some(customContent))return ''
  if(!presetOrders.size){
    presetOrders.set(orderKey(originalKinds.map(kind=>({kind,seconds:types[kind].length}))),'original')
    for(const name of [...Object.keys(arrangements),...Object.keys(shortPresets)])
      presetOrders.set(orderKey(arrangementSteps(name)),name)
  }
  return presetOrders.get(orderKey(xs))||''
}

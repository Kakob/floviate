// Run node tests/coming-home/conversation-library.cjs. Use the actual story captions and
// editor timeline, then isolate the inserted audio with synthetic samples.
require('./engine.cjs')(async()=>{
  const fs = require('node:fs')
  const library = ConversationLibrary
  const before = JSON.stringify({prefs,plan})
  const captions = new Map(Object.entries(phrases))
  for (const cast of [nextTalk, doorStory, ...Object.values(storyTalk)]) {
    for (const scenes of Object.values(cast)) for (const scene of scenes) {
      scene.tracks.forEach(([key],i) => {
        captions.set(key,scene.lines[i][1].replace(/^“|”$/g,''))
      })
    }
  }
  const groups = {
    relief: ['nothing','turn','tomorrow','evening','put','talk/3','door/5','door/4'],
    joy: ['best','laugh','silly','thing','hoping','talk/8','storytalk/1','storytalk/5'],
    belong: ['seat','beside','together','saving','key','talk/2','talk/4','talk/7']
  }
  const seen = new Set()
  for (const [feel,keys] of Object.entries(groups)) {
    assert.ok(library.prompt(feel).trim())
    for (const voice of ['featured','june','alex','wren']) {
      const entries = library.choices(feel,voice)
      const expected = voice==='featured' ? keys.slice(0,5) : keys.slice(5).map(k=>k.replace('/','/'+voice))
      assert.deepEqual(entries.map(x=>x.key).sort(),expected.sort())
      for (const entry of entries) {
        const {key} = entry
        assert.ok(!seen.has(key),key)
        seen.add(key)
        assert.ok(library.has(key))
        assert.ok(captions.has(key),key)
        assert.deepEqual(entry,{key,feel,voice,text:captions.get(key)},key)
        assert.deepEqual(library.get(key),entry)
        assert.ok(fs.statSync(root+'/sounds/'+key+'.mp3').size>1000,key)
      }
    }
  }
  assert.equal(seen.size,42)
  for (const key of ['__proto__','@conversation','../voice','talk/sam0','rain']) {
    assert.equal(library.has(key),false)
    assert.equal(library.get(key),undefined)
  }

  // Test all legal insertion points including the beginning and the end.
  const p = introVisit('belong',3,prefs)
  const timeline = makePlan(p)
  const original = JSON.stringify({p,timeline})
  const seconds = 5.125
  for (let after=0; after<=timeline.parts.length; after++) {
    const mixed = withConversation(timeline,after,seconds)
    const start = after ? timeline.parts[after-1].end : 0
    assert.equal(mixed.conversationAt,start)
    assert.equal(mixed.total,timeline.total+seconds)
    assert.equal(mixed.place,timeline.place)
    assert.equal(mixed.parts.length,timeline.parts.length+1)
    const inserted = mixed.parts[after]
    assert.equal(inserted.start,start)
    assert.equal(inserted.seconds,seconds)
    assert.equal(inserted.end,start+seconds)
    assert.deepEqual(inserted.tracks,[['@conversation',0,1]])
    timeline.parts.forEach((part,i)=>{
      const delta=i<after?0:seconds
      assert.deepEqual(mixed.parts[i<after?i:i+1],{...part,start:part.start+delta,end:part.end+delta})
    })
  }
  for (const pos of [-1,.5,timeline.parts.length+1]) assert.throws(()=>withConversation(timeline,pos,seconds))
  for (const length of [-1,0,NaN,Infinity]) assert.throws(()=>withConversation(timeline,0,length))

  // Audible markers flank a mono conversation that crosses a four-second PCM
  // block. The background is silent so both channels can be checked exactly.
  const source=(duration,value)=>{
    const samples=new Float32Array(hz*duration).fill(value)
    return {length:samples.length,sampleRate:hz,numberOfChannels:1,getChannelData:()=>samples}
  }
  const clips=new Map([['lake',source(1,0)],['first',source(1,.25)],['last',source(1,-.25)]])
  loadPart=async key=>{
    assert.ok(clips.has(key),'Unexpected asset request '+key)
    return clips.get(key)
  }
  const shortPlan={place:'lake',total:2,parts:['first','last'].map((key,i)=>({
    kind:'dialogue',start:i,end:i+1,seconds:1,tracks:[[key,0,1]]
  }))}
  const mixed=withConversation(shortPlan,1,seconds)
  const snapshot=JSON.stringify(mixed)
  const audio=source(seconds,.5)
  const result=await renderPieces(p,mixed,[],()=>false,audio)
  assert.equal(result.full.type,'audio/wav')
  assert.equal(result.full.size,44+4*hz*mixed.total)
  const pcm=new Int16Array(await result.full.arrayBuffer(),44)
  for (const [time,amplitude] of [[.5,.25],[1.1,.5],[4.99,.5],[5.01,.5],[6,.5],[1.5+seconds,-.25]]) {
    const frame=2*Math.round(time*hz)
    for (const value of [pcm[frame],pcm[frame+1]]) assert.equal(value,Math.round(32767*amplitude))
  }
  await assert.rejects(renderPieces(p,mixed,[]),/Missing conversation audio/)
  await assert.rejects(renderPieces(p,mixed,[],()=>true,audio),{name:'AbortError'})
  assert.equal(JSON.stringify(mixed),snapshot)
  assert.equal(JSON.stringify({p,timeline}),original)
  assert.equal(JSON.stringify({prefs,plan}),before)
  console.log('Verified 42 conversation replies, source captions, session placement, rendered audio and unchanged drafts.')
})

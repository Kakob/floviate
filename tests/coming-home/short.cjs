// Three minutes is a starting arrangement. Edits must remain ordinary,
// reversible operations, including for the 11-second pause.
require('./engine.cjs')(()=>{
  const starts={release:[15,103],story:[0,60,130],quiet:[0,46,103,142]}
  let checked=0
  for(const [feel,mood] of Object.entries(feelings)){
    const first=firstVisit(feel,blank)
    assert.equal(exampleShape(defaultPieces(first)),'original')
    for(const name in arrangements)assert.equal(exampleShape(examplePieces(name,first)),name)
    for(const [key,at] of Object.entries(starts)){
      const base=arranged(first,examplePieces(key,first))
      const full=makePlan(base)
      assert.equal(exampleShape(full.parts),key)
      assert.equal(exampleShape(arrangeKind(base.pieces,'breath','together')),'')
      assert.equal(exampleShape(resizedPieces('breath',at.length+1,base.pieces,base)),'')
      assert.equal(exampleShape(base.pieces.map((x,i)=>i?x:{...x,seconds:x.seconds+5})),'')
      assert.equal(exampleShape(base.pieces.map((x,i)=>i?x:{...x,line:'Make this mine.'})),'')
      assert.equal(full.parts.filter(isScene).length,key==='story'?2:1)
      assert.equal(full.parts.at(-1).kind,'return')
      assert.equal(full.parts.filter(x=>x.kind==='dialogue').length,1)
      for(const data of [{note:'test'},{words:'Meet me by the door.'}]){
        const t=makePlan({...base,...data}), personal=t.parts.find(x=>x.personal)
        assert.equal(t.total,180)
        if(data.note)assert.ok(personal.tracks.some(([key])=>key==='@note'))
        else assert.ok(personal.script.join(' ').includes(data.words))
      }
      for(const moment of mood.scenes)for(const door of ['alex','light','soft']){
        const seed={...first,moment,door}
        const session=arranged(seed,examplePieces(key,seed))
        const saved=restoreFavorite(JSON.parse(JSON.stringify({...session,scoreVersion:10})))
        assert.deepEqual(makePlan(session),makePlan(saved))
        for(let take=0;take<=replayTakes.length;take++){
          const t=makePlan({...saved,take})
          const where=[feel,key,moment,door,take].join(' ')
          assert.equal(t.total,180,where)
          assert.equal(exampleShape(t.parts),key,where)
          const breaths=t.parts.filter(isBreath)
          assert.deepEqual(breaths.map(x=>x.start),at,where)
          assert.ok(breaths.every(x=>x.tracks.some(isSpeech)),where)
          const lines=t.parts.flatMap(x=>x.script)
          assert.equal(new Set(lines).size,lines.length,where)
          assert.ok(t.parts.filter(isScene).every(x=>x.value===moment),where)
          for(const [i,[a,b]] of t.captions.entries())
            assert.ok(a>=0&&a<b&&b<=180&&(!i||t.captions[i-1][1]<=a+.001),where)
          checked++
        }
      }
    }
  }
  console.log('Verified',checked,'three-minute arrangements, guided breath times, edits, messages and saved scores.')
})

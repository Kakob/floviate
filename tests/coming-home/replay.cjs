// Run with node tests/coming-home/replay.cjs. Compare actual clips, placement and text
// independently of the favorite matcher and any version numbers.
require('./engine.cjs')(()=>{
  const audio=t=>JSON.stringify([t.place,t.parts.map(x=>[x.start,x.end,x.tracks])])
  const speech=t=>t.parts.flatMap(x=>x.script)
  const sizes=[]
  for(const feel in feelings){
    const first=restore(firstVisit(feel,blank))
    for(const preset of ['default','guided','pair','home','deep',...Object.keys(shortPresets)]){
      const start=preset==='default'?first:arranged(first,preset==='guided'?guidedStart(first):examplePieces(preset,first))
      const clips=new Set(),scripts=new Set(),previews=new Set()
      let p=start
      for(let i=0;i<=replayTakes.length+1;i++){
        const t=makePlan(p),key=audio(t),lines=speech(t)
        if(i&&key===audio(makePlan(start))){
          assert.ok(sameVisit(start,p),'a complete cycle must match the original favorite')
          break
        }
        const label=[feel,preset,i].join(' ')
        assert.ok(!clips.has(key),label+' repeated recording')
        assert.ok(!scripts.has(JSON.stringify(lines)),label+' repeated narration')
        const short=JSON.stringify(t.preview.map(x=>[x.start,x.end,x.tracks]))
        assert.ok(!previews.has(short),label+' repeated preview')
        previews.add(short)
        clips.add(key)
        scripts.add(JSON.stringify(lines))
        assert.equal(new Set(lines).size,lines.length,label+' repeated cue')
        for(const [j,[a,b]] of t.captions.entries()){
          assert.ok(a>=0&&b>a&&b<=t.total&&(!j||t.captions[j-1][1]<=a+.001),label+' caption timing')
        }
        assert.deepEqual(p.pieces,start.pieces)
        for(const k of ['door','place','moment','feel'])assert.equal(p[k],start[k])
        const saved=restoreFavorite(JSON.parse(JSON.stringify({...p,id:123,scoreVersion:8})))
        assert.equal(audio(makePlan(saved)),key)
        assert.ok(sameVisit(saved,p))
        const next=evolve(saved,false)
        assert.ok(!sameVisit(saved,next))
        p=next
      }
      assert.ok(clips.size>=8,feel+' '+preset+' too few performances')
      sizes.push(clips.size)

      // Reproduce the old two-tap collision, even after refreshing piece IDs.
      if(preset==='default'||preset==='pair'){
        const old=restoreFavorite({...start,scoreVersion:undefined})
        const other={...old,variation:2,cc:false,pieces:old.pieces.map(x=>({...x,id:newId()}))}
        assert.equal(audio(makePlan(old)),audio(makePlan(other)))
        assert.ok(sameVisit(old,other))
        assert.equal(evolve(old,false).legacyScore,false)
      }
    }
    for(const message of [{note:'voice-a'},{words:'One more breath.'}]){
      const p={...first,...message},next=evolve(p,false)
      assert.equal(p.note,next.note)
      assert.equal(p.words,next.words)
      assert.ok(!sameVisit(first,p))
      const omitted=arranged(p,p.pieces.filter(x=>x.kind!=='message'))
      assert.ok(sameVisit(omitted,{...omitted,note:'',words:''}))
    }
    assert.ok(!sameVisit({...first,note:'voice-a'},{...first,note:'voice-b'}))
    assert.ok(!sameVisit({...first,words:'one'},{...first,words:'two'}))
    const still=arranged(first,[piece('still')])
    assert.equal(evolve(still,false),still,'no replacement exists for pure silence')
    assert.ok(sameVisit(still,{...still,place:'snow',door:'alex',take:7}))
    const onlyBreath=arranged(first,[piece('breath')])
    assert.notEqual(audio(makePlan(onlyBreath)),audio(makePlan(evolve(onlyBreath,false))))
  }
  console.log('Checked',sizes.length,'replay cycles with',Math.min(...sizes),'to',Math.max(...sizes),'distinct performances, saved versions and personal messages.')
})

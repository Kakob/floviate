// Cover the live score independently of the dialog and the audio transport.
require('./engine.cjs')(()=>{
  const fs=require('node:fs')
  const save=p=>restoreFavorite(JSON.parse(JSON.stringify({...p,scoreVersion:10})))
  assert.equal(plan.total,212)
  assert.equal(runCount(plan.parts,'breath'),3)
  let edits=0,sets=0
  for(const feel in feelings){
    const original=restore(firstVisit(feel,blank))
    assert.equal(makePlan(original).total,180)
    const starter=arranged(original,guidedStart(original))
    const t=makePlan(starter)
    assert.equal(t.total,212)
    assert.equal(runCount(t.parts,'breath'),3)
    assert.equal(new Set(t.parts.filter(isBreath).map(x=>x.script.join(' '))).size,3)
    assert.deepEqual(makePlan(save(starter)),t)
    for(const [preset,n] of [['home',4],['pair',2],['deep',6]]){
      const presetRows=examplePieces(preset,original)
      assert.equal(runCount(presetRows,'breath'),n)
      const together=arrangeKind(presetRows,'breath','together')
      assert.equal(runCount(together,'breath'),1)
      const apart=arrangeKind(together,'breath','spread')
      assert.equal(runCount(apart,'breath'),n)
      assert.deepEqual(apart.filter(isBreath).map(x=>x.id),presetRows.filter(isBreath).map(x=>x.id))
      assert.deepEqual(apart.filter(x=>!isBreath(x)),presetRows.filter(x=>!isBreath(x)))
    }
    const high=resizedPieces('breath',16,starter.pieces,starter)
    assert.equal(high[0].kind,'arrive')
    assert.equal(high.at(-1).kind,'return')
    assert.equal(high.filter(isBreath).length,16)
    const old=original.pieces.slice()
    old.splice(2,0,piece('breath'))
    const saved=restoreFavorite({...original,scoreVersion:8,pieces:old})
    assert.deepEqual(saved.pieces,old)
    const split=arranged(saved,moveSet(old,new Set([old[2].id]),6))
    assert.ok(split.pieces.filter(isBreath).every(x=>x.spacing==='spread'))
    assert.ok(!old.some(x=>x.spacing))
    for(const set of passageLibrary){
      const parts=passagePieces(set)
      const ids=new Set(parts.map(x=>x.id))
      for(const at of [0,3,starter.pieces.length-1,starter.pieces.length]){
        const xs=starter.pieces.slice()
        xs.splice(at,0,...parts)
        const mix=arranged(starter,xs)
        const out=makePlan(mix)
        assert.deepEqual(makePlan(save(mix)),out)
        for(const [i,x] of out.parts.entries()){
          assert.equal(x.ordinal,out.parts.slice(0,i+1).filter(z=>z.kind===x.kind).length)
          assert.equal(x.count,out.parts.filter(z=>z.kind===x.kind).length)
          if(ids.has(x.id)&&x.cue)assert.deepEqual(x.tracks,chosenGuide(x.kind,x.cue).tracks)
          if(!ids.has(x.id)&&!isBreath(x))assert.deepEqual(x.script,t.parts.find(y=>y.id===x.id).script,set.name+' at '+at+' changed '+x.title)
        }
        const moved=moveSet(xs,ids,0)
        assert.deepEqual(moved,[...parts,...starter.pieces])
        const copied=moveSet(moved,ids,1,true)
        assert.equal(copied.length,moved.length+parts.length)
        assert.equal(new Set(copied.map(x=>x.id)).size,copied.length)
        assert.deepEqual(copied.slice(1,1+parts.length).map(x=>x.cue),parts.map(x=>x.cue))
        sets++
      }
    }
    for(const kind of originalKinds){
      const i=starter.pieces.findIndex(x=>x.kind===kind)
      const withContent=extra=>arranged(starter,starter.pieces.map((x,j)=>i===j?{...x,...extra}:x))
      const line='Rest here with me.',clip='data:audio/wav;base64,YQ=='
      for(const extra of [{line},{clip},{clip,line},...(guideChoices[kind]||[]).map(cue=>({cue}))]){
        const edit=withContent(extra),out=makePlan(edit),x=out.parts[i]
        assert.ok(out.preview.some(z=>z.id===x.id))
        assert.deepEqual(makePlan(save(edit)),out)
        assert.ok(sameVisit(edit,save(edit)))
        const replay=makePlan(evolve(edit,false)).parts[i]
        assert.deepEqual(replay.tracks,x.tracks)
        assert.deepEqual(replay.script,x.script)
        if(extra.line)assert.deepEqual(x.script,[line])
        if(extra.clip){
          assert.equal(x.tracks[0][0],'@clip/'+x.id)
          assert.ok(!sameVisit(edit,withContent({...extra,clip:'data:audio/wav;base64,Yg=='})))
          assert.ok(sameVisit(edit,{...edit,pieces:edit.pieces.map(z=>({...z,id:newId()}))}))
        }else if(extra.line)assert.ok(x.reading&&!x.tracks.length)
        else{
          assert.ok(x.script.length&&x.tracks.length)
          for(const [name,at] of x.tracks){
            assert.ok(at>=0&&at<x.seconds,name)
            assert.ok(fs.existsSync(root+'/sounds/'+name+'.mp3'),name)
          }
        }
        edits++
      }
    }
  }
  console.log('Passed',sets,'guided set insertions, moves and copies,',edits,'personalizations, presets, Favorites and replay.')
})

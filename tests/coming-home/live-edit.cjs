// Run with node tests/coming-home/live-edit.cjs. Uses the actual score and rendered cue times.
require('./engine.cjs')(() => {
  const base=restore(firstVisit('relief',blank))
  function count(p,n){
    prefs=p
    return arranged(p,resizedPieces('scene',n))
  }
  for(const deep of [false,'grouped','spread']){
    const long=examplePieces('deep',base)
    const six=deep?arranged(base,deep==='grouped'?arrangeKind(long,'breath','together'):long):count(base,6)
    const before=makePlan(six), after=makePlan(count(six,5))
    const at=deep==='spread'?before.parts.filter(isScene)[1].start+5:deep?815:135
    const old=pieceAt(before.parts,at)
    assert.equal(old.ordinal,2)
    const start=remapTime(before,after,at)
    const moved=pieceAt(after.parts,start)
    assert.equal(start,deep==='spread'?after.parts.find(isScene).start:deep?783:103)
    assert.equal(moved.ordinal,1)
    assert.equal(moved.script[0],old.script[0])
    assert.equal(remapTime(after,before,start),old.start,'undo should follow the sentence')
    plan=before
    const preview=before.preview.find(x=>x.id===old.id)
    assert.equal(remapTime(before,after,storyTime(preview.start+5)),start)

    // Moving or lengthening another row should preserve the precise offset.
    const edited=makePlan(arranged(six,six.pieces.map((x,i)=>i?x:{...x,seconds:x.seconds+5})))
    assert.equal(remapTime(before,edited,at+.125),at+5.125)
    const noScenes=makePlan(count(six,0))
    const next=before.parts.find(x=>x.start>=old.end&&!isScene(x))
    assert.equal(remapTime(before,noScenes,at),noScenes.parts.find(x=>x.id===next.id).start)
  }
  // When a story contracts from several rows to a single group, the old line
  // can be the second take in that group. Never restart partway into a word.
  const two=makePlan(count(base,2)),one=makePlan(base)
  const from=two.parts.filter(isScene)[1]
  const to=one.parts.find(isScene)
  assert.equal(from.script[0],to.script[1])
  const joined=remapTime(two,one,from.start+5)
  assert.equal(joined,to.start+to.tracks[1][1])
  assert.equal(remapTime(one,two,joined),from.start,'undo at fractional cue boundary')

  // Every changed scene must land at an actual line or piece boundary.
  let checked=0
  for(const feel of Object.keys(feelings)){
    const p=restore(firstVisit(feel,blank))
    for(let n=1;n<=6;n++){
      const source=count(p,n),before=makePlan(source)
      for(let m=0;m<=6;m++){
        if(m===n)continue
        const after=makePlan(count(source,m))
        for(const part of before.parts.filter(isScene)){
          for(const [,offset] of part.tracks.filter(isSpeech)){
            const time=remapTime(before,after,part.start+offset+.5)
            const dest=pieceAt(after.parts,time)
            const unchanged=part.id===dest.id&&JSON.stringify(part.tracks)===JSON.stringify(dest.tracks)
            if(unchanged)assert.equal(time,dest.start+(part.start+offset+.5-part.start))
            else assert.ok(time===dest.start||dest.tracks.filter(isSpeech).some(([,start])=>time===dest.start+start))
            checked++
          }
        }
      }
    }
  }
  console.log('Live edits passed both reported positions, preview, undo, removal, grouped narration and',checked,'sentence transitions.')
})

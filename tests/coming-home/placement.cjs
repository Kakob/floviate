// Run with node tests/coming-home/placement.cjs. Test the shared operations on all
// kinds, including those that did not have spacing controls in v10.
require('./engine.cjs')(()=>{
  const ids=xs=>xs.map(x=>x.id)
  const stripped=xs=>xs.map(({spacing,...p})=>p)
  const story=xs=>ids(xs.filter(x=>!types[x.kind].repeat&&!customContent(x)))
  function samePieces(source,output,selected){
    assert.equal(output.length,source.length)
    assert.equal(timeOf(output),timeOf(source))
    assert.deepEqual(output.filter(x=>!selected.has(x.id)),source.filter(x=>!selected.has(x.id)))
    assert.deepEqual(stripped(output.filter(x=>selected.has(x.id))),stripped(source.filter(x=>selected.has(x.id))))
    assert.equal(new Set(ids(output)).size,source.length)
  }
  let checked=0
  for(const feel in feelings)for(const preset in arrangements){
    const p=firstVisit(feel,blank)
    const start=examplePieces(preset,p)
    const base=JSON.stringify(start)
    for(const kind in types){
      const n=ofKind(start,kind).length
      const plus=resizedPieces(kind,n+1,start,p)
      assert.equal(timeOf(plus)-timeOf(start),types[kind].length)
      assert.equal(ofKind(plus,kind).length,n+1)
      const known=new Set(ids(start))
      assert.deepEqual(plus.filter(x=>known.has(x.id)),start)
      const single=resizedPieces(kind,1,start,p)
      const empty=resizedPieces(kind,0,start,p)
      for(const mode of ['spread','story','together']){
        assert.equal(arrangeKind(single,kind,mode),single)
        assert.equal(arrangeKind(empty,kind,mode),empty)
      }
      const xs=resizedPieces(kind,Math.max(n,3),start,p)
      const selected=new Set(ids(ofKind(xs,kind)))
      const group=arrangeKind(xs,kind,'together')
      samePieces(xs,group,selected)
      assert.equal(runCount(group,kind),1)
      assert.equal(group.findIndex(x=>x.kind===kind),xs.findIndex(x=>x.kind===kind))
      for(const mode of ['spread','story']){
        const out=arrangeKind(group,kind,mode)
        samePieces(group,out,selected)
        if(mode==='story')assert.deepEqual(story(group),story(out))
        else assert.ok(runCount(out,kind)>=2)
        assert.equal(arrangeKind(out,kind,mode),out,'already spaced '+kind+' / '+mode)
        const visit=arranged(p,out)
        const t=makePlan(visit)
        const lines=t.parts.flatMap(x=>x.script)
        assert.equal(new Set(lines).size,lines.length,[feel,preset,kind,mode].join(' '))
        assert.deepEqual(t,makePlan(restoreFavorite(JSON.parse(JSON.stringify({...visit,scoreVersion:10})))))
        checked++
      }
      const keep=ofKind(xs,kind).at(-1)
      const edited=xs.map(x=>x===keep?{...x,seconds:x.seconds+5,...(types[kind].at!=null?{line:'My own words.'}:{})}:x)
      const fewer=resizedPieces(kind,1,edited,p)
      assert.equal(ofKind(fewer,kind)[0].id,keep.id)
      samePieces(edited,arrangeKind(edited,kind,'spread'),selected)
      assert.equal(JSON.stringify(start),base)
    }
    const mixed=new Set(ids(start.slice(1,5)))
    samePieces(start,spacePieces(start,mixed,'spread'),mixed)
    samePieces(start,spacePieces(start,mixed,'together'),mixed)
    const several=new Set(ids(start.filter((x,i)=>i%4===1)))
    assert.deepEqual(story(spacePieces(start,several,'story')),story(start))
  }
  for(const kind in types){
    const xs=[piece(kind,prefs.moment)]
    assert.equal(resizedPieces(kind,0,xs).length,1)
    const max=limits(xs,kind).max
    const full=resizedPieces(kind,max+1,xs)
    assert.equal(full.length,max)
    assert.ok(timeOf(full)<=maxSeconds)
  }
  console.log('Passed',checked,'placement cases across all 11 kinds, saved order, custom durations, mixed selections and count limits.')
})

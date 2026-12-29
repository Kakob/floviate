// Run with node tests/coming-home/stories.cjs. Compare the words even when they move
// to a different slot. Keep the room and companion fixed across stories.
require('./engine.cjs')(()=>{
  const fs=require('node:fs')
  const files=new Set()
  const featured=(feel,door)=>({...firstVisit(feel,blank),door,place:'rain'})
  const cuts=(p,counts)=>arranged(p,originalKinds.flatMap(k=>
    Array.from({length:counts[k]??1},()=>piece(k,p.moment))))
  const spoken=t=>t.parts.filter(x=>x.script.length)
  const lines=t=>spoken(t).flatMap(x=>x.script)
  const callbacks={
    r6_5:'r6_4',r6_9:'r6_8',r6_10:'r6_5',r6_13:'r6_4',
    b4_5:'b4_4',b4_6:'b4_3',b4_9:'b4_6',b4_10:'b4_6',b4_11:'b4_6',b4_12:'b4_9',
    b0_8:'b0_7',b0_9:'b0_2',b0_10:'b0_5',b0_11:'b0_9',b0_12:'b0_9',
    ja2:'ja1',ja3:'ja2',jh2:'jh1',jb2:'jb1',jl2:'b4_6',jc1:'b4_9',jm1:'b4_9'
  }
  let tested=0
  function check(p){
    const t=makePlan(p)
    assert.equal(t.total,timeOf(p.pieces))
    assert.equal(new Set(lines(t)).size,lines(t).length,'repeated line in '+p.moment)
    for(const part of t.parts){
      if(['still','sound'].includes(part.kind))continue
      assert.ok(part.tracks.length&&part.script.length&&!part.reading,part.title)
      for(const [file,at] of part.tracks){
        assert.ok(at>=0&&at<part.seconds)
        files.add(file)
      }
    }
    for(const parts of [t.parts,t.preview]){
      const ids=parts.flatMap(x=>x.tracks.map(y=>y[0].replace(/^serial\//,'')))
      for(const [later,earlier] of Object.entries(callbacks)){
        if(ids.includes(later))assert.ok(ids.includes(earlier)&&ids.indexOf(earlier)<ids.indexOf(later),earlier+' required before '+later)
      }
    }
    for(const [i,[a,b]] of t.captions.entries()){
      assert.ok(a>=0&&b>a&&b<=t.total&&(!i||t.captions[i-1][1]<=a+.001))
    }
    tested++
    return t
  }
  for(const door of ['alex','gentle','hush']){
    const deep=Object.keys(feelings).map(feel=>{
      const p=featured(feel,door)
      const t=check(arranged(p,examplePieces('deep',p)))
      assert.equal(t.total,1350)
      assert.equal(spoken(t).length,54)
      return t
    })
    const shared=sets=>[...sets[0]].filter(row=>sets.every(s=>s.has(row)))
    const words=deep.map(t=>new Set(spoken(t).map(x=>x.script.join(' '))))
    assert.deepEqual(shared(words),[guideLines.j9[1],subLines.received[1]])
    for(let i=0;i<3;i++)for(let j=i+1;j<3;j++)assert.ok(shared([words[i],words[j]]).length<=8)
    const dialogue=deep.flatMap(t=>t.parts.filter(x=>x.kind==='dialogue').flatMap(x=>x.script))
    assert.equal(new Set(dialogue).size,36)
  }
  for(const feel of Object.keys(feelings)){
    const p=featured(feel,'gentle')
    for(let scene=1;scene<=6;scene++)for(let n=1;n<=6;n++){
      const counts=Object.fromEntries(originalKinds.map(k=>[k,n]))
      const x=cuts(p,{...counts,scene})
      for(const words of ['My own words','']){
        const note=words?'':'data:audio/wav;base64,example'
        const message=makePlan({...x,words,note}).parts.find(x=>x.personal)
        assert.ok(words?message.script.includes(words):message.tracks[0][0]==='@note')
      }
      for(let i=0;i<8;i++)check(cuts(p,{...counts,scene,dialogue:i&1?0:n,journey:i&2?0:n,listen:i&4?0:n}))
      check(cuts(p,{...counts,arrive:6,breath:4,journey:5,scene}))
    }
  }
  for(const file of files)assert.ok(fs.existsSync(root+'/sounds/'+file+'.mp3'),file)
  console.log('Checked',tested,'story cuts,',files.size,'audio assets, the three casts, preview dependencies and personal messages.')
})

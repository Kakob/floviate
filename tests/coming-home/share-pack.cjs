// Exercise the real arrangement and replay readers, without a microphone or network.
require('./engine.cjs')(async()=>{
  const {clean,pack,unpack}=await import('../../web/public/coming-home/share-pack.js')
  const wav=new Blob(['RIFF1234WAVE',new Uint8Array(32)],{type:'audio/wav'})
  const mp3=new Blob(['ID3',new Uint8Array(64)],{type:'audio/mpeg'})
  for(const mood of Object.keys(feelings)){
    for(const minutes of [3,5,10,0]){
      const p=minutes?introVisit(mood,minutes,prefs):classic(mood,prefs)
      const t=makePlan(p)
      for(const preview of [true,false]){
        const snap=homeReplay(p,t,{full:wav,short:mp3},preview,0)
        const track=await snap.audio()
        assert.equal(track,preview?mp3:wav)
        assert.equal(snap.duration,preview?t.brief:t.total)
        assert.equal(snap.privateItems.length,0)
        const blob=await pack({...snap,unused:'~unused~',visual:{...snap.visual,history:'~history~'}},track)
        assert.ok(!(await blob.text()).includes('~unused~'))
        assert.ok(!(await blob.text()).includes('~history~'))
        const replay=await unpack(blob)
        assert.deepEqual(await clean(replay),await clean(snap))
        assert.equal((await replay.audio()).size,track.size)
        assert.ok(replay.privateItems.length>0)
        await assert.rejects(()=>unpack(blob.slice(0,blob.size-1)))
      }
    }
  }
  const p=introVisit('joy',3,prefs)
  p.words='Synthetic example';p.note='~hidden-source~'
  const t=makePlan(p),s=homeReplay(p,t,{full:wav},false,0)
  assert.equal(s.privateItems.length,2)
  const file=await pack(s,wav)
  assert.ok(!(await file.text()).includes(p.note))
  const replay=await unpack(file)
  assert.ok(replay.cues.some(c=>c.text===p.words))
  const silent=await unpack(await pack({...s,kind:'mandala'},null))
  assert.equal(await silent.audio(),null)
  await assert.rejects(()=>clean({...s,kind:'javascript'}))
  await assert.rejects(()=>clean({...s,visual:{trail:[.5]}}))
  await assert.rejects(()=>clean({...s,cues:[{start:1,end:0}]}))
  await assert.rejects(()=>pack(s,new Blob(['<html>bad</html>'])))
  await assert.rejects(()=>unpack(new Blob(['FLOV1XXXX00'])))
  console.log('Replay files passed · 24 timelines, private words, recordings, silent files, broken downloads and unsupported inputs')
})

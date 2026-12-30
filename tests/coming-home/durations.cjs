// Run node tests/coming-home/durations.cjs, optionally with --audio for real MP3/WAV checks.
require('./engine.cjs')(async()=>{
  const fs = require('node:fs')
  const audio = process.argv.includes('--audio')
  const clips = new Map()
  if (audio) loadPart = async name => {
    if (!clips.has(name)) {
      const raw = require('node:child_process').execFileSync('ffmpeg',
        ['-v','error','-i',root+'/sounds/'+name+'.mp3','-ar',String(hz),'-ac','1','-f','f32le','pipe:1'],
        {maxBuffer:16e6})
      const ch = new Float32Array(raw.buffer,raw.byteOffset,raw.length/4)
      clips.set(name,{length:ch.length,numberOfChannels:1,getChannelData:()=>ch})
    }
    return clips.get(name)
  }
  const prior = {...prefs, cc:false, words:'Private', note:'Example', pieces:[{...piece('message'),clip:'private'}]}
  const before = JSON.stringify(prior)
  const presets = {3:'story',5:'intro5',10:'intro10'}
  for (const feel of Object.keys(feelings)) for (const minutes of [3,5,10]) {
    const p = introVisit(feel, minutes, prior)
    assert.equal(p.feel,feel)
    assert.equal(p.cc,false)
    assert.equal(p.moment,feelings[feel].first)
    assert.ok(!hasNote(p) && !p.pieces.some(customContent))
    assert.equal(exampleShape(p.pieces),presets[minutes])
    const t = makePlan(p)
    assert.equal(t.total,60*minutes)
    assert.equal(t.parts.at(-1).kind,'return')
    assert.equal(t.parts.filter(isBreath).length,minutes===3?3:minutes===5?4:6)
    assert.equal(runCount(t.parts,'breath'),t.parts.filter(isBreath).length)
    assert.equal(new Set(t.captions.map(c=>c[2])).size,t.captions.length)
    for (const [i,[start,end]] of t.captions.entries()) {
      assert.ok(start >= (t.captions[i-1]?.[1]||0)-.001 && end>start && end<=t.total)
    }
    for (const x of t.parts) {
      assert.ok(!x.reading && x.script.length && x.tracks.some(isSpeech),x.title)
      for (const [key] of x.tracks) assert.ok(fs.existsSync(root+'/sounds/'+key+'.mp3'),key)
    }
    const saved=restoreFavorite(JSON.parse(JSON.stringify({...p,scoreVersion:10})))
    assert.deepEqual(makePlan(saved),t)
    const edit=arranged(p,[...p.pieces,piece('still')])
    assert.equal(makePlan(edit).total,t.total+15)
    assert.equal(exampleShape(edit.pieces),'')
    if (audio) {
      const out=await renderPieces(p,t,t.excerpts)
      assert.equal(out.full.size,44+4*hz*t.total)
      assert.equal(out.short.size,44+4*hz*t.brief)
      for (const x of t.parts) for (const [name,at,,skip=0,len] of x.tracks.filter(isSpeech)) {
        const available=clips.get(name).length/hz-skip
        assert.ok(available>0 && (!len || len<=available) && at+(len||available)<=x.seconds,
          feel+' '+minutes+' min: clipped '+name)
      }
    }
  }
  assert.equal(JSON.stringify(prior),before)
  assert.throws(()=>introVisit('unknown',3),RangeError)
  assert.throws(()=>introVisit('joy',9),RangeError)
  console.log('Verified 9 introductory scores, captions, saved edits and fresh-session privacy'+(audio?' with real audio.':'.'))
})

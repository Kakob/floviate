// Run with --audio for gapless decoded length and a comparison against the
// source mix's stereo RMS waveform, including the shortened story previews.
require('./engine.cjs')(async()=>{
  const fs=require('node:fs')
  const {execFileSync}=require('node:child_process')
  const checkAudio=process.argv.includes('--audio')
  let totalBytes=0
  function checkFile(path,bars,seconds,rate){
    const size=fs.statSync(root+'/'+path).size
    totalBytes+=size
    assert.ok(Math.abs(size-rate*seconds)<2048, path+' unexpected size')
    assert.equal(bars.length,120)
    assert.ok(bars.every(v=>v>=0&&v<=1)&&bars.some(v=>v>.25))
    if(!checkAudio)return
    const raw=execFileSync('ffmpeg',['-v','error','-i',root+'/'+path,
      '-f','s16le','pipe:1'],{maxBuffer:65e6})
    assert.equal(raw.length,seconds*hz*4,path+' incorrect duration, rate or channels')
    const power=new Float64Array(120),count=new Uint32Array(120)
    for(let i=0;i<raw.length;i+=40){
      const k=Math.floor(i*120/raw.length)
      power[k]+=raw.readInt16LE(i)**2+raw.readInt16LE(i+2)**2
      count[k]++
    }
    const errors=bars.map((v,k)=>Math.abs(v-Math.max(.1,Math.min(1,
      3.4*Math.pow(power[k]/(count[k]*2*32767**2),.334)))))
    const mean=errors.reduce((a,b)=>a+b)/errors.length
    assert.ok(mean<.04,path+' does not match mixer waveform '+mean)
  }
  for(const feel of Object.keys(feelings))for(const minutes of [3,5,10]){
    const p=restore(introVisit(feel,minutes)), t=makePlan(p)
    const record=recordedIntro(p,t)
    assert.ok(record, feel+' '+minutes+' needs a fresh render')
    checkFile(record.track,record.wave,t.total,8000)
    checkFile(record.preview,record.brief,t.brief,6000)
    for(const q of [{...p,note:'private'},{...p,words:'private'},
        {...p,pieces:p.pieces.map((x,i)=>i?x:{...x,clip:'private'})}]){
      assert.equal(recordedIntro(q,t),null)
    }
    assert.equal(recordedIntro(p,{...t,place:'different'}),null)
    assert.equal(recordedIntro(p,{...t,excerpts:[]}),null)
    const changed=structuredClone(t)
    changed.parts[0].tracks[0][1]+=.05
    assert.equal(recordedIntro(p,changed),null)
  }
  assert.ok(totalBytes<37e6)
  // Deduplicate overlapping requests, retry failures, and evict by byte
  // weight even below the old clip-count limit.
  let decodes=0
  reader=()=>({})
  decoded=async name=>{
    decodes++
    if(name==='sounds/missing.mp3')throw Error('offline')
    return {numberOfChannels:2,length:3e6}
  }
  await Promise.all([loadPart('a'),loadPart('a')])
  assert.equal(decodes,1)
  await loadPart('b')
  assert.deepEqual([...cache.keys()],['b'])
  assert.equal(decodedBytes,24e6)
  for(let n=0;n<2;n++)await assert.rejects(loadPart('missing'),/offline/)
  assert.equal(decodes,4)
  console.log('Checked all nine intros, previews, score matching, privacy, and decoded clip cache.',totalBytes,'bytes',checkAudio?'with audio':'')
})

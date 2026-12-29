// Run node tests/coming-home/three-audio.cjs with ffmpeg installed. Decode locally,
// then check the shipped WAV renderer against the actual spoken clips.
require('./engine.cjs')(async()=>{
  const {execFileSync}=require('node:child_process')
  const cache=new Map()
  loadPart=async name=>{
    if(cache.has(name))return cache.get(name)
    const bytes=execFileSync('ffmpeg',['-v','error','-i',root+'/sounds/'+name+'.mp3',
      '-f','f32le','-ar',String(hz),'-ac','2','pipe:1'],{maxBuffer:40e6})
    const data=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.length/4)
    const channels=[new Float32Array(data.length/2),new Float32Array(data.length/2)]
    for(let i=0;i<data.length;i++)channels[i%2][i>>>1]=data[i]
    const clip={numberOfChannels:2,length:channels[0].length,getChannelData:i=>channels[i]}
    cache.set(name,clip)
    return clip
  }
  const frames=t=>Math.round(hz*t)
  async function verify(wav,rows,seconds,label){
    const raw=await wav.arrayBuffer(),header=new DataView(raw)
    assert.equal(header.getUint32(24,true),hz)
    assert.equal(header.getUint16(22,true),2)
    assert.equal(header.getUint16(34,true),16)
    assert.equal(header.getUint32(40,true),4*frames(seconds))
    assert.equal(raw.byteLength,44+4*frames(seconds))
    const pcm=new Int16Array(raw,44)
    for(const part of rows)for(const [name,at,,skip=0,len] of part.tracks.filter(isSpeech)){
      const src=cache.get(name).getChannelData(0)
      const from=frames(skip),n=len?frames(len):src.length-from
      const where=label+' '+name+' at '+part.start
      assert.ok(at>=0&&n>0&&n+from<=src.length,where+' invalid source slice')
      assert.ok(frames(at)+n<=frames(part.seconds),where+' voice cut off by piece boundary')
      // Correlate against the source so a bed of rain alone cannot pass.
      const start=frames(part.start)+frames(at)
      let dot=0,energy=0,mixed=0
      for(let i=0;i<n;i+=7){
        const a=src[from+i],b=pcm[2*(start+i)]
        dot+=a*b
        energy+=a*a
        mixed+=b*b
      }
      assert.ok(dot/Math.sqrt(energy*mixed)>.2,where+' missing voice')
    }
  }
  const keys=Object.keys(shortPresets)
  assert.equal(keys.length,3)
  for(const feel of Object.keys(feelings))for(const key of keys){
    const p=firstVisit(feel,blank)
    const visit=arranged(p,examplePieces(key,p)),t=makePlan(visit),label=feel+' '+key
    const breaths=t.parts.filter(isBreath)
    assert.equal(t.total,180,label)
    assert.ok(t.brief>0&&t.brief<=180,label)
    assert.ok(breaths.length>1&&breaths.every(x=>x.tracks.some(isSpeech)),label)
    assert.equal(runCount(t.parts,'breath'),breaths.length,label+' consecutive breaths')
    assert.equal(new Set(breaths.map(x=>x.script.join(' '))).size,breaths.length,label)
    const spoken=breaths.flatMap(x=>x.tracks.filter(isSpeech).map(([name])=>name))
    assert.equal(new Set(spoken).size,spoken.length,label+' repeated breath recording')
    const out=await renderPieces(visit,t,t.excerpts)
    await verify(out.full,t.parts,180,label)
    await verify(out.short,t.preview,t.brief,label+' preview')
    console.log(label,'180 s verified, breath cues at',breaths.map(x=>x.start).join(', '),'s')
  }
})

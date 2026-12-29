// Optional end-to-end audio check. Run node tests/coming-home/replay-audio.cjs with
// ffmpeg installed. Use the shipped WAV renderer, decoding MP3s locally
// in place of the browser's OfflineAudioContext.
require('./engine.cjs')(async()=>{
  const {execFileSync}=require('node:child_process')
  const decodedFiles=new Map()
  loadPart=async name=>{
    if(decodedFiles.has(name))return decodedFiles.get(name)
    const bytes=execFileSync('ffmpeg',['-v','error','-i',root+'/sounds/'+name+'.mp3',
      '-f','f32le','-ar',String(hz),'-ac','2','pipe:1'],{maxBuffer:40e6})
    const data=new Float32Array(bytes.buffer,bytes.byteOffset,bytes.byteLength/4)
    const pair=[new Float32Array(data.length/2),new Float32Array(data.length/2)]
    for(let i=0;i<data.length;i++)pair[i%2][i>>>1]=data[i]
    const clip={numberOfChannels:2,length:pair[0].length,getChannelData:n=>pair[n]}
    decodedFiles.set(name,clip)
    return clip
  }
  for(const feel of Object.keys(feelings)){
    for(const preset of ['base','guided','pair','home','deep']){
      const p=firstVisit(feel,blank)
      let visit=preset==='base'?restore(p):arranged(p,preset==='guided'?guidedStart(p):examplePieces(preset,p))
      const prior=[]
      for(let tap=0;tap<=2;tap++){
        const t=makePlan(visit)
        const out=await renderPieces(visit,t,t.excerpts)
        const bytes=Buffer.from(await out.full.arrayBuffer())
        const preview=Buffer.from(await out.short.arrayBuffer())
        assert.equal(preview.length,44+4*hz*t.brief)
        assert.equal(bytes.length,44+4*hz*t.total)
        for(const old of prior){
          assert.ok(!bytes.equals(old.bytes),'duplicate recording in '+feel+' '+preset)
          assert.ok(!preview.equals(old.preview),'duplicate preview in '+feel+' '+preset)
          assert.ok(!sameVisit(visit,old.visit))
        }
        assert.ok(sameVisit(visit,restoreFavorite({...visit,scoreVersion:8})))
        prior.push({visit,bytes,preview})
        visit=evolve(visit,false)
      }
      console.log(feel,preset,'3 distinct WAVs and previews with matching Favorites behavior')
    }
  }
})

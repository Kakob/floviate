// ISO BMFF, one contiguous chunk per track. Baseline AVC avoids B frames,
// so presentation order must match decode order. Keep media out of moov.
const W=720,H=1280,FPS=24,RATE=48000
const videoConfig={codec:'avc1.42E01F',avc:{format:'avc'},width:W,height:H,
  bitrate:3400000,framerate:FPS,latencyMode:'realtime'}
const audioConfig={codec:'mp4a.40.2',sampleRate:RATE,numberOfChannels:1,bitrate:96000}

export async function supported(hasAudio){
  try{
    if(typeof VideoFrame==='undefined'||typeof VideoEncoder==='undefined')return false
    if(hasAudio&&(typeof AudioData==='undefined'||typeof AudioEncoder==='undefined'||
      typeof OfflineAudioContext==='undefined'||!(await AudioEncoder.isConfigSupported(audioConfig)).supported))return false
    return (await VideoEncoder.isConfigSupported(videoConfig)).supported
  }catch{return false}
}

const z=n=>new Uint8Array(n)
const b=(...v)=>Uint8Array.from(v)
const u16=n=>b(n>>>8,n)
const u32=n=>b(n>>>24,n>>>16,n>>>8,n)
const str=s=>b(...Array.from(s,c=>c.charCodeAt(0)))
function join(...parts){
  const a=z(parts.reduce((sum,p)=>sum+p.length,0))
  let offset=0
  for(const p of parts){a.set(p,offset);offset+=p.length}
  return a
}
const box=(type,...parts)=>join(u32(8+parts.reduce((n,x)=>n+x.length,0)),str(type),...parts)
const full=(type,flags,...parts)=>box(type,u32(flags),...parts)
const matrix=join(u32(65536),z(12),u32(65536),z(12),u32(0x40000000))
function entry(t){
  const start=join(z(6),u16(1))
  if(t.video)return box('avc1',start,z(16),u16(W),u16(H),u32(0x480000),u32(0x480000),
    z(4),u16(1),z(32),u16(24),u16(65535),box('avcC',t.config))
  const desc=(tag,...parts)=>{
    const data=join(...parts)
    if(data.length>=128)throw Error('Unexpected AAC metadata')
    return join(b(tag,data.length),data)
  }
  const decoder=desc(4,b(0x40,0x15,0,8,0),u32(192000),u32(96000),desc(5,t.config))
  const stream=desc(3,u16(2),b(0),decoder,desc(6,b(2)))
  return box('mp4a',start,z(8),u16(1),u16(16),z(4),u32(RATE*65536),full('esds',0,stream))
}
function track(t,duration,offset){
  const n=t.samples.length,video=t.video
  if(!n||!t.config?.length||video&&!t.keys.length)throw Error('Missing encoded samples')
  const ticks=video?RATE/FPS:1024
  const mediaDuration=n*ticks
  const trim=Math.max(0,Math.min(mediaDuration-duration,Math.round(-t.first*RATE/1e6)))
  const head=full('tkhd',7,z(8),u32(video?1:2),z(4),u32(duration),z(12),
    u16(video?0:256),z(2),matrix,u32(video?W*65536:0),u32(video?H*65536:0))
  const edit=box('edts',full('elst',0,u32(1),u32(duration),u32(trim),u32(65536)))
  const mdhd=full('mdhd',0,z(8),u32(RATE),u32(mediaDuration),u16(0x55c4),z(2))
  const hdlr=full('hdlr',0,z(4),str(video?'vide':'soun'),z(12),str(video?'Video':'Audio'),b(0))
  const ref=box('dinf',full('dref',0,u32(1),full('url ',1)))
  const stbl=box('stbl',
    full('stsd',0,u32(1),entry(t)),
    full('stts',0,u32(1),u32(n),u32(ticks)),
    video?full('stss',0,u32(t.keys.length),...t.keys.map(u32)):z(0),
    full('stsc',0,u32(1),u32(1),u32(n),u32(1)),
    full('stsz',0,z(4),u32(n),...t.samples.map(p=>u32(p.length))),
    full('stco',0,u32(1),u32(offset)))
  const info=video?full('vmhd',1,z(8)):full('smhd',0,z(4))
  return box('trak',head,edit,box('mdia',mdhd,hdlr,box('minf',info,ref,stbl)))
}
function movie(tracks,seconds){
  const duration=Math.max(1,Math.round(seconds*RATE))
  const ftyp=box('ftyp',str('isom'),u32(512),str('isomiso2avc1mp41'))
  const mvhd=full('mvhd',0,z(8),u32(RATE),u32(duration),u32(65536),u16(256),z(10),matrix,z(24),u32(3))
  function header(offset){
    return box('moov',mvhd,...tracks.map(t=>{
      const result=track(t,duration,offset)
      offset+=t.bytes
      return result
    }))
  }
  const moov=header(ftyp.length+header(0).length+8)
  const total=tracks.reduce((sum,t)=>sum+t.bytes,0)
  return new Blob([ftyp,moov,u32(8+total),str('mdat'),...tracks.flatMap(t=>t.samples)],{type:'video/mp4'})
}

function check(signal){
  if(signal?.aborted)throw new DOMException('Export cancelled','AbortError')
}
// Floviate renders PCM WAVs with a fixed 44-byte header. Read just the
// chosen interval even when the session is an hour long.
async function pcm(blob,start,seconds,signal){
  const head=new DataView(await blob.slice(0,44).arrayBuffer())
  check(signal)
  const count=Math.max(1,Math.round(seconds*RATE)),mono=new Float32Array(count)
  if(head.byteLength===44&&head.getUint32(0)===0x52494646&&head.getUint32(8)===0x57415645&&
      head.getUint32(36)===0x64617461&&head.getUint16(20,true)===1&&head.getUint16(34,true)===16){
    const channels=head.getUint16(22,true),hz=head.getUint32(24,true)
    if(![1,2].includes(channels)||hz<8000||hz>96000)throw Error('Unsupported PCM format')
    const stride=2*channels,begin=44+Math.floor(start*hz)*stride
    const stop=begin+(Math.ceil(seconds*hz)+1)*stride
    const a=new DataView(await blob.slice(begin,stop).arrayBuffer())
    check(signal)
    if(a.byteLength<stride)throw Error('Empty audio')
    const read=offset=>channels===1?a.getInt16(offset,true)/32768:
      (a.getInt16(offset,true)+a.getInt16(offset+2,true))/65536
    for(let i=0;i<count;i++){
      const p=i*hz/RATE,j=Math.floor(p),k=j*stride
      if(k+stride>a.byteLength)break
      const x=read(k)
      mono[i]=k+2*stride>a.byteLength?x:x+(read(k+stride)-x)*(p-j)
    }
  }else{
    if(blob.size>16*1024*1024)throw Error('Use a shorter decoded audio file')
    const ctx=new OfflineAudioContext(1,1,RATE)
    const buffer=await ctx.decodeAudioData(await blob.arrayBuffer())
    check(signal)
    const a=buffer.getChannelData(0),b=buffer.numberOfChannels===1?a:buffer.getChannelData(1)
    const begin=Math.round(start*RATE)
    if(begin>=a.length)throw Error('Empty audio')
    for(let i=0;i<count&&begin+i<a.length;i++)mono[i]=(a[begin+i]+b[begin+i])*.5
  }
  return mono
}

// Encode a frame at its own timeline position regardless of rendering speed.
// Allow only a handful of pending frame surfaces and release them promptly.
export async function encode({audio,start=0,duration,draw,signal,progress=()=>{}}){
  if(!(Number.isFinite(duration)&&duration>0&&duration<=181&&Number.isFinite(start)&&start>=0))
    throw Error('Choose a clip up to three minutes')
  check(signal)
  if(!await supported(!!audio))throw Error('No offline MP4 encoder')
  const tracks=[],encoders=[]
  let failure
  const close=()=>{for(const enc of encoders)if(enc.state!=='closed')enc.close()}
  const verify=()=>{check(signal);if(failure)throw failure}
  const yieldUI=()=>new Promise(resolve=>setTimeout(resolve,0))
  let yielded=performance.now()
  async function ready(enc){
    verify()
    if(enc.encodeQueueSize>4||performance.now()-yielded>32){
      do{await yieldUI();verify()}while(enc.encodeQueueSize>4)
      yielded=performance.now()
    }
  }
  function create(video){
    const t={video,bytes:0,samples:[],keys:[],config:video?null:b(0x11,0x88)}
    tracks.push(t)
    function output(chunk,meta){
      if(signal?.aborted||failure)return
      try{
        const desc=meta?.decoderConfig?.description
        if(desc)t.config=new Uint8Array(desc).slice()
        if(!t.samples.length)t.first=chunk.timestamp
        else if(chunk.timestamp<=t.last)throw Error('Unexpected sample order')
        t.last=chunk.timestamp
        let bytes=z(chunk.byteLength)
        chunk.copyTo(bytes)
        if(!video&&bytes[0]===255&&(bytes[1]&246)===240){
          // AAC in MP4 uses raw access units, without the ADTS header.
          const size=((bytes[3]&3)<<11)|(bytes[4]<<3)|(bytes[5]>>>5)
          if(size===bytes.length)bytes=bytes.subarray((bytes[1]&1)?7:9)
        }
        t.bytes+=bytes.length
        if(t.bytes>128*1024*1024)throw Error('Clip too large')
        t.samples.push(bytes)
        if(video&&chunk.type==='key')t.keys.push(t.samples.length)
      }catch(error){failure=error}
    }
    const Encoder=video?VideoEncoder:AudioEncoder
    const encoder=new Encoder({output,error:e=>{failure=e}})
    encoders.push(encoder)
    encoder.configure(video?videoConfig:audioConfig)
    return encoder
  }
  signal?.addEventListener('abort',close,{once:true})
  const canvas=document.createElement('canvas')
  canvas.width=W;canvas.height=H
  try{
    verify()
    const ctx=canvas.getContext('2d',{alpha:false})
    if(audio){
      const data=await pcm(audio,start,duration,signal)
      verify()
      const encoder=create(false)
      const block=new Float32Array(1024)
      for(let i=0;i<data.length;i+=1024){
        await ready(encoder)
        block.fill(0);block.set(data.subarray(i,i+1024))
        const chunk=new AudioData({format:'f32-planar',sampleRate:RATE,numberOfChannels:1,numberOfFrames:1024,
          timestamp:Math.round(i*1e6/RATE),data:block})
        try{encoder.encode(chunk)}finally{chunk.close()}
      }
      await encoder.flush();verify()
      if(tracks[0].samples.length*1024<data.length)throw Error('Incomplete audio')
      encoder.close()
    }
    progress(.1)
    const video=create(true)
    const count=Math.ceil(duration*FPS)
    const micros=i=>Math.round(i*1e6/FPS)
    for(let i=0;i<count;i++){
      await ready(video)
      ctx.save()
      try{draw(ctx,start+i/FPS)}finally{ctx.restore()}
      verify()
      const frame=new VideoFrame(canvas,{timestamp:micros(i),duration:micros(i+1)-micros(i)})
      try{video.encode(frame,{keyFrame:i%(2*FPS)===0})}finally{frame.close()}
      if(i%6===0)progress(.1+.88*i/count)
    }
    await video.flush();verify()
    if(tracks.at(-1).samples.length!==count)throw Error('Dropped video frame')
    const result=movie(tracks.reverse(),duration)
    progress(1)
    return result
  }finally{
    signal?.removeEventListener('abort',close)
    close()
    canvas.width=canvas.height=1
  }
}

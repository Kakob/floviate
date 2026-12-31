// A dedicated export canvas and media stream. No screen/mic/camera capture.
const AC=window.AudioContext||window.webkitAudioContext
export async function method(audio,forceRealtime=false){
  try{
    const largeTrack=audio?.size>16*1024*1024&&!/wav/i.test(audio.type)
    if(!forceRealtime&&!largeTrack&&window.VideoEncoder&&await (await import('./share-mp4.js')).supported(!!audio))return 'mp4'
  }catch{}
  if(!window.MediaRecorder||!HTMLCanvasElement.prototype.captureStream||audio&&!AC)return ''
  for(const type of ['video/mp4','video/webm;codecs=vp8,opus','video/webm']){
    if(MediaRecorder.isTypeSupported(type))return type
  }
  return ''
}
export async function make(params,mode){
  if(mode==='mp4')return (await import('./share-mp4.js')).encode(params)
  const {audio,draw,start,duration,signal,progress}=params
  const board=document.createElement('canvas')
  board.width=720;board.height=1280
  const ctx=board.getContext('2d',{alpha:false})
  draw(ctx,start)
  const stream=board.captureStream(24)
  let ac,src,url,recorder,timer,raf,onHide,onAbort
  try{
    if(audio){
      // Play the chosen file directly into the recorder. A long meditation
      // need not be decoded into one large buffer for a fifteen second clip.
      ac=new AC()
      const resume=ac.resume()
      src=new Audio()
      src.preload='auto'
      const dest=ac.createMediaStreamDestination()
      ac.createMediaElementSource(src).connect(dest)
      stream.addTrack(dest.stream.getAudioTracks()[0])
      url=URL.createObjectURL(audio)
      src.src=url
      src.currentTime=start
      const playing=src.play()
      await new Promise((resolve,reject)=>{
        const fail=()=>reject(Error('Audio start interrupted'))
        const timeout=setTimeout(fail,10000)
        signal.addEventListener('abort',fail,{once:true})
        Promise.all([playing,resume]).then(resolve,reject).finally(()=>{
          clearTimeout(timeout);signal.removeEventListener('abort',fail)
        })
      })
      src.pause()
      if(signal.aborted)throw Error('Cancelled')
      if(Math.abs(src.currentTime-start)>.002||src.seeking){
        await new Promise((resolve,reject)=>{
          const timeout=setTimeout(()=>reject(Error('Audio seek timed out')),8000)
          src.onseeked=()=>{clearTimeout(timeout);resolve()}
          src.currentTime=start
        })
      }
    }
    if(signal.aborted||document.hidden)throw Error('Interrupted')
    const chunks=[]
    recorder=new MediaRecorder(stream,{mimeType:mode,videoBitsPerSecond:3900000,audioBitsPerSecond:128000})
    await new Promise((resolve,reject)=>{
      const fail=()=>reject(Error('Recording interrupted'))
      recorder.ondataavailable=e=>{if(e.data?.size)chunks.push(e.data)}
      recorder.onerror=fail
      let finished=false
      recorder.onstop=()=>finished?resolve():fail()
      onHide=()=>{if(document.hidden)fail()}
      document.addEventListener('visibilitychange',onHide)
      signal.addEventListener('abort',onAbort=fail,{once:true})
      timer=setTimeout(fail,(duration+12)*1000)
      const begin=performance.now()
      let last=-90
      function paint(now){
        const elapsed=(now-begin)/1000
        const t=src?src.currentTime-start:elapsed
        if(t>=duration-.012||src?.ended){
          if(src?.ended&&t<duration-.4)return fail()
          finished=true
          src?.pause()
          recorder.stop()
          return
        }
        if(now-last>36){
          try{draw(ctx,start+Math.max(0,t))}catch{return fail()}
          progress(Math.min(1,Math.max(0,t)/duration))
          last=now
        }
        raf=requestAnimationFrame(paint)
      }
      recorder.start()
      draw(ctx,start)
      if(src){src.onerror=fail;src.play().catch(fail)}
      raf=requestAnimationFrame(paint)
    })
    if(!chunks.length)throw Error('No video captured')
    return new Blob(chunks,{type:mode.split(';')[0]})
  }finally{
    cancelAnimationFrame(raf);clearTimeout(timer)
    document.removeEventListener('visibilitychange',onHide)
    signal.removeEventListener('abort',onAbort)
    if(recorder?.state==='recording')recorder.stop()
    stream.getTracks().forEach(t=>t.stop())
    if(src){src.pause();src.removeAttribute('src');src.load()}
    if(url)URL.revokeObjectURL(url)
    if(ac)ac.close().catch(()=>{})
    board.width=board.height=0
  }
}

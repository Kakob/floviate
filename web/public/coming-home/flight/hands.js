// Camera steering for the flight simulator. No frames or landmarks leave this device.
// All model and runtime assets are same-origin and lazy-loaded after permission.
const assets = new URL('./hand/', import.meta.url)
const clamp = (x, min, max) => Math.max(min, Math.min(x, max))
const cancelError = () => new DOMException('Camera closed.', 'AbortError')
let current = null
let creating = Promise.resolve()

// Mirror only the preview's x axis. MediaPipe z is relative to the wrist,
// decreasing toward the lens and scaled like x. Avoid global image position
// for steering. Both the offsets and the baselines scale with the palm.
// Margins refer to the mirrored preview. They are only for framing and
// confidence. Moving the whole hand across the picture never steers it.
function margin(p){
  return Math.min(p.x,1-p.x,p.y,1-p.y)
}
function guideBack(points,previous){
  const tips=[0,4,8,12,16,20].map(i=>points[i]).filter(p=>!p.missing)
  const distances={
    right:Math.min(...tips.map(p=>p.x)),
    left:Math.min(...tips.map(p=>1-p.x)),
    down:Math.min(...tips.map(p=>p.y)),
    up:Math.min(...tips.map(p=>1-p.y))
  }
  const nearest=Object.keys(distances).reduce((a,b)=>distances[a]<distances[b]?a:b)
  // Keep the arrow steady when a fingertip is near a corner.
  if(previous && distances[previous]<.115 && distances[previous]<distances[nearest]+.035)return previous
  return distances[nearest]<.075?nearest:''
}
function measure(hand, aspect, history, neutral, oneHand) {
  if(!hand || hand.length!==21)return null
  const points=Array.from(hand,p=>p && [p.x,p.y,p.z].every(Number.isFinite)?
    {x:1-p.x,y:p.y,z:p.z}:null)
  // Never use invented coordinates for steering. A missing thumb landmark
  // can still use its nearest parent for drawing a shortened skeleton.
  for(let i=0;i<points.length;i++){
    if(points[i])continue
    if(i<1||i>4)return null
    points[i]={...points[i-1],missing:true}
  }
  const distance = (a,b) => Math.hypot(points[a].x-points[b].x,(points[a].y-points[b].y)/aspect)
  const width=distance(5,17), length=distance(0,9), size=Math.max(width,length)
  const across=points[5].x-points[17].x, up=(points[0].y-points[9].y)/aspect
  // Require a real, visible palm. A lost palm must still pause the flight.
  if(size*aspect<.04 || Math.abs(across)<size*.24 || up<size*.28 ||
     [0,5,9,13,17].filter(i=>margin(points[i])>=0).length<3)return null
  const side=across>0?'left':'right', prev=history[side]
  const z=i=>points[i].z
  // Four knuckles can stay visible while the detector puts the wrist on
  // the forearm. Check the palm in 3D so a real bank can narrow its image.
  const span=Math.hypot(width,z(5)-z(17))
  const proportion=Math.hypot(length,z(0)-z(9))/span
  const reference=neutral[side]?.proportion
  if(margin(points[0])<0 || proportion>2.15 || (reference && proportion>1.4*reference))return null
  // Remove common front/back tilt from the lateral comparisons. Pinky
  // and index knuckles sit at different heights even on an open hand.
  const palmSlope=(z(9)-z(0))/up
  const fingerSlope=(z(12)-z(9))/Math.max(.35*size,(points[9].y-points[12].y)/aspect)
  const slope=oneHand && palmSlope*fingerSlope>0 ?
    Math.sign(palmSlope)*Math.min(Math.abs(palmSlope),Math.abs(fingerSlope)) : 0
  const lateral=(a,b)=>z(a)-z(b)-slope*(points[b].y-points[a].y)/aspect
  const bank=(a,b)=>Math.atan2(lateral(a,b),Math.max(width*.8,distance(a,b)))*Math.sign(across)
  const roll=bank(17,5)
  // Fade the thumb's contribution BEFORE it leaves the picture. Outside
  // the frame its depth can be speculative and easily mimic a hard turn.
  const quality=i=>points[i].missing||Math.abs(z(i)-z(0))>2.4*size?0:
    clamp((margin(points[i])-.025)/.065,0,1)
  const thumb=Math.min(quality(3),quality(4))
  const pinch=thumb>0 && quality(8)>0 && distance(4,8)/size < (prev?.pinch ? .46 : .28)
  const pinky=Math.min(quality(19),quality(20),quality(15),quality(16))
  const edgeWeight=Math.min(thumb,pinky)
  const edge=edgeWeight?(bank(19,3)+bank(20,4))/2:roll
  const tilt=(a,b)=>Math.atan2((z(a)+z(b))/2-z(0),(distance(a,0)+distance(b,0))/2)
  // Small finger movements used to be divided by the entire extended
  // hand, then diluted by stationary knuckles. Use a palm-sized ruler.
  const tips=(z(12)+z(16))/2-z(0), knuckles=(z(9)+z(13))/2-z(0)
  const pitch=oneHand ? Math.atan2(.7*tips+.3*knuckles,size) : .48*tilt(9,13)+.52*tilt(12,16)
  // Compare the pinky with the ring finger so moving all fingertips
  // forward together is a dive. Compare the thumb with its palm edge.
  const pinkyDepth=Math.atan2(.35*lateral(19,15)+.65*lateral(20,16),size)
  const thumbDepth=Math.atan2(.35*lateral(3,5)+.65*lateral(4,5),size)
  const edgeHint=guideBack(points,prev?.edgeHint)
  // Describe a pose without absolute screen position, handedness or scale.
  // Include in-plane wrist lean and finger bends as well as depth tilt.
  const shape=oneHand ? [roll,pitch,.8*pinkyDepth,.8*thumbDepth,
    .8*Math.atan2(points[9].x-points[0].x,up),
    .55*Math.atan2(z(8)-z(12),size),.55*Math.atan2(z(12)-z(16),size)] : null
  const core=Math.min(quality(5),quality(9),quality(12),quality(13),quality(16),quality(17))
  const index=quality(8)
  const clear=Math.min(index,core,edgeWeight)>.4 && points.every(p=>!p.missing && margin(p)>=0)
  return {points,side,pinch,roll,edge,edgeWeight,edgeHint,pitch,size,proportion,
    pinkyDepth,thumbDepth,pinky,thumb,shape,clear,index,core}
}

// Store four unit directions and their comfortable ranges. A gesture can
// point anywhere in pose space, including opposite the default controls.
const dot=(a,b)=>a.reduce((sum,x,i)=>sum+x*b[i],0)
export function learnGesture(delta,examples,index){
  const range=Math.hypot(...delta)
  if(!Number.isFinite(range)||range<.10)return {tooSmall:true}
  const direction=delta.map(x=>x/range)
  const conflict=examples.findIndex((g,i)=>i!==index&&g&&dot(g.direction,direction)>.82)
  if(conflict!==-1)return {conflict}
  return {gesture:{direction,range}}
}

function personalSteer(motion,examples,sensitivity){
  const size=Math.hypot(...motion)
  const dead=.04/Math.sqrt(sensitivity)
  if(size<=dead)return [0,0]
  const alignment=examples.map(g=>dot(motion,g.direction)/size)
  const best=Math.max(...alignment)
  if(best<=.30)return [0,0]
  // Blend between nearby directions for diagonals. A held example should
  // fully control its own axis, even when two demonstrations share a tilt.
  const levels=alignment.map((a,i)=>{
    const weight=clamp(1-(best-a)/.42,0,1)**4
    const amount=(size-dead)*sensitivity/(examples[i].range-dead)
    return weight*clamp(a*amount,0,1)*clamp((best-.30)/.38,0,1)
  })
  return [levels[1]-levels[0],levels[2]-levels[3]]
}

// Calibrate the edges independently. A clipped thumb cannot cancel an
// intentional pinky motion or produce a turn when it comes back into view.
function fingerDelta(h,base,key){
  const weight=h[key], depth=key+'Depth'
  if(base[depth]===undefined && weight>.5)base[depth]=h[depth]
  return base[depth]===undefined ? 0 : weight*(h[depth]-base[depth])
}

function response(delta, sensitivity) {
  const t=clamp((Math.abs(delta)-.035/Math.sqrt(sensitivity))*sensitivity/.24,0,1)
  return Math.sign(delta)*t*(.78+.22*t)
}

// Keep the original damping around neutral. Let a deliberate change of
// direction reach the flight physics sooner, even at lower camera rates.
function smooth(previous, target, dt) {
  const change=target-previous
  const tau=105-45*clamp((Math.abs(change)-.12)/.45,0,1)
  return previous+change*(1-Math.exp(-dt/tau))
}

function steering(options) {
  let neutral={}, lastTime=0, last=null, history={}, single=null
  const dual=()=>options.count!==1
  return {
    center(frames=[],lock=true) {
      if (!last?.complete || last.pinch || performance.now()-lastTime>420) return false
      if(!dual()&&options.profile && (!last.hands[0].clear || frames.some(f=>!f[0]?.clear)))return false
      neutral={}
      for (const h of last.hands) {
        // Median of the steady calibration window limits single-frame jitter.
        const window=frames.flat().filter(f=>f.side===h.side)
        const median=k=>window.length?window.map(f=>f[k]).sort((a,b)=>a-b)[Math.floor(window.length/2)]:h[k]
        const reliable=(key,quality)=>{
          const values=(window.length?window:[h]).filter(f=>f[quality]>.5).map(f=>f[key]).sort((a,b)=>a-b)
          return values[Math.floor(values.length/2)]
        }
        neutral[h.side]={roll:median('roll'),pitch:median('pitch'),proportion:median('proportion'),
          edge:reliable('edge','edgeWeight'),pinkyDepth:reliable('pinkyDepth','pinky'),thumbDepth:reliable('thumbDepth','thumb')}
        if(h.shape){
          const samples=window.length?window:[h]
          neutral[h.side].shape=h.shape.map((_,i)=>samples.map(s=>s.shape[i]).sort((a,b)=>a-b)[Math.floor(samples.length/2)])
        }
        h.x=h.y=0
      }
      last.x=last.y=0
      single=dual()||!lock?null:last.hands[0].side
      return true
    },
    read(list,aspect,time) {
      const found={}
      for(const hand of list){
        const h=measure(hand,aspect,history,neutral,!dual())
        if(h && (!found[h.side] || h.size>found[h.side].size))found[h.side]=h
      }
      let hands=Object.values(found)
      if(!dual())hands=single?hands.filter(h=>h.side===single):hands.sort((a,b)=>b.size-a.size).slice(0,1)
      const dt=time-lastTime
      lastTime=time
      const prior=history
      history={}
      if(!hands.length)return last=null
      const sensitivity=clamp(Number(options.sensitivity)||1,.5,2.5)
      for(const h of hands){
        const baseline=neutral[h.side]||h, prev=prior[h.side]
        // A large lateral correction can make the depth estimator jump
        // for one frame. Coast through that frame instead of banking.
        const sliding=prev && (h.edgeHint||prev.edgeHint) &&
          Math.hypot(h.points[9].x-prev.points[9].x,(h.points[9].y-prev.points[9].y)/aspect)>.27*h.size
        // After a one-frame detection gap the first depth estimate can
        // be biased even if the hand is flat. Start level for that sample.
        const reacquired=!prev&&!!neutral[h.side]
        const guard=reacquired||(sliding&&!prev.guarded)
        if(reacquired&&h.edgeHint)h.pinch=false
        h.guarded=!!guard
        // Ignore thumb-tip displacement during a pinch. Middle and ring
        // fingers determine pitch independently of the index finger.
        const roll=h.roll-baseline.roll
        let offset=roll
        if(!h.pinch && !dual()){
          const fine=fingerDelta(h,baseline,'pinky')-fingerDelta(h,baseline,'thumb')
          offset+=.76*(h.side==='left'?1:-1)*fine
        }else if(!h.pinch){
          if(baseline.edge===undefined && h.edgeWeight>.5)baseline.edge=h.edge-roll
          if(baseline.edge!==undefined)offset+=.32*h.edgeWeight*(h.edge-baseline.edge-roll)
        }
        const gain=h.edgeHint?sensitivity*.85:sensitivity
        let x=response(offset,gain), y=response(h.pitch-baseline.pitch,gain)
        if(!dual() && baseline.shape){
          h.motion=h.shape.map((v,i)=>v-baseline.shape[i])
          // A clipped digit or the reserved boost pinch must not look
          // like a demonstration made by bending that finger.
          h.motion[2]*=h.pinky
          h.motion[3]*=h.pinch?0:h.thumb
          h.motion[5]*=h.pinch?0:h.index
          if(options.profile?.side===h.side){
            const custom=personalSteer(h.motion,options.profile.examples,sensitivity)
            x=custom[0]*h.core
            y=custom[1]*h.core
          }
        }
        h.x=guard ? prev?.x||0 : prev ? smooth(prev.x,x,dt) : x
        h.y=guard ? prev?.y||0 : prev ? smooth(prev.y,y,dt) : y
        h.boost=Number(h.pinch)
        history[h.side]=h
      }
      const complete=hands.length===(dual()?2:1)
      const mix=k=>complete?clamp(hands.reduce((s,h)=>s+h[k],0)*(dual()?.68:1),-1,1):0
      return last={hands,complete,edgeHint:dual()?'':hands[0].edgeHint,x:mix('x'),y:mix('y'),pinch:hands.some(h=>h.pinch),
        boost:complete?hands.reduce((s,h)=>s+h.boost,0)/hands.length:0,
        wings:dual()&&complete?{left:history.left,right:history.right}:null}
    }
  }
}

export function recalibrate(frames,lock=true) {
  return current?.steering.center(frames,lock) ?? false
}

// The SDK loads a global wasm factory. Serialize graph creation if the camera
// is toggled off and on while the previous local model is still being prepared.
export function createTracker(signal, solo, canvas) {
  const startup = creating.then(async () => {
    if (signal.aborted) throw cancelError()
    const { FilesetResolver, HandLandmarker } = await import('./hand/vision.js')
    const files = await FilesetResolver.forVisionTasks(assets.href.slice(0, -1))
    const response = await fetch(new URL('hand_landmarker.task', assets), {signal})
    if (!response.ok) throw Error('Missing camera model')
    const modelAssetBuffer = new Uint8Array(await response.arrayBuffer())
    if (signal.aborted) throw cancelError()
    const tracker = await HandLandmarker.createFromOptions(files, {
      ...(canvas ? {canvas} : {}),
      baseOptions: { modelAssetBuffer, delegate: 'CPU' },
      runningMode: 'VIDEO',
      numHands: solo ? 1 : 2,
      minHandDetectionConfidence: .52,
      minHandPresenceConfidence: .52,
      minTrackingConfidence: .5
    })
    if (signal.aborted) {
      tracker.close()
      throw cancelError()
    }
    return tracker
  })
  creating = startup.then(() => {}, () => {})
  return startup
}

function cameraMessage(error) {
  switch (error.name) {
    case 'NotAllowedError':
    case 'SecurityError':
      return 'Allow camera access in browser settings, then try again.'
    case 'NotFoundError':
    case 'OverconstrainedError':
      return 'No camera found. Try touch controls.'
    case 'NotReadableError':
    case 'AbortError':
      return 'Camera busy. Close other camera apps and try again.'
    default:
      return 'Camera unavailable. Open in Safari or Chrome, or use touch.'
  }
}

export async function startHands(video, onData, onStatus = () => {}, signal, onError = () => {}, options = {}, solo = false) {
  if (signal?.aborted) throw cancelError()
  current?.stop()
  const lifetime = new AbortController()
  const state = { steering: steering(options), stop }
  current = state
  let stream, tracker, worker, watchdog, raf, timeout, started = false, rejectStopped
  const interruption = new Promise((_, reject) => { rejectStopped = reject })
  const stopped = () => lifetime.signal.aborted
  const stopTracks = media => media?.getTracks().forEach(track => track.stop())

  function closeWorker() {
    clearTimeout(watchdog)
    worker?.terminate()
    worker = null
  }
  function stop(error = cancelError()) {
    if (stopped()) return
    lifetime.abort()
    signal?.removeEventListener('abort', cancel)
    window.removeEventListener('pagehide', closePage)
    clearTimeout(timeout)
    closeWorker()
    cancelAnimationFrame(raf)
    if (current === state) current = null
    stream?.getVideoTracks()[0]?.removeEventListener('ended', lost)
    stopTracks(stream)
    if (stream && video.srcObject === stream) {
      video.pause()
      video.srcObject = null
    }
    try { tracker?.close() } catch {}
    stream = tracker = null
    rejectStopped(error)
    if (error.name !== 'AbortError') {
      onStatus(error.message)
      if (started) {
        onData(null)
        onError(error)
      }
    }
  }
  function cancel() { stop() }
  function closePage() { stop(Error('Camera closed. Enable it again to fly.')) }
  function lost() { stop(Error('Camera disconnected. Reconnect or use touch.')) }
  signal?.addEventListener('abort', cancel, { once: true })
  window.addEventListener('pagehide', closePage, { once: true })

  async function start() {
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      throw Error('Camera unavailable here. Open in Safari or Chrome, or use touch.')
    }
    onStatus('Allow front camera access')
    video.playsInline = true
    video.muted = true
    video.autoplay = true
    let granted
    try {
      granted = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: {
          facingMode: {ideal: 'user'},
          // Ask for the full selfie frame in solo mode, avoiding a narrow
          // 16:9 crop when the phone offers a 4:3 stream.
          width: {ideal: solo?720:960}, height: {ideal: 540},
          ...(solo?{aspectRatio:{ideal:4/3},resizeMode:{ideal:'none'}}:{}),
          frameRate: {ideal: 24, max: 30}
        }
      })
    } catch (error) {
      throw Error(cameraMessage(error))
    }
    // Permission prompts can outlive the entire setup dialog.
    if (stopped()) {
      stopTracks(granted)
      throw cancelError()
    }
    stream = granted
    stream.getVideoTracks()[0].addEventListener('ended', lost)
    video.srcObject = stream
    onStatus('Loading hand tracking…')
    timeout = setTimeout(() => stop(Error('Camera setup timed out. Retry or use touch.')), 65000)
    try {
      await video.play()
    } catch {
      throw Error('Camera could not play. Retry in Safari or Chrome.')
    }
    if (stopped()) throw cancelError()
    // Do not start calibration until we have processed a real video frame.
    return new Promise(resolve => {
      let lastMediaTime = -1, nextTime = 0, sentAt = 0, width, height
      let lastFrame = performance.now(), waiting = false, stale = false
      let late = 0, timely = 0
      const maxAge = () => worker ? 160 : 350

      function clearPose() {
        if (stale) return
        // Forget motion, including pinch, but retain calibrated neutral.
        state.steering.read([], 1, performance.now())
        onData(null)
        stale = true
      }

      function receive(landmarks) {
        if (stopped()) return
        waiting = false
        clearTimeout(watchdog)
        const detected = performance.now()
        const duration = detected - sentAt
        globalThis.FloviatePerf?.tracking?.(duration, worker ? 'worker' : 'direct')
        // At 60 Hz, 24 fps camera updates arrive two or three display ticks
        // apart. Allow either. Keep a render break on the UI thread.
        nextTime = worker ? sentAt+32 : detected+clamp(58-duration,16,58)
        if (document.hidden || width!==video.videoWidth || height!==video.videoHeight) {
          clearPose()
          return
        }
        if (duration > maxAge()) {
          clearPose()
          timely = 0
          if (worker && ++late >= 3) useDirect()
          return
        }
        // Repeated slow/fast pairs otherwise leave every usable frame
        // stuck in the one-sample reacquisition guard.
        if (late && ++timely >= 3) late = 0
        lastFrame = detected
        stale = false
        const pose = state.steering.read(landmarks, width/height, detected)
        if (!started) {
          clearTimeout(timeout)
          started = true
          onStatus(solo?'Show one palm':'Show your palms')
          resolve()
        }
        onData(pose)
      }

      // A worker can be unsupported, blocked, or lose its WebGL context.
      // Reuse the authorized camera stream and calibration on direct retry.
      async function useDirect() {
        cancelAnimationFrame(raf)
        closeWorker()
        waiting = false
        if (started) clearPose()
        if (stopped()) return
        try {
          const result = await createTracker(lifetime.signal, solo)
          if (stopped()) return result.close()
          tracker = result
          lastFrame = performance.now()
          raf = requestAnimationFrame(readFrame)
        } catch {
          stop(Error('Hand tracking could not load. Check your connection or use touch.'))
        }
      }

      async function sendFrame(target) {
        let frame
        try {
          frame = typeof VideoFrame === 'function' ? new VideoFrame(video, {timestamp:Math.round(sentAt * 1000)}) : await createImageBitmap(video)
          if (target !== worker) return
          // Use the displayed video directly if a transferred frame would
          // need rotation, mirroring or scaling to match the preview.
          const w=frame.displayWidth??frame.width, h=frame.displayHeight??frame.height
          if(frame.rotation || frame.flip || (w && h && (w!==width || h!==height))){
            useDirect()
            return
          }
          target.postMessage({frame, time:sentAt}, [frame])
          frame = null // ownership transferred
        } catch {
          if (target === worker) useDirect()
        } finally {
          frame?.close()
        }
      }

      function readFrame() {
        if (stopped()) return
        raf = requestAnimationFrame(readFrame)
        const now = performance.now()
        if (document.hidden) {
          lastFrame = now
          return
        }
        if (started && now - lastFrame > maxAge()) clearPose()
        // Backpressure extends through capture, transfer and inference.
        // Newer camera frames replace older ones rather than forming a queue.
        if (!waiting && now >= nextTime && video.readyState >= 2 &&
            video.videoWidth && video.videoHeight && video.currentTime !== lastMediaTime) {
          lastMediaTime = video.currentTime
          sentAt = lastFrame = now
          width = video.videoWidth
          height = video.videoHeight
          if (worker) {
            waiting = true
            watchdog = setTimeout(useDirect, started ? 2500 : 6000)
            sendFrame(worker)
          } else {
            let result
            try {
              result = tracker.detectForVideo(video, now)
            } catch {
              stop(Error('Hand tracking is unavailable. Retry or use touch.'))
              return
            }
            receive(result.landmarks)
          }
        } else if (now - lastFrame > 7500) lost()
      }

      if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function' ||
          (typeof VideoFrame !== 'function' && typeof createImageBitmap !== 'function')) {
        useDirect()
        return
      }
      try {
        const target = worker = new Worker(new URL('./hand-worker.js?v=1', import.meta.url))
        target.onmessage = ({data}) => {
          if (target !== worker) return
          if (data.ready) {
            clearTimeout(watchdog)
            lastFrame = performance.now()
            raf = requestAnimationFrame(readFrame)
          } else if (waiting && Array.isArray(data.landmarks)) receive(data.landmarks)
          else useDirect()
        }
        target.onerror = target.onmessageerror = () => {
          if (target === worker) useDirect()
        }
        watchdog = setTimeout(useDirect, 35000)
        target.postMessage({solo})
      } catch {
        useDirect()
      }
    })
  }
  try {
    await Promise.race([start(), interruption])
  } catch (error) {
    stop(error)
    throw error
  }
}

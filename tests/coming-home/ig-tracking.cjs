// Run with node tests/coming-home/ig-tracking.cjs [path/to/hands.js].
// Exercise real steering and camera lifecycle with fake frames. No network or camera.
const assert = require('node:assert/strict')
const {readFileSync} = require('node:fs')
const {resolve} = require('node:path')
const {pathToFileURL} = require('node:url')
const vm = require('node:vm')
const path = process.argv[2] || resolve(__dirname, '../../web/public/coming-home/flight/hands.js')
const source = readFileSync(path, 'utf8')
  .replaceAll('import.meta.url', JSON.stringify(pathToFileURL(path).href))
  .replace("import('./hand/vision.js')", 'Promise.resolve(vision)')
  .replace(/^export /gm, '')

function rig(aspect = 4/3, options) {
  let now = 1000, next, landmarks = [], releases = 0, closed = 0
  const track = Object.assign(new EventTarget(), {stop() {releases++}})
  const stream = {getTracks: () => [track], getVideoTracks: () => [track]}
  const video = {videoWidth: 480*aspect, videoHeight:480, currentTime:0, readyState:2, play(){}, pause(){}}
  const mediaDevices = {getUserMedia: async constraints => {
    assert.equal(constraints.audio, false)
    assert.equal(constraints.video.facingMode.ideal, 'user')
    return stream
  }}
  const window = Object.assign(new EventTarget(), {isSecureContext:true})
  const tracker = {detectForVideo: () => ({landmarks}), close(){closed++}}
  const context = {
    URL, AbortController, DOMException, setTimeout, clearTimeout, window, document:{hidden:false},
    navigator:{mediaDevices}, performance:{now:() => now},
    requestAnimationFrame:f=>{next=f; return 1}, cancelAnimationFrame:()=>{next=null},
    fetch:async url => {
      assert.equal(url.href, new URL('hand/hand_landmarker.task', pathToFileURL(path)).href)
      return {ok:true, arrayBuffer:async()=>new ArrayBuffer(0)}
    },
    vision:{
      FilesetResolver: {forVisionTasks:async()=>({})},
      HandLandmarker: {createFromOptions:async(files, config)=>{
        assert.equal(config.numHands,options?.solo?1:2,'load correct tracker')
        return tracker
      }}
    }
  }
  const {startHands, recalibrate} = vm.runInNewContext(source+'\n;({startHands,recalibrate})', context)
  let pose, error
  const control = new AbortController()
  return {
    start: () => startHands(video, p => {pose=p}, undefined, control.signal, e => {error=e}, options, options?.solo),
    stop: () => control.abort(), context, mediaDevices, recalibrate, stream, video, window, track,
    advance(ms){now+=ms},
    frame(hands,ms=100) {
      now += ms
      video.currentTime += ms/1000
      landmarks = hands
      assert.ok(next, 'expected tracking loop')
      next()
      return pose
    },
    checkReleased(expectedClosed=1) {
      assert.equal(releases, 1)
      assert.equal(closed, expectedClosed)
      assert.ok(!video.srcObject)
      assert.ok(!next)
      assert.equal(recalibrate(), false)
    },
    get error(){return error},
    get pose(){return pose}
  }
}

// A front camera's raw x is inverted relative to the mirrored preview. The
// left palm faces us with its thumb toward the middle; the right mirrors it.
// In MediaPipe, z decreases toward the lens and has the same units as x.
const palm = [
  [0,0],
  [.31,.25],[.57,.50],[.74,.74],[.90,.94],    // thumb
  [.37,1],[.42,1.41],[.45,1.68],[.46,1.91],  // index
  [.09,1.04],[.1,1.51],[.1,1.82],[.1,2.07],  // middle
  [-.19,.99],[-.22,1.43],[-.25,1.71],[-.27,1.92],
  [-.45,.90],[-.53,1.20],[-.60,1.42],[-.67,1.59]
]
const edges = {pinky:[17,18,19,20], thumb:[2,3,4,5], tips:[8,12,16,20], wrist:[0]}
function hand(aspect, side, {near, pinch, dx=0, dy=0}={}) {
  const sign=side==='left'?1:-1
  const center=.5-.22*sign+dx
  const scale=.14
  return palm.map(([x,y],i)=>{
    if (pinch) {
      if (i===3) [x,y]=[.57,.85]
      if (i===4) [x,y]=[.52,1.18]
      if (i===6) [x,y]=[.41,1.38]
      if (i===7) [x,y]=[.47,1.34]
      if (i===8) [x,y]=[.50,1.21]
    }
    return {
      x:1-(center+sign*scale*x/aspect),
      y:.68+dy-scale*y,
      z:edges[near]?.includes(i) ? -.65*scale/aspect : 0
    }
  })
}
const flush=()=>new Promise(resolve=>setImmediate(resolve))
const zero=(x,why)=>assert.ok(Math.abs(x)<.025,why+' (received '+x+')')
async function exercise(aspect,options) {
  const r=rig(aspect,options)
  const pair=(left,right)=>[hand(aspect,'left',left),hand(aspect,'right',right)]
  const rest=pair()
  const settle=hands=>{
    let pose
    for (let i=0;i<10;i++) pose=r.frame(hands)
    return pose
  }
  assert.equal(r.recalibrate(), false)
  const pending=r.start()
  await flush()
  r.frame(rest)
  await pending
  assert.equal(r.recalibrate(),true)
  const centered=pose=>{
    assert.equal(pose.complete,true)
    assert.equal(pose.pinch,false)
    for (const state of [pose,pose.wings.left,pose.wings.right]) {
      zero(state.x,'neutral bank')
      zero(state.y,'neutral pitch')
    }
  }
  centered(settle(rest))
  centered(settle(pair({dx:.05,dy:-.16},{dx:-.05,dy:.16})))
  centered(settle(pair({dx:-.05,dy:.12},{dx:.05,dy:-.12})))

  for (const [side,near,direction] of [
    ['left','pinky',-1], ['left','thumb',1], ['right','pinky',1], ['right','thumb',-1]
  ]) {
    const hands=side==='left'?pair({near}):pair({}, {near})
    const other=side==='left'?'right':'left'
    const pose=settle(hands)
    assert.ok(direction*pose.wings[side].x>.01,side+' wing responds to '+near)
    assert.ok(direction*pose.x>.01,side+' '+near+' steers the flight')
    zero(pose.wings[other].x,'the opposite wrist stayed still')
    // Flip the list at every frame. Identity follows anatomy.
    for (let i=0;i<10;i++) {
      const swapped=r.frame(hands.reverse())
      assert.ok(direction*swapped.wings[side].x>.01,'bank survives detection reorder')
      zero(swapped.wings[other].x,'reordering must not exchange wings')
    }
    centered(settle(rest))
  }
  // Very small finger-only movements also have a signed effect. The wrist
  // and the other hand remain at the same locations.
  for(const [joint,sign] of [[20,-1],[4,1]]){
    const hands=pair()
    hands[0][joint].z=-.09/aspect
    const moved=settle(hands)
    assert.ok(sign*moved.wings.left.x>.04,'isolated thumb or pinky changes bank')
    zero(moved.wings.right.x,'isolated finger moves only one wing')
    centered(settle(rest))
  }
  if(options){
    function rotate(deg){
      const hands=pair()
      for(const point of hands[0]){
        point.z=(hands[0][0].x-point.x)*Math.tan(deg*Math.PI/180)
      }
      return hands
    }
    centered(settle(rotate(1)))
    const subtle=rotate(5)
    const normal=settle(subtle)
    options.sensitivity=2
    const fine=settle(subtle)
    assert.ok(normal.x<-.04 && fine.x<normal.x*1.8,'5 degree roll amplified by sensitivity')
    assert.equal(r.recalibrate(),true)
    centered(settle(subtle))
    options.sensitivity=1
    settle(rest)
    assert.equal(r.recalibrate(),true)
    centered(settle(rest))
  }
  const opposed=settle(pair({near:'pinky'},{near:'pinky'}))
  assert.ok(opposed.wings.left.x<-.01 && opposed.wings.right.x>.01)
  zero(opposed.x,'opposing wing motions cancel')
  centered(settle(rest))

  for (const [near,direction] of [['tips',-1],['wrist',1]]) {
    const pose=settle(pair({near},{near}))
    for (const state of [pose,pose.wings.left,pose.wings.right])
      assert.ok(direction*state.y>.01,near+' toward the lens determines pitch')
    centered(settle(rest))
  }
  for (const [left,right] of [[true,false],[false,true],[true,true],[false,false]]) {
    const hands=pair({pinch:left},{pinch:right})
    const pose=settle(hands.reverse())
    assert.equal(pose.wings.left.boost>.5,left,'independent left pinch')
    assert.equal(pose.wings.right.boost>.5,right,'independent right pinch')
    assert.equal(pose.pinch,left||right,'combined pinch')
  }
  assert.equal(r.frame([rest[0]]).complete,false)
  assert.equal(r.frame([rest[1]]).complete,false)
  settle(pair({pinch:true},{near:'pinky'}))
  assert.equal(r.frame([]),null)
  assert.equal(r.recalibrate(),false)
  centered(settle(rest))
  r.advance(500)
  assert.equal(r.recalibrate(),false,'stale frames cannot recenter')
  if (aspect>1) {
    r.track.dispatchEvent(new Event('ended'))
    assert.match(r.error.message,/disconnected/i)
    assert.equal(r.pose,null)
  } else r.window.dispatchEvent(new Event('pagehide'))
  r.stop()
  r.checkReleased()
}

// A clipped thumb is a local landmark failure, not a lost palm. Keep the
// camera in mirrored coordinates but inject faults in raw model coordinates.
async function rightThumb(aspect) {
  const r=rig(aspect,{count:1,sensitivity:1,solo:true})
  const right=opts=>hand(aspect,'right',opts)
  const frame=(opts,tip)=>{
    const points=right(opts)
    if(tip) Object.assign(points[4],tip)
    return r.frame([points])
  }
  const pending=r.start()
  await flush()
  frame()
  await pending
  assert.ok(r.recalibrate(),'calibrate one open right palm')
  assert.equal(frame().edgeHint,'')
  const tracked=p=>{
    assert.equal(p?.complete,true,'keep the visible palm in control')
    assert.equal(p.pinch,false,'do not read a clipped thumb as a pinch')
    assert.equal(p.boost,0,'no false boost from a missing thumb')
    assert.ok(Number.isFinite(p.x)&&Number.isFinite(p.y))
  }
  for (const [tip,hint] of [
    [{x:1.04,z:-3},'right'], [{x:-.03,z:3},'left'],
    [{y:-.02,z:3},'down'], [{y:1.05,z:-3},'up'],
    [{x:NaN,y:NaN,z:NaN},null]
  ]) {
    for (let i=0;i<8;i++) {
      const p=frame({},tip)
      tracked(p)
      zero(p.x,'an unreliable thumb cannot bank the flyer')
      zero(p.y,'an unreliable thumb cannot pitch the flyer')
      if(hint) assert.equal(p.edgeHint,hint,'point back into the mirrored view')
    }
  }
  // Even when the cropped tip appears close to the index, do not boost.
  const border=right({pinch:true})
  const shift=.989-border[8].x
  for (const pt of border) pt.x+=shift
  Object.assign(border[4],{x:1.002,y:border[8].y,z:-3})
  tracked(r.frame([border]))

  // Abruptly sliding into an edge can perturb the inferred knuckle
  // depth for a single frame. Continuing a real tilt should still work.
  frame()
  frame()
  const clipped={x:1.04,z:-3}
  const shifted={dx:-.54,near:'pinky'}
  zero(frame(shifted,clipped).x,'brief edge depth spike should not steer')
  assert.ok(frame(shifted,clipped).x>.1,'a deliberate bank still works after the slide')
  for(let i=0;i<10;i++)frame()

  const badTip={x:1.04,z:-3}
  for (const [near,axis] of [['pinky','x'],['wrist','y']]) {
    let p
    for(let i=0;i<8;i++) {
      p=frame({near},badTip)
      tracked(p)
    }
    assert.ok(p[axis]>.1,near+' still steers with the thumb outside the view')
  }
  assert.equal(r.frame([right({dx:-1.2})]),null,'offscreen palm and wrist count as lost')
  assert.equal(r.recalibrate(),false)
  const firstBack=frame({near:'thumb'},clipped)
  tracked(firstBack)
  zero(firstBack.x,'the first frame after reacquiring at the edge must be level')
  const back=frame()
  tracked(back)
  assert.equal(back.edgeHint,'','clear the hint when the hand returns')
  const pinch=frame({pinch:true})
  assert.equal(pinch.pinch,true,'deliberate pinch after recovery')
  assert.equal(pinch.boost,1)
  assert.equal(frame().boost,0,'release ends boost')
  r.stop()
  r.checkReleased()
}

async function wristControl(aspect,side) {
  const r=rig(aspect,{count:1,solo:true})
  const sample=(options,ms=60)=>r.frame([hand(aspect,side,options)],ms)
  const stretched=y=>{
    const points=hand(aspect,side)
    Object.assign(points[0],{y,z:-.14/aspect})
    return r.frame([points],60)
  }
  const pending=r.start()
  await flush()
  assert.equal(stretched(.90),null,'do not draw an elongated palm during setup')
  await pending
  assert.equal(r.recalibrate(),false)
  sample()
  assert.ok(r.recalibrate())
  // Small finger motions, not a wholesale change of the knuckles. z stays
  // relative to the wrist, including when the wrist moves toward the lens.
  for(const [gesture,ids,axis,direction] of [
    ['pinky',[19,20],'x',side==='left'?-1:1],
    ['thumb',[3,4],'x',side==='left'?1:-1],
    ['wrist',[0],'y',1],
    ['tips',[8,12,16,20],'y',-1]
  ]){
    const points=hand(aspect,side)
    for(const i of ids)points[i].z=-.18*.14/aspect
    const origin=points[0].z
    for(const p of points)p.z-=origin
    for(let i=0;i<5;i++)r.frame([points],60)
    assert.ok(r.pose[axis]*direction>.18,side+' '+gesture+' must register a deliberate movement')
    zero(r.pose[axis==='x'?'y':'x'],gesture+' should not move the other axis')
    assert.equal(r.pose.pinch,false)
    for(let i=0;i<12;i++)sample()
    zero(r.pose[axis],gesture+' returns smoothly to center')
  }
  for(const deg of [1,5,-5,20,-20]){
    const points=hand(aspect,side)
    const wrist=points[0].y
    for(const p of points){
      const d=wrist-p.y
      p.z=d*Math.sin(deg*Math.PI/180)/aspect
      p.y=wrist-d*Math.cos(deg*Math.PI/180)
    }
    for(let i=0;i<6;i++)r.frame([points],60)
    if(deg===1)zero(r.pose.y,'minor tremor stays level')
    else assert.ok(Math.sign(deg)*r.pose.y>.18,'intentional wrist tilt moves vertically')
    assert.ok(Math.abs(r.pose.x)<.1,'vertical tilt should not pull sideways')
    for(let i=0;i<12;i++)sample()
  }
  for(const y of [.715,.90,1.001]){
    assert.equal(stretched(y),null,'reject a stretched wrist, even inside the image')
    assert.equal(r.recalibrate(),false)
    zero(sample({near:'wrist'}).y,'recover at neutral after a bad wrist')
    zero(sample().y,'a rejected wrist cannot change neutral')
  }
  assert.equal(sample({dy:.325}),null,'reject an offscreen wrist on a normally proportioned palm')
  sample()
  // A bank shortens the projected width even on a healthy palm.
  const turned=hand(aspect,side)
  const axis=turned[0].x
  for(const p of turned){
    p.z=(p.x-axis)*Math.sin(1)
    p.x=axis+(p.x-axis)*Math.cos(1)
  }
  const steer=r.frame([turned],60)
  assert.ok(Math.abs(steer.x)>.5,'intentional 3D roll responds in the first 60 ms')
  assert.ok(sample({near:'wrist'}).y>.5,'wrist toward camera still climbs promptly')
  for(let i=0;i<12;i++)sample()
  assert.ok(sample({near:'tips'}).y<-.25,'fingertips toward camera still dive')
  r.stop()
  r.checkReleased()
}

function preview() {
  const js=readFileSync(resolve(__dirname,'../../web/public/coming-home/flight/rig.js'),'utf8')
    .replace(/^import .*$/gm,'').replace(/^export /gm,'')
  const arcs=[],labels=[]
  const ctx={
    clearRect(){},beginPath(){},moveTo(){},lineTo(){},stroke(){},fill(){},
    arc(x,y,r){arcs.push({x,y,r})},fillText(text,x,y){labels.push({text,x,y})}
  }
  const elements={
    cameraFeed:{videoWidth:360,videoHeight:480,addEventListener(){}},
    viewer:{style:{},parentElement:{clientWidth:160,clientHeight:120}},
    bones:{getContext:()=>ctx}
  }
  const {draw,fit,settings}=vm.runInNewContext(js+'\n;({draw,fit,settings})',{
    document:{getElementById:id=>elements[id]},window:{addEventListener(){}}
  })
  fit()
  assert.deepEqual(elements.viewer.style,{width:'90px',height:'120px'})
  const points=hand(3/4,'right')
  const frame={hands:[{points,side:'right'}]}
  draw(frame)
  assert.equal(arcs.length,21,'one marker at each joint, no extra wrist badge')
  assert.equal(labels.length,0)
  assert.equal(Math.max(...arcs.map(a=>a.y)),points[0].y*elements.bones.height)
  settings.count=2
  draw(frame)
  assert.equal(labels[0].text,'R')
  assert.ok(labels[0].y<points[0].y*elements.bones.height)
}

// Run the real setup, steering and practice labels together, using just
// one simulated hand at a time. No real camera or extra launch gesture.
async function trySteering(personal=false){
  const aspect=3/4,r=rig(aspect,{count:1,solo:true})
  const elements={
    cameraFeed:Object.assign(r.video,{addEventListener(){}}),
    viewer:{style:{},parentElement:{clientWidth:160,clientHeight:120}},
    bones:{getContext:()=>new Proxy({},{get:()=>()=>{}})},
    preview:{append(){}},gain:{value:'1'}
  }
  Object.assign(r.context.document,{body:{append(){}},getElementById:id=>elements[id]})
  const js=['practice','rig'].map(file=>readFileSync(resolve(__dirname,
    '../../web/public/coming-home/flight/'+file+'.js'),'utf8')
    .replace(/^import .*$/gm,'').replace(/^export /gm,'')).join('\n')
  const ui=vm.runInContext(js+'\n;({setupMarkup,setupCamera,stopTracking,readCamera,settings})',r.context)
  for(const [,id] of ui.setupMarkup(true).matchAll(/id="([^"]+)"/g))elements[id]??={style:{}}
  assert.ok(!elements.twoHands)
  let launches=0
  ui.setupCamera(()=>launches++,assert.fail,assert.fail)
  await flush()
  const show=(side,near,n=12)=>{
    for(let i=0;i<n;i++)r.frame([hand(aspect,side,{near})])
    return elements.camState.textContent
  }
  assert.match(show('left'),/Gliding/)
  assert.match(elements.handName.textContent,/Left hand/)
  assert.match(elements.rigHint.textContent,/Pinky closer turns left/)
  if(personal){
    const click=id=>{assert.ok(!elements[id].disabled&&!elements[id].hidden,id);elements[id].onclick()}
    const prompt=()=>elements.gesturePrompt.textContent
    click('teach')
    assert.equal(prompt(),'Rest your hand')
    show('left')
    assert.equal(prompt(),'Bank left')
    show('left',null,6)
    assert.equal(prompt(),'Bank left','rest cannot teach a direction')
    show('right','thumb')
    assert.equal(prompt(),'Bank left','require the same hand throughout')
    for(let i=0;i<9;i++)r.frame([hand(aspect,'left',{pinch:true})])
    assert.equal(prompt(),'Bank left','pinch is reserved')
    show('left','thumb',4)
    r.frame([])
    show('left','thumb',4)
    assert.equal(prompt(),'Bank left','a gap restarts the hold')
    show('left','thumb')
    assert.equal(prompt(),'Return to center')
    show('left','pinky')
    assert.equal(prompt(),'Return to center','return to rest between moves')
    show('left')
    assert.equal(prompt(),'Bank right')
    assert.match(show('left','thumb'),/Too close/,'reject a duplicate example')
    show('left','pinky');show('left')
    assert.equal(prompt(),'Go up')
    show('left','tips');show('left')
    assert.equal(prompt(),'Go down')
    show('left','wrist')
    assert.equal(ui.settings.personal,true)
    assert.equal(launches,0)
    assert.equal(show('left','thumb'),'Bank left')
    assert.equal(show('left','pinky'),'Bank right')
    assert.equal(show('left','tips'),'Rise')
    assert.equal(show('left','wrist'),'Descend')
    assert.match(show('left'),/Gliding/)
    const clipped=hand(aspect,'left')
    Object.assign(clipped[16],{y:-.01,z:-.12})
    for(let i=0;i<12;i++)r.frame([clipped])
    zero(ui.readCamera().y,'a clipped ring fingertip cannot pitch a taught glide')
    assert.equal(r.recalibrate(),false,'a clipped finger cannot reset a taught center')
    show('left')
    const first=ui.settings.profile
    click('redo0');show('left');click('teach')
    assert.equal(first,ui.settings.profile,'cancel keeps the original profile')
    show('left')
    click('redo0');show('left')
    assert.equal(prompt(),'Bank left')
    const lean=hand(aspect,'left')
    for(const p of lean)p.x-=(.68-p.y)*.36/aspect
    for(let i=0;i<12;i++)r.frame([lean])
    assert.equal(elements.camState.textContent,'Bank left')
    assert.notEqual(ui.settings.profile,first)
    assert.deepEqual(ui.settings.profile.examples.slice(1),first.examples.slice(1))
    assert.equal(show('left','pinky'),'Bank right')
    show('right')
    assert.equal(ui.settings.personal,false)
    click('teach');show('right')
    for(const near of ['thumb','pinky','wrist','tips']){
      show('right',near);show('right')
    }
    assert.equal(ui.settings.personal,true)
    assert.equal(show('right','tips'),'Descend')
    click('teach')
    assert.equal(ui.settings.personal,false,'restore defaults for this hand')
    show('left')
    assert.equal(ui.settings.personal,true,'left profile survives clearing right')
    show('left','tips')
    click('start')
    const missingThumb=hand(aspect,'left')
    missingThumb[4]=null
    for(let i=0;i<20;i++)r.frame([missingThumb])
    assert.match(elements.camState.textContent,/whole hand/)
    assert.equal(launches,0,'a missing thumb cannot start a personalized flight')
    show('left','tips',20)
    assert.equal(launches,0,'cannot launch while holding a taught turn')
    show('left',undefined,25)
    assert.equal(launches,1)
    show('left','tips')
    assert.ok(ui.readCamera().y>.9,'custom mapping survives final center and takeoff')
    show('left','pinky')
    assert.ok(ui.readCamera().x>.9)
    show('right')
    assert.equal(ui.readCamera(),null,'the other hand cannot steer mid-flight')
    ui.stopTracking()
    r.checkReleased()
    return
  }
  assert.equal(show('left','pinky'),'Bank left')
  assert.equal(show('left','thumb'),'Bank right')
  assert.equal(show('left','wrist'),'Rise')
  assert.equal(show('left','tips'),'Descend')
  r.frame([])
  assert.match(show('right'),/Gliding/)
  assert.match(elements.handName.textContent,/Right hand/)
  assert.match(elements.rigHint.textContent,/Thumb closer turns left/)
  assert.equal(show('right','thumb'),'Bank left')
  assert.equal(show('right','pinky'),'Bank right')
  assert.equal(launches,0,'trial is silent and does not start flight')
  elements.start.onclick()
  show('right',undefined,19)
  assert.equal(launches,1)
  assert.equal(ui.settings.side,'right')
  show('left','pinky')
  assert.equal(ui.readCamera(),null,'do not silently swap during flight')
  ui.stopTracking()
  r.checkReleased()
}

async function workerRuntime() {
  const results=[]
  let disposal=0
  const frame={close(){ disposal++ }}
  const context={
    self:{postMessage:result=>results.push(result)},
    OffscreenCanvas:class {getContext(type){return type==='webgl2'}},
    AbortController,
    createTracker:async(signal,solo,canvas)=>{
      assert.ok(!signal.aborted && solo && canvas instanceof context.OffscreenCanvas)
      return {detectForVideo(input,ms){
        if(ms<0)throw Error('Context lost')
        assert.equal(input,frame)
        assert.equal(ms,200)
        return {landmarks:[],worldLandmarks:[],handedness:[]}
      }}
    }
  }
  const script = readFileSync(resolve(__dirname, '../../web/public/coming-home/flight/hand-worker.js'),'utf8')
    .replace("import('./hands.js?v=1')","Promise.resolve({createTracker:globalThis.createTracker})")
  vm.runInNewContext(script,context)
  const send=data=>context.self.onmessage({data})
  await send({solo:true})
  await send({frame,time:200})
  await send({frame,time:-1})
  assert.equal(disposal,2)
  assert.deepEqual(structuredClone(results),[{ready:true},{landmarks:[]},{failed:true}])
}

// Simulate the browser's worker boundary. Real gestures and the direct
// fallback still use the same rig as the camera lifecycle tests.
async function background() {
  const aspect=4/3, rest=[hand(aspect,'right')]
  function make() {
    const r=rig(aspect,{count:1,solo:true})
    const messages=[], metrics=[]
    let closed=0, target
    Object.assign(r.context,{
      OffscreenCanvas:class {},
      VideoFrame:class {close(){closed++}},
      FloviatePerf:{tracking(ms,mode){metrics.push({ms,mode})}},
      Worker:class {
        constructor(url,options){
          assert.equal(url.pathname.split('/').pop(),'hand-worker.js')
          assert.notEqual(options?.type,'module','MediaPipe needs classic importScripts')
          target=this
        }
        terminate(){this.terminated=true}
        postMessage(data,list){
          if(data.frame)assert.equal(list[0],data.frame)
          messages.push(data)
        }
      }
    })
    return Object.assign(r,{
      messages,metrics,
      reply:data=>target.onmessage({data}),
      fail:()=>target.onerror(),
      terminated:()=>target.terminated,
      closed:()=>closed,
      release:()=>{r.stop(); assert.ok(target.terminated)}
    })
  }
  const r=make()
  let settled=false
  const pending=r.start().then(()=>{settled=true})
  await flush()
  assert.equal(r.messages[0].solo,true)
  r.reply({ready:true})
  r.frame();r.frame(undefined,50);r.frame(undefined,50)
  assert.equal(r.messages.length,2,'one capture in flight at a time')
  assert.equal(settled,false,'wait for a real inference')
  r.reply({landmarks:rest})
  await pending
  assert.ok(r.recalibrate())
  assert.deepEqual(r.metrics,[{ms:100,mode:'worker'}])
  r.frame();r.advance(400);r.frame()
  assert.equal(r.pose,null,'stalled worker releases the controls')
  r.reply({landmarks:rest})
  assert.equal(r.pose,null,'ignore late landmarks')
  r.frame()
  r.reply({landmarks:[hand(aspect,'right',{near:'thumb'})]})
  assert.ok(r.pose.complete)
  zero(r.pose.x,'the first frame after a stall must start level')
  // New camera frames can land two or three 60 Hz display ticks apart.
  for(const ms of [50,1000/30,50,1000/30]){
    const count=r.messages.length
    r.frame(undefined,ms)
    assert.equal(r.messages.length,count+1,'a ready worker takes the next camera frame')
    r.reply({landmarks:rest})
  }
  r.frame()
  r.reply({failed:true})
  r.fail()
  await flush()
  assert.ok(r.terminated())
  assert.ok(r.frame(rest).complete,'recover using direct detector')
  assert.equal(r.metrics.at(-1).mode,'direct')
  r.reply({landmarks:[]})
  assert.ok(r.pose.complete,'ignore a late message after fallback')
  r.release()
  r.checkReleased()

  const initial=make()
  const startingWorker=initial.start()
  await flush()
  initial.reply({ready:true})
  initial.frame()
  initial.advance(3500)
  initial.reply({landmarks:rest})
  assert.equal(initial.recalibrate(),false,'never calibrate from a delayed first frame')
  initial.frame()
  initial.reply({landmarks:rest})
  await startingWorker
  assert.ok(initial.recalibrate())
  initial.frame()
  initial.video.videoWidth=360
  initial.reply({landmarks:rest})
  assert.equal(initial.pose,null,'discard an old landscape result after camera rotation')
  initial.frame()
  initial.reply({landmarks:[hand(3/4,'right')]})
  assert.ok(initial.pose.complete)
  initial.release()
  initial.checkReleased(0)

  const rotated=make()
  let disposedFrame=false
  rotated.context.VideoFrame=class {
    displayWidth=480
    displayHeight=640
    close(){disposedFrame=true}
  }
  const rotateSetup=rotated.start()
  await flush()
  rotated.reply({ready:true})
  rotated.frame()
  await flush()
  assert.ok(disposedFrame && rotated.terminated(),'do not send mismatched frames to the worker')
  assert.ok(rotated.frame(rest).complete)
  await rotateSetup
  rotated.release()
  rotated.checkReleased()

  const slow=make()
  const initialized=slow.start()
  await flush()
  slow.reply({ready:true})
  slow.frame()
  slow.reply({landmarks:rest})
  await initialized
  for(let i=0;i<3;i++){
    slow.frame()
    slow.advance(400)
    slow.reply({landmarks:rest})
  }
  await flush()
  assert.ok(slow.terminated(),'fall back when every response is stale')
  assert.ok(slow.frame(rest).complete)
  slow.release()
  slow.checkReleased()

  const uneven=make()
  const first=uneven.start()
  await flush()
  uneven.reply({ready:true})
  uneven.frame()
  uneven.reply({landmarks:rest})
  await first
  assert.ok(uneven.recalibrate())
  const turn=[hand(aspect,'right',{near:'pinky'})]
  for(let i=0;i<3;i++){
    uneven.frame(undefined,34)
    uneven.advance(150)
    uneven.reply({landmarks:turn})
    assert.ok(uneven.pose.x>.3,'a valid response survives the next display tick')
  }
  for(const ms of [170,150,170,150,170]){
    uneven.frame(undefined,34)
    uneven.advance(ms)
    uneven.reply({landmarks:turn})
  }
  await flush()
  assert.ok(uneven.terminated(),'alternating delays must not keep steering stuck at neutral')
  zero(uneven.frame(turn).x,'direct recovery starts level')
  assert.ok(uneven.frame(turn).x>.5,'resume steering without recalibration')
  uneven.release()
  uneven.checkReleased()

  const blocked=make()
  const setup=blocked.start()
  await flush()
  blocked.fail()
  await flush()
  blocked.frame(rest)
  await setup
  assert.equal(blocked.metrics.at(-1).mode,'direct')
  blocked.release()
  blocked.checkReleased()

  // createImageBitmap can resolve after the camera is closed.
  const cancelled=make()
  let deliver,disposed=false
  cancelled.context.VideoFrame=undefined
  cancelled.context.createImageBitmap=()=>new Promise(resolve=>{deliver=resolve})
  const starting=cancelled.start()
  await flush()
  cancelled.reply({ready:true})
  cancelled.frame()
  cancelled.release()
  await assert.rejects(starting,{name:'AbortError'})
  deliver({close(){disposed=true}})
  await flush()
  assert.ok(disposed)
  assert.equal(cancelled.messages.length,1)
  cancelled.checkReleased(0)

  const failed=make()
  const startingAgain=failed.start()
  await flush()
  failed.reply({ready:true})
  failed.messages.push=()=>{throw Error('Cannot transfer')}
  failed.frame()
  await flush()
  assert.ok(failed.terminated())
  assert.equal(failed.closed(),1)
  failed.frame(rest)
  await startingAgain
  failed.release()
  failed.checkReleased()
}

async function main() {
  preview()
  await trySteering()
  await trySteering(true)
  for(const aspect of [3/4,4/3,16/9])for(const side of ['left','right'])await wristControl(aspect,side)
  await workerRuntime()
  await background()
  await rightThumb(16/9)
  await rightThumb(3/4)
  await exercise(4/3, {count:2,sensitivity:1})
  await exercise(3/4) // default is also dual-hand
  const solo=rig(16/9,{count:1,solo:true})
  const ready=solo.start()
  await flush()
  solo.frame([hand(16/9,'right')])
  await ready
  assert.ok(solo.recalibrate())
  assert.ok(solo.frame([hand(16/9,'right',{near:'thumb'})]).x<0)
  assert.equal(solo.frame([hand(16/9,'left')]),null,'do not silently reassign a missing hand')
  assert.equal(solo.frame([hand(16/9,'right',{pinch:true})]).boost,1)
  solo.stop()
  solo.checkReleased()
  const denied=rig()
  denied.mediaDevices.getUserMedia=async()=>{throw new DOMException('Blocked','NotAllowedError')}
  await assert.rejects(denied.start(),/allow camera access/i)
  assert.equal(denied.recalibrate(),false)
  const late=rig()
  let grant
  late.mediaDevices.getUserMedia=()=>new Promise(resolve=>{grant=resolve})
  const pending=late.start()
  late.stop()
  await assert.rejects(pending,{name:'AbortError'})
  grant(late.stream)
  await flush()
  late.checkReleased(0)
  console.log('Wrist proportions, steering response, rotation, worker timing and fallback, thumb clipping, dual steering, boosts and camera lifecycle passed.')
}
main().catch(e=>{console.error(e);process.exitCode=1})

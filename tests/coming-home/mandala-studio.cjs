// node tests/coming-home/mandala-studio.cjs — exercise the real stream and mixer with fake clocks.
const assert=require('node:assert/strict')
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm')
const script=fs.readFileSync(path.join(__dirname,'../../web/public/coming-home/mandala/studio.js'),'utf8')
const near=(actual,expected)=>assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected)
const flush=()=>new Promise(done=>setImmediate(done))
const track='mix/heart-joy.mp3'
const bed='../sounds/lake.mp3'
const cues=[.5,20.5,46.5].map((at,i)=>({src:'voice/'+i+'.mp3',at}))
function deferred(){
  let resolve,reject
  const promise=new Promise((ok,bad)=>{resolve=ok;reject=bad})
  return {promise,resolve,reject}
}
function setup(local=false){
  const sources=[],requests=[],timers=new Map(),pending=new Map()
  const events={ready:0,errors:[],ambient:0,ended:0}
  let now=0,id=0
  function timer(fn,delay,repeat=false){
    timers.set(++id,{fn,delay,at:now+delay,repeat})
    return id
  }
  async function advance(ms){
    const end=now+ms
    await flush()
    while(timers.size){
      const [key,next]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0]
      if(next.at>end)break
      now=next.at
      if(next.repeat)next.at+=next.delay
      else timers.delete(key)
      next.fn()
      await flush()
    }
    now=end
  }
  const media={
    urls:[],plays:0,muted:false,paused:true,ended:false,seeking:false,position:0,readyState:0,
    set src(value){
      this.urls.push(value)
      this.readyState=0;this.position=0;this.paused=true;this.error=null;this.ended=false
    },
    get src(){return this.urls.at(-1)||''},
    set currentTime(value){
      if(!this.readyState)throw Error('Cannot seek before metadata')
      this.position=value
    },
    get currentTime(){return this.position},
    play(){this.plays++;this.paused=false;return this.pending??Promise.resolve()},
    pause(){this.paused=true},
    start(){
      this.readyState=4
      this.onloadedmetadata?.()
      this.onplaying?.()
    },
    fail(){this.error={code:4};this.onerror?.()},
    end(at){this.currentTime=at;this.ended=this.paused=true;this.onended?.()}
  }
  const context={
    currentTime:0,destination:{},resumes:0,
    async resume(){this.resumes++},
    async decodeAudioData(url){return {url,duration:url.startsWith('../')?30:8}},
    createBufferSource(){
      const src={
        connect(out){this.output=out},disconnect(){this.disconnected=true},
        start(at,offset){this.at=at;this.offset=offset},
        stop(at){this.end=at}
      }
      sources.push(src);return src
    },
    createGain(){
      return {
        connect(out){this.output=out},disconnect(){this.disconnected=true},
        gain:{
          curve:[],setValueAtTime(v,t){this.curve.push([v,t])},
          linearRampToValueAtTime(v,t){this.curve.push([v,t])},
          setTargetAtTime(v,t,d){this.target=[v,t,d]}
        }
      }
    }
  }
  const window={AudioContext:class{constructor(){return context}}}
  const revoked=[]
  if(local){
    window.URL={createObjectURL:blob=>'blob:'+blob.name,revokeObjectURL:url=>revoked.push(url)}
    window.AbortController=AbortController
  }
  vm.runInNewContext(script,{
    window,navigator:{},URL:window.URL,AbortController,performance:{now:()=>now},
    setTimeout:timer,clearTimeout:key=>timers.delete(key),
    setInterval:(fn,delay)=>timer(fn,delay,true),clearInterval:key=>timers.delete(key),
    async fetch(url,{signal}={}){
      const name=url.split('?')[0]
      requests.push(url)
      const reply=pending.get(name)??true
      const result=typeof reply==='function'?reply(url):reply
      const ok=await Promise.race([result,new Promise((_,reject)=>{
        signal?.addEventListener('abort',()=>reject(Error('Aborted')),{once:true})
      })])
      return {ok,arrayBuffer:async()=>name,blob:async()=>({size:44000,type:'audio/mpeg',slice:()=>({name})})}
    }
  })
  const player=window.MandalaStudio.create(media)
  const play=overrides=>player.play({
    cues,seconds:60,offset:0,ambience:'lake',muted:false,
    onReady(){events.ready++},onError(reason){events.errors.push(reason)},
    onAmbientError(){events.ambient++},onEnded(){events.ended++;player.stop()},
    ...overrides
  })
  const hold=url=>{const wait=deferred();pending.set(url,wait.promise);return wait.resolve}
  const urls=name=>requests.filter(url=>url.split('?')[0]===name)
  return {player,play,context,media,events,sources,requests,timers,pending,hold,advance,urls,revoked}
}

async function native(){
  const {player,play,media,requests,events,context,timers}=setup()
  play({track,offset:20,muted:true})
  assert.equal(media.plays,1,'play() called synchronously in the tap')
  assert.equal(media.muted,true)
  assert.equal(player.time(),null)
  assert.equal(events.ready,0)
  media.start();media.onplaying()
  assert.equal(events.ready,1)
  near(player.time(),20)
  media.seeking=true;assert.equal(player.time(),null)
  media.seeking=false;media.currentTime=22.5
  near(player.time(),22.5)
  player.mute(false);assert.equal(media.muted,false)
  player.stop()
  assert.ok(media.paused)
  assert.equal(timers.size,0)
  assert.equal(player.time(),null)
  play({track,offset:22.5});media.start()
  near(player.time(),22.5)
  play({track,offset:40});media.start()
  near(player.time(),40)
  assert.deepEqual(media.urls,[track],'Resume and seek reuse the same track')
  media.end(60)
  assert.equal(events.ended,1)
  assert.equal(context.resumes,0)
  assert.equal(requests.length,0)
  assert.equal(timers.size,0)
  assert.deepEqual(events.errors,[])

  // A rejection caused by leaving or rapid seeking cannot revive an old stream.
  const p=setup(),old=deferred()
  p.media.pending=old.promise
  p.play({track})
  const late=[p.media.onerror,p.media.onloadedmetadata,p.media.onplaying,p.media.onended]
  p.player.stop()
  p.media.pending=null
  p.play({track:'mix/next.mp3',offset:12})
  old.reject(Error('Old play rejected'))
  await flush()
  p.media.error={code:4};p.media.ended=true
  for(const callback of late)callback?.()
  assert.equal(p.events.ready,0)
  assert.equal(p.media.plays,2)
  p.media.error=null;p.media.ended=false;p.media.start()
  near(p.player.time(),12)
  assert.equal(p.events.ready,1)
  assert.deepEqual(p.events.errors,[])
  p.player.stop()
  assert.equal(p.timers.size,0)

  const denied=setup()
  denied.media.pending=Promise.reject(Object.assign(Error('Tap required'),{name:'NotAllowedError'}))
  denied.play({track})
  await flush()
  assert.deepEqual(denied.events.errors,['gesture'])
  assert.equal(denied.media.plays,1)
  assert.equal(denied.context.resumes,0)
  assert.equal(denied.timers.size,0)
  denied.media.pending=null
  denied.play({track});denied.media.start()
  denied.media.paused=true
  await denied.advance(1000)
  assert.deepEqual(denied.events.errors,['gesture','interrupted'])
  assert.equal(denied.timers.size,0)
}

async function fallback(){
  const p=setup()
  p.play({track});p.media.start()
  p.media.end(21.7)
  assert.equal(p.events.ended,0,'A truncated track must not finish the meditation')
  assert.equal(p.media.plays,2)
  assert.ok(p.media.src.startsWith(track+'?retry='))
  p.media.start()
  near(p.player.time(),21.7)
  p.player.mute(true)
  p.media.currentTime=22.5
  p.media.fail()
  await flush()
  assert.ok(p.media.paused)
  assert.equal(p.context.resumes,1)
  near(p.player.time(),22.5)
  assert.equal(p.urls(cues[0].src).length,0,'Skip earlier cues on fallback')
  const voice=p.sources.find(s=>s.buffer.url===cues[1].src)
  near(voice.offset,2)
  assert.equal(voice.output.gain.value,0)
  p.player.mute(false);assert.equal(voice.output.gain.target[0],1)
  assert.deepEqual(p.events.errors,[])
  p.player.stop()
  assert.equal(p.timers.size,0)
  assert.ok(p.sources.every(s=>s.disconnected))

  // A stream stuck before metadata or after playing gets one fresh URL then the mixer.
  for(const started of [false,true]){
    const s=setup()
    s.play({track})
    if(started){s.media.start();s.media.currentTime=2}
    await s.advance(10000)
    assert.equal(s.media.plays,2)
    assert.equal(s.context.resumes,0)
    await s.advance(10000)
    assert.equal(s.media.plays,2)
    assert.equal(s.context.resumes,1)
    near(s.player.time(),started?2:0)
    assert.deepEqual(s.events.errors,[])
    s.player.stop()
    assert.equal(s.timers.size,0)
  }
}

async function mixer(){
  const {player,play,context,events,sources,requests,timers}=setup()
  const start=play()
  assert.equal(context.resumes,1,'Unlock Web Audio during the tap')
  assert.equal(player.time(),null)
  await start;await flush()
  assert.equal(events.ready,1)
  assert.equal(sources.length,4)
  const [intro,middle,closing,lake]=sources
  const t0=lake.at
  assert.ok(t0>=0)
  assert.equal(lake.loop,true)
  assert.equal(lake.buffer.url,bed)
  assert.equal(lake.output.output,intro.output)
  assert.equal(intro.output.output,context.destination)
  for(const [i,src] of [intro,middle,closing].entries()){
    near(src.at-t0,cues[i].at);near(src.offset,0);near(src.end-t0,60)
  }
  const curve=lake.output.gain.curve
  assert.ok(curve.every(([v,t],i)=>v>=0&&(!i||t>curve[i-1][1])))
  assert.equal(curve[0][0],0)
  assert.equal(curve.at(-1)[0],0)
  near(curve.at(-1)[1],t0+60)
  const level=at=>curve.find(([,t])=>Math.abs(t-t0-at)<1e-6)[0]
  assert.ok(level(18.3)>level(20.5),'Ambient bed ducks as the second cue begins')
  context.currentTime=t0+2.3
  near(player.time(),2.3)
  player.mute(true);assert.equal(intro.output.gain.target[0],0)
  player.mute(false);assert.equal(intro.output.gain.target[0],1)
  player.stop()
  assert.equal(player.time(),null)
  assert.ok(sources.every(s=>s.disconnected))
  assert.ok(intro.output.disconnected)
  await play({offset:2.3,muted:true});await flush()
  near(sources[4].offset,1.8);near(player.time(),2.3)
  assert.equal(sources[4].output.gain.value,0)
  await play({offset:40});await flush()
  assert.ok(sources.slice(4,8).every(s=>s.disconnected))
  assert.equal(sources.length,10,'Do not start speech already completed')
  near(sources[9].offset,10)
  near(sources[8].at-sources[9].at,6.5)
  near(sources[8].end-sources[9].at,20)
  assert.equal(requests.length,4,'Seek and resume reuse decoded buffers')
  await play({offset:59.9});await flush()
  assert.equal(sources.length,11)
  near(sources[10].end-sources[10].at,.1)
  player.stop();player.stop()
  assert.deepEqual(events.errors,[])
  assert.equal(timers.size,0)
}

async function recovery(){
  const first=cues[0].src,later=cues[1].src
  for(const url of [first,later,bed]){
    const p=setup()
    p.pending.set(url,path=>path!==url)
    await p.play();await flush()
    assert.equal(p.urls(url).length,2,'Retry just the missing clip')
    assert.ok(p.urls(url)[1].startsWith(url+'?retry='))
    assert.equal(p.sources.length,4)
    assert.deepEqual(p.events.errors,[])
    p.player.stop()
  }
  for(const url of [first,later,bed]){
    for(const stalled of [false,true]){
      const p=setup()
      if(stalled)p.hold(url)
      else p.pending.set(url,false)
      const start=p.play()
      await flush()
      if(url!==first){
        assert.equal(p.events.ready,1,'Begin without waiting for the bed or future cues')
        assert.ok(p.sources.some(s=>s.buffer.url===first))
      }
      if(stalled){
        for(let second=1;second<=10;second++){
          p.context.currentTime=second
          await p.advance(1000)
        }
      }
      await start;await flush()
      assert.equal(p.urls(url).length,2)
      if(url===bed){
        assert.equal(p.events.ambient,1)
        assert.deepEqual(p.events.errors,[])
        assert.equal(p.sources.length,3)
      }else{
        if(url===later){
          assert.equal(p.events.errors.length,0)
          p.context.currentTime=20.4;await p.advance(200)
        }
        assert.equal(p.events.errors.length,1)
        assert.equal(p.player.time(),null)
        assert.ok(p.sources.every(s=>s.disconnected))
        p.pending.clear()
        await p.play({offset:url===later?20:0});await flush()
        assert.ok(p.sources.some(s=>!s.disconnected&&s.buffer.url===url))
      }
      p.player.stop()
      assert.equal(p.timers.size,0)
    }
  }
  // Slow ambience must join the current phase of the loop, not start from zero.
  const late=setup(),ready=late.hold(bed)
  await late.play()
  late.context.currentTime=4.045
  ready(true);await flush()
  const lake=late.sources.find(s=>s.buffer.url===bed)
  near(lake.offset,4);near(lake.at,late.context.currentTime)
  late.player.stop()

  // A late fetch must not restart an exited session or overwrite its successor.
  for(const url of [first,later,bed]){
    for(const ok of [true,false]){
      const p=setup(),release=p.hold(url)
      const old=p.play()
      await flush()
      p.player.stop()
      p.pending.clear()
      await p.play({cues:[{src:'new.mp3',at:.5}],ambience:''})
      release(ok);await old;await flush()
      assert.deepEqual(p.events.errors,[])
      assert.equal(p.events.ambient,0)
      assert.deepEqual(p.sources.filter(s=>!s.disconnected).map(s=>s.buffer.url),['new.mp3'])
      p.player.stop()
      assert.equal(p.timers.size,0)
    }
  }
  const frozen=setup()
  await frozen.play()
  await frozen.advance(2600)
  assert.equal(frozen.events.errors.length,1,'Frozen audio clock must not leave playback stuck')
  assert.equal(frozen.player.time(),null)
  assert.equal(frozen.timers.size,0)

  const queued=setup(),lock=deferred()
  queued.context.resume=()=>lock.promise
  const old=queued.play()
  await queued.advance(16000)
  assert.equal(queued.events.errors.length,1)
  queued.context.resume=async()=>{}
  await queued.play()
  lock.resolve();await old;await flush()
  assert.equal(queued.events.ready,1,'A superseded resume cannot restart playback')
  assert.equal(queued.sources.length,4)
  queued.player.stop()
  assert.equal(queued.timers.size,0)
}

async function localSeek(){
  const p=setup(true)
  p.player.prepare('discarded.mp3')
  p.player.prepare(track)
  await p.advance(300)
  assert.deepEqual(p.requests,[track])
  p.play({track});p.media.start()
  assert.equal(p.media.src,'blob:'+track)
  p.play({track,offset:40});p.media.start()
  near(p.player.time(),40)
  assert.equal(p.media.urls.length,1)
  p.player.stop()
  p.player.prepare('new.mp3')
  assert.deepEqual(p.revoked,['blob:'+track])
  p.player.prepare(null)
  assert.equal(p.timers.size,0)

  // If a remote stream returned to 0, the original requested step survives.
  const q=setup(true)
  q.player.prepare(track)
  q.play({track,offset:20});q.media.start()
  assert.equal(q.media.src,track)
  await q.advance(300)
  q.media.currentTime=0
  assert.equal(q.player.time(),null)
  assert.equal(q.media.src,'blob:'+track)
  q.media.start()
  near(q.player.time(),20)
  q.player.stop()
  assert.equal(q.timers.size,0)
  const r=setup()
  r.play({track,offset:20});r.media.start();r.media.currentTime=0
  assert.equal(r.player.time(),null)
  await flush()
  near(r.player.time(),20)
  assert.equal(r.context.resumes,1)
  r.player.stop()
  assert.equal(r.timers.size,0)
}
async function run(){
  await localSeek()
  await native()
  await fallback()
  await mixer()
  await recovery()
  console.log('Studio passed · native stream, tap, seek, mute, interruptions, fallback, ducking, retries, stalls and stale responses')
}
// A never-settling promise on a mocked clock must fail the test, not silently exit.
const guard=setTimeout(()=>{throw Error('Studio checks did not complete')},5000)
run().catch(err=>{console.error(err);process.exitCode=1}).finally(()=>clearTimeout(guard))

// node tests/coming-home/speech-timeline.cjs. No real media or speech services are used.
const fs = require('node:fs'), path = require('node:path'), assert = require('node:assert/strict')
const root = path.join(__dirname, '..', '..', 'web', 'public', 'coming-home')
const code=fs.readFileSync(path.join(root,'speech-timeline.js'),'utf8')
const load=new Function('DeviceSpeech','setInterval','clearInterval',code+';return speechTimeline')
const timers=new Set(), spoken=[], errors=[], failedPlays=[]
let interrupts=0,changes=0,unavailable=false
const speech={
  speak(options,callbacks){
    if(unavailable){callbacks.onError(Error('Missing voice'));return false}
    spoken.push({options,...callbacks})
    return true
  },
  cancel(){interrupts++}
}
const timeline=load(speech,fn=>{timers.add(fn);return fn},fn=>timers.delete(fn))
const tick=()=>[...timers].forEach(fn=>fn())
const first={start:3,end:7,speech:{text:'First line',voice:'One',rate:1}}
const second={start:10,end:14,speech:{text:'Second line',voice:'Two',rate:.8}}
const cues=[{start:0,end:2.5},first,{start:7.5,end:9.5},second]
const endMarker=()=>{}
class Audio extends EventTarget{
  paused=true
  currentTime=0
  duration=18
  onended=endMarker
  starts=0
  get ended(){return this.currentTime>=this.duration}
  play(){
    this.starts++
    if(this.mode==='throw')throw Error('blocked')
    this.paused=false
    return {catch(fn){failedPlays.push(fn)}}
  }
  pause(){
    if(this.paused)return
    this.paused=true
    this.dispatchEvent(new Event('pause'))
  }
  step(t){
    this.currentTime=t
    this.dispatchEvent(new Event('timeupdate'))
  }
}
const media=new Audio()
const track=timeline(media,cues,{onChange(){changes++},onError:e=>errors.push(e)})
assert.equal(media.onended,endMarker)
track.play()
assert.ok(track.playing&&!media.paused)
assert.equal(timers.size,1)
media.step(2.999)
assert.equal(spoken.length,0)
media.currentTime=3.01;tick();tick()
assert.equal(spoken.length,1)
assert.equal(spoken[0].options,first.speech)
spoken[0].onEnd()
assert.equal(media.currentTime,7)
assert.equal(media.starts,1)
media.step(7-.0001);tick()
assert.equal(spoken.length,1,'a rounded position must not repeat the previous utterance')
media.step(10)
assert.equal(spoken[1].options,second.speech)
media.step(13.97)
assert.ok(media.paused&&track.playing)
spoken[1].onEnd()
assert.equal(media.currentTime,14)
assert.equal(media.starts,2)
assert.ok(track.playing&&!media.paused)
media.step(18);media.pause();media.dispatchEvent(new Event('ended'))
assert.equal(timers.size,0)
assert.ok(!track.playing)
track.play()
assert.equal(media.currentTime,0)
assert.ok(track.playing)
track.play(first.start)
assert.equal(spoken.length,3,'speech must start on the play tap')
media.step(4)
track.pause()
assert.equal(interrupts,1)
assert.ok(media.paused&&!track.playing)
assert.equal(media.currentTime,3)
track.play()
assert.equal(spoken.length,4)
spoken[2].onEnd();spoken[2].onError(Error('late'))
assert.equal(media.currentTime,3)
assert.equal(errors.length,0)
track.seek(9)
assert.equal(media.currentTime,9)
assert.equal(interrupts,2)
tick()
assert.equal(spoken.length,4)
spoken[3].onEnd()
assert.equal(media.currentTime,9)
track.seek(second.start)
assert.equal(spoken.length,5)
media.step(13.95)
assert.ok(media.paused&&track.playing)
track.seek(15)
spoken[4].onEnd()
assert.equal(media.currentTime,15)
assert.ok(track.playing&&!media.paused)
track.pause()
track.seek(first.start)
assert.equal(spoken.length,5)
assert.ok(media.paused&&!track.playing)
track.play()
assert.equal(spoken.length,6)
failedPlays[0]()
assert.equal(errors.length,0)
media.step(6)
spoken[5].onError(Error('voice stopped'))
assert.ok(!track.playing&&media.paused)
assert.equal(media.currentTime,3)
assert.match(errors.pop().message,/voice stopped/)
unavailable=true
track.play()
assert.ok(!track.playing&&media.paused)
assert.equal(errors.length,1)
assert.match(errors.pop().message,/Missing voice/)
unavailable=false
track.play()
media.step(6.98)
spoken.at(-1).onEnd()
failedPlays.at(-1)()
assert.equal(media.currentTime,3)
assert.ok(!track.playing&&media.paused)
assert.match(errors.pop().message,/Playback/)
media.mode='throw'
track.play()
assert.ok(!track.playing&&media.paused)
assert.match(errors.pop().message,/Playback/)
media.mode='ok'
track.play()
media.step(4)
media.pause() // Device voice took audio focus.
assert.ok(track.playing)
spoken.at(-1).onEnd()
assert.ok(track.playing&&!media.paused)
assert.equal(media.currentTime,7)
media.error={}
media.dispatchEvent(new Event('error'))
assert.ok(!track.playing&&media.paused)
assert.ok(errors.pop() instanceof Error)
track.play(10)
const last=spoken.at(-1), count=changes
track.destroy()
track.destroy()
last.onEnd();last.onError(Error('late'));failedPlays.at(-1)()
track.play();track.seek(0);tick()
assert.equal(media.currentTime,10)
assert.equal(changes,count)
assert.equal(errors.length,0)
assert.equal(timers.size,0)
assert.ok(!track.playing&&media.paused)
assert.equal(media.onended,endMarker)
console.log('Speech timeline passed. Gesture start, pauses, seeks, holds, resume, replay, failures and stale callbacks.')

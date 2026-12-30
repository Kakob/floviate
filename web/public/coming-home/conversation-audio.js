// Mix one exchange at a time. Only bundled sounds go through loadPart.
// Private takes use the same local decoder as full-session narration.
const ConversationAudio = (() => {
  const rate = 24000
  const check = signal => {
    if (signal?.aborted) throw new DOMException('Mix cancelled', 'AbortError')
  }

  // Only active 50 ms windows contribute to gain, so a thoughtful pause
  // doesn't make the next word much louder. Keep every frame of each take.
  function measure(buffer) {
    const l = buffer.getChannelData(0), r = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : l
    let peak = 0, power = 0, active = 0
    for (let start=0; start<l.length; start+=1200) {
      const end = Math.min(l.length,start+1200)
      let sum = 0
      for (let i=start; i<end; i++) {
        const sample = (l[i]+r[i])*.5
        peak = Math.max(peak,Math.abs(sample))
        sum += sample*sample
      }
      if (sum > (end-start)*.000002) {
        power += sum
        active += end-start
      }
    }
    if (!(peak >= .003 && active >= 3600)) throw Error('That recording was very quiet. Try speaking closer to the microphone.')
    return {l,r,gain:Math.min(.8/peak,.106/Math.sqrt(power/active),16)}
  }

  async function recording(blob,signal) {
    check(signal)
    let source
    try {
      source = await VoiceTrack.decode(blob,{seconds:60,signal})
    } catch (e) {
      check(signal)
      if (/longer than your session|one hour/.test(e.message)) throw Error('Choose a recording up to 60 seconds for each turn.')
      throw e
    }
    check(signal)
    return measure(source)
  }

  async function inspect(blob,{signal}={}) {
    const clip = await recording(blob,signal)
    return {duration:clip.l.length/rate}
  }

  async function sound(key,signal) {
    check(signal)
    let buffer
    try { buffer = await loadPart(key) }
    catch {
      check(signal)
      throw Error('Couldn’t load a Floviate sound. Check your connection and try again.')
    }
    check(signal)
    return buffer
  }

  // Overlap the tail and head of the ambient loop to suppress a click
  // even if an MP3 decoder adds or drops a few frames at its boundary.
  function background(buffer) {
    const left = buffer.getChannelData(0), right = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : left
    const n = Math.min(left.length,30*rate), overlap = Math.min(rate/4,Math.floor(n/4))
    const bed = new Float32Array(n-overlap)
    for (let i=0; i<bed.length; i++) {
      const from = i+overlap
      let v = left[from]+right[from]
      if (from >= bed.length) {
        const j = from-bed.length, t = j/overlap
        v += (left[j]+right[j]-v)*t*t*(3-2*t)
      }
      bed[i] = .05*v
    }
    return bed
  }

  function header(count) {
    const bytes = new Uint8Array(44), view = new DataView(bytes.buffer)
    function tag(i,text) { for (const c of text) bytes[i++] = c.charCodeAt(0) }
    tag(0,'RIFF'); view.setUint32(4,36+count*2,true)
    tag(8,'WAVEfmt '); view.setUint32(16,16,true)
    view.setUint16(20,1,true); view.setUint16(22,1,true)
    view.setUint32(24,rate,true); view.setUint32(28,rate*2,true)
    view.setUint16(32,2,true); view.setUint16(34,16,true)
    tag(36,'data'); view.setUint32(40,count*2,true)
    return bytes
  }

  async function render(turns,{place='rain',ambience=true,gap=1.5,signal}={}) {
    check(signal)
    if (!Array.isArray(turns) || !turns.length || turns.length>8) throw Error('Choose one to eight exchanges.')
    if (!Number.isFinite(gap) || gap<0 || gap>60) throw Error('Choose a pause between zero and 60 seconds.')
    if (ambience && !['rain','lake','snow'].includes(place)) throw Error('Choose a background sound.')
    const queue = turns.map(turn => {
      if (!turn?.blob?.size) throw Error('Add your voice to each exchange.')
      if (!ConversationLibrary.has(turn.reply)) throw Error('Choose a reply for each exchange.')
      return {blob:turn.blob,reply:turn.reply}
    })
    const bed = ambience ? background(await sound(place,signal)) : null
    const pause = Math.round(gap*rate), chunks = [], cues = []
    const block = new Int16Array(2*rate)
    let written = 0, yielded = performance.now(), cursor = 0
    async function append(count,clip,outro=false) {
      for (let first=0; first<count; first+=block.length) {
        check(signal)
        const n = Math.min(count-first,block.length)
        for (let j=0; j<n; j++) {
          const i = first+j
          let value = 0
          if (clip) {
            const fade = Math.min(1,i/420,(count-i-1)/720)
            value = .5*(clip.l[i]+clip.r[i])*clip.gain*fade
          }
          if (bed) {
            const t = outro ? (count-i-1)/(count-1) : Math.min(1,(written+j)/rate)
            value += bed[cursor]*t*t*(3-2*t)
            if (++cursor===bed.length) cursor = 0
          }
          block[j] = Math.round(32767*Math.max(-1,Math.min(1,value)))
        }
        chunks.push(new Blob([block.subarray(0,n)]))
        written += n
        if (performance.now()-yielded>16) {
          if (globalThis.scheduler?.yield) await globalThis.scheduler.yield()
          else await new Promise(resolve=>setTimeout(resolve,0))
          yielded = performance.now()
          check(signal)
        }
      }
    }
    async function line(turn,role,clip) {
      const start = written/rate
      await append(clip.l.length,clip)
      cues.push({start,end:written/rate,turn,role})
    }
    await append(rate)
    for (const [index,{blob,reply}] of queue.entries()) {
      if (index) await append(pause)
      await line(index,'me',await recording(blob,signal))
      await append(pause)
      if (ConversationLibrary.isDevice(reply)) {
        // Leave a stretch of background for live speech. The player follows
        // the real end event, shortening or holding this slot as needed.
        const start = written/rate
        const seconds = Math.min(45,1+Math.max(reply.text.length/11,reply.text.split(/\s+/).length*.45)/reply.rate)
        await append(Math.round(seconds*rate))
        cues.push({start,end:written/rate,turn:index,role:'reply',speech:reply})
      } else await line(index,'reply',measure(await sound(reply,signal)))
    }
    await append(2*rate,null,true)
    check(signal)
    const blob = new Blob([header(written),...chunks],{type:'audio/wav'})
    return {blob,duration:written/rate,cues}
  }
  return {inspect,render}
})()

// Stream a single, seekable 24 kHz WAV in small PCM blocks. Preview interiors
// reuse the full mix's Blob storage. Only jumps need a new transition.
async function renderPieces(p, plan, excerpts, stale = () => false, conversation = null) {
  const frames = seconds => Math.round(seconds * hz)
  const total = frames(plan.total)
  const place = plan.place || p.place
  function check() {
    if (stale()) throw new DOMException('Session changed', 'AbortError')
  }
  check()
  if (!(total > 0 && total * 4 + 36 <= 0xffffffff)) throw Error('Invalid session length')

  const spans = []
  let cursor = 0
  for (const part of plan.parts) {
    const start = frames(part.start), end = frames(part.start + part.seconds)
    if (!(start >= cursor && end > start && end <= total)) throw Error('Invalid piece timing')
    if (start > cursor) spans.push({start:cursor, end:start, kind:'still', tracks:[]})
    const tracks = ['sound','still'].includes(part.kind) ? [] : (part.tracks || [])
    spans.push({start, end, kind:part.kind, tracks})
    cursor = end
  }
  if (cursor < total) spans.push({start:cursor, end:total, kind:'still', tracks:[]})

  // Fades apply across contiguous sound, even if its first or last piece
  // lasts less than a fade. Adjacent ambient pieces have no audible seam.
  let runStart = 0, runEnd = total
  for (const span of spans) {
    if (span.kind === 'still') runStart = span.end
    span.runStart = runStart
  }
  for (let i = spans.length - 1; i >= 0; i--) {
    if (spans[i].kind === 'still') runEnd = spans[i].start
    spans[i].runEnd = runEnd
  }

  const needed = new Set()
  for (const span of spans) {
    if (span.kind !== 'still') needed.add(place)
    if (span.kind === 'journey') needed.add('rain')
    for (const [name] of span.tracks) needed.add(name)
  }
  const sources = new Map()
  // A long score can contain dozens of small voice clips. Bound the
  // decoder queue on mobile and stop issuing requests for stale drafts.
  const pending=Array.from(needed)
  async function getSource(name){
    let buffer
    if (name === '@conversation') {
      if (!conversation) throw Error('Missing conversation audio.')
      buffer = conversation
    } else if (name === '@note' || name.startsWith('@clip/')) {
      const recording = name==='@note' ? p.note : p.pieces?.find(x=>x.id===name.slice(6))?.clip
      if (!recording) return
      const bytes = Uint8Array.from(atob(recording.split(',')[1]), ch => ch.charCodeAt(0))
      buffer = await reader().decodeAudioData(bytes.buffer)
    } else {
      buffer = await loadPart(name)
    }
    check()
    sources.set(name, {
      l:buffer.getChannelData(0), r:buffer.getChannelData(buffer.numberOfChannels > 1 ? 1 : 0),
      period:Math.min(buffer.length, 30*hz)
    })
  }
  await Promise.all(Array.from({length:Math.min(6,pending.length)},async()=>{
    while(pending.length){check();await getSource(pending.shift())}
  }))
  check()

  function header(length) {
    const bytes = new Uint8Array(44)
    const view = new DataView(bytes.buffer)
    const num = (i,v) => view.setUint32(i,v,true)
    function tag(i,s) { for (const letter of s) bytes[i++] = letter.charCodeAt(0) }
    tag(0,'RIFF'); num(4,36+4*length); tag(8,'WAVEfmt '); num(16,16)
    view.setUint16(20,1,true); view.setUint16(22,2,true)
    num(24,hz); num(28,hz*4); view.setUint16(32,4,true); view.setUint16(34,16,true)
    tag(36,'data'); num(40,length*4)
    return bytes
  }
  // Take sparse RMS measurements on the actual post-fade signal, retaining
  // only 120 bins even when a session is many minutes long.
  function meter(length) {
    const power = new Float64Array(120), counts = new Uint32Array(120)
    return {
      measure(data, first, count, at) {
        for (let n=0; n<count; n+=10) {
          const bin = Math.floor(120*(at+n)/length)
          const i = (first+n)*2
          const a = data[i], b = data[i+1]
          power[bin] += a*a + b*b
          counts[bin]++
        }
      },
      finish() {
        return Array.from(power,(v,i) => v ? Math.max(.1,Math.min(1,3.4*Math.pow(v/(2*32767*32767*counts[i]),.334))) : .03)
      }
    }
  }

  let briefLength = 0
  const cuts = []
  for (const [a,b] of excerpts || []) {
    const start = frames(a), end = frames(b)
    if (!(start >= 0 && end > start && end <= total)) throw Error('Invalid preview timing')
    // A chapter boundary without a time jump is already continuous.
    const previous = cuts.at(-1)
    if (previous?.end === start) previous.end = end
    else cuts.push({start,end,at:briefLength,chunks:[]})
    briefLength += end-start
  }
  const same = cuts.length === 0 || (cuts.length === 1 && cuts[0].end-cuts[0].start === total)
  const mainMeter = meter(total), previewMeter = meter(briefLength)
  const chunks = [header(total)]
  const block = 4*hz
  const left = new Float32Array(block), right = new Float32Array(block)
  const samples = new Int16Array(block*2)
  // Keep the current block of ambience separate for preview transitions.
  const bedLeft = new Float32Array(block), bedRight = new Float32Array(block)
  const bed = sources.get(place), rain = sources.get('rain')
  const firstJourney = spans.find(x => x.kind === 'journey')
  const initial = firstJourney ? Math.min(firstJourney.end,firstJourney.start+30*hz) + 4*hz : 0
  const inFrames = frames(.018), outFrames = frames(.025)
  // Ease into quiet over five seconds, and let the room return over 4.5.
  // A cubic S curve has zero slope at either end, including at digital zero.
  const silenceOut = frames(5), silenceIn = frames(4.5), cutFrames = frames(2.25)
  const smooth = x => x*x*(3-2*x)
  function quantize(x) {
    // Leave ordinary speech alone and gently bound unusually loud overlaps.
    if (Math.abs(x) > .92) {
      const excess = Math.abs(x) - .92
      x = Math.sign(x) * (.92 + .07 * excess/(excess+.07))
    }
    return Math.round(32767*x)
  }
  function preview(cut, first, last, chunk, part) {
    const a = Math.max(cut.start,first), b = Math.min(cut.end,last)
    if (a >= b) return
    const n = b-a, at = cut.at+a-cut.start
    const ramp = Math.min(cutFrames, (cut.end-cut.start)/2)
    // Existing fades to or from real silence already belong to the full mix.
    const enter = cut.start > part.runStart && a-cut.start < ramp
    const leave = cut.end < part.runEnd && cut.end-b < ramp
    if (part.kind==='still' || (!enter && !leave)) {
      cut.chunks.push(chunk.slice((a-first)*4,(b-first)*4))
      previewMeter.measure(samples,a-first,n,at)
    } else {
      const out = samples.slice((a-first)*2,(b-first)*2)
      for (let i=0; i<n; i++) {
        const k = a+i-first
        const from = enter ? a+i-cut.start : Infinity
        const to = leave ? cut.end-a-i-1 : Infinity
        // Only the bed gets a long taper. A few milliseconds protect against
        // clicks if a cut passes through an active voice or sound effect.
        const remove = 1-smooth(Math.min(1,from/ramp,to/ramp))
        const edge = Math.min(1,from/inFrames,to/outFrames)
        out[2*i] = quantize((left[k]-bedLeft[k]*remove)*edge)
        out[2*i+1] = quantize((right[k]-bedRight[k]*remove)*edge)
      }
      previewMeter.measure(out,0,n,at)
      cut.chunks.push(new Blob([out]))
    }
  }

  let yielded = performance.now()
  for (const part of spans) {
    // Short islands of ambience still reach full level without overlapping ramps.
    const half = (part.runEnd-part.runStart)/2
    const fadeIn = Math.min(half, part.runStart===0 ? 1.8*hz : silenceIn)
    const fadeOut = Math.min(half, part.runEnd===total ? 4*hz : silenceOut)
    const rainEnd = part.kind==='journey' && place!=='rain' ? Math.min(part.end,part.start+30*hz) : 0
    for (let start=part.start;start<part.end;start+=block) {
      check()
      const end = Math.min(start+block,part.end), count=end-start
      if (part.kind==='still') {
        samples.fill(0,0,count*2)
      } else {
        // Measure the background's phase in session time. A rearrangement
        // must never restart the loop at every block or every piece.
        let x=start%bed.period, y=rainEnd?start%rain.period:0
        for (let i=0;i<count;i++) {
          const t=start+i
          const envelope = smooth(Math.min(1,(t-part.runStart)/fadeIn,(part.runEnd-t-1)/fadeOut))
          const gain = envelope*(.109+.023*Math.min(1,Math.max(0,(initial-t)/(8*hz))))
          let l=bed.l[x], r=bed.r[x]
          if (t<rainEnd) {
            const blend=.7*Math.min(1,(t-part.start)/(3*hz),(rainEnd-t-1)/(3*hz))
            l+=(rain.l[y]-.63*l)*blend
            r+=(rain.r[y]-.63*r)*blend
            if (++y===rain.period) y=0
          }
          bedLeft[i]=left[i]=gain*l
          bedRight[i]=right[i]=gain*r
          if (++x===bed.period) x=0
        }
        for (const [name,offset=0,volume=(name==='@note'||name.startsWith('@clip/') ? .92 : .86),skip=0,length] of part.tracks) {
          const src=sources.get(name)
          if (!src) continue
          const begin=part.start+frames(offset), first=frames(skip)
          const stop=Math.min(part.end,begin+src.l.length-first,length?begin+frames(length):Infinity)
          const limit=Math.min(stop,end)
          for (let t=Math.max(begin,start);t<limit;t++) {
            const level=volume*Math.min(1,(t-begin)/inFrames,(stop-t-1)/outFrames)
            const j=t-begin+first, k=t-start
            left[k]+=src.l[j]*level
            right[k]+=src.r[j]*level
          }
        }
        for (let i=0;i<count;i++) {
          samples[2*i]=quantize(left[i])
          samples[2*i+1]=quantize(right[i])
        }
      }
      const chunk = new Blob([samples.subarray(0,2*count)])
      chunks.push(chunk)
      mainMeter.measure(samples,0,count,start)
      if (!same) for (const cut of cuts) preview(cut,start,end,chunk,part)
      if (performance.now()-yielded > 10) {
        if (globalThis.scheduler?.yield) await globalThis.scheduler.yield()
        else await new Promise(resolve=>setTimeout(resolve,0))
        check()
        yielded=performance.now()
      }
    }
  }
  const options={type:'audio/wav'}
  const full=new Blob(chunks,options), wave=mainMeter.finish()
  if (same) return {full,short:full,wave,brief:wave}
  const short=new Blob([header(briefLength),...cuts.flatMap(c=>c.chunks)],options)
  return {full,short,wave,brief:previewMeter.finish()}
}

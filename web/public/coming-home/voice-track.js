// Full narration stays on this device. This path never calls a recognition,
// transcription or voice-cloning service. Only bundled sounds are fetched.
const VoiceTrack = (() => {
  const rate = 24000, maxSeconds = 3600, maxBytes = 180 * 1024 * 1024
  const interrupted = () => new DOMException('Recording cancelled', 'AbortError')
  function check(signal) {
    if (signal?.aborted) throw interrupted()
  }
  function checkLength(seconds) {
    if (!Number.isFinite(seconds) || seconds <= 0 || seconds > maxSeconds)
      throw Error('Choose a session of up to one hour.')
  }
  function stopTracks(stream) {
    stream?.getTracks().forEach(track => track.stop())
  }
  function requestMic(signal) {
    // getUserMedia does not accept a signal. Release a stream that comes in
    // after the listener has cancelled a still-open permission prompt.
    return new Promise((resolve, reject) => {
      const abort = () => reject(interrupted())
      signal.addEventListener('abort', abort, {once:true})
      navigator.mediaDevices.getUserMedia({audio:{channelCount:{ideal:1}}}).then(stream => {
        if (signal.aborted) stopTracks(stream)
        else resolve(stream)
      }, reject).finally(() => signal.removeEventListener('abort', abort))
    })
  }

  let active
  async function capture({seconds, onTick, onFinish, onError, signal}) {
    checkLength(seconds)
    check(signal)
    if (active) throw Error('Finish your current recording first.')
    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder)
      throw Error('Open in Safari or Chrome to record, or choose an audio file.')

    let stream, recorder, wakeLock, interval, deadline, watchdog, started
    let done = false, stopping = false, bytes = 0, previousSession
    const pending = new AbortController(), chunks = []
    const handle = {stop, cancel}
    active = handle
    function release() {
      clearInterval(interval)
      clearTimeout(deadline)
      document.removeEventListener('visibilitychange', hide)
      for (const track of stream?.getTracks() || []) {
        track.removeEventListener('ended', stop)
        track.removeEventListener('mute', stop)
      }
      stopTracks(stream)
      stream = null
      if (wakeLock) wakeLock.release().catch(() => {})
      wakeLock = null
      if (previousSession) {
        try { navigator.audioSession.type = previousSession } catch {}
        previousSession = null
      }
    }
    function cleanup() {
      done = true
      clearTimeout(watchdog)
      signal?.removeEventListener('abort', cancel)
      window.removeEventListener('pagehide', cancel)
      pending.abort()
      if (recorder) {
        recorder.onstop = recorder.ondataavailable = recorder.onerror = null
        if (recorder.state !== 'inactive') {
          try { recorder.stop() } catch {}
        }
      }
      release()
      chunks.length = 0
      if (active === handle) active = null
    }
    function cancel() {
      if (!done) cleanup()
    }
    function fail() {
      if (done) return
      cleanup()
      onError?.(Error('The recording was interrupted. Try again or choose an audio file.'))
    }
    function stop() {
      if (done || stopping || !recorder) return
      stopping = true
      // MediaRecorder delivers one last dataavailable event before stop.
      watchdog = setTimeout(fail, 10000)
      try {
        if (recorder.state !== 'inactive') recorder.stop()
      } catch {
        fail()
      }
      release()
    }
    function hide() {
      if (document.hidden) stop()
    }
    function tick() {
      const elapsed = (performance.now() - started) / 1000
      if (elapsed >= seconds) return stop()
      onTick?.(elapsed)
    }

    signal?.addEventListener('abort', cancel, {once:true})
    window.addEventListener('pagehide', cancel)
    try {
      try {
        previousSession = navigator.audioSession?.type
        if (previousSession) navigator.audioSession.type = 'auto'
      } catch {}
      stream = await requestMic(pending.signal)
      if (done) { stopTracks(stream); throw interrupted() }
      if (document.hidden || !stream.getAudioTracks().some(t => t.readyState === 'live'))
        throw Error('Microphone unavailable')
      // Use the browser's native container (MP4 on many iPhones, WebM on
      // Chromium). Keep all chunks in order, including the final container tail.
      const Recorder = window.MediaRecorder
      try { recorder = new Recorder(stream, {audioBitsPerSecond:96000}) }
      catch { recorder = new Recorder(stream) }
      recorder.ondataavailable = e => {
        if (done || !e.data?.size) return
        bytes += e.data.size
        if (bytes > maxBytes) return fail()
        chunks.push(e.data)
      }
      recorder.onerror = fail
      recorder.onstop = () => {
        if (done) return
        if (!bytes) return fail()
        const blob = new Blob(chunks, {type:recorder.mimeType || chunks[0].type})
        cleanup()
        onFinish?.(blob)
      }
      recorder.start(1000)
      started = performance.now()
      for (const track of stream.getAudioTracks()) {
        track.addEventListener('ended', stop)
        track.addEventListener('mute', stop)
      }
      document.addEventListener('visibilitychange', hide)
      interval = setInterval(tick, 125)
      deadline = setTimeout(stop, seconds * 1000)
      onTick?.(0)
      try {
        navigator.wakeLock?.request('screen').then(lock => {
          if (done || stopping) return lock.release()
          wakeLock = lock
        }).catch(() => {})
      } catch {}
      return handle
    } catch (err) {
      if (done) throw interrupted()
      cleanup()
      if (err?.name === 'NotAllowedError')
        throw Error('Allow microphone access in your browser settings or choose an audio file.')
      throw Error('Couldn’t start the microphone. Keep this tab open, or choose an audio file.')
    }
  }

  function checkRecording(duration, seconds) {
    // A recorder may add a short codec tail after its requested stop.
    if (duration > maxSeconds + .5) throw Error('Choose an audio file up to one hour long.')
    if (seconds != null && duration > seconds + .5)
      throw Error('This recording is longer than your session. Choose a longer session or a shorter file.')
  }
  async function inspectFile(blob, seconds, signal) {
    // Reject known overlong imports before expanding compressed media to PCM.
    // Some WebM recordings expose duration only after a complete decode.
    if (typeof File === 'undefined' || !(blob instanceof File) || !window.Audio) return
    const audio = new Audio(), url = URL.createObjectURL(blob)
    try {
      const duration = await new Promise(resolve => {
        const finish = () => {
          clearTimeout(timer)
          signal?.removeEventListener('abort', finish)
          resolve(audio.duration)
        }
        const timer = setTimeout(finish, 2500)
        signal?.addEventListener('abort', finish, {once:true})
        audio.preload = 'metadata'
        audio.onloadedmetadata = audio.onerror = finish
        audio.src = url
      })
      check(signal)
      if (Number.isFinite(duration)) checkRecording(duration, seconds)
    } finally {
      audio.onloadedmetadata = audio.onerror = null
      audio.removeAttribute('src')
      audio.load()
      URL.revokeObjectURL(url)
    }
  }
  function header(frames) {
    const bytes = new Uint8Array(44), view = new DataView(bytes.buffer)
    function tag(offset, name) { for (const c of name) bytes[offset++] = c.charCodeAt(0) }
    tag(0,'RIFF'); view.setUint32(4,36 + frames*2,true)
    tag(8,'WAVEfmt '); view.setUint32(16,16,true)
    view.setUint16(20,1,true); view.setUint16(22,1,true)
    view.setUint32(24,rate,true); view.setUint32(28,rate*2,true)
    view.setUint16(32,2,true); view.setUint16(34,16,true)
    tag(36,'data'); view.setUint32(40,frames*2,true)
    return bytes
  }

  // Reuse PCM briefly when Companion analyzes a voice before the final mix.
  // Neither the recording nor decoded floats are kept alive by this cache.
  const cache = new WeakMap()
  async function decode(blob, {seconds = null, signal} = {}) {
    check(signal)
    if (seconds != null) checkLength(seconds)
    if (!blob?.size) throw Error('Record a little more before stopping, or choose an audio file.')
    if (blob.size > maxBytes) throw Error('Choose an audio file under 180 MB.')
    const prior = cache.get(blob)?.deref()
    if (prior) {
      checkRecording(prior.length / rate, seconds)
      return prior
    }
    await inspectFile(blob, seconds, signal)
    check(signal)
    let source
    try {
      const Offline = window.OfflineAudioContext || window.webkitOfflineAudioContext
      const decoder = new Offline(1, 1, rate)
      const data = await blob.arrayBuffer()
      check(signal)
      source = await decoder.decodeAudioData(data)
    } catch {
      check(signal)
      throw Error('Couldn’t read this recording. Try a WAV, M4A or MP3 file.')
    }
    check(signal)
    checkRecording(source.length / rate, seconds)
    if (typeof WeakRef === 'function') cache.set(blob, new WeakRef(source))
    return source
  }
  async function render(blob, {seconds = null, place = 'rain', ambience = false, reply = null, signal} = {}) {
    if (ambience && !['rain','lake','snow'].includes(place)) throw Error('Choose a background sound.')
    if (reply && (typeof reply !== 'string' || !Object.hasOwn(phrases,reply))) throw Error('Choose a different reply.')
    const source = await decode(blob, {seconds, signal})
    check(signal)
    const recordedSeconds = source.length / rate
    let frames = Math.round(Math.min(maxSeconds, seconds ?? recordedSeconds) * rate)
    let end = Math.min(source.length, frames)
    const left = source.getChannelData(0), right = source.numberOfChannels > 1 ? source.getChannelData(1) : left
    // Measure active windows only so long pauses do not inflate gain.
    let peak = 0, energy = 0, count = 0, lastSound = 0, lastYield = performance.now()
    async function pause() {
      if (globalThis.scheduler?.yield) await globalThis.scheduler.yield()
      else await new Promise(resolve => setTimeout(resolve, 0))
      check(signal)
      lastYield = performance.now()
    }
    for (let i = 0; i < end; i += 1200) {
      let sum = 0
      const last = Math.min(i + 1200, end)
      for (let j = i; j < last; j++) {
        const v = (left[j] + right[j]) * .5
        peak = Math.max(peak, Math.abs(v))
        sum += v*v
      }
      if (sum > (last-i) * .000002) { energy += sum; count += last-i; lastSound = last }
      if (performance.now() - lastYield > 16) await pause()
    }
    if (!(peak >= .003 && count >= 3600))
      throw Error('That recording was very quiet. Try speaking closer to the microphone.')
    const gain = Math.min(.80 / peak, .106 / Math.sqrt(energy / count), 16)
    let replyLeft, replyRight, startReply, endReply
    if (reply) {
      let clip
      try { clip = await loadPart(reply) }
      catch { throw Error('Couldn’t load the reply. Try again with the reply off.') }
      check(signal)
      // Leave a tail on the last spoken syllable. Never shorten the actual
      // recording in voice-only mode or let a reply talk over the listener.
      end = Math.min(end, lastSound + Math.round(.12 * rate))
      startReply = end + Math.round(.8 * rate)
      endReply = startReply + clip.length
      frames = Math.max(frames, endReply + Math.round(.5 * rate))
      replyLeft = clip.getChannelData(0)
      replyRight = clip.numberOfChannels > 1 ? clip.getChannelData(1) : replyLeft
    }
    let bed, period
    if (ambience) {
      let background
      try { background = await loadPart(place) }
      catch { throw Error('Couldn’t load the background. Try again with the sound off.') }
      check(signal)
      period = Math.min(background.length, 30 * rate)
      const a = background.getChannelData(0), b = background.numberOfChannels > 1 ? background.getChannelData(1) : a
      bed = new Float32Array(period)
      for (let i = 0; i < period; i++) bed[i] = .05 * (a[i]+b[i])
    }

    // One 24 kHz mono track, streamed into immutable WAV blocks. No giant
    // stereo staging buffer, data URL, or copy in localStorage.
    const parts = [header(frames)], block = 4 * rate, pcm = new Int16Array(block)
    let cursor = 0
    for (let first = 0; first < frames; first += block) {
      const n = Math.min(block, frames - first)
      for (let j = 0; j < n; j++) {
        const t = first+j
        let v = t < end ? .5 * gain * (left[t]+right[t]) * Math.min(1, t/420, (end-t-1)/720) : 0
        if (reply && t >= startReply && t < endReply) {
          const k = t - startReply
          v = .43 * (replyLeft[k]+replyRight[k]) * Math.min(1, k/420, (endReply-t-1)/720)
        }
        if (bed) {
          const ramp = Math.min(1, t/(1.8*rate), (frames-t-1)/(4*rate))
          v += bed[cursor] * ramp*ramp*(3-2*ramp)
          if (++cursor === period) cursor = 0
        }
        pcm[j] = Math.round(32767 * Math.max(-1, Math.min(1, v)))
      }
      parts.push(new Blob([pcm.subarray(0,n)]))
      if (performance.now() - lastYield > 16) await pause()
    }
    check(signal)
    const output = new Blob(parts, {type:'audio/wav'})
    return {blob:output, url:URL.createObjectURL(output), duration:frames/rate, recordedSeconds,
      replyAt:reply ? startReply/rate : null, replyEnd:reply ? endReply/rate : null}
  }
  return {capture, decode, render}
})()

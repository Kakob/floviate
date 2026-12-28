// The speech stays editable, using the same browser speech API as Floviate.
// The clock is a score-time clock. A speaker can finish before the next cue.
function recordedTake(c) {
  const i = presets[120].findIndex((orig) => orig.text === c.text && orig.kind === c.kind)
  const m = recordings[i]
  if (!m || m.duration > 1.12 * c.duration) return null
  const speed = Math.max(1, (m.duration + 0.04) / c.duration)
  return { ...m, id: i, speed }
}
function cuePlan(c) {
  if (!c.text.trim() || ['still', 'sound'].includes(c.kind)) return []
  let lines = []
  for (const para of c.text.trim().split(/\n+/)) {
    const part = c.kind === 'dialogue' ? para.match(/^\s*([^:]{1,22}):\s+(.*)$/) : null
    const speaker = part ? part[1].trim() : ''
    const content = (part ? part[2] : para).trim()
    let sentences = c.kind === 'dialogue' ? [content] : content.match(/[^.!?…]+[.!?…]*/g) || [content]
    for (let st of sentences) {
      const words = st.trim().split(/\s+/).filter(Boolean)
      while (words.length) {
        let text = words.shift()
        while (words.length && text.length + words[0].length < 74) text += ' ' + words.shift()
        let weight = Math.max(1.85, text.split(/\s+/).length * (c.kind === 'dialogue' ? 0.49 : 0.57) + 0.73)
        lines.push({ text, speaker, weight })
      }
    }
  }
  let take = recordedTake(c)
  let sum = lines.reduce((n, l) => n + l.weight, 0),
    t = 0
  for (let l of lines) {
    l.start = t
    l.estimate = sum
    t += (l.weight / sum) * c.duration
    l.end = t
  }
  if (take && lines.length === take.offsets.length) {
    lines.forEach((line, i) => {
      line.estimate = take.duration
      line.start = take.offsets[i] / take.speed
      line.end = i + 1 < lines.length ? take.offsets[i + 1] / take.speed : c.duration
      line.take = take
    })
  }
  return lines
}

function soundEngine(message) {
  let ac,
    master,
    noiseGain,
    rainGain,
    rainSource,
    ready = false,
    loading = false,
    failed = false
  let synth = window.speechSynthesis,
    voices = [],
    current = null,
    warning = false,
    spoken = '',
    busy = false,
    stamp = 0
  let track = null,
    takeKey = '',
    voiceBus
  const takes = new Map()
  const audioCache = new Map()
  for (const id of Object.keys(recordings)) {
    const path = 'voice/' + id + '.mp3'
    takes.set(
      +id,
      fetch(path)
        .then((r) => {
          if (!r.ok) return null
          return r.arrayBuffer()
        })
        .catch(() => null),
    )
  }
  let settings = { vol: 72, rain: 44, brown: 21, speech: true, quiet: false, guide: true }
  try {
    Object.assign(settings, JSON.parse(localStorage.getItem('floviate-audio-v2')))
  } catch {}
  function updateVoices() {
    voices = synth?.getVoices().filter((v) => /^en[-_]|^en$/i.test(v.lang)) || []
    voices.sort((a, b) => Number(!a.localService) - Number(!b.localService))
  }
  if (synth) {
    updateVoices()
    synth.addEventListener?.('voiceschanged', updateVoices)
  }
  // Match the main player’s iPhone audio mode, including after a back navigation.
  let previousMode
  function start() {
    try {
      const session = navigator.audioSession
      if (session && previousMode === undefined) {
        const mode = session.type
        session.type = 'playback'
        previousMode = mode
      }
    } catch {
      /* Optional Audio Session API */
    }
    try {
      if (!ac) {
        ac = new (window.AudioContext || window.webkitAudioContext)()
        voiceBus = ac.createGain()
        voiceBus.gain.value = settings.vol / 100
        voiceBus.connect(ac.destination)
        master = ac.createGain()
        master.gain.value = 0
        master.connect(ac.destination)
        noiseGain = ac.createGain()
        noiseGain.gain.value = 0
        noiseGain.connect(master)
        rainGain = ac.createGain()
        rainGain.gain.value = 0
        rainGain.connect(master)
        let buf = ac.createBuffer(1, ac.sampleRate * 12, ac.sampleRate),
          d = buf.getChannelData(0),
          last = 0
        for (let i = 0; i < d.length; i++) {
          last = 0.982 * last + 0.038 * (Math.random() * 2 - 1)
          d[i] = last * Math.min(1, i / 450, (d.length - i) / 450)
        }
        const node = ac.createBufferSource()
        node.buffer = buf
        node.loop = true
        node.connect(noiseGain)
        node.start()
        ready = true
        for (let [id, promise] of takes) {
          audioCache.set(
            id,
            promise.then((bytes) => (bytes ? ac.decodeAudioData(bytes) : null)).catch(() => null),
          )
        }
      }
      ac.resume().catch(() => {})
      if (!loading && !rainSource && !failed) {
        loading = true
        fetch('rain.mp3')
          .then((r) => r.arrayBuffer())
          .then((b) => ac.decodeAudioData(b))
          .then((b) => {
            rainSource = ac.createBufferSource()
            rainSource.buffer = b
            rainSource.loop = true
            rainSource.connect(rainGain)
            rainSource.start()
          })
          .catch(() => {
            failed = true
            message('Rain unavailable. Brown noise is still available.')
          })
      }
    } catch {
      if (!failed) {
        failed = true
        message('Ambient sound is unavailable in this browser.')
      }
    }
  }
  window.addEventListener('pagehide', () => {
    try {
      const session = navigator.audioSession
      if (previousMode !== undefined && session?.type === 'playback') session.type = previousMode
    } catch {
      /* The browser may have released the session. */
    }
    previousMode = undefined
  })
  let lastLevels = ''
  function levels(play, c, local) {
    if (!ready) return
    const live = play && !settings.quiet && c.kind !== 'still',
      sky = c.kind === 'sound'
    const swell = sky ? 1 + (c.intensity / 100) * 2.65 * Math.sin((Math.PI * local) / c.duration) : 1
    const v = live ? settings.vol / 100 : 0
    let sig = [v, settings.brown, settings.rain, swell.toFixed(2)].join('-')
    if (lastLevels === sig) return
    lastLevels = sig
    voiceBus.gain.setTargetAtTime(v, ac.currentTime, 0.012)
    master.gain.setTargetAtTime(v, ac.currentTime, play ? 0.14 : 0.04)
    noiseGain.gain.setTargetAtTime(settings.brown * 0.0033 * swell, ac.currentTime, 0.15)
    rainGain.gain.setTargetAtTime(settings.rain * 0.004 * swell, ac.currentTime, 0.15)
  }
  function hush(reset = true) {
    if (reset) spoken = ''
    takeKey = ''
    if (track) {
      let old = track
      track = null
      old.gain.gain.setTargetAtTime(0, ac.currentTime, 0.007)
      try {
        old.source.stop(ac.currentTime + 0.04)
      } catch {}
    }
    if (current) {
      current.onend = current.onerror = null
      synth?.cancel()
      current = null
    }
    busy = false
  }
  function warn() {
    if (!warning) {
      message('No device voice available. Captions will continue.')
      warning = true
    }
  }
  function say(row, key, rate, offset) {
    if (!settings.speech || settings.quiet || !settings.vol || !row) return
    const take = row.take
    if (take && audioCache.has(take.id)) {
      const k = key.split('-')[0] + '-audio-' + take.id
      if (k === takeKey?.k) return
      hush()
      const token = { k }
      takeKey = token
      const requested = performance.now()
      const initial = offset * take.speed
      audioCache.get(take.id).then((buffer) => {
        if (takeKey !== token) return
        if (!buffer) {
          audioCache.delete(take.id)
          takeKey = ''
          say(row, key, rate, offset)
          return
        }
        const at = initial + (performance.now() - requested) * 0.001 * take.speed
        if (at >= buffer.duration) return
        const source = ac.createBufferSource(),
          gain = ac.createGain()
        source.buffer = buffer
        source.playbackRate.value = take.speed
        source.connect(gain)
        gain.connect(voiceBus)
        gain.gain.setValueAtTime(0, ac.currentTime)
        gain.gain.linearRampToValueAtTime(1, ac.currentTime + 0.016)
        track = { source, gain }
        source.start(0, initial < 0.05 ? 0 : at)
        source.onended = () => {
          gain.disconnect()
          if (track?.source === source) track = null
        }
      })
      return
    }
    if (!settings.speech || settings.quiet || !settings.vol || key === spoken) return
    if (!synth || !window.SpeechSynthesisUtterance) {
      warn()
      return
    }
    if (!row) return
    hush()
    spoken = key
    let u = new SpeechSynthesisUtterance(row.text)
    const role = row.speaker.toLowerCase()
    let speaker = role === 'sam' ? 2 : role ? 1 : 0
    let specific = voices.find((v) =>
      [/samantha|aria|karen|serena/i, /daniel|david|arthur|guy/i, /ava|zira|moira|allison/i][speaker].test(
        v.name,
      ),
    )
    let voice = specific || voices[speaker % voices.length]
    u.lang = voice?.lang || 'en-US'
    if (voice) u.voice = voice
    u.rate = (speaker ? 0.86 : 0.81) * Math.max(1, Math.min(1.35, rate))
    u.pitch = [0.98, 0.84, 1.07][speaker]
    u.volume = settings.vol / 100
    u.onend = () => {
      if (current === u) {
        busy = false
        current = null
      }
    }
    u.onerror = (e) => {
      if (current === u) {
        current = null
        busy = false
        if (!['canceled', 'interrupted'].includes(e.error)) warn()
      }
    }
    try {
      current = u
      busy = true
      stamp = performance.now()
      synth.resume()
      synth.speak(u)
    } catch {
      busy = false
      warn()
    }
  }
  return {
    settings,
    start,
    levels,
    hush,
    say,
    wait: () => busy && performance.now() - stamp < 13000,
    save() {
      try {
        localStorage.setItem('floviate-audio-v2', JSON.stringify(settings))
      } catch {}
    },
    get supported() {
      return !!synth
    },
  }
}

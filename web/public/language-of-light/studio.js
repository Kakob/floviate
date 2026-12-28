'use strict'
const $ = (id) => document.getElementById(id),
  qa = (sel, root = document) => Array.from(root.querySelectorAll(sel))
const iconPaths = {
  compose: 'M3 5h18M3 12h18M3 19h18M7 3v4m9 3v4m-6 3v4',
  headphones:
    'M3 15v-3a9 9 0 0118 0v3M3 15a2 2 0 012-2h2v8H5a2 2 0 01-2-2zM21 15a2 2 0 00-2-2h-2v8h2a2 2 0 002-2z',
  download: 'M12 3v12m-5-5 5 5 5-5M4 15v4a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-4',
  help: 'M22 12a10 10 0 11-20 0 10 10 0 0120 0M9 9a3 3 0 116 0c0 2-3 2-3 4m0 3v.5',
  info: 'M22 12a10 10 0 11-20 0 10 10 0 0120 0M12 11v5m0-9v.5',
  chevron: 'm6 9 6 6 6-6',
  expand: 'M9 4H4v5m11-5h5v5m-5 11h5v-5m-11 5H4v-5',
  collapse: 'M4 9h5V4m11 5h-5V4M4 15h5v5m11-5h-5v5',
  loop: 'm16 2 4 4-4 4M20 6H8a4 4 0 0 0-4 4v1m4 11-4-4 4-4m-4 4h12a4 4 0 0 0 4-4v-1',
  previous: 'M6 5v14 M19 5.6 9.6 12l9.4 6.4z',
  next: 'M18 5v14 M5 5.6l9.4 6.4L5 18.4z',
  play: 'M6.5 4.4Q6.5 3 8 3.8L20.2 11.3Q21.3 12 20.2 12.7L8 20.2Q6.5 21 6.5 19.6Z',
  pause: 'M6 4h4v16H6zM14 4h4v16h-4z',
  speaker: 'M3 9h4l5-4v14l-5-4H3zM15.5 8.5a5 5 0 010 7M18.5 5a10 10 0 010 14',
  muted: 'M3 9h4l5-4v14l-5-4H3zM16 9l6 6m0-6-6 6',
  mix: 'M5 3v4m0 4v10M12 3v10m0 4v4M19 3v6m0 4v8M7 9a2 2 0 11-4 0 2 2 0 014 0M14 15a2 2 0 11-4 0 2 2 0 014 0M21 11a2 2 0 11-4 0 2 2 0 014 0',
  undo: 'M4 10h10a6 6 0 1 1 0 12h-4M4 10l5-5m-5 5 5 5',
  redo: 'M20 10H10a6 6 0 1 0 0 12h4m6-12-5-5m5 5-5 5',
  zoomout: 'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0M16 16l5 5M7 10.5h7',
  zoomin: 'M18 10.5a7.5 7.5 0 11-15 0 7.5 7.5 0 0115 0M16 16l5 5M7 10.5h7M10.5 7v7',
  fit: 'M3 5v14M21 5v14M6 12h12M9 9l-3 3 3 3M15 9l3 3-3 3',
  left: 'm15 5-7 7 7 7',
  right: 'm9 5 7 7-7 7',
  x: 'M6 6l12 12M6 18 18 6',
  copy: 'M8 10a2 2 0 012-2h9a2 2 0 012 2v9a2 2 0 01-2 2h-9a2 2 0 01-2-2zM4 15H3V5a2 2 0 012-2h10v1',
  trash: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7',
  sun: 'M16 12a4 4 0 11-8 0 4 4 0 018 0M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5',
  plus: 'M5 12h14M12 5v14',
  minus: 'M5 12h14',
  breath: 'M2 8h10a3 3 0 1 0-3-3M3 12h16a2.5 2.5 0 1 0-2.5-2.5M5 16h8a2.5 2.5 0 1 1-2.5 2.5',
  vision: 'M2 12q10-15 20 0-10 15-20 0M15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  dialogue: 'M3 5a2 2 0 012-2h10a2 2 0 012 2v7a2 2 0 01-2 2H8l-5 4zM10 17v1h7l4 3V9h-1',
  affirm: 'M11 3q.8 8 8 9-7 .8-8 9-1-8-8-9 7-.8 8-9M19 2v5m-2.5-2.5h5',
  sound: 'M3 10v4m4-8v12m5-16v20m5-15v10m4-8v6',
  still: 'M20 12a8 8 0 11-16 0 8 8 0 0116 0',
  upload: 'M12 16V3m-5 5 5-5 5 5M4 16v3q0 2 2 2h12q2 0 2-2v-3',
  check: 'M4 12l5 5L20 6',
}
const icon = (name) =>
  '<svg viewBox="0 0 24 24" aria-hidden="true" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" fill="' +
  (['play', 'pause', 'previous', 'next'].includes(name) ? 'currentColor' : 'none') +
  '"><path d="' +
  iconPaths[name] +
  '"/></svg>'
qa('[data-icon]').forEach((i) => (i.innerHTML = icon(i.dataset.icon)))
const types = {
  breath: {
    name: 'Breath',
    short: 'Breath',
    color: '#69b6ff',
    deep: '#2457c5',
    desc: 'Return to the breath. The orb expands and settles.',
    text: 'Let your breathing stay comfortable.',
    duration: 12,
  },
  vision: {
    name: 'Visualization',
    short: 'Visualize',
    color: '#51dfb6',
    deep: '#0e877a',
    desc: 'Picture a memory or a moment you want to experience.',
    text: 'Imagine receiving something you’ve wanted.',
    duration: 16,
  },
  affirm: {
    name: 'Affirmation',
    short: 'Affirm',
    color: '#ffce67',
    deep: '#c7771e',
    desc: 'Say the words that hold the feeling.',
    text: 'I got it.',
    duration: 8,
  },
  dialogue: {
    name: 'Dialogue',
    short: 'Dialogue',
    color: '#bf91ff',
    deep: '#703dc0',
    desc: 'Give each speaker a new line, starting with their name.',
    text: 'Alex: They said yes!\nSam: Wait, really?\nAlex: You got the offer!\nSam: Oh my God. I got it!',
    duration: 16,
  },
  sound: {
    name: 'Sound',
    short: 'Sound',
    color: '#ff8393',
    deep: '#c33453',
    desc: 'Bring up the ambient sound, then ease it back down.',
    text: '',
    duration: 10,
  },
  still: {
    name: 'Stillness',
    short: 'Stillness',
    color: '#dfe5f6',
    deep: '#8994ac',
    desc: 'Fade the sound to silence and dim the light.',
    text: '',
    duration: 10,
  },
}
for (let t of Object.values(types))
  t.rgb = t.color
    .slice(1)
    .match(/../g)
    .map((a) => parseInt(a, 16))
const range = (x, min, max) => Math.min(max, Math.max(min, x))
const fmt = (n) =>
  String(Math.floor(n / 60)).padStart(2, 0) + ':' + String(Math.floor(n % 60)).padStart(2, '0')
const clone = (data) => JSON.parse(JSON.stringify(data))
let scrubbing = false
const keyName = 'floviate-lights-3'
let score = clone(presets[120]),
  pos = 0,
  index = 0,
  total = 0,
  starts = [],
  plans = [],
  playing = false,
  loop = false,
  expanded = false,
  listening = false,
  zoom = 1,
  fitView = false
let lastT = 0,
  activeLine = -1,
  prev = [],
  next = [],
  lastMerge = '',
  lastEdit = 0,
  drag = null,
  noteTimer,
  animKey = '',
  lineDelay = 0
const prefers = matchMedia('(prefers-reduced-motion: reduce)')
let reduced = prefers.matches
const field = lightField($('sky')),
  engine = soundEngine(notice),
  audio = engine.settings
function notice(message) {
  clearTimeout(noteTimer)
  $('status').textContent = message
  $('status').classList.add('show')
  noteTimer = setTimeout(() => $('status').classList.remove('show'), 3200)
}
function valid(cues) {
  return (
    Array.isArray(cues) &&
    cues.length > 0 &&
    cues.length <= 250 &&
    cues.every(
      (c) =>
        c &&
        Object.hasOwn(types, c.kind) &&
        Number.isInteger(c.duration) &&
        c.duration > 0 &&
        c.duration <= 3600 &&
        Number.isFinite(c.intensity) &&
        c.intensity >= 5 &&
        c.intensity <= 100 &&
        typeof c.text === 'string' &&
        c.text.length <= 1400,
    )
  )
}
try {
  const loaded = JSON.parse(localStorage.getItem(keyName))
  if (valid(loaded?.cues)) score = loaded.cues
  if (loaded?.reduced != null) reduced = loaded.reduced
} catch {}
let persisted = true
function save() {
  try {
    localStorage.setItem(keyName, JSON.stringify({ cues: score, reduced }))
    persisted = true
  } catch {
    if (persisted) notice('Use Export to keep edits on this device.')
    persisted = false
  }
}
function setBar(el) {
  el.style.setProperty('--p', (100 * (el.value - el.min)) / (+el.max - el.min || 1) + '%')
}
function compile() {
  total = 0
  starts = []
  plans = []
  score.forEach((c) => {
    starts.push(total)
    plans.push(cuePlan(c))
    total += c.duration
  })
  $('total').textContent = fmt(total)
  $('meta').innerHTML = fmt(total) + '<span>·</span>' + score.length + (score.length === 1 ? ' cue' : ' cues')
  $('playtime').max = total
  $('ruler').setAttribute('aria-valuemax', total)
}
function locate(t) {
  let i = starts.length - 1
  while (i > 0 && starts[i] > t) i--
  return i
}
function cueRow(i, time) {
  const lines = plans[i]
  return lines.findIndex((l) => time < l.end)
}
function paint(t) {
  const c = score[index],
    typ = types[c.kind],
    offset = pos - starts[index]
  const lines = plans[index],
    line = lines[activeLine] || lines.at(-1)
  const key = [index, c.kind, activeLine, line?.text, line?.speaker, pos === total].join('/')
  if (key !== animKey) {
    $('subtitle').textContent =
      pos === total
        ? 'Take your time.'
        : line?.text || { still: '', sound: '', breath: '', vision: '', affirm: '', dialogue: '' }[c.kind]
    $('symbol').innerHTML = icon(c.kind)
    $('symbol').append(document.createTextNode(pos === total ? 'Complete' : line?.speaker || typ.name))
    $('stage').style.setProperty('--tint', typ.color)
    $('stage').classList.toggle('long', !!line && line.text.length > 42)
    if (!reduced && animKey && playing)
      $('subtitle').animate([{ opacity: 0.1 }, { opacity: 1 }], { duration: 360 })
    animKey = key
  }
  const prompt =
    playing && audio.guide && c.kind === 'breath' && !c.text.startsWith('Notice the room around you')
      ? offset % 8 < 4
        ? 'Inhale'
        : 'Exhale'
      : ''
  if ($('prompt').textContent !== prompt) $('prompt').textContent = prompt
  if ($('elapsed').textContent !== fmt(pos)) $('elapsed').textContent = fmt(pos)
  let frac = pos / total
  $('needle').style.left = frac * 100 + '%'
  $('ruler').setAttribute('aria-valuenow', Math.floor(pos))
  $('ruler').setAttribute('aria-valuetext', fmt(pos))
  $('playtime').value = pos
  setBar($('playtime'))
  engine.levels(playing, c, offset)
  if (playing && !scrubbing && line)
    engine.say(line, index + '-' + activeLine, line.estimate / c.duration, offset)
}
function draw(t) {
  const c = score[index]
  field.draw(
    t,
    { kind: c.kind, color: types[c.kind].rgb, intensity: c.intensity },
    pos - starts[index],
    playing,
    reduced,
  )
}
function run(t) {
  if (playing && !scrubbing) {
    let delta = range((t - lastT) / 1000, 0, 1.25),
      newTime = pos + delta
    const row = plans[index][activeLine],
      bound = starts[index] + (row?.end || score[index].duration)
    if (newTime >= bound && engine.wait() && lineDelay < 5) {
      lineDelay += delta
      newTime = Math.max(pos, bound - 0.001)
    } else if (newTime >= bound) lineDelay = 0
    if (newTime >= total) {
      if (loop) seek(0)
      else {
        pos = total
        pause()
      }
    } else {
      pos = newTime
      if (index !== locate(pos)) {
        index = locate(pos)
        selectUI()
        reveal()
      }
      activeLine = cueRow(index, pos - starts[index])
      paint(t)
    }
  }
  lastT = t
  draw(t)
  requestAnimationFrame(run)
}
function seek(t, revealCue = true) {
  engine.hush()
  lineDelay = 0
  pos = range(t, 0, total)
  index = locate(pos)
  activeLine = cueRow(index, pos - starts[index])
  lastT = performance.now()
  selectUI()
  paint(lastT)
  if (revealCue) reveal()
}
function updateTransport() {
  $('play').innerHTML = icon(playing ? 'pause' : 'play')
  $('play').ariaLabel = playing ? 'Pause' : 'Play'
  $('play').title = (playing ? 'Pause' : 'Play') + ' (Space)'
  $('loop').setAttribute('aria-pressed', loop)
  const mute = audio.quiet || audio.vol === 0
  $('mute').innerHTML = icon(mute ? 'muted' : 'speaker')
  $('mute').ariaLabel = $('mute').title = mute ? 'Unmute' : 'Mute'
  $('volume').value = mute ? 0 : audio.vol
  setBar($('volume'))
}
function pause() {
  playing = false
  engine.hush()
  updateTransport()
  paint(performance.now())
}
function toggle() {
  if (playing) {
    pause()
    return
  }
  if (pos >= total) seek(0)
  engine.start()
  lastT = performance.now()
  playing = true
  updateTransport()
  paint(lastT)
  reveal()
}
$('play').onclick = toggle
$('previous').onclick = () => seek(starts[Math.max(0, index - 1)])
$('next').onclick = () => seek(starts[index + 1] ?? (loop ? 0 : total))
$('loop').onclick = () => {
  loop = !loop
  updateTransport()
  notice(loop ? 'Score repeat on' : 'Score repeat off')
}
$('playtime').oninput = () => seek(+$('playtime').value, false)
function soundUpdate() {
  if (audio.quiet || !audio.vol || !audio.speech) engine.hush(false)
  updateTransport()
  engine.save()
  paint(performance.now())
}
$('mute').onclick = () => {
  audio.quiet = !audio.quiet && !!audio.vol
  if (!audio.vol) audio.vol = 72
  soundUpdate()
}
$('volume').oninput = (e) => {
  audio.quiet = false
  audio.vol = +e.target.value
  soundUpdate()
}
function switchView() {
  document.body.classList.toggle('listening', listening)
  document.body.classList.toggle('expanded', expanded)
  $('listen').setAttribute('aria-pressed', listening)
  $('compose').setAttribute('aria-pressed', !listening)
  $('expand').innerHTML = icon(expanded ? 'collapse' : 'expand')
  $('expand').ariaLabel = $('expand').title = expanded ? 'Exit expanded preview' : 'Expand light preview'
  window.scrollTo(0, 0)
  if (!listening && !expanded) {
    renderTrack()
    reveal()
  }
}
$('listen').onclick = () => {
  listening = true
  switchView()
}
$('compose').onclick = () => {
  listening = false
  switchView()
}
$('expand').onclick = () => {
  expanded = !expanded
  switchView()
}

// The score is the editable program. Every view uses the same cue boundaries.
function wave(canvas, c, i) {
  const color = types[c.kind].color,
    w = canvas.clientWidth,
    h = canvas.clientHeight,
    d = Math.min(2, window.devicePixelRatio || 1)
  if (!w || !h) return
  canvas.width = w * d
  canvas.height = h * d
  const p = canvas.getContext('2d')
  p.scale(d, d)
  const { abs, sin, cos, PI, pow, exp } = Math
  const fn = (x, q) => {
    let a = 0,
      f = x * PI * 2
    if (c.kind === 'breath') a = sin(f * 1.48 - q * 1.3) * 0.75 + sin(f * 2.32 + q * 2) * 0.24
    if (c.kind === 'vision') a = sin(f * 1.56 + q * 1.7 - 1) * 0.7 + cos(f * 2.15 + q * 0.2) * 0.38
    if (c.kind === 'affirm') a = sin(f * 1.25 - q * 1.2) * 0.77 + sin(f * 2.4 + q) * 0.25
    if (c.kind === 'dialogue')
      a = sin(f * 3 + q * 1.35) * (0.42 + 0.36 * sin(f * 1.4 - 1.1)) + cos(f * 1.3) * 0.24
    if (c.kind === 'sound') a = sin(f * 4.5 + q * 1.7) * (0.5 + 0.45 * sin(f * 0.53))
    if (c.kind === 'still') a = 0.05 * sin(f + 0.6 * q)
    return h * (0.5 - a * 0.39 * (0.4 + c.intensity * 0.008))
  }
  if (c.kind === 'sound' || c.kind === 'dialogue') {
    p.strokeStyle = color
    p.lineWidth = 1.45
    p.lineCap = 'round'
    for (let j = 0; j < w; j += 3.4) {
      let x = j / w,
        m = c.kind === 'sound' ? sin(x * PI) : 0.23 + 0.77 * abs(sin(x * PI * 2.36))
      let k = h * (0.04 + m * (0.15 + abs(sin(j * 19.33 + 4)) * 0.27)) * (0.28 + c.intensity * 0.009)
      p.globalAlpha = 0.7 + 0.2 * cos(j * 1.2)
      p.beginPath()
      p.moveTo(j, h * 0.49 - k)
      p.lineTo(j, h * 0.49 + k)
      p.stroke()
    }
    return
  }
  p.strokeStyle = color
  p.globalCompositeOperation = 'lighter'
  for (let a = 0; a < 18; a++) {
    p.lineWidth = a === 0 ? 1.4 : 0.85
    p.globalAlpha = a === 0 ? 0.71 : 0.145
    p.beginPath()
    for (let j = 0; j <= w + 1; j += 1.5) p.lineTo(j, fn(j / w, a / 17))
    p.stroke()
    if (c.kind === 'still') break
  }
}
const scroller = $('scroller'),
  track = $('track')
let trackW = 0
function renderTrack() {
  if (listening || expanded) return
  let view = scroller.clientWidth - 10
  let ideal = fitView
    ? view
    : Math.max(view, Math.min(Math.max(total * 6.6, score.length * 94), score.length * 166))
  trackW = range(ideal * zoom, view, Math.max(view * 5, score.length * 350))
  track.style.width = trackW + 'px'
  const unit =
    [
      1, 2, 5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 240, 300, 600, 900, 1800, 3600, 7200, 14400, 28800,
      86400,
    ].find((n) => (n * trackW) / total >= 79) || total
  let ticks = ''
  const div = unit === 1 ? 2 : 5
  for (let i = 0; i < (total / unit) * div; i++) {
    const t = (i * unit) / div,
      x = (t / total) * 100,
      major = i % div === 0
    ticks += '<span class="notch ' + (major ? 'strong' : '') + '" style="left:' + x + '%"></span>'
    if (major && trackW * (1 - x / 100) > 54)
      ticks +=
        '<span class="tick" style="left:' +
        x +
        '%;' +
        (!i ? 'transform:none' : '') +
        '">' +
        fmt(t) +
        '</span>'
  }
  $('ruler').innerHTML = ticks + '<span class="tick" style="right:0;transform:none">' + fmt(total) + '</span>'
  $('clips').innerHTML = score
    .map((c, i) => {
      let t = types[c.kind],
        w = (trackW * c.duration) / total - (i === score.length - 1 ? 0 : 3)
      return (
        '<button class="clip ' +
        (w < 97 ? 'short ' : '') +
        (w < 68 ? 'tiny' : '') +
        '" style="--color:' +
        t.color +
        ';flex:0 0 ' +
        Math.max(1, w) +
        'px" aria-label="' +
        t.name +
        ' at ' +
        fmt(starts[i]) +
        ', ' +
        c.duration +
        ' seconds" data-clip="' +
        i +
        '" title="' +
        t.name +
        ' · ' +
        c.duration +
        's" aria-pressed="' +
        (index === i) +
        '"><i>' +
        icon(c.kind) +
        '</i><span class="label">' +
        t.short +
        '</span><canvas class="wave" aria-hidden="true"></canvas>' +
        (w > 40 ? '<span class="grip" title="Drag to resize"></span>' : '') +
        '</button>'
      )
    })
    .join('')
  qa('.wave').forEach((el, i) => wave(el, score[i], i))
  $('more').disabled = trackW >= Math.max(view * 5, score.length * 350) - 1
  $('less').disabled = trackW <= view + 1
  $('overview').classList.toggle('visible', trackW > view + 2)
  $('minis').innerHTML = score
    .map((c) => '<div style="background:' + types[c.kind].color + ';flex:' + c.duration + '"></div>')
    .join('')
  updateFrame()
  $('needle').style.left = (pos / total) * 100 + '%'
}
function updateFrame() {
  $('frame').style.width = ((scroller.clientWidth - 10) / trackW) * 100 + '%'
  $('frame').style.left = (scroller.scrollLeft / trackW) * 100 + '%'
}
scroller.addEventListener('scroll', updateFrame, { passive: true })
let w0
new ResizeObserver(() => {
  if (scroller.clientWidth === w0 || !scroller.clientWidth) return
  w0 = scroller.clientWidth
  renderTrack()
  reveal()
}).observe(scroller)
function reveal() {
  if (expanded || listening) return
  const x = (starts[index] / total) * trackW,
    x2 = x + Math.min((score[index].duration / total) * trackW, scroller.clientWidth * 0.75)
  if (x < scroller.scrollLeft + 1 || x2 > scroller.scrollLeft + scroller.clientWidth - 12)
    scroller.scrollLeft = Math.max(0, x - scroller.clientWidth * 0.11)
}
function changeZoom(mult) {
  const view = scroller.clientWidth - 10
  let ideal = Math.max(view, Math.min(Math.max(total * 6.6, score.length * 94), score.length * 166))
  zoom = mult ? Math.max(view, trackW * mult) / ideal : 1
  fitView = !mult
  renderTrack()
  reveal()
}
$('fit').onclick = () => changeZoom(0)
$('less').onclick = () => changeZoom(0.75)
$('more').onclick = () => changeZoom(1.36)
function fraction(el, e) {
  let r = el.getBoundingClientRect()
  return range((e.clientX - r.left) / r.width, 0, 1)
}
for (const target of [$('ruler'), $('playtime')]) {
  target.addEventListener('pointerdown', () => {
    scrubbing = true
    engine.hush()
  })
}
function releaseSeek() {
  if (!scrubbing) return
  scrubbing = false
  lastT = performance.now()
  paint()
}
window.addEventListener('pointerup', releaseSeek)
window.addEventListener('pointercancel', releaseSeek)
function scrub(el, cb) {
  el.onpointerdown = (e) => {
    el.setPointerCapture(e.pointerId)
    el.onpointermove = (ev) => cb(fraction(el, ev))
    cb(fraction(el, e))
    el.onpointerup = el.onpointercancel = () => {
      el.onpointermove = null
    }
  }
}
scrub($('ruler'), (f) => seek(f * total, false))
scrub($('overview'), (f) => (scroller.scrollLeft = f * trackW - scroller.clientWidth / 2))
function selectUI() {
  const c = score[index],
    t = types[c.kind]
  qa('.clip').forEach((el, i) => el.setAttribute('aria-pressed', index === i))
  $('editor').style.setProperty('--color', t.color)
  $('type').innerHTML = icon(c.kind) + t.name + icon('chevron')
  $('counter').textContent = 'Cue ' + (index + 1) + ' of ' + score.length
  $('counter').dataset.index = index + 1 + '/' + score.length
  $('duration').value = c.duration + 's'
  $('intensity').value = c.intensity
  strength()
  const isSpecial = ['still', 'sound'].includes(c.kind)
  $('scriptLabel').textContent = isSpecial
    ? 'Playback'
    : c.kind === 'dialogue'
      ? 'Dialogue · One speaker per line'
      : 'Narration'
  $('script').hidden = isSpecial
  $('description').hidden = !isSpecial
  $('script').rows = c.kind === 'dialogue' ? 4 : 2
  $('script').value = c.text
  $('description').textContent = t.desc
  $('earlier').disabled = index === 0
  $('later').disabled = index === score.length - 1
  $('delete').disabled = score.length === 1
  $('subtract').disabled = c.duration <= 1
  $('add').disabled = c.duration >= 3600
  timingCheck()
  updateHistory()
}
function timingCheck() {
  const voice = plans[index][0]?.take ? 'Recorded' : 'Device voice'
  const label = $('scriptLabel')
  let text = score[index].kind === 'dialogue' ? 'Dialogue · One line per turn' : 'Narration'
  if (!['still', 'sound'].includes(score[index].kind))
    label.innerHTML = text + '<span id="voiceMode">' + icon('sound') + voice + '</span>'
  const needed = plans[index][0]?.take ? 0 : Math.ceil(plans[index][0]?.estimate || 0)
  $('timingNote').hidden = needed <= score[index].duration
  if (needed > score[index].duration) {
    $('timingNote').innerHTML = 'Allow about ' + needed + 's for this text. <button>Fit to voice</button>'
    $('timingNote').firstElementChild.onclick = () => duration(needed)
  }
}
function strength() {
  setBar($('intensity'))
  $('intensityVal').textContent = score[index].intensity + '%'
}
function updateHistory() {
  $('undo').disabled = !prev.length
  $('redo').disabled = !next.length
}
function snapshot() {
  return { score: clone(score), index }
}
function checkpoint(merge = '') {
  const now = Date.now()
  if (!merge || merge !== lastMerge || now - lastEdit > 1400) {
    prev.push(snapshot())
    if (prev.length > 80) prev.shift()
  }
  lastMerge = merge
  lastEdit = now
  next = []
  updateHistory()
}
function refresh(i = index, show = true) {
  compile()
  renderTrack()
  seek(starts[range(i, 0, score.length - 1)], show)
  save()
}
function history(from, to) {
  if (!from.length) return
  pause()
  to.push(snapshot())
  const was = from.pop()
  score = was.score
  lastMerge = ''
  refresh(was.index)
}
$('undo').onclick = () => history(prev, next)
$('redo').onclick = () => history(next, prev)
function edit(fn, merge) {
  pause()
  checkpoint(merge)
  let to = fn()
  refresh(to ?? index)
}
function duration(val) {
  let n = range(Math.round(+val) || 1, 1, 3600)
  if (n === score[index].duration) {
    $('duration').value = n + 's'
    return
  }
  edit(() => {
    score[index].duration = n
  }, 'duration' + index)
}
$('duration').onfocus = (e) => {
  if (playing) pause()
  e.target.value = score[index].duration
  e.target.select()
}
$('duration').onblur = (e) => duration(parseInt(e.target.value) || score[index].duration)
$('duration').onkeydown = (e) => {
  if (e.key === 'Enter') e.target.blur()
  if (e.key === 'Escape') {
    $('duration').value = score[index].duration
    e.target.blur()
  }
}
$('add').onclick = () => duration(score[index].duration + 1)
$('subtract').onclick = () => duration(score[index].duration - 1)
$('intensity').oninput = (e) => {
  checkpoint('strength' + index)
  score[index].intensity = +e.target.value
  strength()
  save()
  wave(qa('.wave')[index], score[index], index)
  field.refresh()
}
$('script').onfocus = () => {
  if (playing) pause()
}
$('script').oninput = (e) => {
  if (playing) pause()
  checkpoint('text' + index)
  score[index].text = e.target.value
  plans[index] = cuePlan(score[index])
  activeLine = 0
  pos = starts[index]
  timingCheck()
  paint()
  save()
}
function insert(c, at = index + 1) {
  if (score.length >= 250) {
    notice('This score has reached 250 cues.')
    return
  }
  edit(() => {
    score.splice(at, 0, c)
    return at
  })
  notice(types[c.kind].name + ' added at ' + fmt(starts[at]))
}
function changeType(kind) {
  if (kind === score[index].kind) return
  edit(() => {
    let c = score[index],
      t = types[kind]
    const text = ['still', 'sound'].includes(kind) ? '' : c.text || t.text
    score[index] = { ...c, kind, text }
  })
}
function move(from, to) {
  if (to < 0 || to >= score.length || from === to) return
  edit(() => {
    const c = score.splice(from, 1)[0]
    score.splice(to, 0, c)
    return to
  })
}
$('duplicate').onclick = () => insert({ ...score[index] })
$('delete').onclick = () => {
  if (score.length > 1)
    edit(() => {
      score.splice(index, 1)
    })
}
$('earlier').onclick = () => move(index, index - 1)
$('later').onclick = () => move(index, index + 1)
function gem(kind) {
  const t = types[kind]
  return '<span class="gem" style="--color:' + t.color + ';--deep:' + t.deep + '"></span>'
}
function elements(palette) {
  return Object.entries(types)
    .map(
      ([k, t]) =>
        '<button class="element" data-kind="' +
        k +
        '" style="--color:' +
        t.color +
        '" title="' +
        (palette ? 'Insert ' + t.name + ' after selected cue' : 'Change to ' + t.name) +
        '" aria-label="' +
        (palette ? 'Add ' : '') +
        t.name +
        '">' +
        gem(k) +
        t.name +
        (palette ? '<i>' + icon('plus') + '</i>' : k === score[index].kind ? icon('check') : '') +
        '</button>',
    )
    .join('')
}
$('palette').innerHTML = elements(true)
function addKind(k, place) {
  const t = types[k]
  insert({ kind: k, duration: t.duration, text: t.text, intensity: k === 'still' ? 28 : 74 }, place)
}
for (const el of qa('.element', $('palette'))) {
  el.onclick = () => addKind(el.dataset.kind)
  el.draggable = true
  el.ondragstart = (e) => {
    e.dataTransfer.setData('text/x-light', el.dataset.kind)
    e.dataTransfer.effectAllowed = 'copy'
  }
  el.ondragend = () => {
    $('dropLine').hidden = true
  }
}
function dropPosition(e) {
  const time = fraction(track, e) * total
  let to = score.findIndex((c, i) => starts[i] + c.duration / 2 > time)
  if (to === -1) to = score.length
  $('dropLine').hidden = false
  $('dropLine').style.left = ((starts[to] ?? total) / total) * 100 + '%'
  return to
}
track.ondragover = (e) => {
  if (e.dataTransfer.types.includes('text/x-light')) {
    e.preventDefault()
    dropPosition(e)
  }
}
track.ondrop = (e) => {
  e.preventDefault()
  const kind = e.dataTransfer.getData('text/x-light')
  if (Object.hasOwn(types, kind)) addKind(kind, dropPosition(e))
  $('dropLine').hidden = true
}
track.ondragleave = (e) => {
  if (!track.contains(e.relatedTarget)) $('dropLine').hidden = true
}
let stopClick = false
$('clips').onclick = (e) => {
  const el = e.target.closest('.clip')
  if (!el || stopClick) return
  seek(starts[+el.dataset.clip])
}
$('clips').onpointerdown = (e) => {
  const el = e.target.closest('.clip')
  if (!el || e.button !== 0) return
  let resize = e.target.classList.contains('grip')
  if (e.pointerType === 'touch' && !resize) return
  drag = {
    i: +el.dataset.clip,
    x: e.clientX,
    width: trackW,
    total,
    resize,
    original: score[+el.dataset.clip].duration,
    id: e.pointerId,
  }
}
window.addEventListener('pointermove', (e) => {
  if (!drag || drag.id !== e.pointerId) return
  if (!drag.start && Math.abs(e.clientX - drag.x) < 6) return
  if (!drag.start) {
    drag.start = true
    pause()
    stopClick = true
    $('clips').setPointerCapture(e.pointerId)
    if (drag.resize) {
      checkpoint()
      seek(starts[drag.i], false)
    } else qa('.clip')[drag.i].classList.add('drag')
  }
  if (drag.resize) {
    score[drag.i].duration = range(
      Math.round(drag.original + ((e.clientX - drag.x) * drag.total) / drag.width),
      1,
      3600,
    )
    compile()
    renderTrack()
    selectUI()
    paint()
  } else drag.to = dropPosition(e)
})
function endDrag(e) {
  if (!drag || drag.id !== e.pointerId) return
  const d = drag
  drag = null
  if (!d.start) return
  $('dropLine').hidden = true
  qa('.clip.drag').forEach((el) => el.classList.remove('drag'))
  if (d.resize) save()
  else if (e.type !== 'pointercancel') move(d.i, d.to > d.i ? d.to - 1 : d.to)
  setTimeout(() => (stopClick = false), 0)
}
window.addEventListener('pointerup', endDrag)
window.addEventListener('pointercancel', endDrag)

const sheet = $('sheet')
function openSheet(title, html) {
  $('sheetTitle').textContent = title
  $('content').innerHTML = html
  if (!sheet.open) sheet.showModal()
  sheet.scrollTop = 0
}
$('closeSheet').onclick = () => sheet.close()
sheet.onclick = (e) => {
  let b = sheet.getBoundingClientRect()
  if (
    e.target === sheet &&
    (e.clientX < b.left || e.clientX > b.right || e.clientY < b.top || e.clientY > b.bottom)
  )
    sheet.close()
}
$('help').onclick = $('info').onclick = () => {
  openSheet(
    'Language of Light',
    '<p>Each color gives the player an instruction. Read the score from left to right.</p>' +
      Object.entries(types)
        .map(
          ([k, t]) =>
            '<div class="helpRow">' +
            gem(k) +
            '<span><strong>' +
            t.name +
            '.</strong> ' +
            t.desc +
            '</span></div>',
        )
        .join('') +
      '<p>Tap a cue to hear it from the start when you press Play. Pick a color from the palette to insert it after that cue. Tap the cue name in the editor to change its color.</p>' +
      '<p>Drag a clip to move it or pull its right edge to adjust its length. On a phone, swipe the score to scroll and use the chevrons in the editor to move a cue.</p>' +
      '<p>Intensity sets the brightness of the light and the strength of a sound swell. Listen hides the editor. Space plays or pauses.</p>' +
      '<span class="secondary">The two-minute cut uses excerpts from Floviate’s “I Got It.” Tap the title to load a longer session. The score saves in this browser. Export a copy to keep it elsewhere.</span>',
  )
}
$('type').onclick = () => {
  openSheet(
    'Change light',
    elements(false) +
      '<span class="secondary">A sound or stillness cue clears the narration. You can undo this change.</span>',
  )
  qa('.element', $('content')).forEach(
    (b) =>
      (b.onclick = () => {
        sheet.close()
        changeType(b.dataset.kind)
      }),
  )
}
function choice(id, title, sub, ico) {
  return (
    '<button class="choice" id="' +
    id +
    '">' +
    (ico ? icon(ico) : '') +
    '<span>' +
    title +
    '<small>' +
    sub +
    '</small></span></button>'
  )
}
function loadCues(cues) {
  zoom = 1
  fitView = false
  edit(() => {
    score = clone(cues)
    return 0
  })
  sheet.close()
  notice('Score loaded · ' + fmt(total))
}
$('presets').onclick = () => {
  openSheet(
    'I Got It',
    choice('cut120', '2 min · Light study', 'A short arrangement with all six light colors') +
      [180, 300, 600, 900]
        .map((n) =>
          choice('cut' + n, n / 60 + ' min · Guided meditation', presets[n].length + ' cues from Floviate'),
        )
        .join('') +
      choice('importScore', 'Open a saved score', 'Choose a Floviate JSON file', 'upload') +
      '<span class="secondary">Loading a version replaces this draft. You can undo it in Compose. Guided versions use the original words and round the timing to whole seconds.</span>',
  )
  for (const n of Object.keys(presets)) $('cut' + n).onclick = () => loadCues(presets[n])
  $('importScore').onclick = () => $('upload').click()
}
$('upload').onchange = async (e) => {
  const file = e.target.files[0]
  if (!file) return
  try {
    if (file.size > 1500000) throw Error()
    const s = JSON.parse(await file.text())
    if (s.format !== 'floviate-light-1' || !valid(s.cues)) throw Error()
    loadCues(s.cues.map(({ kind, text, duration, intensity }) => ({ kind, text, duration, intensity })))
  } catch {
    sheet.close()
    notice('Choose a valid Floviate light score in JSON format.')
  }
  e.target.value = ''
}
function download(type) {
  const txt =
    type === 'json'
      ? JSON.stringify(
          { format: 'floviate-light-1', title: 'I Got It', duration: total, cues: score },
          null,
          2,
        )
      : [
          'I Got It | Floviate',
          fmt(total) + ' · ' + score.length + ' cues',
          '',
          ...score.map(
            (c, i) =>
              fmt(starts[i]) +
              ' – ' +
              fmt(starts[i] + c.duration) +
              '   ' +
              types[c.kind].name +
              ' · ' +
              c.intensity +
              '%\n' +
              (c.text || types[c.kind].desc) +
              '\n',
          ),
        ].join('\n')
  const blob = new Blob([txt], { type: type === 'json' ? 'application/json' : 'text/plain;charset=utf-8' })
  const a = document.createElement('a')
  a.href = URL.createObjectURL(blob)
  a.download = 'Floviate-I-Got-It.' + type
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(a.href), 10000)
  sheet.close()
}
$('export').onclick = () => {
  openSheet(
    'Export I Got It',
    choice(
      'getjson',
      'Editable light score',
      'JSON with cue colors, timing, intensity and script',
      'download',
    ) +
      choice('gettxt', 'Timed script', 'Plain text with speaker names and cue times', 'download') +
      '<span class="secondary">' +
      (persisted ? 'Your edits save automatically in this browser. ' : '') +
      'To reopen a JSON score, tap “I Got It” and choose “Open a saved score.”</span>',
  )
  $('getjson').onclick = () => download('json')
  $('gettxt').onclick = () => download('txt')
}
function slider(id, label, key) {
  return (
    '<label class="control"><span>' +
    label +
    '</span><input type="range" id="' +
    id +
    '" min="0" max="100" value="' +
    audio[key] +
    '"></label>'
  )
}
function check(id, label, val) {
  return (
    '<label class="control"><span>' +
    label +
    '</span><input type="checkbox" id="' +
    id +
    '" ' +
    (val ? 'checked' : '') +
    '></label>'
  )
}
$('mixer').onclick = () => {
  openSheet(
    'Sound & light',
    slider('vol', 'Master volume', 'vol') +
      slider('rain', 'Rain', 'rain') +
      slider('brown', 'Brown noise', 'brown') +
      check(
        'speech',
        'Spoken cues<small>The two-minute study uses recorded voices. New lines and longer versions use device voices.</small>',
        audio.speech,
      ) +
      check('guide', 'Breathing prompts<small>Optional four-count inhale and exhale</small>', audio.guide) +
      check('repeat', 'Repeat score', loop) +
      check('motion', 'Reduce motion', reduced) +
      '<span class="secondary">The rain and brown noise fade out for stillness. Spoken cues can run a little longer depending on your device’s voice.</span>',
  )
  for (let id of ['vol', 'rain', 'brown']) {
    const el = $(id)
    setBar(el)
    el.oninput = () => {
      audio[id] = +el.value
      audio.quiet = false
      setBar(el)
      soundUpdate()
    }
  }
  $('speech').onchange = (e) => {
    audio.speech = e.target.checked
    engine.hush()
    soundUpdate()
  }
  $('guide').onchange = (e) => {
    audio.guide = e.target.checked
    engine.save()
    paint()
  }
  $('repeat').onchange = (e) => {
    loop = e.target.checked
    updateTransport()
  }
  $('motion').onchange = (e) => {
    reduced = e.target.checked
    save()
    field.refresh()
  }
}
window.addEventListener('keydown', (e) => {
  if (sheet.open || /INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) return
  if (e.code === 'Space' && !e.repeat && (e.target.tagName !== 'BUTTON' || e.target.closest('#clips'))) {
    e.preventDefault()
    toggle()
  }
  if (e.key === 'Escape' && expanded) {
    expanded = false
    switchView()
  }
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    ;(e.shiftKey ? $('redo') : $('undo')).click()
  }
  if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
    e.preventDefault()
    const dir = e.key === 'ArrowLeft' ? -1 : 1
    if (e.target === $('ruler')) seek(pos + dir)
    else if (e.altKey) move(index, index + dir)
    else seek(starts[range(index + dir, 0, score.length - 1)])
  }
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden && playing) pause()
})
window.addEventListener('pagehide', pause)
compile()
renderTrack()
seek(0)
updateTransport()
requestAnimationFrame(run)

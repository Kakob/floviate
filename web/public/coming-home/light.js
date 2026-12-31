// The light field is drawn directly from the active cue. Each thread has its own
// phase, so the outer edge can move without stretching a raster image.
function lightField(canvas, movie=false) {
  const monitor=movie?{detail:2,rate:24,frame(){}}:globalThis.FloviatePerf
  const ctx = canvas.getContext('2d', { alpha: false }),
    back = document.createElement('canvas'),
    bg = back.getContext('2d')
  const tau = 2 * Math.PI,
    { PI, sin, cos, exp, pow, abs, min, max, sqrt } = Math
  let w,
    h,
    dpr,
    cx,
    cy,
    radius,
    last = -1,
    clock = 0,
    force = true
  let fast = false,
    costCount = 0,
    frameTotal = 0,
    slow = 0,
    glow = 0.5,
    previousColor = [86, 173, 255],
    energy = 0.74,
    previousKind = 'breath',
    fade = 1,
    phase = 0
  let seed = 9344144
  const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const rgb = (c, a = 1) => 'rgba(' + c.map((x) => Math.round(x)).join(',') + ',' + a + ')'
  const mix = (a, b, u) => a.map((n, i) => n + (b[i] - n) * u)
  const cloud = Array.from({ length: 3900 }, () => [rand(), rand(), rand(), rand(), rand()])
  const stars = Array.from({ length: 1800 }, () => [rand(), rand(), rand(), rand()])
  function spot(c, x, y, r, color, amount, ratio = 1) {
    c.save()
    c.translate(x, y)
    c.scale(1, ratio)
    let grad = c.createRadialGradient(0, 0, 0, 0, 0, r)
    grad.addColorStop(0, rgb(color, amount))
    grad.addColorStop(0.24, rgb(color, amount * 0.66))
    grad.addColorStop(0.6, rgb(color, amount * 0.22))
    grad.addColorStop(1, rgb(color, 0))
    c.fillStyle = grad
    c.fillRect(-r, -r, 2 * r, 2 * r)
    c.restore()
  }
  function resize() {
    const rect = movie?{width:400,height:1280/1.8}:canvas.getBoundingClientRect()
    w = rect.width
    h = rect.height
    dpr = movie?1.8:min(monitor?.dpr||2, window.devicePixelRatio || 1)
    if (w < 1 || h < 1) return
    for (const a of [canvas, back]) {
      a.width = Math.round(w * dpr)
      a.height = Math.round(h * dpr)
    }
    cx = w / 2
    cy = movie?h*.417:(h * parseFloat(getComputedStyle(canvas).getPropertyValue('--orb-y'))) / 100
    radius = min(w * .316, h * .319, 210)
    if(!movie)canvas.parentElement.style.setProperty('--r', radius + 'px')
    bg.scale(dpr, dpr)
    bg.fillStyle = '#070812'
    bg.fillRect(0, 0, w, h)
    spot(bg, w * 0.35, cy, w * 0.48, [25, 45, 116], 0.42, (h / w) * 1.55)
    spot(bg, w * 0.71, cy, w * 0.39, [102, 44, 167], 0.37, (h / w) * 1.55)
    spot(bg, w * 0.1, h * 0.57, w * 0.26, [10, 63, 99], 0.27, (h / w) * 1.4)
    bg.globalCompositeOperation = 'lighter'
    let starN = Math.min(1800, (w * h) / 500)
    for (let i = 0; i < starN; i++) {
      const [x, y, m, t] = stars[i],
        s = 0.42 + pow(m, 5) * 1.45,
        a = 0.12 + t * 0.5
      bg.fillStyle = rgb(t > 0.5 ? [192, 193, 255] : [122, 178, 235], a)
      bg.beginPath()
      bg.arc(x * w, y * h, s * 0.53, 0, tau)
      bg.fill()
      if (m > 0.954) spot(bg, x * w, y * h, s * 3, [126, 164, 255], 0.22)
    }
    bg.globalCompositeOperation = 'source-over'
    force = true
  }
  function tune(){
    fast=(monitor?.detail||0)>0
    costCount=frameTotal=0
    resize()
  }
  if(!movie){monitor?.onChange(tune);new ResizeObserver(resize).observe(canvas)}
  tune()
  function draw(t, cue, progress, playing, reduced) {
    if(monitor?.open)return
    reduced=reduced||monitor?.still
    if(reduced)monitor?.suspend()
    if (reduced && !force && previousKind === cue.kind && energy === cue.intensity / 100) return
    if (!movie && !force && t - last < (playing && monitor?.rate!==20 ? 31 : 48)) return
    if (document.hidden || w < 1 || h < 1) return
    if(!reduced)monitor?.frame(t)
    const t0 = performance.now()
    let delta = min(0.105, (t - last) * 0.001)
    last = t
    const detail=monitor?.detail||0, lean=detail>=2, minimal=detail>=3
    if(movie){clock=t*.001;delta=1/24;force=true}
    else if (!reduced) clock += delta
    const time = clock,
      k = cue.kind
    if (k !== previousKind) {
      previousKind = k
      fade = 0
    }
    fade = min(1, fade + delta * 1.5)
    previousColor = mix(previousColor, cue.color, reduced || force ? 1 : 0.1)
    energy += (cue.intensity / 100 - energy) * (reduced || force ? 1 : 0.13)
    let targetGlow =
      k === 'still' ? 0.18 : k === 'sound' ? 0.64 + 0.25 * sin((progress * PI) / cue.duration) : 0.5
    glow += (targetGlow - glow) * (reduced ? 1 : 0.094)
    let color = previousColor,
      amp = (0.37 + 0.79 * energy) * (0.56 + 0.88 * glow),
      bright = mix(color, [250, 250, 255], 0.67)
    const pulse = playing
      ? k === 'breath'
        ? (1 - cos((progress * PI) / 4)) * 0.5
        : k === 'affirm'
          ? 0.5 + 0.28 * sin(progress * 1.8)
          : k === 'sound'
            ? 0.5 - 0.45 * cos((progress * tau) / cue.duration)
            : 0.5
      : 0.5
    phase += ((pulse - 0.5) * 0.24 - phase) * 0.13
    const r = radius * (reduced ? 1 : 1 + phase + sin(time * 0.95) * 0.025) * (0.95 + 0.07 * energy)
    force = false
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
    ctx.globalCompositeOperation = 'source-over'
    ctx.globalAlpha = 1
    ctx.drawImage(back, 0, 0, w, h)
    ctx.globalCompositeOperation = 'lighter'
    const left = mix([36, 157, 241], color, 0.46),
      right = mix([164, 83, 255], color, 0.16)
    const op = (k === 'still' ? 0.28 : 1) * amp
    const level = min(h * 0.22, w * 0.14),
      mobile = w < 650
    spot(ctx, cx, cy, r * 3.8, color, 0.18 * amp, 0.84)
    // Two sheaves of iridescent filaments drift into a common focal point.
    for (let dir of [-1, 1]) {
      let base = dir < 0 ? left : right
      let other = dir < 0 ? mix([36, 226, 233], color, 0.2) : mix([245, 123, 238], color, 0.2)
      let lastColor = mix(base, [135, 132, 255], 0.46)
      const start = 0.58 * r,
        L = cx - start,
        span = dir < 0 ? 0.86 : 1.04
      const freq = time * 0.28 + dir * 0.48
      let count = lean ? Math.max(32, Math.floor(L / 8)) : Math.max(64, Math.floor(L / 4.3))
      ctx.save()
      ctx.translate(cx, cy)
      ctx.scale(dir, 1)
      spot(ctx, cx * 0.67, level * 0.1, cx * 0.66, base, 0.155 * op, (level * 1.5) / cx)
      const paths = []
      for (let x = 0; x <= count; x++) {
        const u = x / count
        let rise = 1 - exp(-u * 7.3)
        let a =
          rise * (0.54 * sin((u * 2.45 - 0.41) * PI + freq) + 0.26 * sin(u * 10.3 - time * 0.12 + dir * 0.71))
        let b =
          rise *
          (0.64 * sin(PI * (2.95 * u + 0.18) + freq * 0.73 + dir * 1.2) -
            0.32 * sin(u * 11 - dir * 0.88 + time * 0.26))
        let bend = sin(u * 7.6 + time * 0.42 + dir) * (0.54 + u * 0.65)
        let c = rise * (sin(u * 6.5 - time * 0.26 + dir * 0.86) * 0.67 + 0.32)
        let j = rise * (0.29 * sin(u * 13.2 + freq * 2))
        paths.push([start + u * L, a, b, bend, c, j, rise])
      }
      function getY(p, m, layer) {
        return (
          level *
          span *
          (0.09 +
            (layer === 0
              ? p[1] + (p[2] - p[1]) * m + p[3] * sin(PI * m) * p[6] + p[5] * sin(m * PI * 2)
              : p[4] * (1 - m) + p[2] * m - p[3] * sin(m * PI) * p[6] * 0.65 - 0.19 * p[6]))
        )
      }
      for (let layer of [1, 0]) {
        const n = minimal ? 12 : lean ? 19 : fast ? (mobile ? 23 : 39) : mobile ? 32 : 59
        const shade = layer ? lastColor : base
        for (let j = 0; j < n; j++) {
          let m = j / (n - 1)
          ctx.beginPath()
          for (let x = 0; x <= count; x++) {
            let p = paths[x]
            ctx.lineTo(p[0], getY(p, m, layer))
          }
          let gleam = layer ? 0 : pow(max(0, cos(m * PI * 5 + time * 0.42)), 14)
          ctx.strokeStyle = rgb(
            mix(shade, layer ? base : other, m),
            (fast ? 0.17 + gleam * 0.32 : 0.12 + gleam * 0.23) * (layer ? 0.54 : 1) * op,
          )
          ctx.lineWidth = 0.5 + gleam * 0.36
          ctx.stroke()
        }
      }
      const dots = minimal ? 180 : lean ? 420 : fast ? (mobile ? 780 : 1540) : mobile ? 1350 : 3300
      ctx.fillStyle = rgb(mix(base, [255, 245, 255], 0.45))
      for (let i = 0; i < dots; i++) {
        const [u, m, z, s, g] = cloud[i]
        let p = paths[Math.floor(((u + time * 0.009) % 1) * count)]
        let y = getY(p, m, z > 0.72 ? 1 : 0) + (s - 0.5) * level * (0.09 + pow(g, 5) * 1.15)
        let size = 0.47 + pow(z, 9) * 1.25
        ctx.globalAlpha = (0.13 + 0.43 * g) * op
        ctx.fillRect(p[0] + s * 3, y, size, size)
      }
      ctx.restore()
    }
    ctx.globalAlpha = 1
    ctx.save()
    ctx.translate(cx, cy)
    // Surface of the orb – an airy core ringed by a moving caustic and fine dust.
    ctx.globalCompositeOperation = 'source-over'
    let body = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.28)
    body.addColorStop(0, 'rgba(11,18,47,.79)')
    body.addColorStop(0.56, 'rgba(13,23,53,.89)')
    body.addColorStop(0.76, rgb(color, 0.23))
    body.addColorStop(1, rgb(color, 0))
    ctx.fillStyle = body
    ctx.fillRect(-r * 1.3, -r * 1.3, r * 2.6, r * 2.6)
    ctx.globalCompositeOperation = 'lighter'
    const blue = mix(color, [127, 107, 255], 0.44),
      ice = mix(color, [163, 248, 255], 0.43)
    const gradient = ctx.createLinearGradient(-r, -r, r, r)
    gradient.addColorStop(0, rgb(ice))
    gradient.addColorStop(0.32, rgb(color))
    gradient.addColorStop(0.65, rgb(blue))
    gradient.addColorStop(1, rgb(ice))
    ctx.strokeStyle = gradient
    for (let i = 1; i < 9; i += lean ? 2 : 1) {
      ctx.globalAlpha = (lean ? .054 : .027) * amp
      ctx.lineWidth = r * (0.08 + 0.076 * i)
      ctx.beginPath()
      ctx.arc(0, 0, r * 0.943, 0, tau)
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    spot(ctx, -r * 0.22, -r * 0.25, r, ice, 0.095 * amp)
    let seg = lean ? 84 : fast ? 118 : mobile ? 158 : 220,
      arr = []
    for (let i = 0; i <= seg; i++) {
      let a = (tau * i) / seg
      arr.push([
        cos(a),
        sin(a),
        sin(a * 3 + time * 0.7),
        cos(5 * a - time * 0.53),
        sin(2 * a - time * 0.67),
        cos(7 * a + time * 0.48),
      ])
    }
    for (let i = 0; i < 74; i += lean ? 3 : fast ? 2 : 1) {
      let m = i / 73,
        q = sin(PI * m),
        spin = m * tau + time * 0.43
      let strength = 0.075 + 0.072 * pow(cos(m * PI * 3), 4)
      ctx.globalAlpha = strength * amp * (fast ? 1.85 : 1)
      ctx.lineWidth = 0.6
      ctx.beginPath()
      for (let a = 0; a <= seg; a++) {
        const p = arr[a],
          rr =
            r *
            (0.8 +
              0.215 * m +
              0.072 * q * p[2] +
              0.075 * sin(spin) * p[3] +
              0.087 * cos(spin) * p[4] +
              0.025 * q * p[5])
        ctx.lineTo(p[0] * rr, p[1] * rr)
      }
      ctx.closePath()
      ctx.stroke()
    }
    ctx.globalAlpha = 1
    ctx.fillStyle = rgb(bright)
    for (let i = 0; i < cloud.length; i += minimal ? 8 : lean ? 4 : fast ? 2 : 1) {
      let [u, v, m, s, g] = cloud[i],
        a = u * tau + time * (m - 0.42) * 0.18
      const edge = 0.963 + 0.045 * sin(3 * a + time * 0.75) + 0.035 * sin(4 * a - time * 0.78)
      let d = (i < 2750 ? edge + (v - 0.5) * (0.13 + 0.47 * pow(s, 4)) : sqrt(v) * 1.27) * r
      let x = cos(a) * d,
        y = sin(a) * d,
        size = (0.36 + pow(g, 6) * 1.17) * min(1.4, r / 72)
      ctx.globalAlpha = (0.32 + 0.53 * sin(time * 0.9 + s * tau) ** 2) * amp * (i < 2750 ? 1 : 0.55)
      ctx.fillRect(x, y, size, size)
    }
    ctx.globalAlpha = 1
    for (let i = 0; i < 7; i++) {
      let a = (i * tau) / 7 + time * 0.12 + 0.25 * cos(i * 5 + time * 0.13),
        d = r * (0.93 + 0.033 * sin(4 * a - time * 0.52))
      let x = d * cos(a),
        y = d * sin(a)
      spot(
        ctx,
        x,
        y,
        r * (0.3 + 0.14 * sin(i * 3 + time * 0.73)),
        i % 2 ? ice : blue,
        (0.35 + 0.18 * sin(time + i * 4)) * amp,
      )
      spot(ctx, x, y, r * 0.11, bright, 0.3 * amp)
    }
    ctx.restore()
    if (!fast && !monitor) {
      frameTotal += performance.now() - t0
      if (++costCount >= 12) {
        fast = frameTotal / costCount > 22
        frameTotal = costCount = 0
      }
    }
    if (reduced) energy = cue.intensity / 100
  }
  return {
    draw,
    refresh() {
      force = true
    },
  }
}

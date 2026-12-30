// node scripts/asset-load.cjs
// Simulate a burst of independent cold visits. One file queued per visitor at a
// time, 16 local readers total. Reads whole files as stored in dist.
// Includes filesystem caching and queue time. No HTTP, CDN, browser, or audio
// decoding. These numbers cannot establish the live site's capacity or latency.
const fs = require('node:fs')
const path = require('node:path')
const {performance} = require('node:perf_hooks')
const dist = path.resolve(__dirname, '../web/public/coming-home')

function asset(base, ref) {
  if (!ref || /^(?:[\w+.-]+:|\/\/)|\\/.test(ref)) throw Error('Expected a local asset')
  const name = path.posix.normalize(path.posix.join(path.posix.dirname(base), ref.split(/[?#]/)[0]))
  if (name.startsWith('../') || name === '..') throw Error('Asset outside dist')
  return name
}

// Follow the scripts, styles, fonts and images referenced by each entry page.
// Audio is selected explicitly per visit, e.g. Flight's camera and touch
// guides are alternatives. Do not count both a preload and the subsequent use.
function page(name) {
  const assets = new Set([name])
  const text = file => fs.readFileSync(path.join(dist,file), 'utf8')
  for (const [,ref] of text(name).matchAll(/<(?:link|script|img)\b[^>]*?\s(?:src|href)=["']([^"']+)["']/gi)) {
    assets.add(asset(name,ref))
  }
  for (const file of assets) if (file.endsWith('.css')) {
    for (const [,ref] of text(file).matchAll(/url\(\s*["']?([^"')]+)["']?\s*\)/g)) {
      if (!ref.startsWith('data:')) assets.add(asset(file,ref))
    }
  }
  return [...assets]
}

function routes() {
  const home = page('index.html')
  // Real three-minute builder score with an extra breath. No personal media.
  const clips = require('../tests/coming-home/engine.cjs')(() => {
    const p = introVisit('relief',3)
    const score = makePlan(arranged(p,[...p.pieces,piece('breath')]))
    return [...new Set([score.place, ...score.parts.flatMap(part => (part.tracks || []).map(t => t[0]))])]
      .map(id => 'sounds/'+id+'.mp3')
  })
  const flight = [...page('flight/index.html'), ...['arch','ruin','tower','falls'].map(x=>'flight/'+x+'.webp'),
    'flight/wind.mp3','flight/glass-wing.mp3']
  return {
    preset: [...home,'intro-audio/relief-180.mp3'],
    custom: [...home,...clips],
    mandala: [...page('mandala/index.html'),'mandala/listen/j-relief-180.mp3'],
    touch: [...flight,'flight/internal-gymnastics.mp3'],
    camera: [...flight,'flight/golden-rings.mp3','flight/hand-cue.mp3','flight/hand-worker.js',
      'flight/hands.js','flight/hand/vision.js','flight/hand/hand_landmarker.task',
      'flight/hand/vision_wasm_internal.js','flight/hand/vision_wasm_internal.wasm']
  }
}

// Fixed illustrative mix, independent of production traffic.
const mix = ['preset','custom','mandala','touch','camera','preset','custom','mandala','touch','preset']
function p95(samples) {
  return Math.round(samples.sort((a,b)=>a-b)[Math.ceil(.95*samples.length)-1] * 10) / 10
}

async function replay(users, files) {
  const sizes = new Map()
  for (const file of new Set(Object.values(files).flat())) {
    const source = path.join(dist,asset('index.html',file))
    const stat = fs.statSync(source,{throwIfNoEntry:false})
    if (stat?.isFile()) sizes.set(file,stat.size)
  }
  const queue = Array.from({length:users},(_,i)=>({list:files[mix[i % mix.length]],next:0,queued:0}))
  const requests = [], visits = [], problems = new Set()
  let bytes = 0, errors = 0, cursor = 0
  const begin = performance.now()
  async function reader() {
    // Reuse one buffer per reader even for the 9 MB tracking runtime.
    const buffer = Buffer.allocUnsafe(128 * 1024)
    while (cursor < queue.length) {
      const user = queue[cursor++]
      const name = user.list[user.next++]
      try {
        const expected = sizes.get(name)
        if (!expected) throw Error('missing or empty file')
        const file = await fs.promises.open(path.join(dist,name),'r')
        try {
          let size = 0
          while (size < expected) {
            const {bytesRead} = await file.read(buffer)
            if (!bytesRead) break
            size += bytesRead
          }
          if (size !== expected) throw Error('incomplete or changed file')
          bytes += size
        } finally { await file.close() }
      } catch (e) {
        errors++
        problems.add(name+' ('+(e.code || e.message)+')')
      }
      const now = performance.now()-begin
      requests.push(now-user.queued)
      if (user.next < user.list.length) {
        user.queued = now
        queue.push(user)
      } else visits.push(now)
    }
  }
  await Promise.all(Array.from({length:Math.min(users,16)},reader))
  return {users,requests:requests.length,bytes,errors,elapsedMs:Math.round(performance.now()-begin),
    queuedReadP95Ms:p95(requests),visitP95Ms:p95(visits),problems:[...problems]}
}

async function main() {
  const files = routes()
  console.log('Local file replay only. Includes queue time. No network, CDN or browser measurements.')
  console.log('Visits per ten:',mix.join(', '))
  for (const users of [10,100,1000]) {
    const row = await replay(users,files)
    console.log(JSON.stringify(row))
    if (row.errors) {process.exitCode = 1; break}
  }
}
module.exports = {routes,replay,mix}
if (require.main === module) main().catch(e=>{console.error(e);process.exitCode=1})

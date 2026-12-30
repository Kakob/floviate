// node tests/coming-home/asset-load.cjs
// Enforce raw asset budgets on deterministic routes rather than timing assertions
// that fluctuate with the host. The larger bursts are in scripts/asset-load.cjs.
const assert = require('node:assert/strict')
const path = require('node:path')
const {statSync} = require('node:fs')
const {routes,replay,mix} = require('../../scripts/asset-load.cjs')

async function check() {
  const files = routes()
  // Decimal bytes for each route, including JS, CSS, fonts and selected media.
  const limits = {preset:2600000, custom:3000000, mandala:2300000, touch:4000000, camera:23000000}
  const sizes = {}
  for (const [name,max] of Object.entries(limits)) {
    const list = files[name]
    assert.equal(list.length,new Set(list).size,name+' should request each file once')
    const bytes = list.reduce((n,file)=>n+statSync(path.resolve(__dirname,'../../web/public/coming-home',file)).size,0)
    assert.ok(bytes <= max,`${name} uses ${bytes} bytes, above ${max}. Review the additional assets.`)
    sizes[name] = bytes
  }
  assert.equal(files.preset.filter(x=>x.endsWith('.mp3')).length,1)
  assert.ok(files.custom.some(x=>x.startsWith('sounds/guide/')))
  assert.ok(files.mandala.includes('mandala/listen/j-relief-180.mp3'))
  assert.ok(!files.touch.some(x=>x.startsWith('flight/hand')))
  assert.ok(files.camera.includes('flight/hand/hand_landmarker.task'))
  const sample = await replay(10,files)
  assert.deepEqual(sample.problems,[])
  assert.equal(sample.errors,0)
  assert.equal(sample.users,10)
  assert.equal(sample.bytes,mix.reduce((n,key)=>n+sizes[key],0))
  assert.equal(sample.requests,mix.reduce((n,key)=>n+files[key].length,0))
  assert.ok(Number.isFinite(sample.queuedReadP95Ms) && Number.isFinite(sample.visitP95Ms))
  const broken = await replay(10,{...files,camera:['flight/absent-media.mp3']})
  assert.equal(broken.errors,1)
  assert.match(broken.problems[0],/absent-media/)
  assert.equal(broken.bytes,sample.bytes-sizes.camera)
  await assert.rejects(replay(10,{...files,camera:['../tests/engine.cjs']}),/outside dist/)
  await assert.rejects(replay(10,{...files,camera:['https:\/\/example.invalid/']}),/local asset/)
  console.log('Verified five local asset budgets, byte counts, missing files and path limits.',sizes)
}
check().catch(e=>{console.error(e);process.exitCode=1})

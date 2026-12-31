// Run from a clean repo for CI or the staged production checkout for CD.
import assert from 'node:assert/strict'
import './check-coding.mjs'
import { createHash } from 'node:crypto'
import { lstatSync, readFileSync, readdirSync } from 'node:fs'
import { dirname, join, resolve, relative, sep } from 'node:path'
import { fileURLToPath } from 'node:url'

const repo = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const root = resolve(process.env.FLOVIATE_PLAYER_ROOT || join(repo, 'web/public/coming-home'))
const media = JSON.parse(readFileSync(join(repo, 'release/hosted-audio.json'), 'utf8'))
const count = Object.keys(media).length
const complete = process.argv.includes('--with-media')
const required = [
  'index.html', 'performance.js', 'player.js', 'conversation.js',
  'flight/index.html', 'flight/hand-worker.js', 'flight/guided-flight.js',
  'mandala/index.html', 'mandala/studio.js',
  'coding/index.html', 'coding/studies.html', 'coding/author.mjs', 'coding/weave.mjs', 'coding/session.mjs',
  'coding/art.js', 'coding/experiments.js', 'coding/practices.mjs',
]
const read = p => readFileSync(join(root, p), 'utf8')
const files = new Set()
function visit(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const file = join(dir, entry.name)
    if (entry.isDirectory()) visit(file)
    else {
      assert(entry.isFile(), 'Refusing symlink or special file: ' + file)
      files.add(relative(root, file).split(sep).join('/'))
    }
  }
}
visit(root)
for (const name of required) assert(files.has(name), 'Missing ' + name)
assert.equal(count, 335, 'Review any change to the hosted media inventory explicitly')
let verified = 0
for (const [name, sha] of Object.entries(media)) {
  assert(/^(intro-audio|mandala\/(belly|listen|voice))\/[A-Za-z0-9_-]+\.mp3$/.test(name), name)
  assert(/^[0-9a-f]{64}$/.test(sha), name)
  if (!complete && !files.has(name)) continue
  assert(files.has(name), 'Missing production audio: ' + name)
  const actual = createHash('sha256').update(readFileSync(join(root, name))).digest('hex')
  assert.equal(actual, sha, 'Audio mismatch: ' + name)
  verified++
}
for (const entry of required.filter(p => p.endsWith('.html'))) {
  for (const [,url] of read(entry).matchAll(/\b(?:src|href)="([^"]+)"/gi)) {
    if (url.startsWith('#') || /^(?:https?:|data:)/.test(url)) continue
    const path = url.split(/[?#]/)[0]
    if (!path) continue
    const name = relative(root, resolve(root, dirname(entry), path, path.endsWith('/') ? 'index.html' : '')).split(sep).join('/')
    assert(files.has(name) || Object.hasOwn(media, name), entry + ' references missing ' + name)
  }
}
const landing = resolve(process.env.FLOVIATE_LANDING_ROOT || join(repo, 'landing'))
{
  const page = readFileSync(join(landing, 'app/page.tsx'), 'utf8')
  for (const label of ['Three ways home', '#conversation', 'mandala/', 'flight/', '#record', '#feedback']) {
    assert(page.includes(label), 'Missing landing page link or heading: ' + label)
  }
  for (const asset of ['at-the-table.webp','body-mandala.webp','flight-sky.webp','place.mp3','way-home.mp3','breath.mp3']) {
    const file = join(landing, 'public', asset)
    assert(lstatSync(file).isFile() && lstatSync(file).size > 0, 'Missing ' + asset)
  }
}
console.log('Checked four player entry points and ' + files.size + ' files. Verified ' + verified + '/' + count + ' hosted clips locally' + (complete ? '.' : ' (full audio is required before deployment).'))

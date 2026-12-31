// Also runs against the staged Site via FLOVIATE_PLAYER_ROOT.
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const root = resolve(process.env.FLOVIATE_PLAYER_ROOT || join(here, '../web/public/coming-home'))
const { practices, interval, step, angles, bank } =
  await import(pathToFileURL(join(root, 'coding/practices.mjs')).href)
const page = name => readFileSync(join(root, name, 'index.html'), 'utf8')
const nav = html => html.match(/<nav\b[^>]*aria-label="Meditations"[^>]*>([\s\S]*?)<\/nav>/)?.[1] || ''
const home = page('.')
const coding = page('coding')
assert.match(nav(home), /href="coding\//, 'Missing Coding link on the home screen')
assert.match(home, /<a\b(?=[^>]*id="learnCoding")(?=[^>]*href="coding\/")/, 'Missing Coding link in the guide')
assert.match(nav(page('mandala')), /href="\.\.\/coding\//, 'Missing Coding link on Mandala')
for (const path of ['../', '../mandala/', '../flight/']) {
  assert(nav(coding).includes('href="' + path + '"'), 'Missing Coding navigation to ' + path)
}
assert.match(nav(coding), /aria-current="page"[^>]*>[^<]*(?:<img[^>]*>)?\s*Coding/)
assert.match(coding, /<input\b(?=[^>]*id="seek")(?=[^>]*max="120")/, 'The transport should cover two minutes')

// The guides are 24 kHz mono MPEG-2 Layer III. Verify their Xing frame and
// byte counts so a shortened recording or truncated checkout fails without ffmpeg.
function checkGuide(id, seconds) {
  const audio = readFileSync(join(root, 'coding', id + '.mp3'))
  const tag = audio.indexOf('Xing')
  const frame = tag - 13 // four header bytes and nine bytes of mono side information
  assert(frame >= 0 && audio.readUInt16BE(frame) === 0xfff3, id + ': missing MPEG-2 Xing frame')
  assert.equal(audio[frame + 2] & 0x0c, 0x04, id + ': expected 24 kHz')
  assert.equal(audio.readUInt32BE(tag + 4) & 3, 3, id + ': missing frame or byte count')
  const duration = audio.readUInt32BE(tag + 8) * 576 / 24000
  assert(Math.abs(duration - seconds) < 0.1, id + ': unexpected duration ' + duration)
  assert.equal(audio.readUInt32BE(tag + 12), audio.length - frame, id + ': incomplete MP3')
}

assert.deepEqual(practices.map(p => p.id).sort(), ['bloom', 'click', 'flight', 'focus'])
assert.equal(interval, 20)
for (const { id, title, subtitle, closing, tone, cues } of practices) {
  assert.match(tone, /^#[a-f0-9]{6}$/i, id + ': invalid artwork color')
  assert.equal(cues.length, 6, id + ': expected six prompts')
  for (const text of [title, subtitle, closing, ...cues]) {
    assert(typeof text === 'string' && text.trim(), id + ': empty copy or cue')
  }
  checkGuide(id, cues.length * interval)
}

assert.equal(step(0), 50)
assert.equal(step(step(0)), 75)
assert.equal(step(22, 10), 16)
assert.equal(step(100), 100)
assert.deepEqual(angles(120, 5), [0, 120, 240, 0, 120])
assert.equal(angles(30).length, 72)
assert.equal(new Set(angles(30)).size, 12)
assert.equal(new Set(angles(31)).size, 72)
assert.deepEqual(bank(0, 0.5), { edge: false, degrees: 0 })
for (const side of [-1, 1]) {
  assert.deepEqual(bank(side * 0.5, 0.5), { edge: false, degrees: side * 21 })
  assert.deepEqual(bank(side * 0.75, 0.5), { edge: true, degrees: side * 15.75 })
  assert.deepEqual(bank(side * 2, 1), { edge: true, degrees: side * 42 })
}
console.log('Verified Coding navigation, cues, four two-minute guides and interactive examples.')

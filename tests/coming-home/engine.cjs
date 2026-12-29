// Run checks against the actual composer in page order. Skip the presentation
// layer, media controls, microphone and initial UI mount. No network or storage.
const fs = require('node:fs')
const path = require('node:path')
const assert = require('node:assert/strict')
const root = path.join(__dirname, '..', '..', 'web', 'public', 'coming-home')
const read = name => fs.readFileSync(path.join(root, name), 'utf8')
const files = Array.from(read('index.html').matchAll(/<script\b[^>]*\bsrc=["']([^"']+)["']/gi), m => m[1].split('?')[0])
const code = files.filter(name => !['light.js','waves.js','player.js'].includes(name)).map(name => {
  const body = read(name)
  if(name==='note.js') return body.split('const panel=')[0]
  if(name==='builder.js') return body.split(/^setupMix\(\)\s*$/m)[0]
  return body
}).join('\n')
const stubs = `
  const window = {addEventListener(){}}
  const document = {getElementById(){return {}},addEventListener(){}}
  const localStorage = {getItem(){return null},setItem(){}}
`
module.exports = fn => {
  const start = new Function('require','assert','root',stubs+'\n'+code+'\nreturn ('+fn.toString()+')()')
  return start(require,assert,root)
}

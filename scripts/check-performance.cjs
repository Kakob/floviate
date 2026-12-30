// Run node scripts/check-performance.cjs. Add --audio to verify all preset MP3s with ffmpeg.
const {execFileSync}=require('node:child_process')
const {join}=require('node:path')
const cwd=join(__dirname,'..')
function run(...args){
  execFileSync(process.execPath,args,{cwd,stdio:'inherit'})
}
run('scripts/build-flight.cjs','--check')
for(const file of ['performance.js','flight/guided-flight.js','flight/hand-worker.js','light.js','mandala/mandala.js']){
  run('--check','web/public/coming-home/'+file)
}
for(const name of ['performance','asset-load','intro-audio','playback','controls','live-edit','ig-tracking',
  'ig-rings','ig-session','mandala','mandala-studio']){
  run('tests/coming-home/'+name+'.cjs',...(name==='intro-audio'&&process.argv.includes('--audio')?['--audio']:[]))
}
console.log('Performance checks passed.')

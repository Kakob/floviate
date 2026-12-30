// Model the practice at variable render rates with both still and moving hands.
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const vm=require('node:vm')
const code=['practice','flight'].map(name=>fs.readFileSync(path.join(__dirname,'../../web/public/coming-home/flight/'+name+'.js'),'utf8').replace(/^export /gm,'')).join('\n')
const {advance,reset,placeRing,ringTotal,interval,length}=vm.runInNewContext(code+'\n;({advance,reset,placeRing,ringTotal,interval,length})')
assert.equal(length,180)
assert.equal(ringTotal,11)
for(const mode of ['still','gentle','boost','miss']){
  const p=reset(true),lit=[],passed=[]
  let elapsed=0
  placeRing(p,0)
  for(let frame=0;elapsed<length;frame++){
    const dt=[.016,.12,.033,.075,.20][frame%5]
    const ring=p.ring
    const command={x:0,y:0,boost:mode==='boost'}
    if(ring){
      if(mode==='gentle'){
        command.x=(ring.x-p.x)*.045
        command.y=(ring.y-p.y)*.045
      }
      if(mode==='miss')command.x=1
    }
    let step=dt
    while(step>0){
      advance(p,command,Math.min(step,1/60))
      step-=1/60
    }
    elapsed+=dt
    const event=placeRing(p,elapsed)
    assert.equal(p.done,false)
    if(p.ring){
      assert.equal(p.ring.index,Math.floor(elapsed/interval))
      assert.ok(p.ring.opacity>=0 && p.ring.opacity<=1)
      if(event==='through')lit.push(p.ring.index)
      if(p.ring.passed && !passed.includes(p.ring.index)){
        passed.push(p.ring.index)
        const t=elapsed-p.ring.index*interval
        assert.ok(t>=12.6 && t<12.81)
      }
    }else assert.ok(elapsed>=165)
  }
  assert.equal(passed.length,11)
  assert.equal(lit.length,new Set(lit).size)
  if(mode==='gentle')assert.equal(lit.length,11)
  if(mode==='still'||mode==='boost')assert.deepEqual(lit,[0,1,2,7,8])
}
const p=reset(true)
for(const [index,x,y] of [[3,-1,0],[4,1,0],[5,0,1],[6,0,-1],[9,-1,1],[10,1,-1]]){
  p.x=155*x;p.y=y>0?225:36
  placeRing(p,index*interval)
  assert.equal(Math.sign(p.ring.x-p.x),x)
  assert.equal(Math.sign(p.ring.y-p.y),y)
  assert.ok(Math.abs(p.ring.x)<155 && p.ring.y<225 && p.ring.y>36)
}
console.log('11 timed rings passed across stillness, gentle steering, sustained boost, misses and travel limits.')

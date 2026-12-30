export const clamp=(v,a,b)=>Math.max(a,Math.min(b,v))
export const ease=(x,y,k,dt)=>x+(y-x)*(1-Math.exp(-dt*k))
export const gates=[[0,0],[11,4],[22,10],[10,15],[-7,9],[-21,0],[-15,-10],[-2,-15],[13,-6],[0,3]].map(([x,y],i)=>({x,y:y+120,z:62+69*i,r:6.6}))
export function reset(free=false) {
  return {x:0,y:120,z:0,vx:0,vy:0,speed:13.6,bank:0,pitch:0,boost:0,free,results:[],hits:0,chain:0,longest:0,time:0,done:false}
}
export function advance(p,input,dt){
  // Time-based response. Neutral controls settle to a steady glide.
  p.time+=dt
  p.bank=ease(p.bank,input.x,6.5,dt)
  p.pitch=ease(p.pitch,input.y,6.5,dt)
  p.boost=ease(p.boost,Number(input.boost)||0,4.5,dt)
  if(input.wings){
    p.wings??={left:{x:0,y:0,boost:0},right:{x:0,y:0,boost:0}}
    for(const side of ['left','right']){
      const wing=p.wings[side],target=input.wings[side]
      wing.x=ease(wing.x,target.x,10,dt)
      wing.y=ease(wing.y,target.y,10,dt)
      wing.boost=ease(wing.boost,target.boost,6,dt)
    }
  }else p.wings=null
  p.speed=ease(p.speed,13.6-2.3*p.pitch-1.25*p.bank**2+12.5*p.boost,2.65,dt)
  p.vx=ease(p.vx,p.bank*(9.5+2.8*p.boost),9,dt)
  p.vy=ease(p.vy,p.pitch*(7.8+2.8*p.boost),9,dt)
  const cap=p.free?155:49
  p.x=clamp(p.x+p.vx*dt,-cap,cap)
  p.y=clamp(p.y+p.vy*dt,p.free?36:80,p.free?225:160)
  p.z+=dt*p.speed
  if(p.free)return
  let target=gates[p.results.length]
  if(target&&p.z>=target.z){
    let hit=Math.hypot(p.x-target.x,p.y-target.y)<=target.r
    if(hit){p.hits++;p.chain++;p.longest=Math.max(p.longest,p.chain)}else p.chain=0
    p.results.push(hit)
    return hit?'hit':'miss'
  }
  if(!target&&p.z>gates.at(-1).z+19)p.done=true
}

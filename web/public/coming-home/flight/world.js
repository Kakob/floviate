import {drawFlyer} from './wings.js'
import {clamp,gates,ease} from './flight.js'
const {cos,sin,PI,abs,min,max}=Math, tau=2*PI, reduced=matchMedia('(prefers-reduced-motion: reduce)').matches
const pics=['aeria','arch','ruin','tower','falls'].map(n=>{const im=new Image();im.src=new URL(n+'.webp',import.meta.url).href;return im})
const frac=x=>x-Math.floor(x),hash=n=>frac(sin(n*213.72+100)*3528.345)
function sprite(color){
 const s=document.createElement('canvas');s.width=s.height=96
 const c=s.getContext('2d'),fill=c.createRadialGradient(48,48,0,48,48,48)
 for(const [pos,alpha] of [[0,'f9'],[.085,'ad'],[.27,'55'],[.52,'20'],[1,'00']])fill.addColorStop(pos,color+alpha)
 c.fillStyle=fill;c.fillRect(0,0,96,96);return s
}
const glow=sprite('#ffce60'),ice=sprite('#b5f8ff')
export class World{
 static ready(){return Promise.all(pics.map(im=>im.decode()))}
 constructor(canvas){
  this.c=canvas.getContext('2d',{alpha:false});this.canvas=canvas
  this.detail=0;this.glimmer=[];this.track=0;this.clock=0;this.splash=0
  this.resize()
 }
 resize(){
  this.w=this.canvas.clientWidth;this.h=this.canvas.clientHeight
  this.res=min(this.budget||2,devicePixelRatio||1,Math.sqrt([1670000,1200000,720000,435000,235000][this.detail||0]/(this.w*this.h)))
  this.canvas.width=Math.round(this.w*this.res);this.canvas.height=Math.round(this.h*this.res)
  this.c.setTransform(this.res,0,0,this.res,0,0)
 }
 flash(soft=false){
  if(soft&&reduced)return
  this.splash=soft?.26:1
  for(let i=0;i<(this.detail>=2?10:soft?23:45);i++){
   let a=hash(this.clock+i)*tau
   this.glimmer.push({vx:cos(a),vy:sin(a),t:hash(i+1)*.26,v:hash(i+8)*.48+.18})
  }
 }
 draw(p,dt,playing,menu){
  if(!this.w||!this.h)return
  const w=this.w,h=this.h,c=this.c,isPortrait=w<.8*h
  const moving=playing||menu
  if(moving)this.clock+=dt*(menu&&reduced?.16:1)
  const t=this.clock
  this.track=ease(this.track,menu?0:1,3.3,dt)
  const l=this.track,home=1-l,bank=p.bank*l,pitch=p.pitch*l,boost=p.boost*l
  this.f=min(w*1.04,h*.91)*(1-.1*boost)
  this.py=h*(.573+home*(isPortrait?-.031:.005)-.022*pitch)
  this.px=w*(.5+bank*.055)
  this.horizon=h*(.421+pitch*.07+(p.y-120)*.0007*l)
  this.cx=w*.5-bank*this.f*.095
  this.roll=-bank*.084
  this.p=p
  const bob=sin(t*1.32)*h*(reduced?.001:.006)
  // The distant horizon is an environment plate. Foreground objects have
  // their own positions and are projected through a moving perspective camera.
  c.save();c.translate(w*.5,h*.5);c.rotate(this.roll);c.translate(-w*.5,-h*.5)
  const mx=clamp(p.x/62,-1,1),my=clamp((p.y-120)/52,-1,1)
  const sky=pics[0]
  c.fillStyle='#092435';c.fillRect(-w,-h,w*3,h*3)
  if(sky.naturalWidth){
    const margin=abs(bank)*.095+abs(mx)*.04+.014
    const bw=max(w*(1+margin*2),h*1.776*(1.045+.05*abs(my)+abs(bank)*.05))
    const bh=bw/1.776
    const tx=w*.5-bw*.501-w*(.028*mx+.045*bank)+.004*w*sin(t*.28)
    const ty=clamp(h*(.437+.048*pitch+.039*my)-bh*.466+bob*.34,h-bh-abs(bank)*.047*w,-abs(bank)*.047*w)
    c.drawImage(sky,tx,ty,bw,bh)
  }
  if(this.detail<3)this.birds(t,l)
  if(home>.005&&isPortrait){
   // Bring the flanking ruins into view in the narrow portrait crop.
   c.save();c.globalAlpha=home*.92
   const tw=min(.53*w,.29*h)
   if(pics[1].naturalWidth)c.drawImage(pics[1],-.45*tw,h*.345+bob*.57,tw,tw)
   if(pics[2].naturalWidth)c.drawImage(pics[2],w-.43*tw,h*.325-bob*.72,tw,tw)
   c.restore()
  }
  if(l>.005){
   this.drawPath(l)
   this.islands(l)
   if(this.detail<4)this.motes(l,t)
   this.practiceRing(p.ring,l)
  }
  c.restore()
  if(this.detail<4)this.dust(t,home,boost)
  if(!p.free&&l>.5&&p.results.length<gates.length)this.beacon()
  this.splash=max(0,this.splash-dt*1.65)
  if(this.splash>0){c.fillStyle='rgba(255,227,156,'+this.splash*.26+')';c.fillRect(0,0,w,h)}
  const span=home*min(w*.895,h*(isPortrait?.89:.84))+l*min(w*.61,h*.503)*(1-boost*.12)
  const xx=this.px+sin(t*.66)*w*.005*home,yy=this.py+bob
  if(home>.01){
    c.save();c.globalAlpha=home*.92
    this.halo(xx,yy,span*.28,false)
    c.restore()
  }
  if(this.detail<3)this.trails(xx,yy,span,bank,boost,t,home)
  drawFlyer(c,xx,yy,span,t,bank+.036*sin(t*.89)*home,pitch,boost,p.wings)
  for(let g of this.glimmer){
    g.t+=dt;let d=(.12+g.t*g.v)*min(w,h)
    let x=xx+g.vx*d,y=yy+g.vy*d
    let s=12*(1-g.t)
    if(s>0){c.drawImage(glow,x-s,y-s,s*2,s*2);c.fillStyle='#fff4c9';c.beginPath();c.arc(x,y,s*.16,0,tau);c.fill()}
  }
  if(this.glimmer.length)this.glimmer=this.glimmer.filter(g=>g.t<1)
 }
 project(x,y,z){
  const dz=z-this.p.z,d=12+dz
  const k=this.f/max(d,.001),follow=12/max(.001,d)
  return [this.cx+(this.px-this.cx)*follow+(x-this.p.x)*k,this.horizon+(this.py-this.horizon)*follow+(this.p.y-y)*k,k]
 }
 birds(t,live){
  const c=this.c,w=this.w,h=this.h
  c.save()
  c.lineCap='round';c.strokeStyle='#102937';c.globalAlpha=.75-live*.32
  for(let i=0;i<9;i++){
   let d=i%5,s=i<5?1:-1,phase=t*.046
   let x=w*(.5+s*(.18+.052*d+.044*sin(t*.44+d*.36))+.05*sin(t*.39)),y=h*(.387+.018*sin(d+phase*6)+.02*s-.009*d)
   let a=min(w,h)*(.006+.006*hash(i)),dy=(.3*sin(t*3+d)+.19)*a
   c.lineWidth=max(.8,a*.15);c.beginPath();c.moveTo(x-a,y-dy);c.quadraticCurveTo(x-a*.42,y-a*.35,x,y);c.quadraticCurveTo(x+a*.48,y-a*.45,x+a,y-dy*.87);c.stroke()
  }c.restore()
 }
 dust(t,home,boost){
  const c=this.c,w=this.w,h=this.h
  c.save()
  for(let i=0;i<(reduced?12:[96,66,32,12][this.detail||0]);i++){
   let a=hash(i)*tau,f=frac(hash(i+13)+t*(.025+hash(i+9)*.043)),r=.13+.63*f
   let x=w*(.5+r*cos(a)),y=h*(.44+r*sin(a))-18*sin(t+i)
   let s=(.5+hash(i+7)*1.45)*(.6+f)
   c.globalAlpha=(.55+.44*sin(t*1.8+i))*sin(f*PI)*(.55+.45*home)
   c.drawImage(i%5==0?ice:glow,x-5*s,y-5*s,10*s,10*s)
   c.fillStyle=i%5==0?'#d4ffff':'#fff3b4'
   c.beginPath();c.arc(x,y,s*.64,0,tau);c.fill()
  }c.restore()
 }
 islands(l){
  const c=this.c,p=this.p,w=this.w,h=this.h
  let start=Math.floor(p.z/32)
  for(let n=start+(this.detail>=4?5:10);n>=start;n--){
   const side=n%2?1:-1,sz=22+hash(n+5)*36,z=32*n+9

   let x=side*(30+hash(n+8)*45+sz*.4)
   if(p.free)x=(hash(n+28)-.5)*290
   const y=p.free ? 43+hash(n+5.71)*169 : 96+hash(n+4)*38+(n%6===3?38:0)
   let dz=z-p.z;if(dz<=-6)continue
   let [u,v,k]=this.project(x,y,z),a=k*sz
   if(u<-a||u>w+a||v<-a||v>h+a)continue
   if(this.detail>=4 && Math.hypot(x-p.x,y-p.y)<.27*sz)continue
   const im=pics[1+Math.floor(hash(n+23)*4)]
   if(!im.naturalWidth)continue
   c.save()
   const air=clamp(1.22-dz/268,0,1),sep=Math.hypot(x-p.x,y-p.y)
   c.globalAlpha=l*air*clamp((dz+6)/18,0,1)*clamp((sep/sz-.03)*2.6,0,1)
   c.drawImage(im,u-a/2,v-a/2,a,a)
   c.restore()
  }
 }
 motes(l,t){
  if(reduced)return
  const c=this.c,p=this.p
  c.save();c.lineCap='round'
  for(let i=0;i<[153,104,50,18][this.detail||0];i++){
   const z=Math.floor((p.z+10)/102-hash(i))*102+hash(i)*102+92
   const x=hash(i+122)*128-64+sin(t+i),y=hash(i+555)*80+80
   let [u,v,k]=this.project(x+(p.free?p.x*.87:0),y+(p.free?(p.y-120)*.89:0),z)
   if(u<0||u>this.w||v<0||v>this.h)continue
   let b=p.boost,len=clamp(k/this.f*(.45+2*b),0,.18)
   c.globalAlpha=l*clamp((100-(z-p.z))/64,0,1)*.6
   c.strokeStyle=b>.5?'#b3fbff':'#fff9d2';c.lineWidth=clamp(k*.036,.6,2.3)
   c.beginPath();c.moveTo(u,v);c.lineTo(u+(u-this.cx)*len,v+(v-this.horizon)*len);c.stroke()
  }c.restore()
 }
 // Each hoop is a world-space target. Distance changes with the cue clock,
 // while its lateral position stays fixed until the flyer passes it.
 practiceRing(g,l){
  if(!g || g.opacity<=0)return
  const [x,y,k]=this.project(g.x,g.y,g.z)
  const r=k*g.r
  if(r<=0||!Number.isFinite(r))return
  const c=this.c,w=this.w,h=this.h
  const off=x<0||x>w||y<h*.3||y>h*.81
  c.save()
  c.globalAlpha=g.opacity*l
  this.halo(x,y,r,g.aligned)
  if(off&&!g.passed){
   // A small arrow stays in view when the flyer turns away from a ring.
   const dx=x-this.px,dy=y-this.py
   const t=min(1,(w*.39)/max(1,abs(dx)),(h*.182)/max(1,abs(dy)))
   c.translate(this.px+dx*t,this.py+dy*t)
   c.rotate(Math.atan2(dy,dx))
   c.beginPath();c.arc(0,0,16,0,tau)
   c.fillStyle='#10203ad6';c.fill()
   c.strokeStyle='#ffde8e';c.lineWidth=1.4;c.stroke()
   c.beginPath();c.moveTo(-4,-7);c.lineTo(5,0);c.lineTo(-4,7)
   c.strokeStyle='#fff0bd';c.lineWidth=2.5;c.stroke()
  }
  c.restore()
 }
 halo(x,y,r,aligned){
  const c=this.c,thick=clamp(r*.048,2.2,8)
  c.save();c.translate(x,y)
  const circle=(radius,tint,weight)=>{
   c.beginPath();c.arc(0,0,radius,0,tau);c.strokeStyle=tint;c.lineWidth=weight;c.stroke()
  }
  circle(r,'#4b270c66',thick*2)
  circle(r,'#ffc55357',thick*4)
  circle(r,'#ffbd39',thick*1.48)
  circle(r,'#fffbe0',thick*.66)
  if(aligned){
    circle(r*.89,'#15425888',max(2,thick*.75))
    circle(r*.89,'#b6fff3',max(1.5,thick*.47))
  }
  c.rotate(reduced?0:this.clock*.155)
  for(let n=0;n<8;n++){
    c.rotate(PI*.25)
    const s=clamp(r*.125,3,10)*(n%2?1:.53)
    c.drawImage(glow,-s*4,r-s*4,s*8,s*8)
    c.fillStyle='#fffce4'
    c.beginPath();c.moveTo(0,r-s*1.52);c.lineTo(s*.55,r)
    c.lineTo(0,r+s*1.52);c.lineTo(-s*.55,r);c.fill()
  }
  c.restore()
 }
 drawPath(l){
  if(this.p.free)return
  const c=this.c,idx=this.p.results.length
  c.save()
  for(let i=min(gates.length-1,idx+3);i>=max(0,idx-1);i--){
   let g=gates[i],dz=g.z-this.p.z
   if(dz<-10)continue
   const [x,y,k]=this.project(g.x,g.y,g.z),r=g.r*k,active=i===idx
   const alpha=l*clamp(1-dz/288,0,1)*clamp((dz+9)/9,0,1)
   c.save();c.globalAlpha=alpha
   if(i+1<gates.length){
    const next=gates[i+1]
    for(let j=1;j<12;j++){
     let f=j/12,m=f*f*(3-2*f)
     let z=g.z+f*(next.z-g.z)
     if(z<this.p.z)continue
     let [u,v,s]=this.project(g.x+(next.x-g.x)*m,g.y+(next.y-g.y)*m,z)
     let size=clamp(s*.17,1,4);c.fillStyle='#fff3c1';c.beginPath();c.arc(u,v,size,0,tau);c.fill()
    }
   }
   c.translate(x,y)
   const thick=clamp(r*.042,1.7,9)
   function hoop(radius,color,width){c.beginPath();c.arc(0,0,radius,0,tau);c.strokeStyle=color;c.lineWidth=width;c.stroke()}
   hoop(r,'#8945177d',thick*1.58)
   hoop(r,'#ffc2356c',thick*3.1)
   hoop(r,'#ffc521',thick*1.27)
   hoop(r,'#ffffdb',thick*.62)
   if(r>16){
    hoop(r*.91,'#fff7b3',max(1,thick*.19))
    c.rotate(this.clock*.3)
    c.beginPath();c.setLineDash([.03*r,.058*r]);hoop(r*1.062,'#fff6c5',max(1,thick*.35));c.setLineDash([])
    for(let j=0;j<4;j++){
     c.rotate(PI*.5)
     const s=max(5,thick*1.96)
     c.drawImage(glow,-s*3.5,r-s*3.5,s*7,s*7)
     c.beginPath();c.moveTo(-s*.55,r);c.lineTo(0,r-s*1.48);c.lineTo(s*.55,r);c.lineTo(0,r+s*1.45);c.closePath();c.fillStyle='#fffcd4';c.fill()
    }
   }
   c.restore()
  }c.restore()
 }
 beacon(){
  const c=this.c,g=gates[this.p.results.length],w=this.w,h=this.h
  let [x,y,k]=this.project(g.x,g.y,g.z),r=g.r*k
  let du=x-w*.5,dv=y-h*.5
  x=w*.5+cos(this.roll)*du-sin(this.roll)*dv;y=h*.5+cos(this.roll)*dv+sin(this.roll)*du
  let off=x<22||x>w-22||y<75||y>h-66
  let xx=clamp(x,25,w-25),yy=clamp(y-r-24,85,h-80)
  if(off)yy=clamp(y,85,h-85)
  if(!off&&g.z-this.p.z<10)return
  const aligned=Math.hypot(this.p.x-g.x,this.p.y-g.y)<=g.r
  const label=off?'':Math.ceil(g.z-this.p.z)+' m'
  c.save();c.translate(xx,yy);c.fillStyle='#092334ca';c.strokeStyle='#ffe69c';c.lineWidth=1
  if(off){
   c.rotate(Math.atan2(y-this.py,x-this.px))
   c.beginPath();c.arc(0,0,18,0,tau);c.fill();c.stroke()
   c.beginPath();c.fillStyle='#ffdfa0';c.moveTo(9,0);c.lineTo(-6,-8);c.lineTo(-3,0);c.lineTo(-6,8);c.closePath();c.fill()
  }else{
   c.beginPath();c.roundRect(-25,-12,50,24,12)
   if(aligned)c.fillStyle='#14493c'
   c.fill()
   if(aligned){c.strokeStyle='#92ffe1';c.stroke()}
   c.textAlign='center';c.textBaseline='middle';c.font='700 13px Manrope, sans-serif';c.fillStyle='#fff1cc';c.fillText(label,0,0)
  }c.restore()
 }
 trails(xx,yy,span,bank,b,t,home){
  if(reduced)return
  let c=this.c;c.save();c.translate(xx,yy);c.rotate(bank*.467)
  for(let sign of [-1,1]){
   let x=sign*span*.446,y=span*(-.088+.07*b*sin(t*7.4))
   c.save();c.globalAlpha=(.27+.63*b)*(1-home)
   let grad=c.createLinearGradient(0,y,0,y+.55*span)
   grad.addColorStop(0,b>.25?'#98fcff':'#fffbd2');grad.addColorStop(1,'rgba(231,253,255,0)')
   c.strokeStyle=grad
   for(let j=0;j<2;j++){
    c.lineWidth=1+b*2;c.beginPath();c.moveTo(x,y+j*span*.035);c.quadraticCurveTo(x+sign*span*.08,y+span*.15,x*1.64-bank*span*.76,y+span*.52);c.stroke()
   }
   c.restore()
  }c.restore()
 }
}

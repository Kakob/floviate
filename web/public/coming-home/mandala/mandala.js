// Body coordinates are in a 600 x 760 drawing plane. Left and right are the figure's.
const fieldCoords = [
  [300,666],[300,436],[254,405],[346,405],[300,373],[252,334],
  [348,334],[300,301],[258,263],[342,263],[300,225],[300,171],
  [87,388],[300,62],[300,731]
]

function createField(canvas,offline=false){
 const monitor=globalThis.FloviatePerf
 const screen=canvas.getContext('2d'), tau=2*Math.PI
 let ctx=screen
 const base=document.createElement('canvas')
 let cachedView=''
 const mirror=new DOMMatrix([-1,0,0,1,600,0])
 const half=new Path2D('M300 165 C282 165 276 179 277 194 Q272 189 274 201 L279 211 Q286 221 286 226 L284 235 C278 241 260 242 249 248 Q236 253 235 272 L231 300 Q230 311 225 320 C216 332 215 347 209 369 L201 391 Q199 396 192 403 L183 419 Q182 425 188 420 L195 412 L187 438 Q187 442 191 440 L200 421 L195 446 Q196 451 200 447 L206 422 L204 445 Q205 450 209 444 L213 420 L213 437 Q215 442 217 436 L219 412 Q218 399 218 393 L237 352 Q244 341 247 325 L262 284 Q262 301 269 325 Q272 342 263 364 C254 392 249 409 252 440 L265 514 Q264 536 262 554 Q262 570 271 609 L274 638 Q270 645 258 650 Q253 656 265 657 L289 656 Q296 655 292 646 Q291 625 294 601 C299 574 295 555 292 537 Q296 503 297 482 L300 445')
 const shape=new Path2D(half)
 shape.addPath(half,mirror)
 const detail=new Path2D('M280 199 Q286 210 290 213 L300 217 M286 234 Q294 240 300 252 M251 258 Q266 251 292 262 M242 285 Q246 264 259 260 M265 282 Q274 297 292 295 M269 314 C278 313 290 319 294 322 M262 370 Q283 385 296 409 M256 409 Q265 408 277 454 L278 505 M292 452 Q287 477 287 507 M270 519 Q280 510 287 519 Q290 532 279 535 Q269 534 270 519 M268 548 Q281 568 282 627 M288 558 Q295 574 285 602 M243 287 Q240 315 231 334 L211 391 M236 339 Q225 352 211 391 L205 417 M271 645 L288 644')
 const flows=[]
 for (let i=0;i<24;i++){
   const f=i/23,w=38+230*Math.sin(Math.PI*f*.5)
   const p=new Path2D()
   p.moveTo(300,663)
   p.bezierCurveTo(300-w*.99,683,300-w*1.13,480,300-w,367)
   p.bezierCurveTo(300-w*.8,175,300-w*.20,145,300,125+f*8)
   p.bezierCurveTo(300+w*.24,80+f*93,300+w*.48,318,300+w*.34,414)
   p.bezierCurveTo(300+w*.2,526,300+w*.12,643,300,663)
   const q=new Path2D()
   q.addPath(p,mirror)
   flows.push([p,q])
 }
 const orbits=[
   [62,137,47,'#ffdf76'],[171,151,54,'#d974ff'],[237,112,29,'#8f82ff'],
   [365,188,53,'#32efff'],[488,184,29,'#fbe3c0'],[524,156,22,'#ffc45e'],
   [656,127,16,'#fe7c9b'],[730,147,15,'#689bff']
 ]
 let seed=893
 function random(){seed=seed*16807%2147483647;return seed/2147483647}
 const dust=Array.from({length:910},()=>[random()*600,random()*760,random(),random()*tau])
 let state={view:'mandala',selected:0,still:false,dim:0,trail:[]},time=0,last=0,frame=0
 function glow(x,y,r,col,a){
   const f=ctx.createRadialGradient(x,y,0,x,y,r)
   f.addColorStop(0,col);f.addColorStop(1,col+'00')
   ctx.globalAlpha=a;ctx.fillStyle=f;ctx.fillRect(x-r,y-r,r*2,r*2)
 }
 function dot(x,y,r,col,a){
   ctx.globalAlpha=a;ctx.fillStyle=col;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
 }
 function stroke(p,col,a,w=1){
   ctx.strokeStyle=col;ctx.lineWidth=w;ctx.globalAlpha=a;ctx.stroke(p)
 }
 function ellipse(x,y,w,h,col,a,width=1,angle=0){
   const p=new Path2D()
   p.ellipse(x,y,w,h,angle,0,tau)
   stroke(p,col,a,width)
 }
 function across(fn){
   fn();ctx.save();ctx.translate(600,0);ctx.scale(-1,1);fn();ctx.restore()
 }
 function drawBody(){
   ctx.save()
   ctx.clip(shape)
   const fill=ctx.createLinearGradient(0,165,0,665)
   for(const [t,color] of [[0,'#b39aff'],[.22,'#5dcbff'],[.45,'#59f6ef'],[.73,'#aaddaa'],[1,'#ef929d']])fill.addColorStop(t,color)
   ctx.globalAlpha=.18;ctx.fillStyle=fill;ctx.fillRect(180,160,240,505)
   for(let j=-15;j<=15;j++){
     const p=new Path2D()
     p.moveTo(300+j*1.6,165);p.bezierCurveTo(300+j*3,268,300+j*8,415,300+j*1.7,661)
     stroke(p,'#bdffff',.32,.76)
   }
   for(let y=167;y<657;y+=6.4)ellipse(300,y,122,6,'#ddffff',.26,.69)
   for(const [x,y,r,a] of dust)dot(x,y,1.6*r+.35,'#fcffff',.38+.21*Math.sin(time+a))
   ctx.restore()
   across(()=>{stroke(half,'#cbfbff',.76,1.4);stroke(detail,'#affdff',.49,.95)})
   stroke(new Path2D('M300 98V703'),'#ffffde',.6,1)
   for(let j=0;j<27;j++)dot(300,171+18.8*j,1.3,'#ffffee',.72)
   for(const x of [193,201,209,216,384,391,399,407]){
     const col=x<300?'#fce579':'#ff8ca8'
     glow(x,438,9,col,.38);dot(x,438,2.5,col,.96)
   }
 }
 function network(moving){
   const emphasis=state.view==='mandala'?1:.36
   const spectrum=ctx.createLinearGradient(0,113,0,680)
   ;['#da7dff','#a776fd','#668cff','#67dfff','#62ffdf','#fad388','#ec8499'].forEach((col,i)=>spectrum.addColorStop(i/6,col))
   for(let i=0;i<flows.length;i++){
     const phase=i*.58
     const [p,q]=flows[i]
     const alpha=(.36+.13*Math.sin(phase))*emphasis
     if(!moving){
       stroke(p,spectrum,alpha,.96);stroke(q,spectrum,alpha,.96)
     }else if(i%4===0){
       ctx.setLineDash([15,58,2,400])
       ctx.lineDashOffset=-time*23-i*21
       stroke(p,spectrum,.86*emphasis,1.8)
       ctx.lineDashOffset=time*26+i*36
       stroke(q,spectrum,.86*emphasis,1.8)
       ctx.setLineDash([])
     }
   }
   if(moving)return
   for(let i=-5;i<=5;i++){
     ellipse(300,391,42+Math.abs(i)*9,266,spectrum,.32*emphasis,.98,i*.079)
   }
 }
 const returnPath=new Path2D('M300 665 Q87 665 87 604 V208 Q87 126 237 126 Q300 126 300 170 V665')
 function channels(){
   if(state.selected===13){
     stroke(returnPath,'#6ffde8',.47,1.6)
     ctx.setLineDash([64,1500])
     ctx.lineDashOffset=-time*85
     stroke(returnPath,'#b5fff6',.9,3)
     ctx.setLineDash([])
   }
   for(let j=0;j<7;j++){
     const col=['#94e2ff','#ffe399','#cbbafd','#84ffee','#8cabff','#f4b3ff','#fbc478'][j]
     const x=102+j*17,top=136+j*9,bottom=664-j*6,p=new Path2D()
     p.moveTo(x,397)
     p.lineTo(x,top+44);p.quadraticCurveTo(x,top,300,top)
     p.quadraticCurveTo(600-x,top,600-x,top+44);p.lineTo(600-x,bottom-45)
     p.quadraticCurveTo(600-x,bottom,300,bottom);p.quadraticCurveTo(x,bottom,x,bottom-45)
     p.closePath()
     stroke(p,col,.48,1.3)
     for(const sign of [-1,1]){
       const px=sign>0?x:600-x
       const dy=bottom-top-100,t=(time*.09+j*.12)%1
       const y=top+50+(sign>0?t:1-t)*dy
       glow(px,y,14,col,.45)
       const arrow=new Path2D()
       arrow.moveTo(px-4,y-sign*6);arrow.lineTo(px,y);arrow.lineTo(px+4,y-sign*6)
       stroke(arrow,col,.96,1.85)
     }
   }
 }
 // Project two oppositely oriented tetrahedra. The rear faces stay translucent.
 function star(sign,alpha){
   const theta=sign*(time*.104+.49)+(sign<0?Math.PI:0)
   const color=sign>0?'#27fff2':'#58caff'
   const vertices=[[300,362-sign*192,0]]
   for(let i=0;i<3;i++){
     const a=theta+i*tau/3
     const z=Math.sin(a)
     vertices.push([300+Math.cos(a)*173,362+sign*69+z*46,z])
   }
   const faces=[[0,1,2],[0,2,3],[0,3,1],[1,2,3]]
   for(const indices of faces){
     const [a,b,c]=indices.map(i=>vertices[i])
     const p=new Path2D()
     p.moveTo(a[0],a[1]);p.lineTo(b[0],b[1]);p.lineTo(c[0],c[1]);p.closePath()
     const depth=(a[2]+b[2]+c[2])/3+.5
     const fill=ctx.createLinearGradient(a[0],a[1],(b[0]+c[0])/2,(b[1]+c[1])/2)
     fill.addColorStop(0,color+'21');fill.addColorStop(1,color+'df')
     ctx.fillStyle=fill;ctx.globalAlpha=alpha*(.084+.15*depth);ctx.fill(p)
     stroke(p,color,alpha*(.32+depth*.32),1.3)
   }
   for(const [x,y] of vertices){glow(x,y,12,color,alpha*.4);dot(x,y,2.2,'#bdfff6',alpha)}
 }
 function shields(front){
   const sc=state.view==='shields'?1.19:state.view==='currents'?.72:1
   for(const [i,[y,w,h,col]] of orbits.entries()){
     const hot=({1:6,2:5,3:4,4:4,5:3,6:3,7:3,8:3,9:2,10:2,11:2,12:1,13:3,14:0,15:7})[state.selected]===i
     const pre=(hot?1.4:1)*(state.view==='currents'?.55:1)
     const xrad=w*sc, yrad=h*(1+.037*Math.sin(time*.7+i))
     const p=new Path2D()
     p.ellipse(300,y,xrad,yrad,0,front?0:Math.PI,front?Math.PI:tau)
     if(!front){
       const grad=ctx.createLinearGradient(0,y-yrad,0,y+yrad)
       grad.addColorStop(0,col+'10');grad.addColorStop(.5,col+'7f');grad.addColorStop(1,col+'eb')
       const full=new Path2D()
       full.ellipse(300,y,xrad,yrad,0,0,tau)
       ctx.fillStyle=grad;ctx.globalAlpha=pre*(state.view==='shields'?.47:.23);ctx.fill(full)
       if(hot||state.view==='shields'){
         for(let j=1;j<=4;j++)ellipse(300,y,xrad*j/5,yrad*j/5,col,.27,.8)
       }
     }
     stroke(p,col,Math.min(1,pre*(front?.85:.52)),hot?2.3:1.33)
     stroke(p,col,.12*pre,5)
     const a=time*(i%2?1:-1)*.38+i*2
     if(front===(Math.sin(a)>=0)){
       const x=300+xrad*Math.cos(a),py=y+yrad*Math.sin(a)
       glow(x,py,12,col,.53);dot(x,py,2.2,col,.98)
     }
   }
 }
 function trace(){
   const {selected,trail}=state
   for(let j=1;j<trail.length;j++){
     const [x,y]=fieldCoords[trail[j-1]-1], [u,v]=fieldCoords[trail[j]-1]
     const curve=new Path2D()
     curve.moveTo(x,y);curve.quadraticCurveTo((x+u)/2+(j%2?1:-1)*Math.abs(y-v)*.28,(y+v)/2+Math.abs(x-u)*.33,u,v)
     const shade=points[trail[j]-1].color
     stroke(curve,shade,.09,7);stroke(curve,shade,.72,1.8)
   }
   if(!selected)return
   const [x,y]=fieldCoords[selected-1],col=points[selected-1].color
   const r=38+6*Math.sin(time*.89)
   glow(x,y,r*2,col,.44)
   ellipse(x,y,r,r,col,.84,1.6)
   ellipse(x,y,r+5,r+5,col,.42,.9)
   if(selected===15)ellipse(300,400,266,280,col,.62,1.5)
 }
 // Cache the figure, dust and fixed lattice at the physical display resolution.
 // Repaint only the moving parts between view changes, including the two solids.
 function paintBase(){
   ctx=base.getContext('2d')
   ctx.setTransform(canvas.width/600,0,0,canvas.height/760,0,0)
   ctx.clearRect(0,0,600,760)
   ctx.globalCompositeOperation='lighter'
   glow(300,151,190,'#8a46ef',.13)
   glow(300,364,242,'#04bfdc',.16)
   glow(300,515,223,'#02ab9f',.07)
   glow(300,50,91,'#ffcf53',.08)
   for(const [x,y,r,a] of dust){
     if(x<10||x>590||y<8||y>750)continue
     dot(x,y,r*r*1.13+.18,r>.53?'#96c9ff':'#f5ccff',.28+.19*Math.cos(a+time*.48))
   }
   if(state.view!=='currents')network(false)
   drawBody()
   ctx=screen
   cachedView=state.view
 }
 function draw(){
   if(cachedView!==state.view)paintBase()
   ctx.setTransform(1,0,0,1,0,0)
   ctx.globalAlpha=1
   ctx.globalCompositeOperation='copy'
   ctx.drawImage(base,0,0)
   ctx.globalCompositeOperation='lighter'
   ctx.setTransform(canvas.width/600,0,0,canvas.height/760,0,0)
   if(state.view==='currents')channels()
   else network(true)
   shields(false)
   const starAlpha=state.view==='mandala'?1:state.view==='currents'?.16:.24
   star(1,starAlpha);star(-1,starAlpha)
   shields(true)
   trace()
   ctx.globalAlpha=1;ctx.globalCompositeOperation='source-over'
 }
 function loop(t){
   frame=0
   if(document.hidden||state.still)return
   if(monitor?.open||window.FloviateShare?.active){last=t;frame=requestAnimationFrame(loop);return}
   if(t-last>=(monitor?.rate===20?49:40)){
     time+=Math.min(.1,(t-last)*.001)*(1-state.dim*.93)
     last=t;draw()
     monitor?.frame(t)
   }
   // A quality change may already have scheduled a new frame via resize().
   if(!frame&&!state.still)frame=requestAnimationFrame(loop)
 }
 function refresh(changes={}){
   state={...state,...changes}
   cancelAnimationFrame(frame)
   canvas.style.opacity=1-state.dim*.7
   if(document.hidden)return
   last=performance.now();draw()
   if(!state.still)frame=requestAnimationFrame(loop)
   else monitor?.suspend()
 }
 function resize(){
   const dpr=Math.min(monitor?.dpr||2,window.devicePixelRatio||1)
   canvas.width=Math.max(1,Math.round(canvas.clientWidth*dpr))
   canvas.height=Math.max(1,Math.round(canvas.clientHeight*dpr))
   base.width=canvas.width;base.height=canvas.height;cachedView=''
   refresh()
 }
 // A replay is driven by the export timestamp. Never start an animation
 // timer or attach page listeners for offscreen canvases.
 if(offline){
   base.width=canvas.width;base.height=canvas.height
   return (changes,t)=>{
     state={...state,...changes}
     time=t
     draw()
   }
 }
 document.addEventListener('visibilitychange',()=>refresh())
 monitor?.onChange(resize)
 new ResizeObserver(resize).observe(canvas)
 resize()
 return refresh
}

// The flyer is articulated at the shoulder, wrist, hip and neck. Build the
// detailed surfaces once at retina resolution, then pose them on every frame.
const {sin,cos,hypot} = Math;
let g, atlas;
const tau=Math.PI*2;
function grad(x,y,X,Y,...colors){
  const f=g.createLinearGradient(x,y,X,Y);
  colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
  return f;
}
function shape(d,fill,stroke,w=1) {
  const p=new Path2D(d);
  if(fill){g.fillStyle=fill;g.fill(p)}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=w;g.stroke(p)}
}
function line(d,c,w=1){shape(d,null,c,w)}
function dot(x,y,r,c) {
  g.beginPath();g.arc(x,y,r,0,tau);g.fillStyle=c;g.fill();
}
function cache(fn,x0,y0,w,h,scale=2.4) {
  const c=document.createElement('canvas');
  c.width=Math.ceil(w*scale);c.height=Math.ceil(h*scale);
  g=c.getContext('2d');g.scale(scale,scale);g.translate(-x0,-y0);
  g.lineJoin='round';g.lineCap='round';fn();
  return ctx=>ctx.drawImage(c,x0,y0,w,h)
}
let seed=44;
function random(){ seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296; }
const dark='#091627', navy='#172a3c', gold='#dfa149', straw='#ffde88', rim='#fff4c1';
function bronze(x,y,a,b) {
  return grad(x,y,a,b,'#ffec9d','#c37020','#6a3722','#371e1d','#ae5c22','#d79a43','#603022');
}
function plumage(x,y,X,Y,bend,width,light=1,split=true){
  // A swept feather is parameterised along a bowed shaft. A different
  // pressure profile on each side gives the vane its asymmetric blade.
  let len=hypot(X-x,Y-y),u=(X-x)/len,v=(Y-y)/len;
  const p=(t,h=0)=>[x+t*len*u-v*h,y+t*len*v+u*h].join(' ');
  const a=p(0), b=p(1), arch=bend*1.36;
  const up='M'+a+' C'+p(.26,arch-width*.60)+' '+p(.68,arch-width*.57)+' '+b;
  const shaft=' C'+p(.72,arch)+' '+p(.31,arch)+' '+a;
  let under=' C'+p(.77,arch+width*.7)+' '+p(.36,arch+width*.69)+' '+a;
  if(split&&len>75){
    const s=width*.40;
    const q=(t,h)=>p(t,4*t*(1-t)*bend+h);
    under=' Q'+p(.955,arch*.33+s*.26)+' '+q(.857,s*.77)
      +' L'+q(.77,s*.28)+' '+q(.846,s*.87)
      +' Q'+q(.76,s*1.12)+' '+q(.70,s*1.18)
      +' L'+q(.62,s*.7)+' '+q(.69,s*1.22)
      +' Q'+p(.27,2.02*bend+width*.985)+' '+a;
  }
  const r=random(), warm=r>.48;
  const surface=light===2 ? ['#5a5a79','#a59aac',warm?'#e3c8af':'#dcbfa7','#ffe0b7','#fff4da']
            :light===1 ? ['#484967','#7c7994',warm?'#c5b8bb':'#b9b3bf','#eed9c5','#fff4d9']
            :['#354360','#53587a','#8686a4',warm?'#c5bdca':'#c9c3cb','#faeddb'];
  const underfill=grad(x,y,X,Y,...surface);
  shape(up+under+'Z',underfill,'#43426468',.8);
  shape(up+shaft,grad(x,y,X,Y,'#46527328','#ffdfc546','#fff6d763'));
  line('M'+b+shaft,grad(x,y,X,Y,'#a39ea42e','#ffe8ce8d','#fffbecf0'),width*.032);
  if(width>18){
    for(let i=0;i<8;i++){
      const t=.53+i*.046;
      const h=4*t*(1-t)*bend;
      const a=t-.10;
      line('M'+p(t,h+width*.25*4*t*(1-t))+' L'+p(a,4*a*(1-a)*bend+width*.07),i%2?'#4042701e':'#ffffe243',.68);
    }
  }
  line(up,light===2?'#fff2bcce':'#fff7df80',.87);
  if(len>148){
    const c=t=>4*t*(1-t)*bend;
    const d=.65+.15*r;
    line('M'+p(d,c(d))+' Q'+p(d+.06,c(d+.06)+2)+' '+p(d+.11,c(d+.11)+.16*width),'#ffe9c8a2',1);
    line('M'+p(d-.12,c(d-.12))+' L'+p(d-.07,c(d-.07)+.2*width),'#8a565a34',.77);
    line('M'+p(d-.04,c(d-.04))+' Q'+p(d+.04,c(d+.04)-4)+' '+p(d+.06,c(d+.06)-.22*width),'#fff9dc98',.8);
  }
}
function outer(){
  // Long primaries catch the low sun, split at the ends.
  const quills=[
    [191,-32,246,67, 4,36],[193,-37,268,58,10,36],
    [182,-31,294,53,11,35],[179,-28,316,41,16,35],
    [180,-35,342,30,19,38],[184,-39,376,19,20,38],
    [196,-37,411,5,21,33],[190,-40,443,-14,26,34],
    [196,-48,473,-36,29,37],[190,-49,491,-68,29,36],
    [187,-45,490,-95,27,32],[183,-45,500,-140,31,38]
  ];
  quills.forEach((v,i)=>plumage(...v,i>8?2:i>3?1:0));
  for(let i=0;i<10;i++){
    const a=i/9;
    plumage(166+25*a,-28-a*16,237+149*a,36-86*a**1.48,7+a*4,30-i*.58,i>6?2:1,false);
  }
  plumage(174,-27,349,-65,5,29,2,false);
  // Alula
  plumage(182,-37,290,-72,-5,22,2,false);
  plumage(162,-34,319,-91,1,19,2,false);
  plumage(161,-36,252,-64,-4,21,2,false);
}
function inner(){
  for(let i=12;i>=0;i--){
    const t=i/12;
    plumage(27+141*t,-8-37*sin(t*2.04),41+197*t,28+57*sin(t*2.35)-13*t+random()*9,-1-24*t,33-6*t,0);
  }
  for(let i=0;i<14;i++){
    const t=i/13;
    plumage(24+142*t,-7-38*sin(t*2.04),46+186*t,23+38*sin(t*2.38)-13*t+random()*12,-2-18*t,30,1,false);
  }
  for(let i=15;i>=0;i--){
    const t=i/15;
    plumage(23+135*t,-7-41*sin(t*1.89),46+163*t,10-32*t+30*sin(t*2.38)+random()*7,2-8*t,23,2,false);
  }
  for(let i=0;i<15;i++){
    const t=i/14;
    plumage(18+120*t,-6-37*sin(t*2.43),51+161*t,1-30*t+12*sin(t*1.99)+random()*4,1-6*t,23,1,false);
  }
  // Bronze leading-edge spar and gilded feather inlays.
  shape('M19,-5 Q86,-86 164,-61 Q190,-53 236,-59 Q195,-43 188,-37 Q147,-38 114,-19 Q71,4 21,5Z',bronze(83,-53,94,-7),straw,1.6);
  shape('M25,-5 C84,-73 161,-62 183,-56 C129,-50 130,-42 89,-27 Q54,-9 25,-5',grad(60,-53,75,-14,'#dcc88d','#8e8174','#33415a','#182c40'));
  line('M35,-20 Q75,-60 128,-63 Q155,-64 169,-59',rim,2.8);
  line('M21,-3 C70,-5 128,-48 164,-45 Q181,-45 219,-52','#ffce75',2);
  for(let i=0;i<8;i++){
    const t=i/7;
    const x=55+86*t,y=-28-27*t-7*sin(t*3.14);
    line('M'+x+' '+y+' q10 -5 23 -6',rim,1.1);
  }
  for(let i=0;i<4;i++)plumage(152-i*10,-48+i*5,249-i*17,-55+i*11,-1+i,16,2,false);
  for(let i=0;i<7;i++)plumage(70+i*8,-28-i*2,100+i*12,-25-i*5,-4,12,2,false);
  // The forearm, fitted into the gliding brace.
  shape('M22,-14 L52,-16 Q68,-8 86,-20 L122,-32 Q147,-37 160,-42 Q158,-44 164,-40 L167,-37 Q170,-35 167,-33 Q159,-28 152,-27 Q144,-25 141,-27 Q138,-24 127,-21 L94,-5 Q87,6 61,5 L32,14Z',grad(74,-17,84,6,'#ab8e62','#15384a','#122339','#08182b','#4c3741'),dark,.7);
  line('M51,-13 L67,-12 L97,-22 L120,-31 L153,-38',straw,1.9);
  shape('M136,-33 L152,-41 L148,-28 L140,-24Z',bronze(136,-37,143,-25),gold,.86);
  line('M144,-38 L138,-28 M149,-39 L145,-26',straw,1.1);
  line('M156,-39 L161,-40 L165,-38 M156,-36 L165,-36 M155,-34 L164,-34 M155,-32 L162,-32','#9a775e',.9);
  shape('M83,-16 L109,-21 L131,-37 L138,-30 L125,-20 L94,-7Z',bronze(107,-29,114,-13),gold,.9);
  line('M89,-10 L112,-18 L128,-30',straw,1.4);
  shape('M24,-15 Q42,-36 72,-40 L58,-28 Q77,-26 107,-42 L83,-24 L59,-11 Q42,2 24,4Z',bronze(49,-32,57,0),straw,1.4);
  shape('M35,-9 Q47,-22 66,-24 L86,-31 Q62,-15 35,-9',navy,gold,1.4);
  for(let i=0;i<5;i++){
    dot(75+i*3,-10+i*2,1.65,gold);
    dot(75+i*3,-10+i*2,1,rim);
  }
}
function upper(){
  // The tapered flying coat flares into a split overskirt.
  shape('M-11,-29 L11,-29 L17,-18 L33,-14 Q41,-9 32,12 C24,24 20,28 20,38 L24,55 L29,75 L0,94 L-29,75 L-24,55 L-20,38 Q-22,25 -32,12 Q-41,-9 -33,-14 L-17,-18Z',grad(-35,5,35,7,'#5d7983','#14354a','#08172b','#0a283a','#0f1c32','#354e5e','#c68446'),dark,1);
  for(const s of [-1,1]){
    g.save();g.scale(s,1);
    // Pauldrons and rays around the dorsal stone.
    shape('M18,-15 Q29,-23 39,-15 L44,-4 L35,-5 L34,5 L23,-1Z',bronze(30,-20,25,-3),straw,1);
    line('M21,-13 L34,-12 L41,-6',rim,1.3);
    shape('M10,20 L26,9 L19,26 L13,34Z',grad(15,17,20,30,'#405f6a','#1c3d50','#081829'));
    shape('M2,4 Q13,0 22,-11 L34,-11 L28,-2 L9,10Z',bronze(10,-8,16,6),gold,.8);
    line('M10,3 Q21,-2 26,-8 L32,-9',rim,1.2);
    line('M5,15 Q20,8 30,0 M6,19 L21,11 M0,37 L13,28',gold,1.1);
    shape('M1,41 L21,40 L25,56 Q30,76 40,91 L27,89 L12,111 L8,92 L1,98 Z',grad(0,65,34,62,'#07192a','#10334c','#164d60','#0b3244','#9b7652'));
    shape('M6,52 Q9,72 9,94 L16,85 L15,90 L29,77 L13,56Z','#07192bb8');
    line('M20,52 Q24,73 35,86 L26,83 L14,104 M3,55 L10,66 L10,76','#ce9044',1.35);
    shape('M15,95 L16,78 L22,82Z',gold);
    line('M3,50 L14,57 L20,54',straw,1.2);
    g.restore();
  }
  shape('M-22,36 Q0,43 22,36 L23,47 Q0,53 -23,47Z',bronze(0,37,0,50),gold,.85);
  shape('M-7,42 L0,38 L7,42 L0,53Z',bronze(-4,38,5,52),straw,1);
  shape('M0,-6 L12,7 L0,34 L-12,7Z',bronze(-14,10,12,5),straw,1.8);
  shape('M0,-1 L7,8 L0,23 L-7,8Z',grad(0,0,0,22,'#fff4a8','#42c6d1','#12578b','#74c2e2'),dark,1.4);
  line('M-4,8 L0,4 L0,15',rim,1.1);
  // Wrap at nape.
  shape('M-19,-13 Q-27,-15 -19,-20 Q-21,-28 -14,-27 L15,-27 Q23,-25 18,-20 Q24,-10 15,-9 L0,-5Z',grad(0,-27,0,-5,'#460f27','#f5551c','#a7231e','#e13c13','#700e25'),'#59121b',1.2);
  line('M-18,-19 Q1,-11 19,-22','#ff8730',1.7);
  line('M-10,-12 Q2,-8 14,-15','#ff6422',1.5);
}
function head(){
  // Warm translucent ears, dark hair picked out against the sun.
  shape('M-17,-39 Q-22,-41 -18,-31 L-13,-28 L-11,-23 Q0,-17 12,-23 L15,-30 Q22,-33 18,-40Z',grad(-18,-38,18,-31,'#ffaa52','#582e24','#251528','#48201b','#e47830'),'#db8444',.7);
  shape('M-18,-35 Q-20,-41 -16,-49 L-20,-48 Q-18,-54 -10,-56 L-15,-57 Q-9,-60 -5,-58 L-6,-62 Q0,-59 4,-61 L2,-64 Q9,-63 13,-56 Q20,-54 19,-46 L22,-49 Q21,-44 18,-41 L18,-32 L14,-36 Q14,-28 17,-26 L11,-27 L10,-20 L6,-21 L4,-17 L0,-21 L-4,-19 L-9,-24 L-14,-23 L-13,-31 L-17,-28Z',grad(-7,-62,0,-21,'#a1592e','#352633','#151725','#09101e','#080e16'),'#341e23',.65);
  line('M-18,-35 Q-20,-41 -16,-49 L-20,-48 Q-18,-54 -10,-56 L-15,-57 Q-9,-60 -5,-58 L-6,-62 Q0,-59 4,-61 L2,-64 Q9,-63 13,-56 Q20,-54 19,-46',straw,1.5);
  for(let i=0;i<34;i++){
    const x=random()*34-17, y=-59+random()*21+x*x*.023;
    const d=(x<0?-1:1)*random()*6;
    line('M'+x+' '+y+' q'+-d+' 5 '+(d*.5-1)+' '+(6+random()*8),y<-53?'#fac17a6e':i%2?'#c587611c':'#050e1799',.3+random()*1.2);
  }
  shape('M-17,-40 Q-14,-53 -5,-54 Q-12,-50 -17,-40 M-13,-37 Q-5,-42 -5,-56 Q-1,-40 -13,-37','#fdb87829');
}
function leg(){
  // Hip, knee plate, greave and foreshortened heel.
  shape('M2,46 L23,45 L22,70 Q24,82 16,103 L18,112 Q21,114 23,124 L22,139 L21,162 Q25,168 24,183 Q18,194 11,188 L11,170 Q9,167 11,159 L9,145 Q4,134 6,121 L5,108 L3,91 L0,68Z',grad(5,100,22,99,'#07101f','#243749','#161e2a','#0a1222','#3e4144'),dark,1.8);
  shape('M6,109 L12,114 L18,110 L19,118 L6,120Z',bronze(7,112,19,112),gold,.9);
  line('M9,120 L13,124 L18,121 M7,124 L12,129 L20,125 M17,134 L18,148',gold,1.1);
  shape('M9,142 L16,157 L14,165 L11,165Z','#070f1b');
  line('M11,157 Q16,161 21,157 M10,161 L14,164 L22,162',gold,1);
  shape('M12,169 Q16,166 21,168 Q27,179 24,186 L20,191 L13,191 L10,187Z','#0c121f','#344153',1);
  shape('M11,187 L17,185 L24,186 L21,191 L14,191Z','#512e26');
  line('M13,172 L21,171 M12,186 L21,184','#975d30',1);
}
function scarf(ctx,t,bank,boost){
  // A ribbon trails the neck. Width depends on twist and the trailing edge
  // accumulates phase delay as a pulse travels along the cloth.
  const phase=t*2.62, reach=1+.22*boost+.16*bank;
  const n=34, left=[],right=[],glint=[];
  for(let i=0;i<=n;i++){
    const u=i/n, a=phase-8.6*u;
    const x=-13-(111*u+30*u*u+6*sin(a)*u)*reach;
    const y=-16+112*u-53*u*u+17*u*sin(a)+6*u*sin(a*.46+u)-9*boost*u+24*bank*u*u;
    const width=(.58+.42*cos(phase*.71-u*10))*7+1.5+2*(1-u);
    const hx=(.40-.64*u)*width;
    left.push([x-hx,y-.85*width]);right.push([x+hx,y+.85*width]);glint.push([x+hx*.36,y+.32*width]);
  }
  function draw(r,c){
    ctx.beginPath();for(let a of r)ctx.lineTo(...a);ctx.fillStyle=c;ctx.fill();
  }
  function silk(...colors){
    const f=ctx.createLinearGradient(-13,0,-148*reach,0);
    colors.forEach((c,i)=>f.addColorStop(i/(colors.length-1),c));
    return f;
  }
  const V=[.5*(left[n-2][0]+right[n-2][0]),.5*(left[n-2][1]+right[n-2][1])];
  draw([...left,V,...right.slice().reverse()],silk('#6c151a','#d9240f','#ee5711','#ad0d13','#fa4214','#ac1320'));
  draw([...left,V,...glint.reverse()],silk('#f84e0f','#fd7e14','#e8340b','#ff5e0c','#fc4e14','#ee2818'));
  ctx.lineWidth=1.35;ctx.strokeStyle='#ffad3ecc';ctx.beginPath();left.forEach(a=>ctx.lineTo(...a));ctx.stroke();
}
function bake(){
  atlas={outer:cache(outer,144,-156,366,237),inner:cache(inner,0,-84,271,192),upper:cache(upper,-64,-48,128,190),leg:cache(leg,-20,30,74,177),head:cache(head,-40,-80,80,70)};g=null;
}
export function drawFlyer(ctx,cx,cy,span,time=0,bank=0,pitch=0,boost=0,wings=null){
  if(!atlas)bake();
  ctx.save();ctx.translate(cx,cy);ctx.scale(span/1000,span/1000);
  ctx.rotate(bank*.48);
  const t=time, beat=sin(t*7.4), stretch=sin(1.72*t);
  for(const side of [-1,1]){
    ctx.save();ctx.scale(side,1);
    // Mirrored wing coordinates: a positive local angle lowers the tip.
    // Banking drives the upper spar; climbing mostly flexes the primaries.
    const hand=side<0?wings?.left:wings?.right;
    const roll=wings?side*(hand?.x??0):bank*side;
    const lift=wings?(hand?.y??0):pitch;
    const drive=wings?(hand?.boost??0):boost;
    const shoulder=.016*stretch-(wings ? .055 : .025)*lift
      +(wings ? .135 : .016)*roll+.15*drive*beat;
    if(wings)ctx.translate(28,-5);
    ctx.rotate(shoulder);
    ctx.scale(1-.052*roll-.026*drive,1+lift*.09);
    if(wings)ctx.translate(-28,5);
    ctx.save();
    const wrist=.02*sin(1.72*t-1)+.13*drive*sin(t*7.4-.8)
      +(wings ? .045*roll-.18*lift : 0);
    ctx.translate(184,-42);
    ctx.rotate(wrist);
    // Keep the wrist hinge joined even at full bank with a power stroke.
    const sweep=wings ? .92*wrist+.15*roll : 1.65*wrist+.21*bank;
    ctx.scale(cos(sweep),1+.05*beat*drive+(wings ? .105*lift : 0));
    ctx.translate(-184,42);
    atlas.outer(ctx);ctx.restore();
    atlas.inner(ctx);
    if(wings && drive>.01){
      // Light follows the pinching hand's cuff, independently of body speed.
      ctx.save();
      const halo=ctx.createRadialGradient(146,-32,0,146,-32,37);
      halo.addColorStop(0,'#fff');
      halo.addColorStop(.22,'#99feffed');
      halo.addColorStop(1,'#44ddff00');
      ctx.globalAlpha*=drive*(.84+.16*beat);
      ctx.fillStyle=halo;ctx.fillRect(109,-69,74,74);
      ctx.restore();
    }
    ctx.restore();
  }
  ctx.save();ctx.scale(1,1-.115*pitch-.12*boost);
  for(const side of [-1,1]) {
    ctx.save();ctx.scale(side,1);ctx.translate(10,49);
    ctx.rotate(-.065-.036*side+.135*bank*side+.035*sin(t*2.2+side));
    ctx.scale(1,.925+.065*side+.023*sin(t*2.2+side));
    ctx.translate(-10,-49);atlas.leg(ctx);ctx.restore();
  }
  atlas.upper(ctx);ctx.restore();
  ctx.save();ctx.translate(bank*3,4*pitch);ctx.rotate(-.21*bank);
  atlas.head(ctx);ctx.restore();
  // A pulse crosses the faceted gem when accelerating.
  if(boost>.01){
    ctx.save();
    const cy=9-pitch;
    const light=ctx.createRadialGradient(0,cy,0,0,cy,35);
    light.addColorStop(0,'#ffffff');light.addColorStop(.25,'#96faffab');light.addColorStop(1,'#54eeff00');
    ctx.globalAlpha*=boost*(.75+.22*beat);
    ctx.fillStyle=light;ctx.fillRect(-36,cy-36,72,72);ctx.restore();
  }
  scarf(ctx,t,bank,boost);
  ctx.restore();
}

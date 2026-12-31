// All illustrations are local SVGs. Only the flower and a slow breathing
// pulse loop, leaving each interaction independent of the narration clock.
import {angles} from './practices.mjs'

const round = n => Math.round(n * 10) / 10
const point = (radius, angle) => {
  const a = angle * Math.PI / 180
  return [round(radius * Math.sin(a)), round(-radius * Math.cos(a))]
}
const series = (n, make) => Array.from({ length:n }, (_, i) => make(i)).join('')
const shine = (x,y,size,color='#fff3c6') =>
  `<path transform="translate(${x} ${y}) scale(${size})" fill="${color}" d="M0-1 Q.06-.06 .78 0 Q.06 .06 0 1 Q-.06 .06-.78 0 Q-.06-.06 0-1"/>`
const dot = (x,y,r,c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`
const ring = (r,color,offset=0) => `<circle cy="${offset}" r="${r}" fill="none" stroke="${color}"/>`
const radial = (name,c) => `<radialGradient id="${name}"><stop stop-color="${c}"/><stop offset=".28" stop-color="${c}" stop-opacity=".36"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`

function stars(w,h,n) {
  let seed = 314
  const rand = () => ((seed = seed*16807 % 2147483647)/2147483647)
  return series(n,i => {
    const x=round((rand()-.5)*w),y=round((rand()-.5)*h)
    return i%25===0 ? shine(x,y,2+4*rand()) : dot(x,y,round(.35+rand()*.85),['#fff5d17d','#dfe2ff59','#e4f8ffbb'][i%3])
  })
}

const wing = `<path fill="#fff1ca" d="M-76-14 -12-3 0-10 12-3 76-14 18 5 0 19-18 5Z"/>
<path fill="#d4a26b" d="M-76-14 -8 3 0 19-18 5ZM76-14 8 3 0 19 18 5Z"/>
<path fill="#fdc280" d="M-8 3 0-10 8 3 0 19Z"/>`
export function thumb({tone,id}) {
  const art = {
    click: `<path stroke="${tone}" stroke-width="1.2" fill="none" stroke-dasharray="1 4" d="M-21 12Q-7 9 1-1T19-14"/>${dot(-17,11,2,tone)}${dot(-8,6,3,tone)}${dot(1,-2,4,tone)}${shine(12,-11,11)}`,
    bloom: series(12,i=>`<ellipse rx="5.1" ry="11" cy="-10" transform="rotate(${30*i})" stroke="${i%2?tone:'#fff0c6'}" opacity=".86"/>`)+dot(0,0,3,'#ffe2b3'),
    flight: `<g transform="rotate(-12) scale(.305)">${wing}</g>${shine(6,-14,5)}`,
    focus: series(5,i=>ring(8+i*2.5,tone,5-i*2.7))+shine(0,4,6)
  }
  return `<svg class="thumb" aria-hidden="true" viewBox="-31 -31 62 62"><defs>${radial('th-'+id,tone)}</defs>
  ${dot(0,0,30,tone+'0b')}<g opacity=".29">${dot(0,0,31,'url(#th-'+id+')')}</g>${ring(29,tone+'28')}${art[id]}</svg>`
}

// Repeated turns produce a rosette. Several nested strokes give a petal its ribs.
function leaf(id) {
  return `<g id="${id}" fill="none">
  ${series(9,i=>{
    const a=18+3.9*i, h=112-i*2.3
    return `<path d="M0 0 C${-a} -50 ${-a*.58} ${-h} 0 ${-h-41} C${a*.58} ${-h} ${a} -50 0 0Z"
          stroke="url(#${id}ink)" stroke-width="${i===0?1.45:.78}" opacity="${i===0?.83:.35}"/>`
  })}${dot(0,-153,1.65,'#ffeeca')}${dot(0,-153,7,'url(#'+id+'sun)')}</g>`
}

const flowerDefs = id => `<defs>
${radial(id+'sun','#ffdb9d')}${radial(id+'pool','#5553ab')}${radial(id+'cyan','#48c6d6')}
<linearGradient id="${id}ink" x1="0" x2="0" y1="0" y2="-153" gradientUnits="userSpaceOnUse">
 <stop stop-color="#ffd994"/><stop offset=".23" stop-color="#f2acbb"/><stop offset=".54" stop-color="#be9bfd"/><stop offset=".79" stop-color="#80dcf3"/><stop offset="1" stop-color="#baffde"/>
</linearGradient>${leaf(id)}</defs>`
const haze = id => `<g opacity=".56">${dot(0,0,220,'url(#'+id+'pool)')}</g>
 <g opacity=".33">${dot(0,0,175,'url(#'+id+'cyan)')}</g>`
const core = id => `<g class="gentle">${dot(0,0,42,'url(#'+id+'sun)')}${shine(0,0,24,'#fff8dc')}${dot(0,0,5,'#fffde8')}</g>`
export const petal = (a,id='petal') => `<use href="#${id}" transform="rotate(${a})"/>`
export function hero(){
  return `<svg viewBox="-286 -197 572 394">${flowerDefs('homeLeaf')}
   ${haze('homeLeaf')}${stars(530,348,140)}
   ${ring(172,'#a0f3de26')}${ring(178,'#abcbff17')}
   ${series(36,i=>dot(...point(172,i*10),i%3===0?1.9:.9,i%3===0?'#ffe6b7':'#bed6ff'))}
   ${shine(172,0,9)}${shine(-172,0,9)}
   <g class="turning">
     ${angles(15,24).map(a=>petal(a,'homeLeaf')).join('')}
     <g transform="scale(.76) rotate(7.5)">${angles(15,24).map(a=>petal(a,'homeLeaf')).join('')}</g>
     <g transform="scale(.47) rotate(15)">${angles(30,12).map(a=>petal(a,'homeLeaf')).join('')}</g>
   </g>${core('homeLeaf')}
  </svg>`
}

function landscape(){
  return `<defs>${radial('horizon','#6559b2')}${radial('spark','#a6fff0')}${radial('sun','#ffd58d')}
    <linearGradient id="skyFade"><stop stop-color="white" stop-opacity="0"/><stop offset=".15" stop-color="white"/><stop offset=".85" stop-color="white"/><stop offset="1" stop-color="white" stop-opacity="0"/></linearGradient>
    <mask id="haze"><path fill="url(#skyFade)" d="M-300-150h600v300h-600z"/></mask></defs>
    <g mask="url(#haze)">
     <ellipse cy="46" rx="340" ry="143" fill="url(#horizon)" opacity=".48"/>
     ${stars(580,252,112)}
     ${series(7,i=>{
       const points=series(121,j=>`${j===0?'M':'L'}${j*5-300} ${round(92+i*8-35*Math.abs(j-60)/60-14*Math.sin(j*.12+i*.55)-5*Math.cos(j*.2+i*.8))}`)
       return `<path d="${points}V160H-300Z" fill="hsl(${235-i*2} 43% ${31-i*3.4}%)" stroke="#a6cdff48" stroke-width=".85"/>`
     })}
    </g>`
}
export function picture(kind){
  if(kind==='bloom')return `<svg viewBox="-241 -172 482 344" aria-hidden="true">${flowerDefs('petal')}${haze('petal')}${stars(450,302,70)}
   <g id="petals">${angles(30,12).map(a=>petal(a)).join('')}</g>${core('petal')}</svg>`
  if(kind==='focus')return `<svg viewBox="-250 -160 500 320" aria-hidden="true"><defs>${radial('light','#b1c7ff')}</defs>
   ${stars(460,290,92)}<g class="gentle">
   ${series(19,i=>`<circle r="${32+i*5.3}" cy="${37-i*2}" fill="none" stroke="hsl(${176+i*5} 96% 82%)" opacity="${.8-i*.03}"/>`)}
   ${dot(0,37,62,'url(#light)')}${shine(0,37,18)}</g></svg>`
  if(kind==='click')return `<svg viewBox="-260 -140 520 280" aria-hidden="true">${landscape()}
   <path stroke="#b4ffe48c" stroke-dasharray="3 7" stroke-width="1.4" d="M-190 28 190-60"/>
   ${dot(190,-60,67,'url(#sun)')}${shine(190,-60,24)}
   <g id="trail"></g><g id="orb" transform="translate(-190 28)"><g class="gentle">
   ${dot(0,0,46,'url(#spark)')}${ring(15,'#bcffee77')}${dot(0,0,8,'#eafff7')}</g></g></svg>`
  return `<svg viewBox="-260 -140 520 280" aria-hidden="true">${landscape()}
   ${dot(0,-61,80,'url(#sun)')}${dot(0,-61,25,'#ffe9bd')}
   <path d="M-195-80v138m390 0V-80" stroke="#ffdfa57a" stroke-dasharray="3 7"/>
   <g id="glider">${wing}</g></svg>`
}

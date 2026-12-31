// FLOV1 is a length-delimited UTF-8 score followed by the selected audio.
// Rebuild an allow-listed object. Never use links, markup or scripts from the file.
const magic='FLOV1', maxHeader=6*1024*1024, maxFile=480*1024*1024
function valid(test){if(!test)throw Error('Invalid or incomplete replay')}
const str=(v,n)=>{valid(typeof v==='string'&&v.length<=n);return v}
const num=(v,lo,hi)=>{valid(Number.isFinite(v)&&v>=lo&&v<=hi);return v}
const select=(v,choices,fallback)=>choices.includes(v)?v:fallback
function point(n){valid(Number.isInteger(n));return num(n,1,15)}
const color=v=>Array.isArray(v)&&v.length===3?v.map(x=>num(x,0,255)):undefined
export async function clean(r){
  const kind=select(r.kind,['voice','conversation','mandala','home','flight'])
  valid(kind)
  const duration=num(r.duration,.01,5000),v=r.visual||{}
  valid(Array.isArray(r.cues)&&r.cues.length<=9000)
  const cues=r.cues.map(c=>({
    start:num(c.start,0,duration+.1),end:num(c.end,c.start,duration+.1),
    label:str(c.label||'',220),text:str(c.text||'',4000),color:color(c.color),
    point:c.point?point(c.point):0,view:select(c.view,['mandala','currents','shields']),
    light:select(c.light,['vision','still','dialogue','breath','affirm','sound']),scene:!!c.scene
  })).sort((a,b)=>a.start-b.start)
  let visual={feel:select(v.feel,['joy','belong','relief'],'relief'),place:select(v.place,['lake','rain','snow','none'],'none'),
    still:!!v.still,rest:!!v.rest,duration,trail:Array.isArray(v.trail)?v.trail.slice(0,6).map(point):[]}
  if(kind==='flight'){
    if(!window.cleanFlightReplay)await import('./flight/share-flight.js')
    visual=window.cleanFlightReplay(v,duration)
  }
  return {kind,title:str(r.title,150),duration,visual,cues,requiresCaptions:!!r.requiresCaptions}
}
async function soundType(audio){
  if(!audio)return ''
  const b=new Uint8Array(await audio.slice(0,12).arrayBuffer())
  const s=String.fromCharCode(...b)
  if(s.startsWith('RIFF')&&s.slice(8)==='WAVE')return 'audio/wav'
  if(s.startsWith('ID3')||(b[0]===255&&(b[1]&224)===224))return 'audio/mpeg'
  throw Error('The replay audio is missing or unsupported.')
}
export async function pack(session,audio){
  const header=new TextEncoder().encode(JSON.stringify({...await clean(session),mime:await soundType(audio),audioBytes:audio?.size||0}))
  valid(header.length<=maxHeader&&header.length+(audio?.size||0)+9<=maxFile)
  const len=new Uint8Array(4)
  new DataView(len.buffer).setUint32(0,header.length)
  return new Blob([magic,len,header,...(audio?[audio]:[])],{type:'application/octet-stream'})
}
export async function unpack(file){
  valid(file.size>10&&file.size<=maxFile)
  const start=new Uint8Array(await file.slice(0,9).arrayBuffer())
  valid(String.fromCharCode(...start.slice(0,5))===magic)
  const n=new DataView(start.buffer).getUint32(5)
  valid(n>0&&n<=maxHeader&&9+n<=file.size)
  const raw=JSON.parse(await file.slice(9,9+n).text())
  valid(raw.audioBytes===file.size-9-n)
  const session=await clean(raw)
  const audio=file.size>9+n?file.slice(9+n,file.size,raw.mime):null
  valid(raw.mime===await soundType(audio))
  return {...session,audio:async()=>audio,imported:true,privateItems:['The contents of this shared replay'],
    info:'Only reshare with the creator’s permission.'}
}

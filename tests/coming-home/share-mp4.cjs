const source=require('node:fs').readFileSync(require('node:path').join(__dirname,'../../web/public/coming-home/share-mp4.js'),'utf8')
const check=(test,message)=>{if(!test)throw Error(message)}
let closed=0,created=0,active=0
class Frame{
  constructor(source,props){Object.assign(this,props||source);created++}
  close(){closed++}
}
class Encoder{
  static async isConfigSupported(){return {supported:true}}
  constructor({output}){this.send=output;this.encodeQueueSize=0;active++}
  configure(config){this.video=!!config.avc}
  encode(f,opt){
    const bytes=this.video?[1,2,3]:[4,5]
    this.send({timestamp:f.timestamp,type:opt?.keyFrame?'key':'delta',byteLength:bytes.length,
      copyTo:dst=>dst.set(bytes)},this.video?{decoderConfig:{description:new Uint8Array([1,66,224,31])}}:{})
  }
  async flush(){}
  close(){active--;this.state='closed'}
}
const env={Blob,VideoEncoder:Encoder,AudioEncoder:Encoder,AudioData:Frame,VideoFrame:Frame,OfflineAudioContext:class{},
  document:{createElement:()=>({getContext:()=>({save(){},restore(){}})})},performance:{now:()=>0}}
const {pcm,encode}=new Function(...Object.keys(env),source.replaceAll('export async','async')+'\nreturn {pcm,encode}')(...Object.values(env))
async function run(){
  const wav=new Uint8Array(44+2*24000*2),v=new DataView(wav.buffer)
  v.setUint32(0,0x52494646);v.setUint32(8,0x57415645);v.setUint32(36,0x64617461)
  v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,24000,true);v.setUint16(34,16,true)
  v.setInt16(44+48000,16384,true)
  let maxRead=0
  const audio={slice:(begin,end)=>{maxRead=Math.max(maxRead,end-begin);return {arrayBuffer:async()=>wav.slice(begin,end).buffer}}}
  const samples=await pcm(audio,1,.25)
  check(samples[0]===.5&&samples[1]===.25&&maxRead<13000,'PCM clip trim')
  const times=[]
  const file=await encode({audio,start:1,duration:.25,draw:(ctx,t)=>times.push(t)})
  check(times.length===6&&times[0]===1&&times[5]===1+5/24,'video clock')
  const bytes=new Uint8Array(await file.arrayBuffer()),view=new DataView(bytes.buffer)
  const types=String.fromCharCode(...bytes)
  const first=types.indexOf('stco'),second=types.indexOf('stco',first+1),mdat=types.indexOf('mdat')+4
  check(file.type==='video/mp4'&&types.includes('avcC')&&types.includes('mp4a')&&types.includes('esds'),'sample descriptions')
  check(view.getUint32(first+12)===mdat&&view.getUint32(second+12)===mdat+18,'chunk positions')
  check(bytes.length===mdat+18+24&&bytes[mdat]===1&&bytes[mdat+18]===4,'track payload')
  let failed=false
  try{await encode({duration:.25,draw(){throw Error('stop')}})}catch(e){failed=e.message==='stop'}
  check(failed&&active===0&&created===closed,'resource cleanup')
  console.log('MP4 clock, sample tables, PCM trimming and encoder cleanup passed')
}
run().catch(e=>{console.error(e);process.exitCode=1})

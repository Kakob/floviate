const {readFileSync}=require('node:fs')
const {join}=require('node:path')
function source(name){return readFileSync(join(__dirname,'../../web/public/coming-home',name+'.js'),'utf8')}
const narrate=source('narrate'),conversation=source('conversation')
const check=(condition,why)=>{if(!condition)throw Error(why)}
const documentStub={addEventListener(){}}
const feelings={joy:{name:'Joy',color:[255,224,90]},belong:{name:'Belonging',color:[100,200,130]}}
const phrases={help:'I can help.'}
const lib={
  get:x=>x==='listen'?{text:'I hear you.',feel:'joy'}:x,
  isDevice:x=>x.kind==='device'
}
const voice=new Function('document','feelings','phrases',narrate+'\nreturn narrationReplay')(documentStub,feelings,phrases)
const dialogue=new Function('document','feelings','ConversationLibrary',conversation+'\nreturn conversationReplay')(documentStub,feelings,lib)
async function run(){
  const blob={sample:'mixed WAV'}
  const omit=x=>check(!JSON.stringify(x).includes('PRIVATE'),'unexpected metadata')
  const full={blob,feel:'joy',place:'lake',recordedSeconds:17,duration:45,id:'PRIVATE',response:{key:'help',reason:'PRIVATE'},replyAt:20,replyEnd:24,ambience:true}
  const a=voice(full,7)
  check(await a.audio()===blob&&a.position===7&&a.duration===45,'voice audio or timing')
  check(a.privateItems.length&&a.visual.place==='lake','voice content notice or background')
  check(a.cues.find(c=>c.text==='I can help.'&&c.start===20&&c.end===24),'companion timing')
  check(a.cues.at(-1).end===45,'voice padding')
  omit(a)
  const b=voice({...full,ambience:false,response:null},0)
  check(!b.cues.some(c=>c.text)&&b.visual.place==='none','silent background')
  const turns=[{blob:'PRIVATE',reply:'listen'},{blob:'PRIVATE',reply:{kind:'device',name:'PRIVATE',voice:'PRIVATE',text:'Come sit with me.',feel:'belong'}}]
  const data={blob,start:10,end:31,duration:41,name:'PRIVATE',cues:[{turn:0,start:11,end:15,role:'me'},{turn:0,start:16,end:18,role:'reply'},{turn:1,start:19,end:21,role:'me'},{turn:1,start:22,end:29,role:'reply',speech:turns[1].reply}]}
  const guide={visual:{feel:'joy',place:'rain'},privateItems:['personal note'],cues:[{start:0,end:10,label:'Before'},{start:10,end:20,label:'After'}]}
  const x=dialogue(data,turns,'snow',11,guide)
  check(x.cues.length===6&&x.cues[0].end===10&&x.cues[5].start===31&&x.cues[5].end===41,'guide offset')
  check(x.cues[2].text==='I hear you.'&&x.cues[4].text==='Come sit with me.'&&x.cues[4].start===22,'captioned replies')
  check(x.requiresCaptions&&x.privateItems.includes('personal note')&&x.privateItems.length===3,'private data confirmation')
  check(x.position===11&&x.duration===41&&x.visual.place==='rain'&&await x.audio()===blob,'guide mix')
  check(guide.cues[1].start===10,'source timeline mutated')
  omit(x)
  const solo=dialogue({...data,start:0,cues:data.cues.slice(0,2)},turns.slice(0,1),'snow',0)
  check(solo.visual.place==='snow'&&!solo.requiresCaptions&&solo.privateItems.length===1&&solo.cues.length===2,'solo conversation')
  omit(solo)
  console.log('Voice replay, companion cues, solo and embedded exchanges, privacy and device captions passed')
}
run().catch(error=>{console.error(error);process.exitCode=1})

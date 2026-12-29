// Recorded cues are always scoped to a single piece. A pair in one cue is
// inseparable, even if the listener moves that piece across the story.
const guideChoices={
  arrive:['room','phone','time','palms','weight','ease+rhythm','c6','j11'],
  breath:['one','ease+rhythm','h0','h1+h2','h3','h5','h6','h7','h8','h9','h11','h12','h13','h14','hands_4+hands_5','jh1','jh3'],
  journey:['j0+j1','j3+j4','j5','j7+j9','j10','j11','j12'],
  release:['r0','r1','r2','r3','r4','r5','r6','r8','r9','r10+r11','open','weight'],
  listen:['l0','l1','l2+l3','l5+l6','l7','l8+l9','l10','l11','l12','last+voice'],
  message:['h13','hands_2','hands_3','turn','seat','together','laugh','best','hoping','beside','nothing','tomorrow','saving','silly'],
  return:['c0','c1','c3+c4','c5','c6','c7+c8','c9','c10','c11','move','received']
}
const passageLibrary=[
  {name:'Cool in, warm out',detail:'Sense the air, then follow a full breath.',steps:['breath:h1+h2','breath:h8']},
  {name:'Open hands',detail:'Curl on the inhale, release and rest.',steps:['breath:hands_4+hands_5','release:open','breath:h9']},
  {name:'A quieter exhale',detail:'Listen to the breath, the tide and a little silence.',steps:['breath:h7','breath:h6','still']},
  {name:'Feel the breath',detail:'Follow the movement from your ribs to your back.',steps:['breath:h3','breath:h12','breath:h5']},
  {name:'Body scan',detail:'Feet, spine, jaw, then the whole body.',steps:['release:r0','release:r3','release:r5','release:r9']},
  {name:'A moment to reflect',detail:'A small detail, a word, a quiet thank you.',steps:['listen:l7','listen:l11','breath:h13']},
  {name:'Rest in the sound',detail:'Listen, leave room for quiet, then return to the breath.',steps:['sound','still','breath:h0']}
]
function passagePieces(passage){
  return passage.steps.map(s=>{
    const [kind,cue]=s.split(':')
    return {...piece(kind),...(cue?{cue,fromSet:true}:{})}
  })
}
const cueTitle={seat:'A seat for you',together:'With you',laugh:'A familiar laugh',best:'The best part',turn:'Let me help',hoping:'A little time',beside:'Come sit by me',nothing:'Nothing to fix',tomorrow:'Until tomorrow',saving:'Saved for you',silly:'Silly together',
  'h1+h2':'Cool in, warm out','hands_4+hands_5':'Curl and open','ease+rhythm':'Your own rhythm'}
function chosenGuide(kind,cue){
  if(!guideChoices[kind]?.includes(cue))return
  const entry=asVoices(kind,[cue],{})[0]
  return {...entry,title:cueTitle[cue]||entry.title,fixed:true}
}
const customContent=x=>!!(x.cue||x.clip||x.line)
const isBreath=x=>x.kind==='breath'
function plainPiece(x){
  const {cue,clip,line,...plain}=x
  return plain
}
function normalizePiece(x){
  if(!customContent(x))return x
  const piece=plainPiece(x)
  if(types[x.kind].at==null)return piece
  if(guideChoices[x.kind]?.includes(x.cue))return {...piece,cue:x.cue}
  if(typeof x.clip==='string'&&x.clip.startsWith('data:audio/wav;base64,')&&x.clip.length<=660000)piece.clip=x.clip
  if(typeof x.line==='string'&&x.line.trim())piece.line=x.line.trim().slice(0,160)
  return piece
}
function chosenPiece(x){
  if(x.cue)return chosenGuide(x.kind,x.cue)
  if(x.clip)return {title:'My voice',tracks:[['@clip/'+x.id,1,.92]],cues:x.line?[[1,types[x.kind].length-1,x.line]]:[],fixed:true}
  if(x.line)return {...readBeat(x.kind,'My words',x.line),fixed:true}
}
// Each return is self-contained. It must still make sense when an earlier
// prompt disappears, or a listener moves one line to a different chapter.
function applyGuidance(score,xs,c){
  const offsets={},breaths=xs.filter(isBreath)
  for(const x of xs){
    const i=offsets[x.kind]||0
    offsets[x.kind]=i+1
    if(x.kind==='message'&&i===c.count.message-1&&hasNote(c.p))continue
    const chosen=chosenPiece(x)
    if(chosen)score[x.kind][i]=chosen
  }
  if(!breaths.length||!(breaths.some(x=>x.spacing==='spread'||customContent(x))||runCount(xs,'breath')>1&&breaths.some(x=>x.spacing)))return
  const used=new Set(Object.entries(score).flatMap(([kind,rows])=>
    rows.flatMap(entry=>kind!=='breath'||entry?.fixed?entry?.keys||[]:[])))
  const options={
    relief:['h0','h14','h10','h5','h6','h9'],
    joy:['jh1','h1','jh3','h3','h5','h8'],
    belong:['h7','h3','h12','h8','h6','h9']
  }
  const choices=options[c.p.feel]
  const backup=['h0','h3','h5','h6','h7','h8','h9','h11','h12','h13','h14','h1','one','ease','jh3','hands_4+hands_5']
  const free=key=>key.split('+').every(k=>!used.has(k))
  let i=0
  for(const [index,x] of xs.entries()){
    if(!isBreath(x))continue
    const slot=i++
    if(score.breath[slot]?.fixed)continue
    const last=slot===breaths.length-1
    const target=slot===0?0:last?5:Math.round(5*slot/(breaths.length-1))
    const earlier=xs.slice(0,index),prior=earlier.findLast(y=>types[y.kind].at!=null&&!isBreath(y))?.kind
    const home=earlier.some(isScene)
    const eligible=key=>free(key)&&(key!=='h10'||prior==='journey'||prior==='dialogue')&&
      (key!=='jh1'||!home&&c.id==='b4')
    const candidate=[choices[target],...(c.p.feel==='relief'?['hands_4+hands_5']:[]),...choices,...backup].find(eligible)
    const key=candidate||backup[(slot*7)%backup.length]
    const entry=spokenGroup(key.split('+'),types.breath.length)
    entry.keys.forEach(k=>used.add(k))
    score.breath[slot]=entry
  }
}

// One story per visit. Each number of scenes is a cut of the same event.
// Numbers refer to the ordered lines of that story in serial.js. A + joins
// two lines within one piece, leaving the rest of its time for the listener.
const serialStories={
  r6:{
    synopsis:'Two hooks by the door. Which towel is yours?',
    image:'the corner of the warm towel',
    detail:['the water at your cuff','the folds around your fingers','the edge you reached for','the shape of your hands','the warmth held between your palms'],
    scenes:[[],['4+5'],['4','5+6'],['4','5','6+7'],['4','5','6','8+9'],
      ['4','5','6','7','8+9'],['3','4','5','6+7','8','9']],
    reflection:'@10',insight:'@11',friend:{alex:'turn',june:'turn',wren:'nothing'},farewell:'@13'
  },
  b4:{
    synopsis:'A familiar smell at the window. Four missing corners.',
    image:'the little plate behind the flour',
    detail:['the empty corners of the pan','the cupboard door','the flour on the shelf','the little plate','the ridges of the crisp edges'],
    scenes:[[],['3+6+9'],['3+4','6+9'],['3','4+5','6+9'],['3','4+5','6','7+9'],
      ['3','4','5','6','8+9'],['2+3','4','5','6','8','9']],
    reflection:'@10',insight:'@11',friend:{alex:'together',june:'together',wren:'best'},farewell:'@12'
  },
  b0:{
    synopsis:'You hear them laughing through the door. Who gets to tell the ending?',
    image:'the sound of your voice at the table',
    detail:['the table through the window','the laughter outside the door','the pause in the story','the turn of a familiar face','the sound of everyone together'],
    scenes:[[],['4+6'],['4+6','9'],['4+5','6','9'],['3+4','5','6','9'],
      ['4','5+6','7','8','9'],['3+4','5','6','7','8','9']],
    reflection:'@10',insight:'@11',friend:{alex:'laugh',june:'together',wren:'best'},farewell:'@12'
  }
}
const voicedLimits={arrive:9,breath:12,journey:10,dialogue:8,release:10,scene:6,listen:6,message:6,return:9}
function assignScenes(p,xs){
  const first=xs.find(isScene)
  if(!first)return xs
  const value=first.value||p.moment
  return xs.map(x=>isScene(x)?{...x,value,follow:x!==first}:x)
}
const subLines={
  second:['The second bag','Without a word, they come back for the other bag.','r9',0,5.75],
  accepted:['Receiving','I received it.','7',13.18,2.46],
  take:['Accept the offer','Let them take the heavier bag.','4',0,2.65],
  shoulder:['The lighter side','Notice how light that hand feels. Let your shoulder find out, too.','5',0,7.34],
  received:['I received it','I got it. I received it.','7',10,5.64],
  move:['Fingers moving','When you’re ready, let your fingers move again.','7',0,4.75],
  room:['The room around you','Notice the room around you.','return',0,3.85],
  time:['Take your time','Take your time.','return',3.9,2.45],
  palms:['Empty hands','Let both hands be empty for a moment.','0',0,3.5],
  phone:['Set it down','If you’re holding your phone, you can set it down.','0',3.8,5.76],
  weight:['The weight of your hands','Feel the weight of your hands, wherever they land.','1',0,5.8],
  ease:['Settle in','Let your breathing stay comfortable.','breathe',0,3.92],
  rhythm:['Your own rhythm','There is no rhythm to achieve.','breathe',4,4.38],
  one:['One easy breath','Let one breath come and go on its own.','1',6.8,4.34],
  open:['An open hand','Feel your fingers uncurl, one at a time.','4',3.05,6.35],
  last:['The words you needed','Now, imagine someone asking what you needed to hear today.','6',0,4.55],
  voice:['A voice you like','Let the words come in a voice you like.','6',4.85,5.75]
}
function voiceBeat(key){
  const [title,text,file,skip,len]=subLines[key]||[]
  if(file)return {title,text,track:[file,0,.86,skip,len],len}
  if(serialLines[key]){
    const [title,text,len]=serialLines[key]
    return {title,text,len,track:['serial/'+key,0,.86]}
  }
  const [name,line,length]=guideLines[key]
  return {title:name,text:line,track:['guide/'+key,0,.86],len:length}
}
function spokenGroup(ids,seconds){
  const lines=ids.map(voiceBeat), tracks=[], cues=[]
  const sum=lines.reduce((s,line)=>s+line.len,0)
  const gap=Math.min(5.4,(seconds-sum)/(lines.length+1))
  let at=Math.min(2.2,gap)
  for(const {text,track,len} of lines){
    track[1]=at
    tracks.push(track)
    cues.push([at,Math.min(seconds-.05,at+len+Math.min(gap*.7,1.8)),text])
    at+=len+gap
  }
  if(ids.includes('j7'))tracks.push(['keys',tracks[ids.indexOf('j7')][1]+2.8,1])
  if(ids.includes('j9'))tracks.push(['latch',tracks[ids.indexOf('j9')][1]+1.3,.85])
  const transfer=ids.findIndex(key=>key==='take'||key==='hands_12')
  if(transfer>=0)tracks.push(['bag',tracks[transfer][1]+1.6,.85])
  return {title:lines[0].title,keys:ids,tracks,cues}
}
// Keep the start and finish of a thought. Add its intermediate steps in
// chronological order according to how much room the listener gives it.
function develop(path,n,priority=[]){
  if(n<=0)return []
  if(n>=path.length)return path
  const keep=new Set()
  for(const key of [...priority,...path]){
    keep.add(key)
    if(keep.size===n)break
  }
  return path.filter(key=>keep.has(key))
}
function readBeat(kind,title,text){
  return {title,tracks:[],reading:true,cues:[[1,types[kind].length-1,text,true]]}
}
function asVoices(kind,path,ctx){
  return path.map(key=>{
    if(key==null||typeof key!=='string')return key
    if(phrases[key])return {
      title:{turn:'Their turn',nothing:'Nothing to fix',best:'Best part of my day',together:'With you',laugh:'A familiar laugh'}[key]||'Their reply',
      tracks:[[key,1,.8]],cues:[[1,11.35,'“'+phrases[key]+'”']]
    }
    const ids=key.replaceAll('@',ctx.id+'_').split('+')
    return spokenGroup(ids,types[kind].length)
  })
}
function arrival(n,c){
  const {deep,variation:v}=c
  const setup=c.story&&c.before('arrive','scene')?'@0':'weight'
  const start=v===1?'time':c.p.breath?'ease':'phone'
  const hands=['hands_0','hands_1']
  if(n===1)return [setup]
  if(n===2)return [start,setup]
  if(n===3)return [...hands,setup]
  const path=[start,'rhythm','palms',...(setup==='weight'?['one']:['weight']),...hands,setup]
  if(n===4)return [start,...hands,setup]
  if(n===5)return [start,'palms',...hands,setup]
  if(n===6)return [start,deep?'palms':'rhythm','weight'===setup?'one':'weight',...hands,setup]
  if(n>=8)path.splice(1,0,start==='phone'?'ease':'phone')
  if(n>=9)path.splice(2,0,'r3')
  return path
}
function breathing(n,c){
  const v=c.variation, curl='hands_4',open='hands_5'
  if(n===1)return [v===1?'h5':v===3?'h8':'h0']
  if(n===2)return [curl,open]
  const path=['h0','h1','h2','h3','h4','h7','h8',curl,open,'hands_6','h5','h9']
  const priority=[curl,open,'hands_6',v===2?'h8':'h0','h9','h5','h1','h2','h3','h4','h7']
  return develop(path,n,priority)
}
function journey(n,c){
  const {id,story,variation:v,before}=c
  // The window, rain and laughter foreshadow different events inside.
  const cue=story&&before('journey','scene')?(id==='b0'?'@2':'@1'):null
  const bags=v===1?'j3':'hands_7'
  const light=v===3?'j11':'j0'
  const window=cue&&id==='b0'?'@1':'j1'
  const atDoor=cue&&(id==='r6'||id==='b4'&&c.count.scene<6)?'@2':'j8'
  if(n===1)return [[bags,cue,'j9'].filter(Boolean).join('+')]
  if(n===2)return [[bags,cue].filter(Boolean).join('+'),'j7+j9']
  if(n===3)return [[light,bags].join('+'),[cue,'j7'].filter(Boolean).join('+'),'j8+j9']
  const ahead=cue&&id==='b0'
  const path=[light,window,'j2',bags,'j5','j6','j7',atDoor,'j9']
  if(cue)path.splice(path.indexOf(ahead?'j7':'j5'),0,cue)
  else path.splice(path.indexOf('j5'),0,'j4')
  // Short walks concentrate on the door. Long walks let the first clue
  // register before the listener sees their friend.
  const priority=[light,bags,cue||'j7','j9',ahead?window:atDoor,'j7',window,'j5','j6','j2']
  const chosen=develop(path,n,priority)
  if(n===4&&cue)chosen[3]='j7+j9'
  if(c.before('journey','dialogue')&&c.count.dialogue===1&&n>=5)chosen[chosen.length-1]='j9+hands_8'
  return chosen
}
function conversation(n,c){
  const who=doors[c.p.door].person,more=nextTalk[who]
  const specific=!c.p.legacyScore&&c.before('dialogue','scene')&&storyTalk[c.id]
  const turns=(specific||doorStory)[who]
  if(n===1){
    // A complete, tightly cut performance with the same cast as all longer cuts.
    const offer=turns[0],answer=turns[5],offset=offer.tracks[1][1]+2.37
    const tracks=[...offer.tracks.map(([id,t,g])=>[id,t-.55,g]),...answer.tracks.map(([id,t,g])=>[id,t+offset-.55,g])]
    const words=[...offer.lines,...answer.lines].map(x=>x[1])
    return [{title:'At the door with '+doors[c.p.door].name,tracks,
      cues:tracks.map(([,at],i)=>[at+.12,tracks[i+1]?.[1]||13.95,words[i]])}]
  }
  if(n===2){
    const insist=turns[1],yes=turns[5]
    const answer={title:'Asking again',tracks:[insist.tracks[0],[yes.tracks[1][0],insist.tracks[1][1],yes.tracks[1][2]]],
      lines:[insist.lines[0],[insist.lines[1][0],yes.lines[1][1]]]}
    return [turns[0],answer].map(dialogueBeat)
  }
  const indices=[[],[],[],[0,1,5],[0,1,2,5],[0,1,2,3,5],[0,1,2,3,4,5]]
  const cut=indices[Math.min(n,6)].map(i=>turns[i])
  // Shorter conversations at the table need to resolve the question
  // they open. Leave out the question about the train if it cannot fit.
  if(specific&&c.id==='b0'&&(n===3||n===4)){
    const i=n-2,lead=cut[i],reply=turns[n===3?4:3]
    cut[i]={...lead,tracks:[lead.tracks[0],[reply.tracks[1][0],lead.tracks[1][1],reply.tracks[1][2]]],
      lines:[lead.lines[0],[lead.lines[1][0],reply.lines[1][1]]]}
  }
  if(n>=7)cut.splice(specific?0:1,0,specific?more[2]:more[0])
  if(n>=8)cut.push(specific?more[3]:more[7])
  return cut.map(dialogueBeat)
}
function dialogueBeat({title,tracks,lines}){
  return {title,tracks,cues:lines.map(([at,line],i)=>[at,(lines[i+1]?.[0]||13.6)-.05,line])}
}
function release(n,c){
  const {before,id,story,count}=c
  const accepted=before('dialogue','release')&&count.dialogue>=5
  const carried=before('journey','release')||before('dialogue','release')
  const wet=story&&id==='r6'&&before('release','scene')
  const last=wet&&count.scene<6?'@3':carried?'hands_13':'r9'
  if(!carried)return develop(['r0','r1','r4','r5','r6','r8','open','r10','r11',last],n,[last,'open','r8','r4','r5','r6','r0','r1'])
  // When both speakers have already let go, stay with the imprint.
  // Otherwise finish the handoff, making room for the next image.
  const first=accepted?'r7':'hands_10'
  const towel=wet
  const transition=towel?(count.scene>=6?'second':'second+@3'):last
  if(n===1){
    if(accepted)return ['r7+'+transition]
    if(towel)return [(before('dialogue','release')?'take+hands_12+':'hands_10+take+')+transition]
    return [(before('dialogue','release')?'take':'hands_10')+'+hands_12+'+last]
  }
  if(n===2){
    const action=accepted?'r7+shoulder':'hands_10+hands_11'
    return [action,(accepted?'r8':'hands_12')+'+'+transition]
  }
  const path=accepted?['r7','r8','shoulder','r4','r5','r6','r0','r10','r11',last]:
    ['hands_10','hands_11','hands_12','r7','r8','shoulder','r4','r10','r11',last]
  const beats=develop(path,n,accepted?[first,'shoulder',last,'r8','r4','r5','r6','r0']:[first,'hands_12',last,'hands_11','r7','shoulder','r8','r4'])
  if(towel)beats[beats.length-1]=transition
  return beats
}
function scenes(n,c){
  if(!c.story){
    const extra=c.echo.continuation
    const indices=[[],[],[4],[0,4],[0,2,4],[0,1,2,4],[0,1,2,3,4]][n]
    return [null,...indices.map((i,j)=>readBeat('scene',moments[c.id].title+' · '+(j+2),extra[i]))]
  }
  const path=c.story.scenes[n].slice()
  if(c.id==='b4'&&c.variation%2&&n>=4)path.forEach((key,i)=>path[i]=key.replace(n===4?'7':'8',n===4?'8':'7'))
  if(c.id==='b0'&&!c.heardLaugh){
    if(n===1)path[0]='4+6'
    else if(n===2)path.splice(0,2,'3+4','5+6')
    else if(n===3)path.splice(0,3,'3+4','5','6')
    else if(n===4)path.splice(0,4,'3+4','5+6','7','8')
    else if(n===5)path.splice(0,5,'3+4','5','6','7','8')
    else path.splice(0,6,'3','4','5','6','7','8')
  }
  return path.map(key=>key.split('+').map(i=>'@'+i).join('+'))
}
// The first reflection belongs to the gesture the listener actually heard.
// If the scene is omitted or moved later, stay at the offer at the door.
function reflections(n,c){
  const {before,id,story,count}=c
  if(!before('scene','listen'))return develop(['l0','l1','l2','l3','l4','l11'],n,['l0','l1','l2','l3','l4'])
  let pivot=['l10']
  if(id==='r6'||id==='b4')pivot=[story.reflection]
  if(id==='b0'){
    if(count.scene===1&&c.heardLaugh)pivot=['@9']
    else if(count.scene>=3||!c.heardLaugh&&count.scene>=2)pivot=[story.reflection]
    else pivot=['l10']
  }
  const tail=['l7','l10','l11','l12','h11','h12'].filter(key=>!pivot.includes(key))
  return [...pivot,...develop(tail,n-pivot.length,['l10','l11','l7','l12','h11'].filter(key=>tail.includes(key)))]
}
function messages(n,c){
  const {story,echo,id,before,p,count}=c
  const hasScene=before('scene','message'),atScene=story&&hasScene
  const quote=atScene?story.friend[doors[p.door].person]:'turn'
  const heardTwice=c.heardLaugh&&(count.scene>1||before('listen','message')&&before('scene','listen'))
  if(echo&&hasScene){
    if(n===1&&!moments[id].reading&&!hasNote(p)){
      return [choosePhrase(p)]
    }
    const path=develop(echo.messages,n,[echo.messages[5],echo.messages[0],echo.messages[3],echo.messages[1]])
    return path.map((text,i)=>i===n-1&&hasNote(p)?null:readBeat('message','In my words · '+(i+1),text))
  }
  let insight=atScene?story.insight:'c3'
  if(atScene&&id==='b0'&&!heardTwice)insight='c11'
  const end=atScene&&id==='b0'&&!heardTwice&&quote==='laugh'?'together':quote
  const last=hasNote(p)?null:end
  if(n===1)return [hasNote(p)?null:insight]
  const words=['hands_2','hands_3',insight,'h13']
  if(n===2)return [insight,last]
  if(n===3)return hasNote(p)?[insight,'h13',last]:[insight,last,'h13']
  if(n===4)return [...words.slice(0,3),last]
  if(n===5)return [...words.slice(0,3),...(hasNote(p)?['h13',last]:[last,'h13'])]
  // The repeated words change meaning. Their answer leads into a quiet
  // thank-you. A personal recording always keeps the final slot.
  // A message before the scene answers its own offer. The full
  // reflection already invites the listener to imagine a voice.
  const answer=insight==='c3'&&!p.legacyScore?'c4':'voice'
  return [...words.slice(0,3),answer,...(hasNote(p)?['h13',last]:[last,'h13'])]
}
function closing(n,c){
  const {before,id,story,count}=c
  const after=before('scene','return')
  const laugh=c.heardLaugh&&(count.scene>=2||before('listen','return')&&before('scene','listen'))
  const fade=after&&story&&(id!=='b0'||laugh)?story.farewell:'c0'
  const hook=after&&id==='r6'?'@12':null
  if(n===1)return [fade+'+received']
  const path=[...(hook?[hook]:[]),fade,'c5','c6','move','c7','c8','c9','c10','received']
  const priority=[fade,'received',hook||'move','c5','move',c.p.returning?'c6':'c7','c7','c10','c8','c9'].filter(Boolean)
  const cut=develop(path,n,priority)
  if(count.message<4&&n>=2&&before('message','return')){
    if(n===2)cut[1]='hands_2+accepted'
    else if(!hook||n>=4)cut.splice(-2,1,'hands_2+hands_3')
  }
  return cut
}
// Follow the same sensory thread from the first breath to the closing.
// Each shorter edit keeps the setup of any line that depends on it.
// In a free arrangement, fall back to the general exercise when the
// prerequisite is missing or has been moved to later in the session.
function storyPath(k,n,c){
  const {p,id,story,count,before}=c
  if(!story||p.legacyScore||!count.scene||count[k]>6)return
  const joy=id==='b4',company=id==='b0'
  if(k==='arrive'&&before(k,'scene')){
    if(joy)return develop(['time','one','ja1','ja2','ja3','@0'],n,['@0','ja1','ja2','ja3','time'])
    if(company)return develop(['room','c6','rhythm','time','j11','@0'],n,['@0','c6','room','j11','time'])
  }
  if(k==='breath'&&before(k,'scene')){
    if(joy)return develop(['h0','h1','h2','jh1','jh2','jh3'],n,['jh1','jh3','jh2','h0','h1'])
    if(company)return develop(['one','h3','h4','h12','h7','h8'],n,['h7','one','h8','h3','h4'])
  }
  if(k==='journey'&&before(k,'scene')&&(joy||company)){
    const bags=joy?'j3':'hands_7',clue=joy?'@1':'@2'
    if(n===1)return [bags+'+'+clue+'+j9']
    if(n===2)return [bags+'+'+clue,joy?'j8+j9':'j6+j9']
    if(joy)return develop(['j0+j1','j3','j4','@1','j8','j9'],n,['j3','@1','j9','j4','j8'])
    return develop(['hands_7','j5','@1','j6','@2','j9'],n,['hands_7','@2','j9','@1','j6'])
  }
  if(k==='release'&&before(k,'scene')&&(before('dialogue',k)||before('journey',k))){
    if(joy){
      if(n===1)return ['take+jb1+jb2']
      if(n===2)return ['take+jb1','jb2+jb3']
      if(n===3)return ['take+jb1','jb2','jb3']
      return develop(['take+hands_12','jb1','jb2','r10','r11','jb3'],n,['take+hands_12','jb1','jb2','jb3','r10'])
    }
    if(company)return develop(['hands_12','r0','r1','r3','r6','r9'],n,['hands_12','r0','r9','r1','r3'])
  }
  if(!before('scene',k))return
  if(k==='listen'){
    if(id==='r6')return develop(['@10','l0','l1','l2','l3','l4'],n,['@10','l0','l1','l2','l3'])
    if(joy)return develop(['@10','jl1','jl2','jl3','l10','l11'],n,['@10','jl3','jl1','jl2','l10'])
    if(company){
      const [pivot]=reflections(1,c)
      return develop([pivot,'l7','l11','l12','last','voice'],n,[pivot,'l7','last','voice','l11'])
    }
  }
  if(k==='message'&&(joy||company)){
    // A single table scene defers the second laugh to the reflection.
    // Don't recall that laugh until both have actually been heard.
    const heardTwice=c.heardLaugh&&(count.scene>1||before('scene','listen')&&before('listen',k))
    const friend=story.friend[doors[p.door].person]
    let path
    if(joy)path=develop(['jm1','@11',friend,'jm2','h13','c9'],n,['@11',friend,'jm1','jm2','h13'])
    else if(heardTwice)path=develop(['seat','laugh','@11','h11','c1','c11'],n,['@11','seat','c11','laugh','c1'])
    else path=develop(['seat','together','h11','h13','c1','c11'],n,['c11','seat','together','c1','h13'])
    if(hasNote(p))path[n-1]=null
    return path
  }
  if(k==='return'&&n>=2){
    if(joy)return develop(['@12','jc1','jc2','c7','c8','received'],n,['@12','received','jc1','jc2','c7'])
    if(company&&c.heardLaugh&&(count.scene>=2||before('scene','listen')&&before('listen',k)))
      return develop(['@12','c5','r10','r11','c10','received'],n,['@12','received','c5','c10','r10'])
  }
}

function overflow(k,i,n,c){
  // Extra guided readings stay local, including in hour-long custom scores.
  const topics={
    arrive:['the weight of one hand','the other hand beneath it','your resting fingers','the space between your palms'],
    breath:['the start of an inhale','the curve of your fingers','the turn of the breath','the space between your fingers'],
    journey:['the light up ahead','the swing of the two bags','the pressure on your palms','the distance to the door'],
    dialogue:['the offer at the door','the sound of their voice','your first answer','the pause before you say yes'],
    release:['your fingertips','the weight leaving your hand','the line across your palm','your shoulder settling'],
    return:['your resting hands','the sounds in this room','the ground beneath you','the light around you']
  }
  const motif=c.echo?.image||c.story.image
  const focus=topics[k]||(c.count.scene?c.story?.detail||[motif,'your first glimpse of '+motif,'a detail of '+motif,'the shape of '+motif]:topics.release)
  const turns={
    listen:['What surprised you about ~?','What made you pause at ~?','What did you almost miss in ~?','Does a word come to mind for ~?','What part of ~ would you remember tomorrow?'],
    message:['I can still picture ~.','I want to keep ~ with me.','I think I’ll remember ~ tomorrow.','I can pause and think of ~.','I can take a breath and come back to ~.'],
    dialogue:['“What do you remember about ~?”','“Did you notice ~, too?”','“What was the first thing you noticed about ~?”','“Do you want to tell me about ~?”','“Can we go back to ~?”']
  }
  const steps=['Stay for a breath with ~.','What did you notice first about ~?','Notice one small change in ~.','How does your hand respond to ~?',
    'Let your attention rest on ~.','Which detail brings back ~?','What happens in your shoulders as you recall ~?',
    'How would you describe ~ in one word?','Let your breathing find its own pace as you picture ~.','Take a last look at ~.']
  const endings=['',' Take your time.',' Notice what feels different now.',' Give it another breath.',' Let your jaw relax.',' See what comes next.',' Keep the smallest detail.',' Stay a little longer.']
  if(turns[k])steps.unshift(...turns[k])
  const length=steps.length*focus.length
  const topic=focus[i%focus.length],step=steps[Math.floor(i/focus.length)%steps.length]
  const text=step.replace('~',topic)+endings[Math.floor(i/length)%endings.length]
  return readBeat(k,types[k].label+' · '+(i+1)+' of '+n,text)
}
const writers={arrive:arrival,breath:breathing,journey,dialogue:conversation,release,scene:scenes,listen:reflections,message:messages,return:closing}
function writeScore(p,xs){
  // A guided set can add a body scan or reflection anywhere. Keep those
  // independent cues out of the story's setup, handoff and resolution.
  const independent=x=>x.fromSet&&customContent(x)&&['release','listen'].includes(x.kind)
  if(!xs.some(independent))return writeStory(p,xs)
  const story=writeStory(p,xs.filter(x=>!independent(x)))
  const totals={},seen={}
  for(const x of xs)totals[x.kind]=(totals[x.kind]||0)+1
  let i=0
  return xs.map(x=>{
    const entry=independent(x)?chosenPiece(x):story[i++].entry
    const ordinal=seen[x.kind]=(seen[x.kind]||0)+1
    return {entry,ordinal,count:totals[x.kind]}
  })
}
function writeStory(p,xs){
  const count=Object.fromEntries(Object.keys(types).map(k=>[k,0]))
  const first={},last={}
  xs.forEach((x,i)=>{count[x.kind]++;first[x.kind]??=i;last[x.kind]=i})
  const before=(a,b)=>last[a]<first[b]
  const id=xs.find(isScene)?.value||p.moment
  const c={p,id,story:serialStories[id],echo:echoes[id],count,before,variation:p.variation||0,
    heardLaugh:id==='b0'&&before('journey','scene'),deep:count.scene>=4||count.dialogue>=4}
  const score={}
  if(!isClassic(p)){
    for(const [k,write] of Object.entries(writers)){
      if(!count[k])continue
      const n=Math.min(count[k],voicedLimits[k])
      const themed=storyPath(k,n,c)
      const path=asVoices(k,themed||write(n,c),c)
      if(themed)path.forEach((entry,i)=>{
        if(entry&&(i>0||!['arrive','breath','journey'].includes(k)||['ja1','h3','h1'].includes(themed[i])||themed[i]==='jh1'&&n>1))
          entry.themed=true
      })
      const more=count[k]-path.length
      if(more>0)path.splice(-1,0,...Array.from({length:more},(_,i)=>overflow(k,i,more,c)))
      score[k]=path
    }
    if(!p.legacyScore){
      applyGuidance(score,xs,c)
      varyScore(score,c)
    }
  }
  const seen={}
  let previous=''
  return xs.map(x=>{
    const k=x.kind,i=seen[k]||0,n=count[k]
    seen[k]=i+1
    let entry=score[k]?.[i]
    if(k==='sound'||k==='still'){
      const label=k==='sound'?skies[p.place].label:'Stillness'
      const names={arrive:'Settling in',breath:'Between breaths',journey:'On the way home',dialogue:'After their words',
        release:'Resting here',scene:'In the moment',listen:'Time to listen',message:'Let it land',return:'A quiet ending'}
      entry={title:n===1?label:(previous?names[previous]+' · ':'')+label+' '+(i+1),tracks:[],cues:[]}
    }else previous=k
    return {entry,ordinal:i+1,count:n}
  })
}

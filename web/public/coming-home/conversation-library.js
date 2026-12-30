// Only locally bundled clips can be previewed, saved or mixed. The named
// voices each performed the same three lines per feeling for comparison.
const ConversationLibrary = (() => {
  const collections = {
    relief: {
      prompt: 'What would you like to put down for a moment?',
      featured: ['nothing','turn','tomorrow','evening','put'],
      lines: [['talk',3,'Of course. I’ve got time.'],['door',5,'Hey. I got it.'],['door',4,'There. How does that feel?']]
    },
    joy: {
      prompt: 'What little moment would you love to share?',
      featured: ['best','laugh','silly','thing','hoping'],
      lines: [['talk',8,'I’m glad you said yes.'],['storytalk',1,'Want a hand free for something sweet?'],['storytalk',5,'I’ll take it. Come taste.']]
    },
    belong: {
      prompt: 'What would you say if you knew you were welcome?',
      featured: ['seat','beside','together','saving','key'],
      lines: [['talk',2,'I left the porch light on for you.'],['talk',4,'Do you want to talk about your day?'],['talk',7,'This. Doing nothing together.']]
    }
  }
  const voices = {featured:'Featured',june:'June',alex:'Alex',wren:'Wren'}
  const clips = new Map()
  for (const [feel,{featured,lines}] of Object.entries(collections)) {
    for(const key of featured)clips.set(key,{key,feel,voice:'featured',text:phrases[key]})
    for(const voice of ['june','alex','wren']){
      for(const [folder,n,text] of lines){
        const key=folder+'/'+voice+n
        clips.set(key,{key,feel,voice,text})
      }
    }
  }
  return {
    has:key=>clips.has(key),
    get:key=>clips.get(key),
    prompt:feel=>collections[feel].prompt,
    choices:(feel,voice)=>[...clips.values()].filter(x=>x.feel===feel&&x.voice===voice),
    voices
  }
})()

// Insert a dry conversation in a temporary copy of the current session.
// No microphone data goes into the editor's preferences or favorites.
function withConversation(timeline, after, seconds) {
  if(!Number.isInteger(after)||after<0||after>timeline.parts.length||!(seconds>0&&Number.isFinite(seconds)))throw Error('Choose a placement.')
  const start=after?timeline.parts[after-1].end:0
  const added={kind:'dialogue',title:'Your conversation',start,seconds,end:start+seconds,tracks:[['@conversation',0,1]]}
  const parts=[...timeline.parts.slice(0,after),added,...timeline.parts.slice(after).map(x=>({...x,start:x.start+seconds,end:x.end+seconds}))]
  return {parts,total:timeline.total+seconds,place:timeline.place,conversationAt:start}
}

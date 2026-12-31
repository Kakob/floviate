// Snapshot this mix once so variable takes don't change while sharing.
function homeReplay(p,timeline,rendered,preview,at){
  const parts=preview?timeline.preview:timeline.parts
  const privateItems=[], cues=[]
  let needsWords=false
  if(parts.some(x=>x.clip||x.tracks?.some(([id])=>id==='@note'||id.startsWith('@clip/'))))
    privateItems.push('Your recorded voice')
  if(parts.some(x=>x.line||(x.personal&&p.words)))privateItems.push('Your personal words')
  for(const part of parts){
    const from=preview?part.original:part.start,to=from+part.end-part.start
    const style=types[part.kind]
    const common={label:part.title,light:style.light,scene:isScene(part),
      color:isScene(part)?feelings[p.feel].color:style.rgb}
    let cursor=part.start
    const push=(end,text='')=>{
      end=Math.min(part.end,end)
      if(end>cursor)cues.push({...common,start:cursor,end,text})
      cursor=Math.max(cursor,end)
    }
    for(const [a,b,text,always] of timeline.captions){
      if(!text||a<from||a>=to||b<=a)continue
      if(always||part.reading||(part.line&&!part.clip)||(part.personal&&p.words&&!p.note))needsWords=true
      push(part.start+a-from)
      push(part.start+b-from,text)
    }
    push(part.end)
  }
  const file=preview?rendered.short:rendered.full
  const master=preview?rendered.preview:(rendered.track||p.feel+'.mp3')
  return {kind:'home',title:'I Got It · '+feelings[p.feel].name,duration:preview?timeline.brief:timeline.total,
    position:at,cues,requiresCaptions:needsWords,visual:{feel:p.feel,place:p.place},privateItems,
    info:preview?'This is your short preview. End preview to share the full arrangement.':
      needsWords?'Read-along lines appear as timed captions.':'',
    audio:async signal=>{
      if(file)return file
      if(!master)throw Error('Missing audio')
      const res=await fetch(master,{signal})
      if(!res.ok)throw Error('Could not load this meditation.')
      return res.blob()
    }}
}
;(()=>{
  if(!window.document)return
  function share(){
    if(!ready||fault||!mix)return notice('Wait for the mix to finish loading, then try again.')
    audio.pause()
    resumeAfterEdit=false
    window.FloviateShare.open(homeReplay(prefs,plan,mix,short,complete?0:audio.currentTime))
  }
  for(const b of document.querySelectorAll('[data-share-home]'))b.onclick=share
  function pick(){
    if(document.querySelector('dialog[open]'))return
    audio.pause()
    resumeAfterEdit=false
    window.FloviateShare.pick()
  }
  $('openReplayFile').onclick=pick
  function check(){if(location.hash==='#open')pick()}
  window.addEventListener('hashchange',check)
  check()
})()

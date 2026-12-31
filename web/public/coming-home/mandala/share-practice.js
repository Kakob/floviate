'use strict'
;(()=>{
  // Capture the chosen practice now. The download never references the
  // topic map, device voice IDs, other practices or live audio controls.
  function share(){
    if(playing)pause()
    const duration=point?60:seconds
    const steps=makeSteps()
    const focus=byId('topic').value.trim()
    const silent=muted&&(active||!byId('finished').hidden)
    const studioVoice=recorded()&&!silent
    const ambience=silent?'':byId('ambience').value
    const track=studioVoice?studioFile(ambience):null
    const clips=studioVoice?studioCues(steps,duration):[]
    const stepSeconds=duration/steps.length
    const cues=steps.map((step,i)=>({
      start:i*stepSeconds,end:(i+1)*stepSeconds,label:step.name,text:step.text,
      point:step.point,view:stepView(i,step.point)
    }))
    const title=point?points[point-1].name+' · '+goal.goal:goal.title
    window.FloviateShare.open({
      kind:'mandala',title:'Mandala · '+title,duration,position:active?elapsed/1000:0,
      cues,requiresCaptions:!!focus||!studioVoice,
      privateItems:focus?['Your personal focus']:[],
      visual:{still:still||!!globalThis.FloviatePerf?.still,rest:goal.id==='rest',trail:steps.map(s=>s.point)},
      info:silent?'Sound is muted. The steps appear as captions.':
        chosenVoice&&!studioVoice?'Device voices appear as timed captions.':
        focus?'Your focus appears in the captions.':'',
      async audio(signal){
        if(!clips.length&&!ambience)return null
        // Prefer the existing premix, then rebuild it from the original
        // voice clips and selected background if the stream is unavailable.
        if(track){
          try{
            const response=await fetch(track,{signal})
            if(response.ok){
              const file=await response.blob()
              if(file.size>1000&&!file.type.includes('text'))return file.slice(0,file.size,'audio/mpeg')
            }
          }catch(e){if(signal.aborted)throw e}
        }
        if(signal.aborted)throw Error('Cancelled')
        return createMandalaMixer().renderOffline({seconds:duration,cues:clips,ambience,signal})
      }
    })
  }
  for(const id of ['shareSetup','shareLive','shareFinished'])byId(id).onclick=share
})()

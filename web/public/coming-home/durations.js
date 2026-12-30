// Use the same piece catalog as the editor so every line remains editable.
// The longer cuts expand the same story, leaving breaths between its beats.
Object.assign(arrangements, {
  intro5: 'arrive*2 breath journey breath journey dialogue release breath scene*2 listen breath message return',
  intro10: 'arrive*2 breath journey*2 breath journey dialogue*3 breath release*3 breath scene*2 breath scene*2 listen*3 breath message*3 return*3'
})

function introVisit(feel, minutes, base=prefs) {
  const length = Number(minutes)
  if (!Object.hasOwn(feelings, feel) || ![3, 5, 10].includes(length)) {
    throw new RangeError('Choose a feeling and a 3, 5 or 10 minute session.')
  }
  // Carry over the caption setting only. A new session never reuses private
  // words, a voice note, or individual recordings from the previous mix.
  const fresh = firstVisit(feel, {...blank, cc:base?.cc ?? blank.cc})
  const preset = length === 3 ? 'story' : 'intro'+length
  return arranged(fresh, examplePieces(preset, fresh))
}

let quickMode=false, lastMix=null
function startIntro(){
  quickMode=true
  if(returningListener)lastMix=prefs
  let settings
  try{settings=JSON.parse(localStorage.getItem(prefKey+'.start'))}catch{}
  const feel=Object.hasOwn(feelings,settings?.feel)?settings.feel:prefs.feel
  const minutes=[3,5,10].includes(settings?.min)?settings.min:3
  $('resumeMix').hidden=!lastMix
  for(const d of document.querySelectorAll('[data-minutes]'))d.onclick=()=>{
    if(+d.dataset.minutes*60!==plan.total)pickIntro(prefs.feel,+d.dataset.minutes)
  }
  $('beginSession').onclick=()=>{
    if(fault)return install(prefs,{history:false})
    start()
  }
  $('customize').onclick=()=>{studioMode();renderBuilder();field.refresh()}
  $('resumeMix').onclick=()=>{if(lastMix){studioMode();install(lastMix,{history:false})}}
  $('toIntro').onclick=backToIntro
  install(introVisit(feel,minutes,{cc:settings?.cc??prefs.cc}),{history:false})
}

// Keep the full playback score and preview cuts in the manifest. Any change
// to the source tracks, placement, gains, silence or timing bypasses a stale
// recording. Recording IDs and user-authored lines never become asset URLs.
function introScore(t) {
  return [t.place, t.total, t.parts.map(x=>[x.kind,x.start,x.seconds,x.tracks]), t.excerpts]
}
function recordedIntro(p, t) {
  if (typeof introAudio==='undefined' || hasNote(p) || p.pieces?.some(customContent)) return null
  const key = p.feel+'-'+t.total
  const record = introAudio[key]
  if (!record || JSON.stringify(record.score)!==JSON.stringify(introScore(t))) return null
  const base = 'intro-audio/'+key
  return {
    track:base+'.mp3', preview:base+'-preview.mp3',
    wave:record.wave, brief:record.brief
  }
}

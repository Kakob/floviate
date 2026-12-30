// Speech is played by the device. Only expose voices explicitly marked local.
// If a saved voice disappears, never silently substitute the system default.
const DeviceSpeech = (() => {
  function engine() {
    try {
      const synth=window.speechSynthesis
      if(typeof window.SpeechSynthesisUtterance==='function' &&
         ['getVoices','speak','cancel'].every(k=>typeof synth?.[k]==='function'))return synth
    } catch {}
    return null
  }
  const available=()=>!!engine()
  const key=v=>v ? encodeURIComponent(JSON.stringify([v.voiceURI||'',v.lang||'',v.name||''])) : ''
  const locale=s=>String(s||'').replace(/_/g,'-').toLowerCase()
  function voices(){
    const byKey=new Map()
    try {
      for(const v of engine()?.getVoices()||[]){
        if(v?.localService!==true || !v.name)continue
        const id=key(v)
        if(!byKey.has(id)||v.default)byKey.set(id,v)
      }
    } catch {return []}
    if(!byKey.size)return []
    const preferred=locale(window.navigator?.language || window.navigator?.languages?.[0] || 'en')
    const rank=v=>{
      const lang=locale(v.lang)
      if(v.default)return 0
      if(lang===preferred)return 1
      if(lang.split('-')[0]===preferred.split('-')[0])return 2
      return lang.split('-')[0]==='en' ? 3 : 4
    }
    return Array.from(byKey.values()).sort((a,b)=>
      rank(a)-rank(b)||a.name.localeCompare(b.name)||key(a).localeCompare(key(b)))
  }
  const resolve=id=>voices().find(v=>key(v)===id)||null

  // Some phones populate the list after the first getVoices() without
  // dispatching an event. Poll briefly as well, then rely on voiceschanged.
  function subscribe(callback){
    const synth=engine()
    let stopped=false, prior, timer, index=0
    const delays=[120,350,750,1500,3000]
    function update(){
      if(stopped)return
      const list=voices()
      const signature=list.map(v=>key(v)+(v.default?'*':'')).join('|')
      if(prior===signature)return
      prior=signature
      callback(list)
    }
    function retry(){
      update()
      if(synth&&!stopped&&index<delays.length)timer=setTimeout(retry,delays[index++])
    }
    synth?.addEventListener?.('voiceschanged',update)
    retry()
    return ()=>{
      stopped=true
      clearTimeout(timer)
      synth?.removeEventListener?.('voiceschanged',update)
    }
  }

  // Keep a strong reference until completion. Detach before native cancel()
  // since some engines synchronously dispatch interrupted/end during cancel.
  let active
  function release(run,halt){
    if(!run||run!==active)return false
    active=null
    clearTimeout(run.timer)
    run.line.onstart=run.line.onend=run.line.onerror=null
    if(halt)try{run.synth.cancel()}catch{}
    return true
  }
  const cancel=()=>{release(active,true)}
  function speak({text,voice,rate=1}={}, {onStart,onEnd,onError}={}){
    cancel()
    const fail=message=>{onError?.(new Error(message));return false}
    const synth=engine()
    if(!synth)return fail('Device speech is unavailable here. Choose a prerecorded reply.')
    const selected=resolve(voice)
    if(!selected)return fail('This voice is unavailable. Select another device voice.')
    if(typeof text!=='string'||!text.trim()||text.trim().length>280)
      return fail('Enter a reply of 1 to 280 characters.')
    if(!Number.isFinite(rate)||rate<.75||rate>1.25)return fail('Choose a speed between 0.75 and 1.25.')
    let run
    try {
      const line=new window.SpeechSynthesisUtterance(text.trim())
      if(selected.lang)line.lang=selected.lang
      line.voice=selected
      if(line.voice?.localService!==true||key(line.voice)!==voice)
        return fail('Couldn’t select that device voice. Try another.')
      line.rate=rate
      run=active={line,synth,started:false}
      const timeout=()=>{
        if(release(run,true))fail('Device speech timed out. Tap play to try again.')
      }
      line.onstart=()=>{
        if(run!==active||run.started)return
        run.started=true
        clearTimeout(run.timer)
        run.timer=setTimeout(timeout,120000)
        onStart?.()
      }
      line.onend=()=>{if(release(run,false))onEnd?.()}
      line.onerror=event=>{
        if(!release(run,false))return
        fail(event?.error==='not-allowed'
          ? 'Tap play to allow your browser to speak.'
          : 'Couldn’t play this voice. Try a different device voice.')
      }
      run.timer=setTimeout(timeout,12000)
      if(synth.paused)synth.resume?.()
      synth.speak(line)
      return true
    } catch {
      if(run&&!release(run,true))return false
      return fail('Couldn’t start device speech. Tap play or choose another voice.')
    }
  }
  return {available,voices,subscribe,key,resolve,speak,cancel}
})()

// Sampling follows actual canvas draws. No monitoring loop, history storage or remote logging.
;(()=>{
  'use strict'
  const practice=document.currentScript?.dataset?.practice
  if(!practice)return
  const flight=practice==='flight', home=practice==='home'
  const name=flight?'Flight':home?'I Got It':'Body Mandala'
  const profiles={
    balanced:['Balanced','Automatically adjusts detail when drawing slows down.'],
    cinematic:['Cinematic','Keeps full detail. Uses more battery and may run slowly on older phones.'],
    light:['Lightweight','Draws fewer details at a lower resolution to reduce the load on your phone.'],
    recording:['Screen recording','Leaves room for your screen recorder by limiting animation to '+(flight?30:20)+' fps. Start recording on your device.']
  }
  if(!flight)profiles.audio=['Audio only','Stops animation while keeping the controls and guidance on screen.']
  const key='floviate.graphics.'+practice
  let profile='balanced', level=0, dialog, refreshTimer, lastTap, saved=true
  try{
    const p=localStorage.getItem(key)
    if(Object.hasOwn(profiles,p))profile=p
  }catch{saved=false}
  let stats, samples, prev, count, elapsed, low, steady
  const listeners=new Set()
  function suspend(){
    prev=null;count=elapsed=low=steady=0
  }
  function reset(){
    stats={stalls:0,errors:0,slow:0,trackN:0,trackMs:0}
    lastTap=null
    samples=[]
    suspend()
  }
  reset()
  function apply(){
    document.documentElement.dataset.graphics=profile
    document.documentElement.dataset.detail=String(level)
    for(const fn of listeners)fn()
  }
  function select(p,write=true){
    if(!Object.hasOwn(profiles,p))return
    if(write){
      try{localStorage.setItem(key,p);saved=true}catch{saved=false}
    }
    profile=p
    level=p==='light'||p==='audio'?3:p==='recording'?2:0
    suspend()
    apply()
  }
  function frame(t){
    if(document.hidden||dialog?.open||profile==='audio')return
    if(prev==null){prev=t;return}
    const delta=t-prev
    prev=t
    if(delta<=0)return
    if(delta>100)stats.slow++
    elapsed+=delta
    count++
    if(elapsed<960)return
    const fps=Math.round(count*1000/elapsed)
    count=elapsed=0
    samples.push(fps)
    if(samples.length>30)samples.shift()
    if(profile!=='balanced'&&profile!=='recording'&&!(flight&&profile==='light'))return
    // Require sustained pressure. Restore one step at a time after a longer recovery.
    const floor=flight?29:home?16:15
    low=fps<floor?low+1:0
    steady=fps>=(flight?42:home?27:20)?steady+1:0
    if(low>=2&&(level<3||(flight&&level===3&&fps<20))){
      level++;low=steady=0;apply()
    }
    if(steady>=10&&level>0&&profile==='balanced'){level--;low=steady=0;apply()}
  }
  function audioStart(ms){
    if(Number.isFinite(ms)&&ms>=0)stats.audio=ms
  }
  const api=globalThis.FloviatePerf={
    frame,suspend,reset,select,audioStart,
    onChange(fn){listeners.add(fn)},
    get profile(){return profile},
    get detail(){return level},
    get dpr(){return [2,1.55,1.18,.9,.72][level]},
    get still(){return profile==='audio'},
    get rate(){
      if(profile==='audio')return 0
      if(profile==='light'||profile==='recording')return flight?30:20
      return flight?60:30
    },
    tracking(ms,route){
      if(!Number.isFinite(ms)||ms<0)return
      if(route!==stats.route){stats.trackN=stats.trackMs=0}
      stats.route=route;stats.trackMs+=ms;stats.trackN++
    },
    mix(ms,kind){stats.mix=ms;stats.preset=kind==='preset'},
    error(){stats.errors++},
    get open(){return !!dialog?.open},
    show,
    snapshot(){return {...stats,samples:[...samples],profile,level}}
  }
  select(profile,false)
  document.addEventListener('visibilitychange',suspend)
  const media=document.getElementById(flight?'guide':home?'audio':'studio')
  if(media){
    let started=null,playing=false,waiting=false
    api.playRequest=()=>{started=performance.now()}
    // A play event can also be the programmatic unlock immediately followed by pause.
    media.addEventListener('play',()=>{
      if(!media.paused)started??=performance.now()
    })
    media.addEventListener('playing',()=>{
      if(media.paused)return
      if(started!==null)audioStart(performance.now()-started)
      playing=true;waiting=false;started=null
    })
    media.addEventListener('waiting',()=>{
      if(playing&&!waiting&&!media.seeking&&!media.paused&&!media.ended){
        stats.stalls++;waiting=true
      }
    })
    for(const event of ['pause','ended','emptied','error']){
      media.addEventListener(event,()=>{
        if(event==='error')api.error()
        started=null;playing=waiting=false
      })
    }
  }
  // Approximate event-to-next-animation callback time. No coordinates, keys or targets are saved.
  document.addEventListener('pointerdown',event=>{
    if(event.target?.closest?.('[data-performance],#flightStats'))return
    if(dialog?.open||document.hidden||lastTap!=null)return
    lastTap=performance.now()
    requestAnimationFrame(()=>{
      if(lastTap!=null&&!document.hidden&&!dialog?.open)stats.response=performance.now()-lastTap
      lastTap=null
    })
  },{passive:true,capture:true})
  const byId=id=>document.getElementById('perf-'+id)
  const ms=value=>Number.isFinite(value)?value>=1000?(value/1000).toFixed(2)+' s':Math.round(value)+' ms':'—'
  const mb=bytes=>(bytes/1000000).toFixed(1)+' MB'
  function meter(label,id){
    return '<div><dt>'+label+'</dt><dd id="perf-'+id+'">—</dd></div>'
  }
  function mount(){
    dialog=document.createElement('dialog')
    dialog.id='performanceLab'
    dialog.setAttribute('aria-labelledby','perf-title')
    const options=Object.entries(profiles).map(([p,[title]])=>'<option value="'+p+'">'+title+'</option>').join('')
    dialog.innerHTML=`
      <div class="perf-head">
        <div><div class="perf-tag">${name}</div><h2 id="perf-title">Performance</h2></div>
        <button id="perf-close" aria-label="Close performance" autofocus><svg aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12m0-12L6 18"/></svg></button>
      </div>
      <label for="perf-mode">Graphics</label>
      <select id="perf-mode" aria-describedby="perf-hint">${options}</select>
      <p id="perf-hint"></p>
      <div class="perf-chart">
        <div class="perf-line"><span>Frame rate</span><strong id="perf-fps">—</strong></div>
        <svg id="perf-plot" aria-hidden="true" viewBox="0 0 300 52" preserveAspectRatio="none">
          <path d="M0 1H300M0 26H300M0 51H300" stroke="#ffffff20" stroke-dasharray="3 3"/>
          <path id="perf-bars" stroke="currentColor" stroke-width="6" stroke-linecap="round"/>
        </svg>
        <p id="perf-window"></p>
      </div>
      <dl>
        ${meter('Frame gaps over 100 ms','slow')}${meter('Tap to next frame','response')}
        ${meter('Audio startup','audio')}${meter('Playback stalls','stalls')}
        ${home?meter('Session setup','mix'):flight?meter('Hand detection','tracking'):''}
        ${meter('Media errors','errors')}${meter('Page transfer','data')}
        ${performance.memory?.usedJSHeapSize?meter('JS memory','memory'):''}
      </dl>
      <details><summary>About these readings</summary>
        <p>Frames are sampled while the artwork moves, outside this panel.${flight?' Only active flights count. Pause a flight to check its readings.':' The art can run more slowly while idle.'} Each bar covers about one second. A tap measures the wait for the next animation callback.</p>
        <p>Audio startup measures the latest guide play request to playback. Stalls count buffering during playback. Media errors include retries.${home?' Session setup measures the time to prepare controls.':flight?' Detection time is the mean time per tracked frame.':''}</p>
        <p>Page transfer sums completed file requests reported by this browser, including the page itself. Some browsers omit cached or streamed data. A dash means no measurement yet.</p>
      </details>
      <div class="perf-line perf-foot"><p id="perf-local"></p><button id="perf-reset">Reset readings</button></div>`
    document.body.append(dialog)
    byId('mode').onchange=e=>{select(e.target.value);render()}
    byId('close').onclick=()=>dialog.close()
    byId('reset').onclick=()=>{reset();render()}
    dialog.addEventListener('close',()=>{clearInterval(refreshTimer);suspend()})
  }
  function render(){
    const showValue=(id,value)=>{if(byId(id).textContent!==value)byId(id).textContent=value}
    if(byId('mode').value!==profile)byId('mode').value=profile
    showValue('hint',profiles[profile][1])
    showValue('local',saved?'Readings stay on this page. Only your graphics choice is saved.':'Readings and graphics settings last until you reload.')
    const latest=api.still?undefined:samples.at(-1)
    showValue('fps',latest===undefined?'—':latest+' fps')
    const graph=(api.still?[]:samples).map((n,i)=>'M'+(295-(samples.length-i-1)*10)+' 49v-'+Math.max(.1,Math.min(60,n)*.75)).join('')
    byId('bars').setAttribute('d',graph)
    showValue('window',api.still?'Animation off':samples.length?'Last '+samples.length+' samples · 0–60 fps':flight?'Fly for a few seconds, then pause to see results.':'Waiting for animation samples')
    showValue('response',ms(stats.response));showValue('audio',ms(stats.audio))
    for(const k of ['stalls','slow','errors'])showValue(k,String(stats[k]))
    if(flight)showValue('tracking',stats.trackN?ms(stats.trackMs/stats.trackN)+(stats.route==='worker'?' · Worker':' · Direct'):'—')
    if(home)showValue('mix',ms(stats.mix)+(stats.preset?' · Preset':''))
    const transfers=['navigation','resource'].flatMap(type=>performance.getEntriesByType?.(type)||[])
    const bytes=transfers.reduce((sum,entry)=>sum+(entry.transferSize||0),0)
    showValue('data',bytes?mb(bytes):'—')
    if(byId('memory'))showValue('memory',mb(performance.memory.usedJSHeapSize))
  }
  function show(){
    if(!dialog)mount()
    if(dialog.open)return
    suspend()
    render()
    dialog.showModal()
    dialog.scrollTop=0
    clearInterval(refreshTimer)
    refreshTimer=setInterval(render,1000)
  }
  for(const b of document.querySelectorAll('[data-performance]')){
    b.hidden=false
    b.onclick=show
  }
  if(location.hash==='#performance')document.addEventListener('DOMContentLoaded',()=>{
    show()
    try{history.replaceState(history.state,'',location.pathname+location.search)}catch{}
  },{once:true})
})()

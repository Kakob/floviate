// One local replay workspace for all five players. Importing is read-only.
;(()=>{
  'use strict'
  if(!window.document)return
  const dialog=document.createElement('dialog')
  dialog.id='shareDialog'
  dialog.setAttribute('aria-labelledby','sh-heading')
  document.body.append(dialog)
  const el=(tag,text,cls)=>{
    const n=document.createElement(tag)
    if(text!=null)n.textContent=text
    if(cls)n.className=cls
    return n
  }
  function button(text,fn,cls=''){
    const b=el('button',text,cls)
    b.type='button';b.onclick=fn
    return b
  }
  const time=n=>Math.floor(n/60)+':'+String(Math.floor(n%60)).padStart(2,'0')
  const clamp=(x,a,b)=>Math.min(b,Math.max(a,x))
  let scope,job,data,encoder,session,media,draw,source,url,output,kind,start,span,head,words,consent,format
  let realtime=false,playing=false,raf=0,beginAt=0,run=0,monitor,clock,playButton,status,seek,last=0
  function pause(){
    run++;playing=false
    cancelAnimationFrame(raf)
    media?.pause()
    if(playButton)playButton.textContent=kind==='video'?'Play clip':'Play replay'
  }
  function unmount(){
    pause()
    job?.abort();job=null
    const player=dialog.querySelector('video,audio')
    if(player){player.pause();player.removeAttribute('src');player.load()}
    if(output)URL.revokeObjectURL(output)
    output=null
    monitor=playButton=seek=clock=status=null
    dialog.replaceChildren()
  }
  function clear(){
    scope?.abort()
    unmount()
    if(media){media.removeAttribute('src');media.load()}
    if(url)URL.revokeObjectURL(url)
    media=draw=source=url=session=null
    consent=false
  }
  function close(){
    clear();dialog.close()
    if(location.hash==='#open')history.replaceState(history.state,'',location.pathname+location.search)
  }
  dialog.oncancel=e=>{e.preventDefault();close()}
  dialog.addEventListener('keydown',e=>e.stopPropagation())
  function layout(step,title,eyebrow='Replay & share'){
    unmount()
    dialog.dataset.step=step
    const form=el('div',null,'sh-body')
    const top=el('div',null,'sh-top'),text=el('div'),heading=el('h2',title)
    heading.id='sh-heading';heading.tabIndex=-1
    text.append(el('span',eyebrow),heading)
    const x=button('×',close,'sh-close')
    x.setAttribute('aria-label','Close replay')
    top.append(text,x);form.append(top);dialog.append(form)
    if(!dialog.open)dialog.showModal()
    dialog.scrollTop=0;heading.focus({preventScroll:true})
    return form
  }
  function report(msg){
    if(status){status.textContent=msg;status.hidden=!msg}
  }
  function message(parent){
    status=el('p','','sh-status')
    status.setAttribute('role','status');status.hidden=true
    parent.append(status)
  }
  const end=()=>Math.min(session.duration,start+span)
  function render(){
    if(!monitor||!draw)return
    draw(monitor.getContext('2d'),Math.min(head,session.duration-.001),words)
    clock.textContent=time(Math.max(0,head-start))+' / '+time(Math.round(end()-start))
    if(seek){seek.value=head;seek.setAttribute('aria-valuetext',time(head))}
  }
  function animate(now){
    if(!playing)return
    const t=media?media.currentTime:(performance.now()-beginAt)/1000
    if(t>=end()-.006||media?.ended){pause();head=start;render();return}
    if(now-last>=42){head=t;render();last=now}
    raf=requestAnimationFrame(animate)
  }
  async function toggle(){
    if(playing){pause();return}
    if(head>=end()-.02)head=start
    playing=true;playButton.textContent='Pause'
    const id=++run
    try{
      if(media){media.currentTime=head;await media.play()}
      else beginAt=performance.now()-head*1000
      if(run===id&&playing)animate(performance.now())
    }catch{
      if(run===id){pause();report('Playback was interrupted. Tap play to try again.')}
    }
  }
  function checkbox(text,checked,change){
    const label=el('label',null,'sh-check'),box=el('input')
    box.type='checkbox';box.checked=checked
    box.onchange=()=>change(box.checked)
    label.append(box,el('span',text))
    return label
  }
  function slider(max,value,name,fn){
    const s=el('input')
    s.type='range';s.min=0;s.max=max;s.step='.1';s.value=value
    s.setAttribute('aria-label',name)
    s.oninput=()=>{pause();fn(+s.value);s.setAttribute('aria-valuetext',time(+s.value));render()}
    s.setAttribute('aria-valuetext',time(value))
    return s
  }
  function choice(name,values,selected,fn){
    const row=el('label',null,'sh-row'),list=el('select')
    for(const [value,label] of values){
      const opt=el('option',label);opt.value=value;opt.selected=value===selected
      list.append(opt)
    }
    list.onchange=()=>fn(+list.value)
    row.append(el('span',name),list)
    return row
  }
  function show(mode=kind,watch=false){
    pause();kind=mode
    const d=session.duration
    if(kind!=='video'){start=0;span=d;words=true}
    else start=clamp(start||0,0,Math.max(d-span,0))
    head=start
    const form=layout(watch?'watch':'edit',session.title,watch?'Shared meditation':'Replay & share')
    const grid=el('div',null,'sh-grid'),left=el('div',null,'sh-monitor'),right=el('div',null,'sh-settings')
    form.append(grid);grid.append(left,right)
    monitor=el('canvas',null,'sh-canvas')
    monitor.width=720;monitor.height=1280
    monitor.setAttribute('aria-label','Vertical replay preview')
    const bar=el('div',null,'sh-bar')
    clock=el('span',null,'sh-duration')
    playButton=button(kind==='video'?'Play clip':'Play replay',toggle,'sh-play')
    bar.append(playButton,clock);left.append(monitor,bar)
    if(watch){
      seek=slider(d,0,'Replay position',t=>{head=t})
      right.append(seek,button('Replay & share',()=>show('session'),'sh-plain'))
      message(right);render()
      return
    }
    const tabs=el('div',null,'sh-switch')
    tabs.setAttribute('role','group');tabs.setAttribute('aria-label','Format')
    for(const [key,label] of [['video','Video'],['session','Full replay'],['audio','Audio']]){
      const b=button(label,()=>{
        if(key===kind)return
        consent=false
        if(key==='video'){span=Math.min(15,d);start=session.position||0}
        show(key)
      })
      b.setAttribute('aria-pressed',String(kind===key))
      if(key==='audio'&&(!source||session.requiresCaptions))b.disabled=true
      tabs.append(b)
    }
    right.append(tabs)
    const go=button('',generate,'sh-main')
    if(mode==='video'){
      const lengths=[15,30,60].filter(t=>t<d).map(t=>[t,t+' sec'])
      if(d<=180)lengths.push([d,'Full · '+time(Math.round(d))])
      right.append(choice('Length',lengths,span,value=>{span=value;show()}))
      if(d>span+.001){
        const trim=el('div',null,'sh-trim'),line=el('div',null,'sh-row'),stamp=el('output')
        const refresh=()=>{stamp.textContent=time(start)+' – '+time(end())}
        refresh()
        const range=slider(d-span,start,'Clip start',t=>{start=head=t;refresh()})
        line.append(el('span','Start at'),stamp);trim.append(line,range);right.append(trim)
        const notable=session.cues.filter(c=>c.label&&(c.text||c.label==='Narration'||c.label.includes('Exchange')))
        const choices=notable.filter((c,i)=>!i||c.label!==notable[i-1].label)
        if(choices.length>1){
          const jump=choice('Jump to',[[-1,'Choose a cue'],...choices.map(c=>[c.start,time(c.start)+' · '+c.label])],-1,t=>{
            if(t<0)return
            pause();start=head=Math.min(t,d-span);range.value=start;range.setAttribute('aria-valuetext',time(start));refresh();render()
          })
          jump.querySelector('select').onblur=()=>{jump.querySelector('select').value='-1'}
          right.append(jump)
        }
      }
      if(!session.requiresCaptions&&session.cues.some(c=>c.text)){
        right.append(checkbox('Show captions',words,value=>{words=value;render()}))
      }else if(session.requiresCaptions)right.append(el('small','Captions stay on for written guidance.'))
      go.textContent='Checking video support…'
    }else{
      seek=slider(d,0,'Replay position',t=>{head=t})
      right.append(seek)
      if(mode==='session'){
        right.append(el('p','One .floviate file with the full timeline, visuals, captions'+(source?' and audio':'')+'. Open it in Floviate using “Open a replay”.'))
        go.textContent='Create replay file'
      }else{
        right.append(el('p','The full audio mix, without the visuals or on-screen words.'))
        go.textContent='Prepare audio'
      }
    }
    if(session.info)right.append(el('small',session.info))
    if(session.privateItems?.length){
      const note=el('div',null,'sh-consent')
      note.append(el('p',session.privateItems.join(' · ')),
        checkbox('Include personal content in this export',consent,val=>{consent=val;enable()}))
      right.append(note)
    }
    let available=mode!=='video'
    function enable(){go.disabled=!available||!!session.privateItems?.length&&!consent}
    right.append(go);message(right);enable()
    if(mode==='video'){
      encoder.method(source,realtime).then(method=>{
        if(!go.isConnected)return
        format=method;available=!!method
        go.textContent=!method?'Video unavailable':method.includes('mp4')?'Make MP4':'Make WebM'
        if(!method)report('This browser can’t encode video. Choose Full replay instead.')
        else if(method!=='mp4')report(realtime?'Offline export stopped. Tap again to render in real time and keep this page open.':'Keep this page open. This browser creates the video in real time.')
        enable()
      }).catch(()=>{if(go.isConnected)report('Choose Full replay to save this session here.')})
    }
    render()
  }
  async function generate(){
    if(!session||session.privateItems?.length&&!consent)return
    const mode=kind
    const form=layout('busy',mode==='video'?'Making your video':'Preparing your file')
    const box=el('div',null,'sh-result')
    form.append(box)
    const bar=el('progress'),msg=el('p','Keep this page open.')
    bar.max=100;bar.value=0;bar.setAttribute('aria-label','Preparing file')
    box.append(bar,msg,button('Cancel',()=>show(),'sh-plain'))
    const ctrl=job=new AbortController()
    try{
      let file,ext
      if(mode==='video'){
        const paint=draw,captions=words
        file=await encoder.make({audio:source,start,duration:end()-start,draw:(c,t)=>paint(c,t,captions),
          signal:ctrl.signal,progress:f=>{
            bar.value=Math.floor(f*100);msg.textContent=bar.value+'% · Keep this page open.'
          }},format)
        ext=file.type.includes('webm')?'webm':'mp4'
      }else if(mode==='session'){
        file=await data.pack(session,source);ext='floviate'
      }else{file=source;ext=source.type.includes('wav')?'wav':'mp3'}
      if(ctrl.signal.aborted)return
      if(!file?.size)throw Error('Empty file')
      job=null
      present(file,ext)
    }catch{
      if(ctrl.signal.aborted)return
      if(mode==='video'&&format==='mp4')realtime=true
      show()
      report(mode==='video'?'Video export stopped. Try a shorter clip or save the full replay.':'Couldn’t prepare this file. Try again or choose another format.')
    }
  }
  function present(blob,ext){
    const name=({home:'I-Got-It',voice:'Voice',conversation:'Conversation',flight:'Flight',mandala:'Mandala'})[session.kind]
    const file=new File([blob],'Floviate-'+name+'.'+ext,{type:blob.type})
    const form=layout('result',kind==='video'?'Your video is ready':kind==='audio'?'Your audio is ready':'Your replay is ready')
    const box=el('div',null,'sh-result')
    form.append(box)
    output=URL.createObjectURL(file)
    let preview
    if(kind==='video'||kind==='audio'){
      preview=el(kind,null,'sh-media')
      preview.controls=true;preview.playsInline=true;preview.preload='metadata';preview.src=output
      if(ext==='mp4')preview.src+='#t=0.1'
      preview.onerror=()=>{if(preview.isConnected)report('This browser can’t preview this format. Try Full replay.')}
      box.append(preview)
    }
    box.append(el('small',(kind==='video'?'720 × 1280 · ':'')+ext.toUpperCase()+' · '+(blob.size/1048576).toFixed(1)+' MB'))
    const instructions='Open this file at https://app.floviate.com/#open to play the meditation.'
    if(kind==='session'){
      box.append(el('p',instructions))
      if(navigator.clipboard?.writeText)box.append(button('Copy listening instructions',async e=>{
        const b=e.currentTarget
        try{await navigator.clipboard.writeText(instructions);b.textContent='Instructions copied'}catch{report('Select the instructions above to copy them.')}
      },'sh-plain'))
    }
    let native=false
    try{native=!!(navigator.share&&navigator.canShare?.({files:[file]}))}catch{}
    if(native)box.append(button('Save or share',async()=>{
      preview?.pause()
      try{await navigator.share({files:[file],...(kind==='session'?{text:instructions}:{})})}
      catch(e){if(e.name!=='AbortError')report('Download the file and share it from your device.')}
    },'sh-main'))
    const save=el('a','Download '+(kind==='session'?'replay':ext.toUpperCase()),native?'':'sh-main')
    save.download=file.name;save.href=output
    box.append(save,button('Back to options',()=>show(),'sh-plain'))
    message(box)
  }
  async function open(spec){
    clear()
    const ctrl=scope=new AbortController()
    realtime=false
    const form=layout('busy',spec.title||'Your meditation')
    const box=el('div',null,'sh-result')
    form.append(box)
    box.append(el('p','Preparing the replay on this device…'))
    try{
      const [pack,art,video]=await Promise.all([import('./share-pack.js'),import('./share-render.js'),import('./share-encode.js')])
      const clean=await pack.clean(spec)
      if(ctrl.signal.aborted)return
      const current={...clean,position:clamp(Number(spec.position)||0,0,clean.duration),
        info:spec.info,privateItems:spec.privateItems||[]}
      const [track,paint]=await Promise.all([spec.audio(ctrl.signal),art.painter(current)])
      if(ctrl.signal.aborted)return
      data=pack;encoder=video;session=current;source=track||null
      if(source){
        url=URL.createObjectURL(source)
        media=new Audio()
        media.preload='metadata';media.src=url
        media.onended=()=>{if(!ctrl.signal.aborted){pause();head=start;render()}}
        media.onerror=()=>{if(!ctrl.signal.aborted){pause();report('The audio couldn’t play. Try reopening this session.')}}
      }
      draw=paint;span=Math.min(15,session.duration)
      start=Math.min(session.position,session.duration-span);words=true
      show(spec.imported?'session':'video',!!spec.imported)
    }catch(e){
      if(ctrl.signal.aborted)return
      const content=layout('busy','Replay unavailable')
      content.append(el('p','This replay couldn’t load. Check your connection and try again.'),button('Try again',()=>open(spec),'sh-main'))
    }
  }
  function pick(){
    clear()
    const ctrl=scope=new AbortController()
    const form=layout('open','Open a replay','Floviate')
    const box=el('div',null,'sh-result')
    form.append(box)
    const input=el('input')
    input.type='file';input.hidden=true
    const b=button('Choose a .floviate file',()=>input.click(),'sh-main')
    box.append(el('p','Choose a replay someone shared with you. It plays on this device and won’t change your saved mixes.'),input,b)
    message(box)
    input.onchange=async()=>{
      const file=input.files[0]
      if(!file)return
      b.disabled=true
      try{
        const pack=await import('./share-pack.js')
        const spec=await pack.unpack(file)
        if(!ctrl.signal.aborted)open(spec)
      }catch{
        if(ctrl.signal.aborted)return
        report('Choose a complete .floviate file. Audio and video files play directly in your media player.')
        b.disabled=false;input.value=''
      }
    }
  }
  document.addEventListener('visibilitychange',()=>{
    if(document.hidden&&dialog.open){pause();dialog.querySelector('video,audio')?.pause()}
  })
  window.FloviateShare={open,pick,get active(){return dialog.open}}
})()

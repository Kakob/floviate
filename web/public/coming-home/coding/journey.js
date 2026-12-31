import {thumb} from './art.js'
import {goals, stages, project, advice, stageTitle, pathOf, progress, checkpoint,
  record, investigate, key, readProjects} from './development.mjs'

const $=id=>document.getElementById(id)
const el=(tag,cls='',label='')=>{
  const node=document.createElement(tag)
  node.className=cls
  node.textContent=label
  return node
}
function button(label,cls,action){
  const b=el('button',cls,label)
  b.type='button'
  b.onclick=action
  return b
}
function title(label){
  const h=el('h1','',label)
  h.tabIndex=-1
  return h
}
const time=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const storageHint='Projects and notes stay in this browser. Clearing site data removes them.'
const passes=n=>n+' '+(n===1?'pass':'passes')
function icon(guide){
  const holder=el('span','stageIcon')
  // The library has the same illustrations, with their own gradient IDs.
  holder.innerHTML=thumb(guide).replaceAll('th-','path-')
  return holder
}
function field(label,initial,oninput,placeholder){
  const wrapper=el('label','write',label)
  const area=el('textarea','field')
  area.maxLength=1000
  area.rows=2
  area.autocomplete='off'
  area.placeholder=placeholder
  area.value=initial
  area.oninput=()=>oninput(area.value)
  wrapper.append(area)
  return wrapper
}

export function journey({show,play,leave,artwork}){
  const target=$('pathContent')
  let projects=[],raw=null,blocked=false
  function warn(message){
    $('saveWarning').hidden=!message
    $('saveWarning').textContent=message
  }
  function load(){
    try{
      raw=localStorage.getItem(key)
      projects=readProjects(raw)
    }catch{
      blocked=true
      warn('Saved projects couldn’t be read. You can use the path in this tab, but changes won’t be saved.')
    }
  }
  function teaser(){
    const p=projects[0]
    $('pathTeaser').textContent=p?p.name+' · '+progress(p):'Start a project and find your next meditation.'
    $('pathAction').textContent=p?'Open':'Start'
  }
  load()
  teaser()
  function save(){
    teaser()
    if(blocked)return
    try{
      if(localStorage.getItem(key)!==raw){
        blocked=true
        warn('Another tab changed these projects. Your changes here are paused. Copy any new notes before reloading.')
        return
      }
      const next=JSON.stringify(projects)
      if(projects.length)localStorage.setItem(key,next)
      else localStorage.removeItem(key)
      raw=projects.length?next:null
      warn('')
    }catch{
      warn('This browser couldn’t save your progress. Keep this tab open and copy any notes before leaving.')
    }
  }
  function screen(mode,...nodes){
    target.className=mode
    target.replaceChildren(...nodes)
    $('pathProjects').hidden=!projects.length
    $('pathProjects').textContent=mode==='projects'?'Back to path':'My projects'
    $('pathProjects').onclick=mode==='projects'?open:list
    show('journey')
  }
  function create(){
    const welcome=el('div','welcome')
    const art=el('div','pathArt')
    art.append(artwork)
    welcome.append(art,title('Guided Development'),el('p','','Work through one project. After each meditation, check what’s clear and decide where to go next.'))
    const form=el('form','createPath')
    const name=el('input','field')
    name.id='projectName'
    name.placeholder='e.g. Flight controls'
    name.maxLength=80
    name.required=true
    name.autocomplete='off'
    name.oninput=()=>name.setCustomValidity('')
    const label=el('label','','Project name')
    label.htmlFor=name.id
    const choices=el('fieldset','goals')
    choices.append(el('legend','','What brings you here?'))
    for(const [goal,g] of Object.entries(goals)){
      const line=el('label')
      const radio=el('input')
      radio.type='radio'
      radio.name='goal'
      radio.value=goal
      radio.checked=goal==='idea'
      const copy=el('span','',g.name)
      copy.append(el('small','','Start with '+stages[g.route[0]].title))
      line.append(radio,copy)
      choices.append(line)
    }
    const submit=el('button','large','Start my path')
    form.append(label,name,choices,submit,el('small','centered',storageHint))
    form.onsubmit=e=>{
      e.preventDefault()
      if(!name.value.trim()){
        name.setCustomValidity('Give this project a name.')
        name.reportValidity()
        return
      }
      const goal=form.elements.goal.value
      projects.unshift(project(name.value,goal,crypto.randomUUID()))
      save()
      open()
    }
    screen('onboard',welcome,form)
  }
  function list(){
    const group=el('div','projectList')
    group.append(title('My projects'),el('p','minor',storageHint))
    for(const p of projects){
      const row=el('div','projectEntry')
      const select=button('','chooseProject',()=>{
        projects=[p,...projects.filter(other=>other!==p)]
        save()
        open()
      })
      select.append(el('b','',p.name),el('small','',progress(p)))
      const remove=button('Delete','text',()=>{
        const confirm=el('div','confirmDelete')
        confirm.append(el('span','','Delete “'+p.name+'” and all its notes from this browser?'),
          button('Cancel','secondary',list),button('Delete project','text',()=>{
            projects=projects.filter(other=>other!==p)
            save()
            if(projects.length)list()
            else create()
          }))
        row.replaceChildren(confirm)
        confirm.querySelector('button').focus()
      })
      remove.setAttribute('aria-label','Delete '+p.name)
      row.append(select,remove)
      group.append(row)
    }
    group.append(button('New project','large',create))
    screen('projects',group)
  }
  function switchStep(p,id){
    p.current=id
    save()
    open()
  }
  function map(p){
    const path=el('aside','pathMap')
    path.append(el('h2','','Your path'))
    for(const id of pathOf(p)){
      const step=p.steps[id], active=p.current===id
      const done=step?step.done:p.current==='done'||(id==='verify'&&p.current==='release')
      const row=button('','pathStep',()=>switchStep(p,id))
      if(active)row.setAttribute('aria-current','step')
      const label=el('span','stepLabel',stageTitle(p,id))
      const state=step?.reflect?'Check in':step?.position?'Paused at '+time(step.position):
        done?'Complete':step?.passes?'Repeat':active?'Up next':step?'6 min':'In your workspace'
      label.append(el('small','',state+(step?.passes?' · '+passes(step.passes):'')))
      const point=step?icon(stages[id]):el('span','stageIcon symbol',id==='verify'?'{ }':'✧')
      row.append(point,label)
      if(done&&!active)row.append(el('span','tick','✓'))
      path.append(row)
    }
    const others=Object.keys(stages).filter(k=>!p.route.includes(k))
    if(others.length){
      const extra=el('details')
      extra.append(el('summary','','Add a meditation'))
      for(const id of others)extra.append(button(stages[id].title,'text extraStep',()=>{
        p.route.push(id)
        switchStep(p,id)
      }))
      path.append(extra)
    }
    return path
  }
  function log(p){
    const history=el('details','pathHistory')
    history.append(el('summary','','Passes & notes'))
    for(const h of p.history){
      const item=el('div','pastPass')
      item.append(el('b','',stages[h.id].title+' · Pass '+h.passes),
        el('small','',h.repeat?'Another pass planned':'Moved on'))
      if(h.note)item.append(el('p','',h.note))
      history.append(item)
    }
    for(const [label,note] of [[stageTitle(p,'verify'),p.work],['Release & observe',p.release]]){
      if(note.trim())history.append(el('b','',label),el('p','',note))
    }
    return history
  }
  function readiness(p,refresh){
    const guide=stages[p.current],step=p.steps[p.current]
    const box=el('fieldset','readiness')
    box.append(el('legend','',step.reflect?'What’s clear now?':'You’re ready to move on when…'))
    guide.checks.forEach(([label],i)=>{
      const line=el('label')
      const check=el('input')
      check.type='checkbox'
      check.checked=Boolean(step.mark & (1<<i))
      check.onchange=()=>{
        step.mark^=1<<i
        save()
        refresh()
      }
      line.append(check,el('span','',label))
      box.append(line)
    })
    return box
  }
  function listen(p,from){
    const step=p.steps[p.current]
    step.reflect=false
    if(from!==undefined){
      checkpoint(step,from,stages[p.current].cues.map(()=>60))
    }
    save()
    play(stages[p.current],step,p.name)
  }
  function reflection(p,pane){
    const step=p.steps[p.current]
    const suggestion=el('div','suggestion')
    suggestion.setAttribute('aria-live','polite')
    function accept(repeat){
      record(p,repeat)
      save()
      open()
    }
    function refresh(){
      const a=advice(p)
      suggestion.replaceChildren(el('span','eyebrow','Recommended'),
        el('h3','',a.repeat?'Repeat '+stageTitle(p):'Move on to '+stageTitle(p,a.next)),
        el('p','',a.repeat?a.question:a.reason),
        button(a.repeat?'Plan another pass':'Continue to '+stageTitle(p,a.next),'large',()=>accept(a.repeat)),
        button(a.repeat?'Move on anyway':'I want another pass','text alternate',()=>accept(!a.repeat)))
    }
    refresh()
    pane.append(el('p','intro','Check what you can explain. An open question gives your next pass a focus.'),
      readiness(p,refresh),field('Where did you leave off? (optional)',step.note,v=>{step.note=v;save()},'One decision, question or next action…'),
      suggestion)
    const choices=el('div','flex between')
    choices.append(button('Save for later','text',leave),
      button(step.position?'Back to session':'Back to meditation','text',()=>{step.reflect=false;save();open()}))
    pane.append(choices)
  }
  function practice(p,pane){
    const id=p.current, step=p.steps[id],guide=stages[id]
    const prompt=guide.checks[step.focus]
    const position=step.position
    const total=step.lengths.reduce((a,b)=>a+b,0)||360
    const pass=step.passes+1
    pane.style.setProperty('--accent',guide.tone)
    const label=step.reflect?'Reflection':position?'Continue listening':step.done?'Revisit':pass>1?'Recommended replay':'Suggested meditation'
    pane.append(el('span','eyebrow',label+' · Pass '+pass),el('h2','',guide.title))
    if(step.reflect){reflection(p,pane);return}
    const reason=prompt?prompt[1]:step.passes?guide.subtitle:p.route[0]===id?goals[p.goal].start:guide.lead
    pane.append(el('p','intro',reason))
    const last=step.note.trim()||(p.recheck&&id==='flight'?p.work.trim():'')||p.history.find(h=>h.note)?.note
    if(last){
      const note=el('div','lastNote')
      note.append(el('small','','Where you left off'),el('p','',last))
      pane.append(note)
    }
    const start=button(position?'Resume at '+time(position)+' of '+time(total):
      (step.passes?'Repeat meditation':'Begin meditation')+' · '+(total/60)+' min','large',()=>listen(p))
    start.insertAdjacentHTML('afterbegin','<svg aria-hidden="true"><use href="#play"/></svg>')
    pane.append(start)
    if(position)pane.append(button('Start from the beginning','text alternate',()=>listen(p,0)))
    else if(prompt){
      const minute=prompt[2]
      pane.append(button('Jump to “'+guide.cues[minute][0]+'” · '+time(minute*60),'text alternate',()=>listen(p,minute*60)))
    }
    const checkIn=button('Check in','secondary',()=>{step.reflect=true;save();open()})
    pane.append(readiness(p,()=>{}))
    const actions=el('div','flex between')
    actions.append(checkIn,button('Save for later','text',leave))
    pane.append(actions)
  }
  function work(p,pane){
    const read=p.goal==='read', verify=p.current==='verify'
    if(p.current==='done'){
      pane.append(el('span','eyebrow','Path complete'),el('h2','',read?'You traced the code.':'A place to return to'),
        el('p','intro',read?'Bring your next question to any step.':'Your notes are here when you return. Revisit any step if something changes.'),
        button('Start another project','large',create),button('Meditation library','text alternate',leave))
      return
    }
    const id=verify?'work':'release'
    const instruction=read?'Predict the result of one input. Follow it through the code and compare what happens.':
      !verify?'Decide how to roll the change out and how to undo it. After release, check one signal that matters to the person using it.':
      p.goal==='bug'||p.history[0]?.id==='flight'?'Reproduce the failure, try a small fix, and run the same case again. Add a regression test.':
      p.goal==='improve'?'Measure the delay under the load you chose. Make one change and repeat the measurement.':
      'Build one small, working slice. Try it with a real example, a retry, and a case that should fail.'
    pane.append(el('span','eyebrow','In your workspace · Self-guided'),el('h2','',stageTitle(p)),
      el('p','intro',instruction))
    const last=verify?p.history[0]?.note:p.work
    if(last)pane.append(el('p','lastNote',last))
    pane.append(field(verify?'What happened?':'What will you watch?',p[id],v=>{p[id]=v;save()},'Keep a note for next time…'),
      button(verify&&!read?'Verified · Plan the release':'Finish path','large',()=>switchStep(p,verify&&!read?'release':'done')),
      button('Something surprised me · Debugging','text alternate',()=>{investigate(p);save();open()}),
      button('Save for later','text alternate',leave))
  }
  function open({finished=false}={}){
    if(!projects.length){create();return}
    const p=projects[0]
    const heading=el('div','projectHeading')
    heading.append(el('span','eyebrow','Guided Development'),title(p.name))
    const pane=el('div','pathPane')
    if(stages[p.current])practice(p,pane)
    else work(p,pane)
    if(finished||p.current==='done')pane.append(el('floviate-support'))
    const side=map(p)
    if(p.history.length||p.work||p.release)side.append(log(p))
    side.append(el('small','storageHint',storageHint))
    screen('overview',heading,pane,side)
  }
  $('pathExit').onclick=leave
  return {
    open,
    update(seconds,rows){
      const p=projects[0],step=p.steps[p.current]
      checkpoint(step,seconds,rows.map(r=>r.seconds))
      save()
    },
    reflect(ended){
      const p=projects[0],step=p.steps[p.current]
      if(ended){
        step.position=0
        step.lengths=[]
      }
      step.reflect=true
      save()
      open({finished:ended})
    }
  }
}

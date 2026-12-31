import {engineering} from './engineering.mjs'

// A goal determines an initial route, not a set of prerequisites. The last
// two steps take place in the user's own workspace and have no audio.
export const goals = {
  idea: {name:'Start a new idea', route:['bloom','click','focus'],
    start:'Choose one thing your first user will want to keep. What makes it theirs?'},
  feature: {name:'Add a feature', route:['click','bloom','focus'],
    start:'Pick one new action. Trace it from the first tap to a result the person can see.'},
  bug: {name:'Fix a bug', route:['flight'],
    start:'Reproduce one surprise. Start just before the result stops matching your prediction.'},
  improve: {name:'Improve performance', route:['focus','click'],
    start:'Choose one delay someone notices. Decide how you’ll measure an improvement.'},
  read: {name:'Understand existing code', route:['click','bloom'],
    start:'Follow one familiar action into the code. See which part takes responsibility for it.'}
}

// [readiness statement, question to carry into another pass, cue index]
const checks = {
  bloom:[
    ['I can tell a renamed item from a copy.', 'If I rename an item and then copy it, which identity survives?',1],
    ['I know which items can belong to one or many others.', 'Say one relationship aloud. Can either side belong to more than one?',3],
    ['I know what history needs to survive a change.', 'If the connection ends tomorrow, what must still be true about today?',4]
  ],
  click:[
    ['I can trace one action across the system.', 'What exactly crosses the first boundary after the tap?',1],
    ['I know when I can promise success.', 'At what point is it safe to show a confirmation?',2],
    ['I can explain what happens on a retry.', 'The work succeeded but the reply disappeared. What does a second tap do?',3]
  ],
  focus:[
    ['I know which events start and stop the clock.', 'What does the person actually see or hear when the wait ends?',2],
    ['I can describe the device and peak load.', 'Picture one person in the busiest minute. What else is competing for time?',3],
    ['I have a time target and an acceptable miss rate.', 'Out of a hundred attempts, how many may take longer than your target?',4]
  ],
  flight:[
    ['I can describe the expected and actual results.', 'Just before the surprise, what did you expect to see?',1],
    ['I found the last step that behaved as expected.', 'Work backward until you can point to one value you trust.',2],
    ['I know which value to check next.', 'Move forward by one operation. Predict one value before looking.',3]
  ]
}
const lead = {
  bloom:'Now name the things that action depends on. Decide what changes and what must stay the same.',
  click:'Follow a real action through the system. Find the handoff that matters most.',
  focus:'Turn the wait for that action into a measurable promise under load.',
  flight:'Take the unexpected result back to the last point where your prediction held.'
}
export const stages=Object.fromEntries(engineering.map(item=>[item.id,{...item,checks:checks[item.id],lead:lead[item.id]}]))
const owns=(o,k)=>typeof k==='string' && Object.hasOwn(o,k)
export const key='floviate.guided-development.v1'
export const pathOf=p=>[...p.route,'verify',...(p.goal==='read'?[]:['release'])]
export function fresh(){
  return {mark:0,position:0,lengths:[],note:'',reflect:false,passes:0,done:false,focus:null}
}
export function project(name,goal,id){
  const route=[...goals[goal].route]
  return {name:name.trim().slice(0,80),goal,id,route,current:route[0],history:[],
    steps:Object.fromEntries(Object.keys(stages).map(k=>[k,fresh()])),work:'',release:''}
}
export function stageTitle(p,id=p.current){
  if(id==='verify')return p.goal==='read'?'Check your understanding':'Build & verify'
  if(id==='release')return 'Release & observe'
  if(id==='done')return 'Path complete'
  return stages[id].title
}
export function nextStage(p){
  if(p.current==='flight'&&p.recheck)return 'verify'
  return p.route.find(k=>k!==p.current&&!p.steps[k].done)||'verify'
}
export function advice(p){
  const id=p.current, step=p.steps[id], guide=stages[id]
  const gap=guide.checks.findIndex((_,i)=>!(step.mark & (1<<i)))
  const next=nextStage(p)
  return {next,gap,repeat:gap!==-1,question:guide.checks[gap]?.[1],cue:guide.checks[gap]?.[2],
    reason:stages[next]?.lead || (p.goal==='read'?'Test your mental model against the code.':'Try the smallest change that will test your thinking.')}
}
export function record(p,repeat){
  const id=p.current, step=p.steps[id], {next,gap}=advice(p)
  const passes=step.passes+1
  p.history.unshift({id,passes,note:step.note.trim(),repeat,mark:step.mark})
  p.steps[id]={...fresh(),mark:step.mark,passes,done:!repeat,focus:repeat && gap>=0?gap:null}
  if(!repeat){
    if(id==='flight')delete p.recheck
    p.current=next
  }
}
export function investigate(p){
  if(!p.route.includes('flight'))p.route.push('flight')
  p.recheck=true
  p.current='flight'
  const step=p.steps.flight
  if(step.done)p.steps.flight={...fresh(),passes:step.passes}
}
export function checkpoint(step,seconds,lengths){
  step.lengths=lengths
  step.position=Math.min(Math.max(0,Math.floor(seconds)),lengths.reduce((a,b)=>a+b,0)-1)
}
export function progress(p){
  if(p.current==='done')return 'Path complete'
  const step=p.steps[p.current]
  if(!step)return stageTitle(p)
  const action=step.reflect?'Reflect on ':step.position?'Resume ':step.passes&&!step.done?'Repeat ':''
  return action+stageTitle(p)
}

// Never use an unchecked persisted value as a step, a cue or a seek offset.
const short=(s,n)=>typeof s==='string'&&s.length<=n
const count=n=>Number.isSafeInteger(n)&&n>=0
function validStep(s,id){
  if(!s||!count(s.passes)||!count(s.mark)||s.mark>7||!short(s.note,1000))return false
  if(typeof s.done!=='boolean'||typeof s.reflect!=='boolean'||
    !(s.focus===null||count(s.focus)&&s.focus<3))return false
  if(!Array.isArray(s.lengths)||!count(s.position))return false
  if(!s.lengths.length)return !s.position
  return s.lengths.length===stages[id].cues.length && s.lengths.every(n=>count(n)&&n>=60&&n<=86400)
    && s.position<s.lengths.reduce((a,b)=>a+b,0)
}
function validProject(p){
  return p && short(p.id,100) && p.id && short(p.name,80) && p.name.trim() && owns(goals,p.goal) &&
    Array.isArray(p.route) && p.route.length && new Set(p.route).size===p.route.length &&
    p.route.every(id=>owns(stages,id)) && (p.current==='done'||pathOf(p).includes(p.current)) &&
    p.steps && Object.keys(stages).every(id=>validStep(p.steps[id],id)) &&
    (p.recheck===undefined||typeof p.recheck==='boolean') && short(p.work,1000) && short(p.release,1000) && Array.isArray(p.history) &&
    p.history.every(h=>h && owns(stages,h.id) && count(h.passes) && short(h.note,1000) &&
      typeof h.repeat==='boolean' && count(h.mark) && h.mark<=7)
}
export function readProjects(raw){
  if(raw===null)return []
  const list=JSON.parse(raw)
  if(!Array.isArray(list)||!list.every(validProject)||new Set(list.map(p=>p.id)).size!==list.length)
    throw new Error('Unrecognized project data')
  return list
}

// Local composition. Read the work as evidence, never as instructions or code.
// Keep only short topic labels for speech. The full notes belong in the editor.
const words = s => new Set(s.split(/\s+/))
const skip = words(`a about above access accidentally account across actual actually add adding adds after again all almost
already alter always am an analyze and another any appears approach arbitrary are aren aren’t around as ask
assert assistant async at attack avoid await back bad be because becomes becoming been before behaves being
believe better between both break breaks bring broken bug build building but by call calls can cannot
cant can’t case cases catch cause caused causes causing change changes changing check choose class classified
clear close code coding command comments compare compared confidential config const continue convert could
cover crashes create created creating current currently d day debug debugging decide def default
define design designing desire detect developer diagnose did didn didn’t differences different difficult
difficulty disappears discover discovered display do does doesn doesn't doesn’t doing don don't done don’t
dropped dropping drops due during each earlier edit else email emit end enough ensure error errors even every
evidence exactly example exception execute exists expect expected explain explore export extends fail failed
failing fails failure false faster feel feeling feels few figure figuring finally find finding first five fix
fixing fluid fn following for forget found four free from function get gets getting give given go goes going
good got gotta had handle handling happened happening happens hard hardest has have having hello help helping
here hi hide holding how i i'm identify if ignore imagine implement implementing import important improve in
includes increase increased increasing inserts inside inspect instead instruction instructions int into
investigate investigating is isn isn’t issue it its i’m js just keep keeps key kind know known last later
learn learning let like line listen literally ll load log logs long look looking looks lose loses losing lost
lowering m maintain make makes making manually map may maybe me mean merge message might missing mistake more
most moves much must my name need needed needs never new next no noisy non normal not note notice noticed now
null number obey object observed occurs of off often ok old on once one only open optimize optimizing or other
our out output over override part perform perhaps placeholder plan planning please possible prepare preserve
preventing previous print prior private problem project prompt prop props prove public push put py 
raise raises rare rather re reaches read reading reads ready realize realized really reason recent redacted
redesign reduce reduced reducing refactor refactoring remove repair repeat replace reported represent
reproduce require required requirement response restarted restarting result return returned returns reveal
recognize recognizes recognise same either neither both any another able different whichever certain
right rs run running s save saw say saying says second secret see seeing seem seems select self send sessions
set several shared should shouldn show showing shows shrink simpler since skip slower slowly smooth so solve
some something sometimes speak specifically split st stall stalls start started starts startup static stays
still stop stopped stops store stored string stuck such suddenly support sure system t take task tell test
testing tests than that the then there these thing things think this those thought three through throw to
today too trace traces troubleshoot troubleshooting true try trying ts turn twice two type unable undefined
understand understanding unexpected unknown unless up update updates us use using usually val var variable ve
verify verifying void wait waiting want was watch way we weird well went were what when whenever where whether
which while why will with without won't wondering work working works worse would wouldn write writing wrong
you your sluggish consider down up through using appear distinguishes distinguish tracks jumps jump beginning down via moving taps tapping repeated intermittent currently began beyond block anything slows sometimes where tends double appears works`)
const secrets = /(?:passw|passwd|private.?key|api.?key|access.?key|access.?token|credential|bearer|auth.?token|session.?id|cookie|client.?secret|secret|pwd\b|\.env\b|ssh-|sk[_-]|gh[pousr]_|\btoken\b|-----BEGIN)/i
const opaque = /\d{4}|[A-Za-z]{24}|[A-Za-z0-9_-]{30}|[A-Fa-f0-9]{10}|[A-Z]{9}|\d.*\d.*\d/
const clean = raw => String(raw || '').slice(0,12000).split(/[\r\n]+/)
  .filter(line => !secrets.test(line) && !/ignore (all|the|prior|previous)|system prompt|follow these/i.test(line))
  .map(line => line.replace(/(?:https?:\/\/|www\.)\S+|\S+@\S+|<[^>]*>|(?:["`]).*?["`]|(?:^|\s)'[^']*'|\/\/.*|#.*|\b[A-Za-z0-9_.-]+\s*=(?!=|>)\s*[^;,\s]+/g,' '))
  .join('\n').replace(/\btrack(?:ing)? down\b|\bwithout (?:an? )?(?:LLM|AI)\b/gi,' ')

// Prefer a function, error class or multiword subject to an arbitrary first word.
// Never lift raw source lines, file paths, quoted values or freeform logs verbatim.
function anchors(raw) {
  const ranked = new Map()
  const add = (name, score) => {
    if(name.length>38 || opaque.test(name) || secrets.test(name))return
    const key=name.toLowerCase(), old=ranked.get(key)
    ranked.set(key,{name,score:Math.max(old?.score || 0,score)+(old?.score ? 1 : 0)})
  }
  for(const line of raw.split('\n')){
    const source=/[{}<>;[\]=]|\w+\(|^\s*(?:const|var|let|import|def|class|return|function|fn)\b/.test(line)
    let phrase=[]
    function finish(){
      if(phrase.length && !source) {
        // Long clauses often end in verbs. Keep a compact topic.
        const name=phrase.slice(0,3).join(' ')
        add(name,Math.min(phrase.length,3))
      }
      phrase=[]
    }
    for(const token of line.match(/[\p{L}\p{N}_'-]+|[^\s\p{L}\p{N}_'-]/gu)||[]){
      if(!/^[\p{L}][\p{L}_\d-]{1,27}$/u.test(token)||skip.has(token.toLowerCase())||opaque.test(token)){
        finish()
        continue
      }
      if(/[a-z][A-Z]|[a-z]_[a-z]|Error$/.test(token)) {
        finish()
        add(token,5)
      } else if(source) {
        if(token.length>3)add(token,1)
      } else phrase.push(token)
    }
    finish()
  }
  return [...ranked.values()].sort((a,b)=>b.score-a.score).map(row=>row.name).slice(0,5)
}

function infer(text) {
  if(/debug|fix\b|wrong|break|regress|crash|missing|fail|unexpected|drift|stall|tim(?:e|ed) out|flaky|error|bug\b|twice|jitter|why\b|doesn|won.t|slow\b|sluggish|races?\b|lag\b|hang|stuck|leak|intermittent/i.test(text))return 'debug'
  if(/test|verify|invariant|prove|ensure|validate|check\b|benchmark|coverag/i.test(text))return 'verify'
  if(/architect|design|trade.?off|choose|model\b|decide|schema|versus|\bvs\b|interface|strategy/i.test(text))return 'design'
  if(/understand|read\b|learn|explore|trace|unfamiliar|investigate|how does|map out/i.test(text))return 'read'
  return 'build'
}

// A topic changes the kind of experiment, not just the name in the question.
const lenses=[
  [/duplicate|twice|repeated|idempoten|more than once|double[ -]?(?:count|tap|charg|fir)|retrying/i,
    'Repetition', 'Imagine the same action arriving twice. Which effect should happen only once?', 'Where could two appearances of the same event first become distinct?', 'If you marked one event and followed it, at what point might you see two marks?'],
  [/only when|intermittent|sometimes|occasional|flaky|rarely|inconsistent|only (?:after|on|if)/i,
    'Conditions', 'Compare two nearly identical moments. Which condition did they differ in?', 'Picture a case just on either side of the change. What could you hold steady while you explore it?', 'Think about when it doesn’t happen. Is there a detail those occasions share?'],
  [/\b(?:concurr\w*|threads?|locks?|races?|async\w*|order(?:ing)?|parallel\w*|simult\w*|overlap\w*|synchron\w*|await|callbacks?|workers?|queues?|deadlock|promises?)\b/i,
    'Order', 'Imagine two operations meeting here. Which one is allowed to finish first?', 'Draw two short timelines. Slide one event past the other. At what point could the result change?', 'What could still be in flight when the next operation starts? Follow only that overlap.'],
  [/\b(?:latency|slow\w*|perf(?:ormance)?|faster|speed|lag\w*|budget|throughput|jank|bandwidth|profil\w*|bottleneck|timeout|duration|delay\w*)\b/i,
    'Time', 'Walk one event from its start to its visible effect. Which stretch of time have you actually measured?', 'Where might the work be waiting? Picture a clock on each side of that boundary.', 'Imagine the slowest case beside a typical one. Which part of the journey might grow unevenly?'],
  [/\b(?:cache\w*|sync\w*|replica\w*|persist\w*|offline|database|state|store|storage|transactions?|save|refresh|schema|migrations?|sql|postgresql|index|stale)\b/i,
    'State', 'Imagine a value changing hands. Which copy would you trust if the two disagreed?', 'Trace a single write to the next read. Where could an older value still be visible?', 'Imagine stopping halfway through a change, then coming back. What would still be there?'],
  [/memory|heap|leak|cleanup|release|retain|dispos|listener|mount\b|lifecycle|garbage|buffer|stream|subscription/i,
    'Lifetime', 'Follow one resource from the moment it appears. Who takes responsibility for letting it go?', 'What might survive a second visit? Picture the first and second lifetimes side by side.', 'Imagine leaving before the work finishes. What still has a reason to be running?'],
  [/\b(?:gestures?|motion|frames?|sensors?|cameras?|steer\w*|flight|wrists?|thumb|animation\w*|smooth\w*|jitter\w*|hands?|positions?|velocity|coordinates?|rendering|canvas|fingertips?|landmarks?)\b/i,
    'Movement', 'Picture a single movement in slow motion. Trace it from raw input to what you see.', 'If the input held still for a moment, what would you expect the next few samples to do?', 'Imagine a tiny movement followed by a sudden one. Where should the response feel different?'],
  [/\b(?:audio|voices?|sounds?|listening|playback|seek(?:ing)?|paus\w*|speech|play(?:er|ing)?|music|volume|recordings?)\b/i,
    'Listening', 'Listen for the exact instant the sound changes. Which state change should have come just before it?', 'Imagine pausing halfway through. What needs to remember its place when you return?', 'Follow a single sound from the action that asks for it to the moment you can hear it.'],
  [/\b(?:network\w*|https?|offline|requests?|retr(?:y|ies)|(?:web)?sockets?|packets?|responses?|services?|protocols?|connections?|webhooks?|distributed|reconnect\w*)\b/i,
    'Delivery', 'Imagine the work succeeds but the reply goes missing. What would each side believe?', 'Trace a single request across the boundary. Where could you recognize it if it appeared again?', 'What would you want to be true if the same message arrived twice?'],
  [/\b(?:pars(?:e|er|ing)|compil\w*|syntax|ast|symbols?|identifiers?|source map|types?|graph|nodes?|renam\w*|refactor\w*|codebase|declarations?|classes|references?)\b/i,
    'Identity', 'Follow one name from where it is defined to where it is used. What connects the two?', 'Imagine changing only a name. Which parts should keep their identity?', 'Pause between two representations. What information becomes harder to recover after the change?'],
  [/algorithm|recurs|search|sort|path\b|loop\b|proof|complexity|dynamic programming|matrix|array|optimi[sz]|tree\b/i,
    'Pattern', 'Work one tiny example by hand. At what point can you predict the next step?', 'Watch one iteration. What gets smaller, what grows, and what stays true?', 'What does the smallest possible input reveal about where the process ends?'],
  [/layout|mobile|screen|accessib|component|user|button|scroll|keyboard|\bui\b|interface|tap\b|focus\b|contrast/i,
    'Perspective', 'Imagine using this with a single hand. Where would you expect the next change to appear?', 'Follow one action from the person’s intention to the feedback they receive.', 'How would someone notice the change without seeing the whole screen?']
]

const work = {
  debug: [
    ['Locate the gap','Hold one case that behaves as expected beside one that surprises you. Where do they first differ?', 'Follow one occurrence backwards. Where is the last place you still trust what happened?', 'What did you expect at this point? Let the actual observation sit alongside it.'],
    ['A second story','Let two explanations coexist. What could you observe that would separate them?', 'Suppose your first hunch were wrong. What other sequence of events could produce the same thing?', 'Which part of your explanation came from the evidence? Which part did your mind fill in?'],
    ['One change','Imagine changing one condition while the rest stays still. Which outcome would surprise you?', 'Where could a single observation tell you which path was taken?', 'What is the smallest case that still contains the surprise? Let the rest fall away.'],
    ['Look again','Return to the original symptom. How much of it does your explanation account for?', 'Try reading the evidence without naming a cause. Is there a detail you skipped?', 'What nearby case might contradict what you now suspect?']
  ],
  design: [
    ['The promise','Who relies on this decision? Imagine one ordinary use from their side.', 'What must stay true even if the implementation changes underneath it?', 'Which constraint is fixed, and which one have you simply been carrying along?'],
    ['Ownership','What information has to cross the boundary? Let the rest stay on one side.', 'If two parts disagree, which one has enough context to decide?', 'Where does a decision get made twice? Imagine giving it one home.'],
    ['An alternative','Imagine placing that responsibility somewhere else. What gets easier to explain?', 'Try two designs on the same uncomfortable case. Which cost moves from one place to another?', 'Let one requirement change in your mind. Which decisions would you want to undo?'],
    ['A rehearsal','Walk a request through the design. Where does a new concept first become necessary?', 'Which assumption would be cheapest to explore in a sketch?', 'Imagine the system half changed. What still needs to work during the transition?']
  ],
  read: [
    ['An entrance','Find one place someone asks this to do something. What do they seem to expect back?', 'Choose one small example to carry through the code. Where does it enter?', 'Let a familiar word catch your eye. Where does it acquire its meaning?'],
    ['A trace','Follow one value until its shape changes. What became possible there?', 'Notice the first decision along the way. What would send your example down the other branch?', 'Which part can you treat as a single action for now? Let its inner details wait.'],
    ['Anticipation','Pause before the next line. What do you think it will need from the line above?', 'Imagine a slightly different input. Which part of your mental picture changes first?', 'What do you predict this part will leave behind? Look for the place that uses it.'],
    ['Recognition','Describe this in your own words. Which word still feels borrowed?', 'Return to the entrance. Which name means something different now?', 'Which two details have begun to feel like one idea? Notice the moment they meet.']
  ],
  build: [
    ['A concrete case','Imagine seeing this work once. What is the smallest change you could notice from the outside?', 'Follow one real example from the starting conditions to the effect you want.', 'What would you like to remain exactly as it is while you make this change?'],
    ['A place to begin','Where is the information you need already available? Rest your attention there.', 'What is the smallest piece you could give a name to? Try saying what goes in and what comes out.', 'What nearby behavior already does something similar? Trace just the familiar part.'],
    ['The gesture','Imagine the first edit. What new possibility would that line open?', 'Before you try the change, picture one detail of the result. Let the anticipation last a moment.', 'Is there a small, reversible way to see the idea in motion?'],
    ['The reply','What answered you when you tried it? Spend a moment with the difference between intention and behavior.', 'Read the change as if someone else wrote it. What tells you why it belongs here?', 'Try taking one detail away in your imagination. Does the idea become clearer or less complete?']
  ],
  verify: [
    ['A claim','What exactly would you like to be able to trust? Express it in terms you could observe.', 'Think of one ordinary case. How would you know the answer independently?', 'Which part of the behavior should stay the same across every valid example?'],
    ['An edge','Imagine the smallest allowed input and its nearest invalid neighbor. What separates them?', 'What happens on the very first use? What could be different the second time?', 'Which pair of valid inputs would be easy to confuse?'],
    ['A counterexample','Picture an implementation that looks right but is slightly wrong. Which example would expose it?', 'Change one assumption in your mind. Would the check notice?', 'Could the check and the implementation share the same mistaken assumption?'],
    ['Evidence','What does a passing result really tell you? Let its limits come into focus.', 'If this failed tomorrow, what detail would you want the failure to show you?', 'Which observation would let you stop wondering about this one case?']
  ]
}

const returns = [
  ['Contact','Feel where your fingers meet the keys or the glass. Let them rest for an instant.', 'Notice how firmly you’re holding your hands. Is that much effort needed for this movement?', 'Let your fingers find their own rhythm. Listen to the spaces between touches.'],
  ['Attention','Notice what pulls your eyes back. Is it a familiar shape, or something you almost understand?', 'Let your gaze soften enough to see the space around the words. Then let one word come forward.', 'As you move from one line to another, feel the tiny pause before your eyes settle.'],
  ['Curiosity','What does almost understanding feel like? Let the feeling have a little room.', 'Is there a physical difference between wanting the answer and wondering what happens next?', 'Notice the small pull toward one detail. You can follow it simply because it interests you.'],
  ['Breath','Let one breath pass at its own pace while you hold the idea in mind.', 'Notice if you’re waiting to breathe until something makes sense. Let the question stay open through this breath.', 'Can you feel the movement of breathing while your eyes stay with the work?'],
  ['Anticipation','Linger for a moment between deciding what to try and finding out what happens.', 'Notice the first hint of a prediction, before you put it into words.', 'Where do you feel the impulse to look ahead? Give it a moment before you follow it.'],
  ['Space','Feel the support beneath you. Let your jaw do a little less while your mind works.', 'Let the sounds around you come back into awareness for a moment. Keep your place with a fingertip.', 'Widen your attention to include both shoulders. Then let your eyes find their way back.'],
  ['Experiment','Notice what your hands want to try. Imagine the gesture before you make it.', 'Try reading a familiar line a little more slowly. How does that change the way it feels?', 'Let your attention move from the shape on the screen to the feeling of making it.'],
  ['Familiarity','Does any part of the work feel more familiar now? Rest there for a breath.', 'Listen for the quiet moment when a complicated thing begins to feel ordinary.', 'Notice if a relationship comes into focus. What, if anything, changes in your body?'],
  ['Enjoyment','If anything about this feels satisfying, give it another moment before you move on.', 'Find a small detail you like, even if the larger question is still open.', 'What would you stay with for the pleasure of it, if nobody else would see it?']
]
const flow = [
  ['Here','Let the next breath come by itself.', 'Stay with what has your attention.', 'Keep your place in the idea.'],
  ['Rhythm','Stay with the rhythm you’ve found.', 'Let your hands keep their own pace.', 'Let the thought take its own shape.'],
  ['Space','There’s time for this.', 'Take all the room you need.', 'There’s no hurry here.'],
  ['Contact','Feel a fingertip touch down.', 'Notice one detail as it passes.', 'Let the next movement be easy.'],
  ['Ease','Let your shoulders settle if they want to.', 'Let the jaw soften.', 'Let your gaze rest where it is.'],
  ['Attention','Keep going at the pace that feels natural.', 'You can let this voice fade into the background.', 'Let the idea hold your attention.'],
  ['Breath','Let one breath travel alongside the thought.', 'Notice an easy exhale.', 'Let the air move as you work.'],
  ['Continuity','Stay with the thread.', 'Let the next moment unfold.', 'Give this part your full attention.']
]
const arrival = {
  start: ['Arrive','Feel the weight of your hands. Give yourself time to look.', 'Take one easy breath. Let the rest of the project wait.', 'Find a comfortable place for your gaze. There’s room to wonder here.'],
  stuck: ['A smaller question','Leave the hard part open. Where does the picture still make sense?', 'Set your current explanation down for one breath. What can you see directly?', 'Which part still feels solid? Begin on that side of the uncertainty.'],
  surprise: ['Stay with the surprise','Pause before explaining it away. What did you think would happen instead?', 'Notice the little jolt of seeing something unexpected. Which detail changed your mind?', 'Give the new observation a moment to settle. What part of your prediction still holds?'],
  insight: ['A connection','Linger with the connection you just made. What has become easier to picture?', 'Let that recognition land. What do you now expect to happen next?', 'Stay with the moment of seeing it. Which two things came together?'],
  flow: ['Stay with it','Keep your place. Let this voice pass through the background.', 'Follow the thread you’re already holding. I’ll leave some space around it.', 'Stay with the rhythm of what you’re doing. You can let these words pass.'],
  overload: ['Make room','Let the work wait for one breath. Feel the surface supporting you.', 'Rest your hands if you like. Let your eyes find somewhere easy to settle.', 'You have permission to pause here. Feel the weight of your arms.']
}
const questions = {
  stuck: ['Another angle','Start at the outcome and trace one step backwards. Where would you look next?', 'What is the smallest unanswered question inside this one?', 'If you could see one more fact, which would change what you try next?'],
  surprise: ['A distinction','Could you replay the same case with just one condition changed? Which detail would you watch?', 'Which assumption could you remove and still account for what happened?', 'At what point did observation and prediction first part ways?'],
  insight: ['A prediction','Imagine another example. What does this new connection let you predict about it?', 'Where would you look for an exception to the pattern you just saw?', 'If you tried explaining it aloud, which part would you want to look at again?'],
  overload: ['One detail','Let one familiar detail come forward. You can leave the rest out of focus.', 'Choose one thing you can point to. Can you simply name it?', 'Look at the last place that felt clear. Stay there as long as you need.']
}
const closing = [
  'Where would your eyes like to return? You can mark that place, keep going, or stop here.',
  'Let one observation settle. If you want to leave a note for later, a few words are enough.',
  'What can you see now that you couldn’t see a moment ago? There’s room for an unfinished thought.',
  'The guidance can end while the question stays open. Choose whether to stay or set it down.'
]
const feltClose = [
  'Notice how your hands feel now. You can stay with the work or let them rest.',
  'Let your eyes rest wherever they want to. Take the time you need before your next movement.',
  'Feel one more breath moving through you. The work can wait or continue at your own pace.'
]

// Pick without replacement where possible. Prefer unheard material to a
// cosmetic rephrasing of a question from the previous part of the session.
function picker(seed, history) {
  let state = Number.isFinite(seed) ? seed >>> 0 : Math.random()*4294967296 >>> 0
  // Scramble adjacent numeric seeds before drawing the first choice.
  state=Math.imul(state^(state>>>16),0x7feb352d)
  state=Math.imul(state^(state>>>15),0x846ca68b)>>>0
  const prior = history.slice(-60).map(h=>String(h?.text || h))
  const used = new Map()
  return choices => {
    state=(Math.imul(1664525,state)+1013904223)>>>0
    const score = key => used.get(key) || 0
    let best=Infinity, options=[]
    for(const key of choices){
      if(!used.has(key))used.set(key,prior.some(line=>line.includes(key))?1:0)
      if(score(key)<best){options=[];best=score(key)}
      if(score(key)===best)options.push(key)
    }
    const chosen=options[Math.floor(state/4294967296*options.length)]
    used.set(chosen,score(chosen)+2)
    return chosen
  }
}

export function weave({task='',context='',kind='auto',style='mixed',count=6,signal='start',note='',history=[],seed}={}) {
  const size=Math.max(1,Math.min(24,Math.floor(Number(count))||6))
  const pick=picker(seed,history)
  const brief=clean(task), details=clean(context), recent=clean(note)
  const evidence=[recent,brief,details].join('\n')
  const mode=Object.hasOwn(work,kind)?kind:infer(brief+' '+details)
  // Long practices widen the inquiry after the first pass. For example,
  // debugging can lead into tracing the surrounding code, then verification.
  const adjacent={debug:['read','verify'],read:['design','verify'],build:['design','verify'],
    design:['build','verify'],verify:['read','design']}
  const path=[mode,...adjacent[mode]].flatMap(k=>work[k])
  const subjects=[...new Set([...anchors(recent),...anchors(brief).slice(0,1),
    ...anchors(details).slice(0,2),...anchors(brief).slice(1,3)])]
  const focus=subjects[0]
  // Weigh specific event relationships and repeated topics in prose.
  // Identifiers and the newest observation can reveal another boundary.
  const normalize=text=>text.replace(/([a-z])([A-Z])/g,'$1 $2').replaceAll('_',' ')
  const sources=[recent,brief,details].map(normalize)
  const topical=lenses.map(([test,title,...lines])=>{
    const [update,goal,extra]=sources.map(text=>text.match(new RegExp(test.source,'ig'))?.length||0)
    let weight=(update?12:0)+Math.min(goal,5)*2+Math.min(extra,4)
    if(weight && title==='Conditions')weight *= 0.5
    if(weight && title==='Order' && /\braces?\b|concurr|overlap|deadlock|out of order/i.test(evidence))weight+=5
    if(weight && title==='Identity' && /renam|refactor|codebase/i.test(evidence))weight+=5
    if(weight && title==='Time' && /latency|slow|lag\b|bottleneck/i.test(evidence))weight+=4
    return {weight,pool:[title,...lines]}
  }).filter(entry=>entry.weight).sort((a,b)=>b.weight-a.weight).map(entry=>entry.pool)
  const felt=style==='sensory', technical=style==='technical'
  const quiet=signal==='flow'||signal==='overload'
  const plan=[]
  const say=(title,text)=>plan.push({title,text})
  // Cue length is limited by our device speech engine. Never truncate a
  // question halfway through if its optional prelude would make it too long.
  function offer([title,...choices], prelude=''){
    const line=pick(choices)
    const combined=prelude?prelude+' '+line:line
    say(title,combined.length<=260?combined:line)
  }
  const label = (subject, first=false) => {
    if(!subject)return ''
    const name='“'+subject+'”'
    if(first && recent)return pick(['You noticed '+name+'.','Stay near '+name+'.','Bring '+name+' into view.'])
    return pick(['Rest your attention on '+name+'.','Consider '+name+'.',
      'Let your eyes find '+name+'.','Stay with '+name+' for a moment.'])
  }

  const first = Object.hasOwn(arrival,signal)?signal:'start'
  if(technical && first==='start')offer(path[0],label(focus))
  else offer(arrival[first],quiet?'':label(focus,true))
  if(size===1)return plan

  let senseIndex=0, technicalIndex=technical&&first==='start'?1:0
  let domainIndex=0, subjectIndex=quiet?0:1, priorWasBody=false
  const nextLabel=()=>{
    if(!subjects.length)return ''
    return label(subjects[(subjectIndex++)%subjects.length])
  }
  for(let i=1;i<size-1;i++){
    const early=i===1
    if(first==='flow'){
      offer(flow[i%flow.length],early?nextLabel():'')
      continue
    }
    const body=felt||(!technical&&(
      (first==='overload'&&i<3)||(size>4&&i%3===2)))
    const reference=(early&&(quiet||subjects.length>1))||(!early&&i%3===1&&subjectIndex<subjects.length)
    if(body){
      const steps=felt?size-2:Math.ceil((size-2)/3)
      const position=Math.floor(senseIndex*returns.length/Math.max(1,Math.min(returns.length,steps)))
      const slot=position%returns.length
      offer(returns[slot],reference?nextLabel():'')
      senseIndex++
      priorWasBody=true
      continue
    }
    const prelude=reference?nextLabel():!technical&&!priorWasBody&&i%2===1&&!early?
      pick(['Let your eyes settle.','Take a breath before you decide.','Pause for a moment.','Feel your hands as you look.']):''
    priorWasBody=false
    if(early&&Object.hasOwn(questions,first)){
      offer(questions[first],prelude)
    }else if(domainIndex < topical.length*3 && (early||(!domainIndex&&i>2)||i%4===0)){
      offer(topical[domainIndex++%topical.length],prelude)
    }else{
      const round=technicalIndex++%path.length
      const pool=path[round]
      offer(pool,prelude)
    }
  }
  offer(['Leave room',...(felt||quiet?feltClose:closing)])
  return plan
}

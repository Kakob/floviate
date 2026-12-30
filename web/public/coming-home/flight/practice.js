// Each cue leaves time to try the motion. No scores or time penalties in the meditation.
export const cues = [
  ['Settle in','Settle into your seat. Let your shoulders soften, and feel the weight of your arms.',
   'Rest your elbow. Keep your eyes open.', 'Rest your hand. Drag anywhere to steer.'],
  ['Feel your fingertips','Breathe at your own pace. Notice the space between your thumb and your first finger.',
   'Keep your palm facing the camera.', 'Let your fingertip touch the screen.'],
  ['Find your glide','Imagine the span of your wings. Let them rest on the air for a moment.',
   'Keep your wrist upright, fingers loose.', 'Lift your finger to glide.'],
  ['Bank left','Ease into a left turn. Notice how little effort it takes to tip one wing.',
   'Bring the left edge of your palm closer.', 'Drag gently to the left.', 'left'],
  ['Bank right','Find the center again. When you feel ready, drift to the right.',
   'Bring the right edge of your palm closer.', 'Release, then drag to the right.', 'right'],
  ['Rise','Level your wings. Let your hand rise a little, and watch the horizon sink.',
   'Bring your wrist toward the lens.', 'Slide your finger up.', 'rise'],
  ['Descend','Let your hand settle lower. Glide down as gently as a feather.',
   'Tip your fingers toward the lens.', 'Slide your finger down.', 'descend'],
  ['Catch the wind','Bring your thumb and first finger together, or hold the boost button. Feel the air pick up.',
   'Pinch your thumb and index finger.', 'Hold Boost for a moment.', 'boost'],
  ['Let go','Release. Let the breeze carry you. Notice what changes as you slow down.',
   'Open your fingers and return to center.', 'Lift both fingers from the screen.', 'release'],
  ['Find a landmark','Choose a point in the distance. With one small movement, guide your wings toward it.',
   'Combine a turn with a small wrist tilt.', 'Drag a little to the left.'],
  ['Follow your breath','Try a turn of your own. Let your breath find its own rhythm as you glide.',
   'Steer with a soft wrist. Pinch for speed.', 'Drag gently to the right.'],
  ['Come back','Let your hand come to rest. Feel the chair beneath you again, and take in the room.',
   'Let the wings coast on their own.', 'Let the wings coast on their own.']
]
export const interval = 15
export const length = cues.length * interval
export const stepAt = t => Math.min(cues.length - 1, Math.max(0, Math.floor(t / interval)))
export const stamp = t => Math.floor(t/60)+':'+String(Math.floor(t%60)).padStart(2,'0')
export const motions = {left:'Bank left', right:'Bank right', rise:'Rise', descend:'Descend', boost:'Boost', release:'Release'}
export const describe = ({x,y,boost}) => {
  const lean = Math.abs(x)>.14, lift = Math.abs(y)>.14
  const move = lean || lift ? Math.abs(x) >= Math.abs(y) ? x < 0 ? 'left' : 'right' : y < 0 ? 'descend' : 'rise' : ''
  return [motions[move], boost && 'Boost'].filter(Boolean).join(' · ') || 'Gliding'
}
// Require deliberate input, not transient camera jitter. Count release only
// after a sustained pinch/boost followed by opening within the same input run.
export function observe() {
  const seen = new Set(), hold = {}
  let pinched=false
  function clear(){
    pinched=false
    for (const name in hold) hold[name]=0
  }
  function read({x,y,boost},dt) {
    const active = {left:x<-.18, right:x>.18, rise:y>.18, descend:y<-.18,
      boost, release:pinched && !boost}
    for (const [name,yes] of Object.entries(active)){
      hold[name] = yes ? (hold[name]||0) + dt : 0
      if (hold[name] >= .28) {
        seen.add(name)
        if (name==='boost') pinched=true
        if (name==='release') pinched=false
      }
    }
  }
  return {seen,read,clear}
}

// A fixed 15-second rhythm lets the flyer move freely between spoken cues.
// Offsets are relative to the current path, so a missed hoop never piles up.
const offsets=[[0,0],[0,0],[0,0],[-13,0],[13,0],[0,11],[0,-11],[0,0],[0,0],[-12,3],[12,-2]]
export const ringTotal=offsets.length
export function placeRing(p,elapsed){
  const i=stepAt(elapsed), local=elapsed-i*interval, crossing=12.6
  if(i>=ringTotal){p.ring=null;return}
  if(p.ring?.index!==i){
    const [dx,dy]=offsets[i]
    // Rebase the scenery at the edge of the valley so the requested turn
    // is always possible, including after a long full-bank turn.
    p.x=Math.max(-130,Math.min(130,p.x))
    p.y=Math.max(58,Math.min(203,p.y))
    p.ring={index:i,x:p.x+dx,y:p.y+dy,r:8,passed:false,through:false}
  }
  const g=p.ring
  const remaining=crossing-local
  // The last few metres open out quickly. Pinching changes airspeed and
  // the scenery but never races ahead of the voice or the next cue.
  const distance=remaining*(12-4.6*Math.max(0,remaining)/crossing)
  g.z=p.z+distance
  g.opacity=Math.min(1,local/.85,Math.max(0,(distance+8)/8))
  g.aligned=Math.hypot(g.x-p.x,g.y-p.y)<=g.r
  if(!g.passed && remaining<=0){
    g.passed=true
    g.through=g.aligned
    if(g.through)return 'through'
  }
}
const ringCues=[
 ['Settle in','Rest your elbow. Let your shoulders soften. Notice the golden ring ahead of you.','Let the ring come to you.'],
 ['Feel your fingertips','Breathe at your own pace. Keep your palm still, and let the next ring come to you.','Hold your starting position.'],
 ['Find your glide','Imagine your hand is a pair of wings. You can glide right through, or let a ring drift by.','A small tilt is enough.'],
 ['Bank left','Bring the left edge of your palm a little closer. Drift left toward the ring, then level out.','Left edge closer · Return to center'],
 ['Bank right','Return to center. Now bring the right edge closer, and follow the light to your right.','Right edge closer · Return to center'],
 ['Rise','Gently tilt your wrist toward the camera. Let your wings carry you up to the ring.','Wrist toward the lens'],
 ['Descend','Tip your fingers toward the camera. Glide down through the light, as gently as a feather.','Fingertips toward the lens'],
 ['Catch the wind','Touch your thumb and index finger together. Feel the air pick up beneath your wings.','Pinch to catch the wind.'],
 ['Let go','Open your fingers. Feel the change in speed. Let the next ring come to you.','Release and glide.'],
 ['Find the light','Find the ring just ahead and to your left. See how little movement it takes to reach it.','Turn gently left.'],
 ['Follow the light','Follow the last ring to your right. When you’re ready, let your hand return to center.','Turn gently right.'],
 ['Come back','Let your hand come to rest. Feel the chair beneath you again, and take in the room.','Let the wings coast on their own.']
]
// Match the general guide's captions while the flyer uses taught gestures.
// Only the short camera hint changes. Cue timing and movement goals stay put.
const personalHints=[
  'Let the ring come to you.', 'Hold your starting position.', 'Glide at center.',
  'Use your left turn.', 'Use your right turn.', 'Use your climb.', 'Use your dive.',
  'Pinch to boost.', 'Release and glide.', 'Use your left turn.', 'Use your right turn.',
  'Let the wings coast on their own.'
]
export function cueFor(index,count,side,personal=false){
  const original=cues[index]
  if(count!==1)return original
  if(personal){
    const cue=original.slice()
    cue[2]=personalHints[index]
    return cue
  }
  const cue=[...ringCues[index],original[3],original[4]]
  const dx=offsets[index]?.[0]
  if(dx && (side==='left'||side==='right')){
    const direction=dx<0?'left':'right'
    const finger=direction===side?'Pinky':'Thumb'
    cue[2]=finger+' side closer to turn '+direction
  }
  return cue
}

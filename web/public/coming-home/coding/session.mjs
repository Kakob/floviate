// Schedule is the only source of timing. Regenerating the next prompts must
// never move the start time of one that the listener already heard.
export const total = rows => rows.reduce((n,row)=>n+row.seconds,0)
export function distribute(cues, seconds) {
  const budget=Math.max(Math.round(seconds), cues.length*35)
  return cues.map((c,i)=>({...c,seconds:Math.floor((i+1)*budget/cues.length)-Math.floor(i*budget/cues.length)}))
}
export function locate(rows, seconds) {
  let start=0
  for(let i=0;i<rows.length;i++){
    if(start+rows[i].seconds>seconds)return {index:i,start}
    start+=rows[i].seconds
  }
  return {index:rows.length,start}
}
export function sizing(seconds,pace,signal) {
  // A brief return to the body can be useful during overload. In flow, ask
  // for even less attention. Neither mode cuts off an ongoing concentration.
  const target=signal==='flow'?Math.max(240,pace*2):signal==='overload'?Math.max(120,pace):pace
  const count=Math.max(3,Math.min(24,Math.round(seconds/target)))
  return {count,interval:Math.round(seconds/count)}
}
export function revise(rows, now, scheduled) {
  const prefix=[]
  for(const row of rows){
    if(now<=0)break
    prefix.push({...row,seconds:Math.min(row.seconds,now)})
    now-=row.seconds
  }
  return prefix.concat(scheduled)
}

export async function deviceReady(){
  try{return (await globalThis.LanguageModel?.availability())==='available'}
  catch{return false}
}
export async function writeHere(prompt, signal) {
  // Never trigger a model download or send work to a remote API.
  if(!await deviceReady())throw new Error('No local model is ready. You can still paste a script.')
  const session=await globalThis.LanguageModel.create({signal})
  try{return await session.prompt(prompt,{signal})}finally{session.destroy()}
}

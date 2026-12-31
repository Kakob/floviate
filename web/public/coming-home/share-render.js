// Draw just the meditation. No camera, app controls or surrounding document.
const pending=new Map()
function script(name){
  if(!pending.has(name)){
    const s=document.createElement('script')
    s.src=new URL(name,import.meta.url)
    const p=new Promise((resolve,reject)=>{
      s.onload=resolve;s.onerror=()=>{pending.delete(name);reject(Error('Could not load artwork'))}
    })
    pending.set(name,p)
    document.head.append(s)
  }
  return pending.get(name)
}
function lines(c,text,width){
  const rows=[]
  let line=''
  for(const word of text.trim().split(/\s+/)){
    const next=line?line+' '+word:word
    if(c.measureText(next).width<=width){line=next;continue}
    if(line)rows.push(line)
    line=''
    for(const ch of word){
      if(c.measureText(line+ch).width>width){rows.push(line);line=''}
      line+=ch
    }
  }
  if(line)rows.push(line)
  return rows
}
export async function painter(session){
  const {kind,visual:v,cues,title}=session
  let background
  if(kind==='flight'){
    background=await window.replayFlightPainter(session)
  }else if(kind==='mandala'){
    if(!window.drawShareMandala){
      await script('mandala/points.js')
      await script('mandala/mandala.js')
      await script('mandala/share-art.js')
    }
    background=(ctx,t,cue)=>window.drawShareMandala(ctx,t,cue||{},v)
  }else{
    const layer=document.createElement('canvas')
    const field=window.lightField(layer,true)
    const file={rain:'home',lake:'lake',snow:'snow'}[v.place]
    let art
    if(file){
      art=new Image()
      art.src=new URL('./'+file+'.svg',import.meta.url)
      try{await art.decode()}catch{art=null}
    }
    background=(c,t,q)=>{
      const color=q?.color||({joy:[255,183,128],relief:[131,209,245],belong:[194,167,251]})[v.feel]
      const cue={kind:q?.light||'vision',color,duration:Math.max(.1,(q?.end||0)-(q?.start||0)),intensity:76}
      field.draw(t*1000,cue,t-(q?.start||0),true,false)
      c.drawImage(layer,0,0,720,1280)
      if(art){
        c.save()
        c.globalAlpha=q?.scene ? .94 : .53
        c.beginPath();c.arc(360,534,191,0,Math.PI*2);c.clip()
        c.drawImage(art,167,341,386,386)
        c.restore()
      }
    }
  }
  let last,rows=[]
  return (c,t,words=true)=>{
    const q=cues.find(x=>x.start<=t&&x.end>t)
    c.save()
    c.fillStyle='#080a19';c.fillRect(0,0,720,1280)
    c.save();background(c,t,q);c.restore()
    const g=c.createLinearGradient(0,0,0,1280)
    g.addColorStop(0,'rgba(4,5,22,.68)');g.addColorStop(.27,'rgba(4,5,22,0)')
    g.addColorStop(.52,'rgba(3,6,18,0)');g.addColorStop(.76,'rgba(4,6,20,.78)');g.addColorStop(1,'#080916')
    c.fillStyle=g;c.fillRect(0,0,720,1280)
    c.textAlign='center';c.fillStyle='#eeedff';c.shadowColor='#05061a';c.shadowBlur=8
    c.font='600 28px system-ui';c.fillText('◇  Floviate',360,108)
    c.font='42px Georgia, serif';c.fillText(title,360,178,590)
    if(q){
      c.font='500 25px system-ui';c.fillStyle='#dedaff'
      c.fillText(q.label,350,870,550)
      if(words&&q.text){
        c.fillStyle='white';c.font='38px Georgia, serif'
        if(last!==q){rows=lines(c,q.text,550);last=q}
        const pages=Math.ceil(rows.length/4)
        const offset=4*Math.min(pages-1,Math.floor(pages*(t-q.start)/(q.end-q.start)))
        rows.slice(offset,offset+4).forEach((line,i)=>c.fillText(line,344,930+i*47,556))
      }
    }
    c.restore()
  }
}

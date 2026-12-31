'use strict'
;(()=>{
  let layer,paint
  window.drawShareMandala=(ctx,t,cue,visual)=>{
    if(!paint){
      layer=document.createElement('canvas')
      layer.width=600;layer.height=760
      paint=createField(layer,true)
    }
    const {duration,still,rest,trail=[]}=visual
    const pct=Math.max(0,Math.min(1,t/duration))||0
    const stop=Math.min(trail.length,1+Math.floor(pct*trail.length))
    const selected=cue?.point||trail[stop-1]||0
    const dim=rest?Math.max(0,(stop-1)/Math.max(1,trail.length-1)):0
    paint({view:cue?.view||'mandala',selected,trail:trail.slice(0,stop)},still?0:rest?t*(1-.465*pct):t)
    ctx.save()
    const wash=ctx.createRadialGradient(360,566,30,360,566,670)
    wash.addColorStop(0,'#161838');wash.addColorStop(1,'#060719')
    ctx.fillStyle=wash;ctx.fillRect(0,0,720,1280)
    ctx.globalAlpha=1-dim*.7
    ctx.drawImage(layer,60,162)
    if(selected){
      const [x,y]=fieldCoords[selected-1]
      ctx.translate(x+60,y+162)
      ctx.fillStyle=points[selected-1].color
      ctx.beginPath();ctx.arc(0,0,14,0,Math.PI*2);ctx.fill()
      ctx.strokeStyle='#ffffffcc';ctx.lineWidth=1.8;ctx.stroke()
    }
    ctx.restore()
  }
})()

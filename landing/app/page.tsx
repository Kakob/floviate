"use client";
import {useEffect, useRef, useState, type FormEvent} from "react";
import {AudioLines, ChevronDown, ChevronLeft, ChevronRight, CircleCheck, Feather, Heart, Lightbulb, Menu, MessageCircle, Mic, Orbit, Pause, Play, Send, SlidersHorizontal, X} from "lucide-react";
import waves from "./waves.json";

const app = "https://app.floviate.com/";
const mandala = app + "mandala/";
const flight = app + "flight/";
const guided = app + "coding/#guided";
const conversation = app + "#conversation";
const current = "0.5.0";
const releases = [current, "0.4.0", "0.3.0", "0.2.0"];
const samples = [
  {src:"way-home", name:"The way home", text:"Picture the last stretch of the way home. There’s a light on up ahead. Even at this distance you know which window it is. Someone’s in the kitchen."},
  {src:"breath", name:"One easy breath", text:"See if you can catch a breath that’s already on its way in. Let the air slip away, like water running back down the sand."},
  {src:"place", name:"A place for you", text:"In the kitchen, there’s a pot of soup on the stove. A spoon taps the side of the pot. Somebody’s already set a place for you. All you have to do is sit down."}
];
function Logo(){
  return <a href="#home" className="brand" aria-label="Floviate home"><img src="/favicon.svg" width="43" height="39" alt=""/>Floviate</a>
}
function Header(){
  const [open,toggle]=useState(false);
  const menuButton=useRef<HTMLButtonElement>(null)
  const header=useRef<HTMLElement>(null)
  useEffect(()=>{
    if(!open)return
    function closeOutside(e:Event){
      if(!header.current?.contains(e.target as Node))toggle(false)
    }
    document.addEventListener("pointerdown",closeOutside)
    document.addEventListener("focusin",closeOutside)
    return ()=>{
      document.removeEventListener("pointerdown",closeOutside)
      document.removeEventListener("focusin",closeOutside)
    }
  },[open])
  return <header ref={header} onKeyDown={e=>{if(open&&e.key==="Escape"){toggle(false);menuButton.current?.focus()}}} onClick={e=>{if((e.target as Element).closest('a'))toggle(false)}}>
    <Logo/>
    <button ref={menuButton} className="mobile" aria-expanded={open} aria-controls="nav" aria-label={open?"Close menu":"Open menu"} onClick={()=>toggle(!open)}>{open?<X/>:<Menu/>}</button>
    <nav id="nav" aria-label="Explore" className={open?"expanded":""}>
      <a href="#ways">Three ways home</a>
      <a href={mandala}>Body Mandala</a>
      <a href={flight}>Flight meditation</a>
      <a href={guided}>Coding</a>
      <a href="#how">How it works</a>
      <a href="#whats-new">What’s new</a>
      <a href="#feedback">Feedback</a>
      <a className="bookNav" href="/sessions">1:1 sessions</a>
    </nav>
    <a href={app} className="open button">Open app</a>
  </header>
}
function Sample(){
  const audio=useRef<HTMLAudioElement>(null)
  const [index,select]=useState(0),[playing,toggle]=useState(false),[tick,update]=useState(0),[error,setError]=useState(false),[caption,show]=useState(false)
  const item=samples[index];
  async function play(){
    const a=audio.current!
    setError(false)
    try {await a.play()} catch(err) {if ((err as Error)?.name!=="AbortError")setError(true)}
  }
  function skip(direction:number){
    const a=audio.current!, resume=!a.paused
    const next=(index+direction+samples.length)%samples.length
    a.pause();a.src='/'+samples[next].src+'.mp3';select(next);update(0);setError(false)
    if(resume)void play()
  }
  const stamp=(n:number)=>"0:"+String(Math.floor(Math.min(n,24))).padStart(2,"0")
  return <section className="sample" aria-label="Listen to a sample">
    <audio preload="metadata" src={'/'+item.src+'.mp3'} ref={audio} onTimeUpdate={e=>update(e.currentTarget.currentTime)} onPlaying={()=>toggle(true)} onPause={()=>toggle(false)} onEnded={()=>{toggle(false);update(0);if(audio.current)audio.current.currentTime=0}} onError={()=>setError(true)}/>
    <div className="sampleTop">
      <button className="play" aria-label={playing?"Pause sample":"Play sample"} onClick={()=>{if(audio.current?.paused)void play();else audio.current?.pause()}}>{playing?<Pause fill="currentColor" size={18}/>:<Play fill="currentColor" size={18}/>}</button>
      <div className="track"><small>Session preview</small><strong aria-live="polite">{item.name}</strong></div>
      <button className="skip" aria-label="Previous sample" onClick={()=>skip(-1)}><ChevronLeft size={20}/></button><button className="skip" aria-label="Next sample" onClick={()=>skip(1)}><ChevronRight size={20}/></button>
    </div>
    <div className="sound"><div className="bars">{waves[index].map((n,i)=><i key={i} style={{height:n}} className={i/78<tick/24?"heard":""}/>)}<input type="range" aria-label="Sample position" min="0" max="24" step="0.1" value={Math.min(tick,24)} aria-valuetext={stamp(tick)} onChange={e=>{const t=+e.target.value;audio.current!.currentTime=t;update(t)}}/></div><span>{stamp(24-tick)}</span></div>
    <button className="trans" aria-expanded={caption} onClick={()=>show(!caption)}>{caption?"Hide transcript":"Transcript"} <ChevronDown size={13}/></button>
    {caption&&<div className="script">{item.text}</div>}
    {error&&<div className="script" role="alert">Couldn’t load this sample. <a href={app}>Open the player</a></div>}
  </section>
}
const paths = [
  {
    id: "mind", name: "Mind", title: "I Got It", icon: AudioLines, image: "at-the-table",
    headline: "Have the conversation you’ve been waiting for.",
    description: "Record your side of the conversation. Choose a voice to answer you, or write the words you’ve always wanted to hear.",
    invitation: "Meet your younger self, your future self, or someone you imagine waiting for you at the kitchen table.",
    thought: "Somebody’s already set a place for you.",
    href: conversation, action: "Build a conversation",
  },
  {
    id: "body", name: "Body", title: "Body Mandala", icon: Orbit, image: "body-mandala",
    headline: "Explore the world within you.",
    description: "Follow fifteen points of awareness through an interactive visualization of light and movement. Rest your attention somewhere specific or take a guided journey through the whole mandala.",
    invitation: "Choose your intention, your soundscape and your pace.",
    thought: "What does it feel like to be here, right now?",
    href: mandala, action: "Explore Body Mandala",
  },
  {
    id: "sky", name: "Sky", title: "Flight Meditation", icon: Feather, image: "flight-sky",
    headline: "Remember what it feels like to fly.",
    description: "Glide above floating islands. Steer with subtle movements of your hand or the touch of a finger. Each golden ring plays a note, creating a little melody as you fly.",
    invitation: "Three minutes of breathing, moving and playing.",
    thought: "The sky is yours.",
    href: flight, action: "Take flight",
  },
]

function ThreeWays(){
  return <section id="ways" aria-labelledby="ways-title" className="ways">
    <div className="waysIntro">
      <h2 id="ways-title">Three ways home</h2>
      <p>Mind. Body. Sky. Choose what feels right today.</p>
    </div>
    <div className="paths">
      {paths.map(({id,name,title,icon:Icon,image,headline,description,invitation,thought,href,action})=>
        <article className={"path "+id} key={id}>
          <div className="scene" aria-hidden="true">
            <img loading="lazy" decoding="async" src={'/'+image+'.webp'} width="960" height="540" alt=""/>
            {id==="sky" && <div className="rings"><i/><i/><i/></div>}
          </div>
          <div className="pathBody">
            <div className="label"><Icon size={18}/>{name}</div>
            <h3>{title}</h3>
            <p className="hook">{headline}</p>
            <p>{description}</p>
            <p>{invitation}</p>
            <p className="thought">{thought}</p>
            <a className="button" href={href}>{action}</a>
          </div>
        </article>
      )}
    </div>
    <div className="choice">
      <h3 className="label">What makes Floviate different?</h3>
      <p>Sometimes you want someone to guide you.<br/>
        Sometimes you want to hear yourself.<br/>
        <em>Sometimes you just want to fly.</em>
      </p>
      <p>Floviate gives you room to choose.</p>
      <a href={app} className="button secondary">Open Floviate</a>
    </div>
  </section>
}

const steps=[
  {title:"Choose a feeling",icon:Heart,art:"lake",text:<>Which feeling would you like a little more of today? Pick <b>Relief</b>, <b>Joy</b> or <b>Belonging</b>.</>,link:app,label:"Choose a feeling"},
  {title:"Set the pace",icon:SlidersHorizontal,art:"snow",text:<>Choose <b>3, 5 or 10 minutes</b> and tap <b>Begin meditation</b>. Want to change the story, background or pauses? Tap <b>Customize this session</b>.</>,link:app+"#guide",label:"See the quick guide"},
  {title:"Record a whole session",icon:Mic,art:"home",text:<>Tap <b>Record my voice</b> and preview the script. Tap <b>Record full session</b> and allow the microphone. Read along or speak freely. Listen back, then save in your browser or download the audio.</>,link:app+"#record",label:"Open the recorder"},
  {title:"Build a conversation",icon:MessageCircle,art:"lake",text:<>Tap <b>Write my own</b> and type a reply. Try voices on your device, or pick a prerecorded reply. Record your side, tap <b>Play both</b>, then <b>Use this exchange</b>.</>,link:conversation,label:"Open the conversation builder"}
];
function Guide(){
  const [step,pick]=useState(0)
  return <section id="how" className="guide block">
    <div><div className="label">How it works</div><h2>Make it yours.</h2>
    {steps.map(({title,icon:Icon,text,link,label},i)=><div className="step" key={i}>
      <h3><button aria-expanded={step===i} aria-controls={'step-'+i} onClick={()=>pick(step===i?-1:i)}><Icon size={21}/>{title}<ChevronDown size={20}/></button></h3>
      <div className="tip" hidden={step!==i} id={'step-'+i}><p>{text}</p><a className="textlink" href={link}>{label}</a></div>
    </div>)}
    </div>
    <figure><img src={'/'+(steps[step]?.art||'home')+'.svg'} alt="" width="330" height="330"/>
      <figcaption>{step===0?"“There’s a light on up ahead.”":step===1?"“Stay with one breath as it turns, all by itself, into the next.”":"“You’re home. I’ve got it from here.”"}</figcaption></figure>
  </section>
}

const categories=[['idea','An idea',Lightbulb],['issue','A problem',MessageCircle],['love','What I liked',Heart]] as const;
function Feedback(){
  const [version,setVersion]=useState(current), [category,pick]=useState<string>("idea"),[message,edit]=useState(""),[status,set]=useState(""),[error,warn]=useState("");
  const id=useRef(""),busy=useRef(false);
  useEffect(()=>{
    const sync=()=>{const v=new URLSearchParams(location.search).get("v");if(v&&releases.includes(v))setVersion(v)};
    sync();window.addEventListener("popstate",sync);return ()=>window.removeEventListener("popstate",sync)
  },[])
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(busy.current)return;
    if(!message.trim()){warn("Write a short message first.");return}
    const website=new FormData(e.currentTarget).get("website")
    busy.current=true;set("sending");warn("")
    const controller=new AbortController(),timer=setTimeout(()=>controller.abort(),14000)
    try{
      id.current ||= crypto.randomUUID()
      const r=await fetch("/api/feedback",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({version,category,message:message.trim(),website,id:id.current}),signal:controller.signal});
      const result=await r.json() as {ok?:boolean,error?:string}
      if(!r.ok||!result.ok)throw Error(result.error||"Please try again.")
      set("sent");edit("");id.current=""
    }catch{set("");warn("We couldn’t confirm delivery. Your message is still here. Try sending again.")}
    finally{clearTimeout(timer);busy.current=false}
  }
  return <section id="feedback" className="feedback">
    <div className="block">
      <div><div className="label">Feedback · v{version}</div><h2>How did it feel?</h2><p>Was a moment just right? Was a button hard to find? Tell us what you’d like to see in the next version of Floviate.</p></div>
      {status==="sent"?<div className="sent" role="status"><CircleCheck size={32}/><h3>Thanks for sharing.</h3><p>Your feedback was saved for v{version}.</p><button className="textlink" onClick={()=>{set("");pick("idea")}}>Write another message</button></div>:
      <form onSubmit={submit}>
        <fieldset disabled={status==="sending"}><legend>What’s on your mind?</legend>
        <div className="categories">{categories.map(([val,title,Icon])=><label key={val}><input type="radio" name="category" value={val} checked={category===val} onChange={()=>{pick(val);id.current=""}}/><Icon size={16}/>{title}</label>)}</div>
        <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="decoy"/>
        <textarea aria-label="Your feedback" placeholder={category==="issue"?"What happened, and what did you expect?":category==="love"?"What would you keep just as it is?":"One thing I’d love to try…"} maxLength={1200} value={message} onChange={e=>{edit(e.target.value);id.current="";warn("")}} required/>
        <div className="note"><span>Your note goes privately to Floviate with its category and app version. Leave out personal or health details.</span><span>{message.length}/1200</span></div>
        {error&&<p className="error" role="alert">{error}</p>}
        <button type="submit" className="button primary">{status==="sending"?"Sending…":"Send feedback"} <Send size={16}/></button></fieldset>
      </form>}
    </div>
  </section>
}
export default function Home(){
  return <main id="home">
    <section className="hero">
      <Header/>
      <div className="heroBody">
        <div className="intro">
          <div className="feelings">Relief <span>·</span> Joy <span>·</span> Belonging</div>
          <h1>A meditation<br/> <em>that sounds like you.</em></h1>
          <p>Choose how you’d like to feel. Hear the words you’ve been needing. Even in your own voice.</p>
          <p>Start with a three-minute guided meditation or create something entirely your own.</p>
          <div className="actions">
            <a href={app} className="button primary" aria-label="Begin · 3 minutes"><Play size={16} fill="currentColor"/>Begin · 3 min</a>
            <a href={app+"#record"} className="button secondary"><Mic size={19}/>Record my voice</a>
          </div>
          <a href="/sessions" className="bookIntro">Make a meditation with Jacob · $25</a>
        </div>
        <Sample/>
      </div>
      <a className="down" href="#ways" aria-label="Explore three ways home"><ChevronDown size={22}/></a>
    </section>
    <ThreeWays/>
    <Guide/>
    <section id="whats-new" className="release block">
      <div><div className="label">What’s new</div><h2>Guided Development</h2>
        <div className="date"><time dateTime="2026-12-31">December 31, 2026</time></div>
      </div>
      <div>
        <h3>Bring one question from your code.</h3>
        <p>Name a project and choose where to begin. Four six-minute meditations guide you through data modeling, system design, nonfunctional requirements and debugging.</p>
        <p>Check off what’s clear. Floviate suggests a prompt to revisit or a next step, and saves your place in this browser.</p>
        <a className="button primary" href={guided}>Open Guided Development</a>
      </div>
    </section>
    <section className="release block">
      <div><div className="label">Previous update</div><h2>Coming Home</h2>
      <div className="date"><span>v{current}</span><time dateTime="2026-12-29">December 29, 2026</time></div>
      </div>
      <div><h3>What would you love to hear?</h3>
      <p><a href={conversation}>Build a conversation</a> for Relief, Joy or Belonging. Choose <b>Write my own</b> and type the words you’d like to hear. Try the same line in different voices for free, even before you record your side.</p>
      <p>Your browser offers voices from your device. You can also choose prerecorded AI replies from June, Alex and Wren. Pair up to eight recordings with replies and play them inside your meditation.</p>
      <h3>Keep your conversation.</h3>
      <p>Save your recordings, words and voice choices in this browser to edit and replay. Device voices speak during playback. WAV downloads are available for mixes that use only prerecorded replies.</p>
      <a className="textlink" href="#feedback">Give feedback on v{current}</a></div>
    </section>
    <Feedback/>
    <footer><Logo/><a href="/sessions">1:1 sessions</a><a href={app+"#guide"}>Quick guide</a><a href="#whats-new">v{current}</a><a href={app}>Open app</a></footer>
  </main>
}

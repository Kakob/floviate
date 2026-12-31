"use client";
import {useEffect, useRef, useState, type FormEvent} from "react";
import {CircleCheck, Globe2, LockKeyhole} from "lucide-react";
import {inRange,limitDays,sessionRequest} from "./rules";
import s from "./session.module.css";

function dateInputValue(date:Date){
  return [date.getFullYear(),String(date.getMonth()+1).padStart(2,"0"),String(date.getDate()).padStart(2,"0")].join("-");
}
type Receipt={email:string,time:string};
export default function Request(){
  const [limits,setLimits]=useState({min:"",max:"",zone:""});
  const [busy,setBusy]=useState(false),[error,setError]=useState("");
  const [sent,setSent]=useState<Receipt | null>(null);
  const pending=useRef(false),savedId=useRef("");
  const confirmation=useRef<HTMLHeadingElement>(null);
  useEffect(()=>{
    setLimits({min:dateInputValue(new Date()),max:dateInputValue(new Date(Date.now()+limitDays*86400000)),zone:Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC"});
  },[]);
  useEffect(()=>{if(sent)confirmation.current?.focus()},[sent]);
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();
    if(pending.current)return;
    const form=new FormData(e.currentTarget);
    const d=String(form.get("day")), t=String(form.get("time"));
    const when=new Date(d+"T"+t);
    if(!inRange(when.getTime()) || dateInputValue(when)!==d || when.getHours()!==Number(t.slice(0,2))){
      setError("Choose a future local time within the next "+limitDays+" days.");return;
    }
    savedId.current ||= crypto.randomUUID();
    const data=sessionRequest.safeParse({
      id:savedId.current,name:form.get("name"),email:form.get("email"),
      zone:Intl.DateTimeFormat().resolvedOptions().timeZone || "UTC",
      preferred:when.getTime(),website:form.get("website")
    });
    if(!data.success){setError("Please check your first name, email address and local time.");return;}
    pending.current=true;setBusy(true);setError("");
    const ctrl=new AbortController(), timer=setTimeout(()=>ctrl.abort(),16000);
    try{
      const r=await fetch("/api/sessions",{method:"POST",headers:{"Content-Type":"application/json"},
        body:JSON.stringify(data.data),signal:ctrl.signal});
      const out=await r.json() as {ok?:boolean,error?:string};
      if(!r.ok||!out.ok){setError(out.error||"Couldn’t confirm your request. Please retry.");return;}
      setSent({email:data.data.email,time:new Intl.DateTimeFormat("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(when)});
    }catch{setError("We couldn’t confirm delivery. Your details are still here. Try sending again.");}
    finally{clearTimeout(timer);pending.current=false;setBusy(false);}
  }
  if(sent)return <section className={s.form} role="status">
    <CircleCheck size={38} color="#a4e2cd" aria-hidden/>
    <h2 tabIndex={-1} ref={confirmation}>Request received</h2>
    <p><strong>{sent.time}</strong></p>
    <p>Jacob will follow up at <strong>{sent.email}</strong> to agree on a time. Your session is still pending and you haven’t been charged.</p>
    <p>After you agree on a time, look for a $25 USD Stripe payment link. Jacob will confirm the session by email after payment.</p>
    <a href="https://app.floviate.com/" className="button secondary">Explore Floviate</a>
  </section>;
  return <section className={s.form} aria-labelledby="request-title">
    <h2 id="request-title">Request a time</h2>
    <p>Suggest a time that works for you. Jacob will reply by email to arrange your call.</p>
    <form onSubmit={submit} onInput={()=>{savedId.current="";setError("")}}>
      <fieldset disabled={busy}>
        <div className={s.when}>
          <label>Preferred date<input name="day" type="date" min={limits.min} max={limits.max} required/></label>
          <label>Start time<input name="time" type="time" required/></label>
        </div>
        <div className={s.zone}><Globe2 size={16} aria-hidden/>Your time zone · {limits.zone.replaceAll("_"," ")||"Local time"}</div>
        <label>First name<input name="name" type="text" autoComplete="given-name" maxLength={70} required/></label>
        <label>Email address<input type="email" name="email" inputMode="email" autoComplete="email" maxLength={254} spellCheck={false} autoCapitalize="none" required/></label>
        <input name="website" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" className="decoy"/>
        <div className={s.privacy}>Floviate saves these details to arrange your session. Keep personal health information out of this form.</div>
        {error&&<div className={s.error} role="alert">{error}</div>}
        <button type="submit" className="button primary">{busy?"Sending…":"Send session request"}</button>
      </fieldset>
    </form>
    <div className={s.payment}><LockKeyhole size={17} aria-hidden/><span><strong>No charge to request.</strong> After you agree on a time, reserve it with a single $25 USD payment via Stripe.</span></div>
  </section>;
}

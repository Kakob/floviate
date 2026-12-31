"use client";
import {useState,useEffect} from "react";
import {LockKeyhole} from "lucide-react";
import {liveLink} from "../rules";
import s from "../session.module.css";

type Invite={status:"paid"|"offered";preferred:number;paymentUrl?:string};
export default function Pay(){
  const [offer,setOffer]=useState<Invite|null>(null);
  const [problem,setProblem]=useState("");
  useEffect(()=>{
    let controller:AbortController|undefined;
    async function refresh(){
      controller?.abort();
      controller=new AbortController();
      const {signal}=controller;
      setOffer(null);setProblem("");
      const invitation=location.hash.slice(1);
      if(!invitation){setProblem("Open the full private link in your invitation email.");return;}
      try{
        const response=await fetch("/api/sessions/invitation",{method:"POST",cache:"no-store",signal,
          headers:{"Content-Type":"application/json"},body:JSON.stringify({invitation})});
        const data=await response.json() as Invite & {error?:string};
        if(signal.aborted)return;
        if(!response.ok || (data.status!=="paid" && !liveLink.safeParse(data.paymentUrl).success)){
          setProblem(data.error||"We can’t check this invitation right now. Please try again.");return;
        }
        setOffer(data);
      }catch{if(!signal.aborted)setProblem("We couldn’t check your invitation. Please refresh the page.");}
    }
    const show=()=>{if(!document.hidden)void refresh()};
    void refresh();
    window.addEventListener("hashchange",refresh);
    document.addEventListener("visibilitychange",show);
    return ()=>{controller?.abort();window.removeEventListener("hashchange",refresh);document.removeEventListener("visibilitychange",show)};
  },[]);
  return <main className={s.page}>
    <div className={s.top}><a className="brand" href="/"><img src="/favicon.svg" width="42" height="38" alt=""/>Floviate</a></div>
    <section className={s.form} style={{maxWidth:540,margin:"4vh auto"}} aria-live="polite">
      <div className="label" style={{marginBottom:14}}>20 minutes · Online with Jacob</div>
      <h2>{offer?.status==="paid"?"Payment verified":"Your private session"}</h2>
      {problem?<><p role="alert">{problem}</p><a className="textlink" href="/sessions">Request another time</a></>:
        !offer?<p>Checking your invitation…</p>:<>
          <p><strong>{new Intl.DateTimeFormat("en-US",{weekday:"long",month:"long",day:"numeric",year:"numeric",hour:"numeric",minute:"2-digit",timeZoneName:"short"}).format(offer.preferred)}</strong></p>
          {offer.status==="paid"?<p>Jacob has verified your payment. Check your email for call details, or reply to your invitation if you need help.</p>:<>
            <p>Check your local time above. Use the email address from your request when you pay. Jacob will confirm by email after verifying payment.</p>
            <a className="button primary" style={{whiteSpace:"normal"}} href={offer.paymentUrl} rel="noreferrer"><LockKeyhole size={17}/>Pay $25 USD on Stripe</a>
            <p style={{fontSize:15,marginBottom:0}}>One payment. If you already paid, please don’t pay again. Reply to your invitation to check on a payment or change your time.</p>
          </>}
        </>}
    </section>
  </main>;
}

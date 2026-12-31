/// <reference types="next" />
"use client";

import {useEffect, useState, type FormEvent} from "react";
import {CalendarDays, Check, Clipboard, Mail, RefreshCw} from "lucide-react";
import s from "./desk.module.css";

type Item = {
  id: string; name: string; email: string; preferred: number; zone: string;
  status: "requested" | "offered" | "paid" | "closed";
  invitation:string|null; paymentUrl: string | null; createdAt: string;
};
type Change = {action:"offer"; paymentUrl:string} | {action:"paid" | "close"};
const endpoint = "/api/sessions/manage";
const stripe = "https://dashboard.stripe.com";
const states = {requested:"New request", offered:"Awaiting payment", paid:"Paid", closed:"Closed"};
const liveLink = /^https:\/\/buy\.stripe\.com\/[a-zA-Z0-9]{10,120}$/;

function localTime(time: number, zone: string) {
  try {
    return new Intl.DateTimeFormat("en-US", {
      weekday:"short", month:"short", day:"numeric", year:"numeric", hour:"numeric",
      minute:"2-digit", timeZone:zone, timeZoneName:"short"
    }).format(time);
  } catch { return new Date(time).toUTCString(); }
}

function emailTo(address:string, subject:string, body:string) {
  const enc = encodeURIComponent;
  return "mailto:"+enc(address).replace(/%40/g,"@")+"?subject="+enc(subject)+"&body="+enc(body.replace(/\n/g,"\r\n"));
}

function RequestCard({item, update}:{item:Item; update:(next:Item)=>void}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [copied,setCopied] = useState(false);
  const {name,email,preferred,zone,status,paymentUrl} = item;
  const guest = localTime(preferred,zone);
  const chicago = localTime(preferred,"America/Chicago");
  const subject = "Your Floviate session · "+guest;
  const prefix = "Hi "+name+",\n\n";
  const signature = "\n\nJacob Higgins\nFloviate";
  const checkout="https://floviate.com/sessions/pay#"+item.invitation;
  const invite = prefix+"I can meet on "+guest+" ("+zone+") for a 20-minute personalized meditation session. To reserve this time, pay $25 USD once through Stripe using the email you booked with.\n\n"+checkout+"\n\nI’ll confirm the call details by email after I verify payment. If you need a different time, please reply before paying."+signature;
  const confirmText = prefix+"I’ve received your payment. Your 20-minute Floviate session is confirmed for "+guest+" ("+zone+").\n\nJoin the call here\n"+signature;
  const negotiate = prefix+"Thanks for requesting a 20-minute Floviate session on "+guest+" ("+zone+"). Could we find another time that works for you?"+signature;
  const past = preferred <= Date.now();

  async function change(action: Change) {
    if (busy) return;
    if (action.action === "paid" && !window.confirm("Have you verified a successful $25 USD payment for this guest and this link in Stripe? Pending payments do not count.")) return;
    if (action.action === "close" && !window.confirm(status === "requested"
      ? "Close this request? Notify the guest separately."
      : "Have you deactivated the link in Stripe, handled any payment and notified the guest? Closing only updates Floviate.")) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch(endpoint, {method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({id:item.id,...action,...(action.action==="close"?{expected:status}:{})})});
      const result = await response.json() as {ok?:boolean;error?:string;invitation?:string};
      if (!response.ok || !result.ok) {
        setError(result.error || "Refresh the list to check this request.");
        return;
      }
      update({...item, invitation:result.invitation??item.invitation, status:action.action==="offer"?"offered":action.action==="paid"?"paid":"closed",
        paymentUrl:action.action==="offer"?action.paymentUrl:paymentUrl});
    } catch { setError("Couldn’t verify the change. Refresh before trying again."); }
    finally { setBusy(false); }
  }

  function offer(e:FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const url = String(new FormData(e.currentTarget).get("link") || "").trim();
    if (!liveLink.test(url)) {
      setError("Paste a live buy.stripe.com link without test mode or extra parameters.");
      return;
    }
    void change({action:"offer",paymentUrl:url});
  }
  async function copy() {
    try { await navigator.clipboard.writeText(subject+"\n\n"+invite); setCopied(true); setError(""); }
    catch { setError("Open the invitation preview and select the text to copy it."); }
  }

  return <article className={s.card} aria-busy={busy}>
    <div className={s.row}><h2>{name}</h2><span className={s.status} data-state={status}>{states[status]}</span></div>
    <div className={s.address}>{email}</div>
    <div className={s.times}>
      <CalendarDays size={20} aria-hidden/>
      <div><strong>Chicago · {chicago}</strong><p>Guest · {guest} ({zone})</p></div>
    </div>
    {status==="requested" && <>
      {past ? <p>This time has passed. Ask the guest to request a new one.</p> :
        <details>
          <summary>Offer this time for $25</summary>
          <form onSubmit={offer}>
            <p><a href={stripe+"/payment-links/create"} target="_blank" rel="noreferrer">Create a Stripe payment link</a> for this guest only. Set a one-time price of $25 USD, quantity 1, and limit payments to 1.</p>
            <label className={s.url}>Live Stripe payment link
              <input type="url" inputMode="url" autoCorrect="off" autoCapitalize="none" autoComplete="off" name="link" required placeholder="https://buy.stripe.com/…"/>
            </label>
            <label className={s.check}><input type="checkbox" required/>I checked my calendar and verified the account, price, live mode and one-payment limit in Stripe.</label>
            <button className="button primary" disabled={busy}>Save offer</button>
            <p>Send the invitation separately after saving.</p>
          </form>
        </details>}
      <a className={s.link} href={emailTo(email,"Your Floviate request",negotiate)}><Mail size={17}/>Discuss another time</a>
    </>}
    {status==="offered" && <>
      {!past && item.invitation && paymentUrl && liveLink.test(paymentUrl) && <>
        <p>Send the invitation yourself. Floviate saves the link and leaves delivery to you.</p>
        <div className={s.tools}>
          <a className="button primary" href={emailTo(email,subject,invite)}><Mail size={18}/>Draft invitation</a>
          <button className="button secondary" onClick={copy}>{copied?<Check size={17}/>:<Clipboard size={17}/>}{copied?"Copied":"Copy invite"}</button>
        </div>
        <details><summary>Preview invitation</summary><p className={s.preview}>{subject+"\n\n"+invite}</p></details>
      </>}
      {past && <p>This time has passed. Review the payment and deactivate any unused link before closing.</p>}
      <p>Check the guest, link, amount and successful payment in <a href={stripe+"/payments"} target="_blank" rel="noreferrer">Stripe Payments</a>.</p>
      <button className={s.link} onClick={()=>change({action:"paid"})} disabled={busy}><Check size={18}/>Mark verified payment</button>
    </>}
    {status==="paid" && <>
      <p>Add the meeting details to the draft before sending it. Update your calendar separately.</p>
      <a className={s.link} href={emailTo(email,"Confirmed · "+subject,confirmText)}><Mail size={17}/>Draft confirmation</a>
    </>}
    {error && <p role="alert" className={s.error}>{error}</p>}
    {status!=="closed" && <div className={s.end}><button disabled={busy} onClick={()=>change({action:"close"})}>Close request</button></div>}
  </article>;
}

export default function Desk() {
  const [items,setItems] = useState<Item[]>([]);
  const [loading,setLoading] = useState(true);
  const [error,setError] = useState("");
  const [closed,setClosed] = useState(false);
  async function load(signal?: AbortSignal) {
    setLoading(true);
    setError("");
    try {
      const r = await fetch(endpoint,{cache:"no-store",signal});
      if (r.status===401 || r.status===403) {
        setItems([]); setError("Sign in again with the owner account to see these requests."); return;
      }
      const data = await r.json() as {items:Item[]};
      if (!r.ok || !Array.isArray(data.items)) throw Error();
      if (!signal?.aborted) setItems(data.items);
    } catch { if (!signal?.aborted) setError("Couldn’t load session requests. Try refreshing."); }
    finally { if (!signal?.aborted) setLoading(false); }
  }
  useEffect(()=>{const controller = new AbortController(); void load(controller.signal); return ()=>controller.abort();},[]);
  function update(next:Item) {
    setItems(current=>current.map(i=>i.id===next.id?next:i));
  }
  const visible = items.filter(i=>(i.status==="closed")===closed).sort((a,b)=>a.preferred-b.preferred);
  return <main className={s.desk}>
    <div className={s.row}>
      <a href="/sessions" className="brand"><img src="/favicon.svg" width="36" height="34" alt=""/>Floviate</a>
      <a href={stripe+"/payment-links"} target="_blank" rel="noreferrer" className={s.link}>Stripe dashboard</a>
    </div>
    <div className={s.heading}>
      <div className="label">Private · Jacob Higgins</div>
      <h1>Session requests</h1>
      <p>20 minutes · $25 USD per session</p>
    </div>
    <div className={s.row}>
      <div role="group" aria-label="Request list" className={s.tabs}>
        <button aria-pressed={!closed} onClick={()=>setClosed(false)}>Active</button>
        <button aria-pressed={closed} onClick={()=>setClosed(true)}>Closed</button>
      </div>
      <button onClick={()=>load()} className={s.link} disabled={loading}><RefreshCw size={16}/>Refresh</button>
    </div>
    {error ? <p role="alert" className={s.error}>{error}</p> : loading ?
      <p className={s.empty} role="status">Loading requests…</p> :
      !visible.length ? <div className={s.empty} role="status"><CalendarDays size={26}/><p>{closed?"No closed requests.":"No active requests yet."}</p>
        {!closed && <a href="/sessions" className={s.link}>View the booking page</a>}</div> :
      visible.map(i=><RequestCard key={i.id} item={i} update={update}/>)}
  </main>;
}

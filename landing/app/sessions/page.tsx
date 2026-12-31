import {Clock3, Video, Tag} from "lucide-react";
import Request from "./request";
import s from "./session.module.css";

export const metadata={
  title:"Personalized meditation with Jacob · Floviate",
  description:"Make a meditation you can replay in Floviate. Request a 20-minute private online session with Jacob Higgins for $25 USD.",
  openGraph:{
    title:"Make a meditation with Jacob",
    description:"A private 20-minute online session for $25 USD. Choose your words, your voice and your pace.",
    url:"https://floviate.com/sessions",images:["https://floviate.com/at-the-table.webp"]
  }
};
export default function Sessions(){
  return <main className={s.page}>
    <div className={s.top}>
      <a href="/" className="brand" aria-label="Floviate home"><img src="/favicon.svg" width={42} height={38} alt=""/>Floviate</a>
      <a className={s.try} href="https://app.floviate.com/">Try the free app</a>
    </div>
    <div className={s.layout}>
      <section className={s.intro}>
        <img className={s.scene} src="/at-the-table.webp" width="1008" height="567" alt="A quiet table by a lake at dusk"/>
        <div className={s.copy}>
          <div className="label">One-on-one with Jacob Higgins</div>
          <h1>Let’s make a meditation <em>together.</em></h1>
          <div className={s.details}>
            <span><Clock3/>20 minutes</span><span><Video/>Online</span><span><Tag/>$25 USD</span>
          </div>
          <p>Bring a moment you’d like to make easier, like winding down after work. We’ll choose the words, voice and pace together, then save a meditation you can replay in Floviate on your device.</p>
        </div>
      </section>
      <Request/>
    </div>
  </main>;
}

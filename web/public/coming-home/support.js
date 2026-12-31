// Shared by all five player pages. Flight also uses the link in its end dialog.
const supportPage = 'https://ko-fi.com/jacobkakob'
const donate = `
  <a class="donate" href="${supportPage}" target="_blank" rel="noopener noreferrer"
     referrerpolicy="no-referrer" aria-label="Donate to Floviate on Ko-fi (opens in a new tab)">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor"
         stroke-width="1.8" stroke-linejoin="round" aria-hidden="true">
      <path d="M12 21 3.8 13C-1.4 7.5 5.7 0 12 6.4 18.3 0 25.4 7.5 20.2 13Z"/>
    </svg>Donate
  </a>`
const actions = `
  a{display:inline-flex;align-items:center;justify-content:center;min-height:44px;
    color:inherit;text-decoration:none;touch-action:manipulation}
  a:hover{text-decoration:underline;text-underline-offset:4px;color:#fff}
  a:focus-visible{outline:3px solid #9ce9ff;outline-offset:4px}
  .donate{box-sizing:border-box;gap:8px;padding:10px 22px;border-radius:30px;
    background:#d5cbff;color:#171934;font:700 1rem/1.35 DM,system-ui,sans-serif}
  .donate:hover{background:#ede8ff;color:#11162e;text-decoration:none}
  .donate:active{background:#b9aaff}`

if(typeof customElements!=='undefined'){
  customElements.define('floviate-footer',class extends HTMLElement {
    connectedCallback(){
      if(this.shadowRoot)return
      this.attachShadow({mode:'open'}).innerHTML=`
        <style>
          :host{display:block;position:relative;color:#c6c9df;background:#0c1125;
            border-top:1px solid #a9baf32e;font:400 .94rem/1.45 DM,system-ui,sans-serif}
          ${actions}
          footer{max-width:1160px;margin:auto;display:grid;grid-template-columns:auto 1fr auto;
            align-items:center;gap:16px;padding:24px max(5vw,18px) max(24px,env(safe-area-inset-bottom))}
          .brand{gap:8px;color:#faf8ff;font-weight:700;font-size:1.33rem;letter-spacing:-.045em}
          nav{display:flex;justify-content:center;flex-wrap:wrap;gap:0 clamp(16px,2.6vw,40px)}
          @media(max-width:860px){
            footer{grid-template-columns:1fr auto;gap:14px;padding-top:18px}
            .brand{justify-self:start}
            nav{grid-column:1/-1;grid-row:2;border-top:1px solid #c6ccf322;padding-top:9px}
          }
          @media(max-width:540px){
            nav{display:grid;grid-template-columns:auto auto;justify-content:space-between;gap:0 12px}
            nav a:nth-child(odd){justify-content:flex-start}
            nav a:nth-child(even){justify-content:flex-end}
            .donate{padding-inline:18px}
          }
        </style>
        <footer>
          <a class="brand" href="https://floviate.com/" aria-label="Floviate home">
            <img width="32" height="30" src="/mark.svg" alt="">Floviate
          </a>
          <nav aria-label="Floviate links">
            <a href="/coding/#guided">Guided Development</a>
            <a href="https://floviate.com/#how">How it works</a>
            <a href="https://floviate.com/#whats-new">What’s new</a>
            <a href="https://floviate.com/?v=0.5.0#feedback">Feedback</a>
          </nav>
          ${donate}
        </footer>`
    }
  })
  customElements.define('floviate-support',class extends HTMLElement {
    connectedCallback(){
      if(this.shadowRoot)return
      this.attachShadow({mode:'open'}).innerHTML=`
        <style>:host{display:block;text-align:center;margin-top:16px}${actions}</style>
        ${donate}<small style="display:block;margin-top:6px">Optional tip on Ko-fi</small>`
    }
  })
}

// Only set this to the creator's confirmed public Ko-fi page. Empty disables tips.
const supportPage = 'https://ko-fi.com/jacobkakob'

if(typeof customElements!=='undefined')customElements.define('floviate-support',class extends HTMLElement {
  connectedCallback(){
    if(!/^https:\/\/ko-fi\.com\/[a-zA-Z0-9_-]+\/?$/.test(supportPage)){
      this.remove()
      return
    }
    if(this.shadowRoot)return
    const root=this.attachShadow({mode:'open'})
    root.innerHTML=`
      <style>
        :host{display:block;flex-basis:100%;text-align:center;margin-top:16px}
        a{display:inline-flex;align-items:center;justify-content:center;gap:8px;box-sizing:border-box;
          min-height:44px;max-width:100%;padding:9px 16px;border:1px solid #bfb5e566;border-radius:24px;
          color:#ede7ff;background:#201e38;font:inherit;font-size:.96rem;line-height:1.35;text-decoration:none}
        a:hover,a:focus-visible{background:#373052;border-color:#cdc0ff}
        a:focus-visible{outline:2px solid #fff;outline-offset:3px}
        small{display:block;margin-top:6px;color:inherit;font-size:.875rem;line-height:1.4}
      </style>
      <a target="_blank" rel="noopener noreferrer" referrerpolicy="no-referrer"
         aria-label="Support Floviate with an optional tip on Ko-fi (opens in a new tab)">
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor"
          stroke-width="1.7" stroke-linejoin="round" aria-hidden="true">
          <path d="M12 21 3.8 13C-1.4 7.5 5.7 0 12 6.4 18.3 0 25.4 7.5 20.2 13Z"/>
        </svg>
        Support Floviate
      </a>
      <small>Optional tip on Ko-fi</small>`
    root.querySelector('a').href=supportPage
  }
})

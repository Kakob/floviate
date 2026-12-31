import { Heart } from "lucide-react";
import styles from "./site-footer.module.css";

const player = "https://app.floviate.com/";

export function SiteFooter() {
  return (
    <footer className={styles.siteFooter}>
      <a className={styles.home} href="/" aria-label="Floviate home">
        <img width="32" height="30" src="/favicon.svg" alt="" />Floviate
      </a>
      <nav aria-label="Floviate links">
        <a href={player + "coding/#guided"}>Guided Development</a>
        <a href="/#how">How it works</a>
        <a href="/#whats-new">What’s new</a>
        <a href="/#feedback">Feedback</a>
      </nav>
      <a className={styles.donate} href="https://ko-fi.com/jacobkakob"
        target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer"
        aria-label="Donate to Floviate on Ko-fi (opens in a new tab)">
        <Heart size={18} aria-hidden="true" />Donate
      </a>
    </footer>
  );
}

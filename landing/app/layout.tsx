import type { Metadata } from "next";
import "./globals.css";
import { SiteFooter } from "./site-footer";

export const metadata: Metadata = {
  title: "Floviate · A meditation that sounds like you",
  description: "Mind. Body. Sky. Try a three-minute guided meditation, record your own conversation, explore Body Mandala or fly through golden rings with Floviate.",
  icons: { icon: "/favicon.svg" }
};
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}<SiteFooter /></body></html>
}

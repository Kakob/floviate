import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Floviate · A meditation that sounds like you",
  description: "Try a short guided meditation, choose your story and add a recording in your own voice.",
  icons: { icon: "/favicon.svg" }
};
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>
}

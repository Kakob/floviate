import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Floviate · A meditation that sounds like you",
  description: "Choose relief, joy or belonging for 3, 5 or 10 minutes. Listen with a guide or record your entire meditation.",
  icons: { icon: "/favicon.svg" }
};
export default function Layout({children}: {children: React.ReactNode}) {
  return <html lang="en"><body>{children}</body></html>
}

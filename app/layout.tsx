import "@fontsource-variable/bricolage-grotesque";
import "./globals.css";
import type { Metadata, Viewport } from "next";
export const metadata: Metadata = { title: "Aaoge? Party replies and money, sorted", description: "Plan a party by talking to Claude. Get clear replies, food counts and payments in one place." };
export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#2b1030" };
export default function Root({ children }: { children: React.ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}

import type { Metadata, Viewport } from "next";
import { Source_Sans_3, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import "./site.css";

const sans = Source_Sans_3({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-sans",
  display: "swap",
});

const mono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "KlinikVista — Pembantu AI Klinik",
  description:
    "Pembantu AI klinik untuk menjawab soalan berdasarkan FAQ rasmi Google Sheet secara langsung dan membuat permintaan temu janji.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8FAFC",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ms" className={`${sans.variable} ${mono.variable}`}>
      <body>{children}</body>
    </html>
  );
}

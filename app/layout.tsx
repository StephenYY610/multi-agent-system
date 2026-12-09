import type { Metadata } from "next";
import { Newsreader } from "next/font/google";
import "./globals.css";

const editorial = Newsreader({
  subsets: ["latin"],
  style: ["normal", "italic"],
  weight: "400",
  display: "swap",
  variable: "--font-editorial",
});

export const metadata: Metadata = {
  title: "Smart Home Design Studio | Multi-Agent Engineering",
  description: "Develop smart home concepts with a facilitator, planner, engineer, and safety reviewer.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={editorial.variable}>
      <body>{children}</body>
    </html>
  );
}

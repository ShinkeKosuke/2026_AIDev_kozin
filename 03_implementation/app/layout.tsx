import type { Metadata, Viewport } from "next";
import { Zen_Maru_Gothic } from "next/font/google";
import "./globals.css";

const font = Zen_Maru_Gothic({ weight: ["500", "700"], subsets: ["latin"], display: "swap" });

export const metadata: Metadata = {
  title: "はなまる商店",
  description: "はなまる商店の在庫・注文・売上",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#FAF7F2",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ja">
      <body className={font.className}>
        <div className="phone">{children}</div>
      </body>
    </html>
  );
}

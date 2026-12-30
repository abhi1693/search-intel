import "@fontsource-variable/inter";
import "./globals.css";
import { Providers } from "./providers";
import type { Metadata } from "next";
import type { ReactNode } from "react";

export const metadata: Metadata = {
  title: "SearchIntel",
  description:
    "Compare daily search clicks, impressions, click-through rates and rankings for your websites.",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}

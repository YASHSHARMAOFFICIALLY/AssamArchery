import type { Metadata } from "next";
import localFont from "next/font/local";
import type { ReactNode } from "react";
import { MotionProvider } from "@/components/shared/MotionProvider";
import { site } from "@/data/site";
import "./globals.css";

// Font files are kept in src/fonts, so builds never need to reach Google.
const inter = localFont({
  variable: "--font-inter",
  src: "../fonts/inter-100-900.woff2",
  weight: "100 900",
});

const poppins = localFont({
  variable: "--font-poppins",
  src: [
    { path: "../fonts/poppins-400.woff2", weight: "400" },
    { path: "../fonts/poppins-500.woff2", weight: "500" },
    { path: "../fonts/poppins-600.woff2", weight: "600" },
    { path: "../fonts/poppins-700.woff2", weight: "700" },
  ],
});

const bigShoulders = localFont({
  variable: "--font-big-shoulders",
  src: "../fonts/big-shoulders-700.woff2",
  weight: "700",
  preload: false,
});

// Assamese script. Hind below covers Hindi only.
const hindSiliguri = localFont({
  variable: "--font-hind-siliguri",
  src: [
    { path: "../fonts/hind-siliguri-400.woff2", weight: "400" },
    { path: "../fonts/hind-siliguri-600.woff2", weight: "600" },
  ],
  preload: false,
  adjustFontFallback: false,
});

const hind = localFont({
  variable: "--font-hind",
  src: [
    { path: "../fonts/hind-400.woff2", weight: "400" },
    { path: "../fonts/hind-600.woff2", weight: "600" },
  ],
  preload: false,
  adjustFontFallback: false,
});

const fontVariables = [inter, poppins, bigShoulders, hindSiliguri, hind]
  .map((font) => font.variable)
  .join(" ");

export const metadata: Metadata = {
  title: {
    default: site.name,
    template: `%s | ${site.name}`,
  },
  description: site.about,
  metadataBase: new URL(site.url),
  openGraph: {
    type: "website",
    siteName: site.name,
    // The title and description of each page are used here too.
    images: [{ url: "/images/logo/preview.png", width: 1200, height: 630, alt: site.name }],
  },
};

// Passwords must never be typed on an unencrypted page. This runs before anything is shown.
// "Always Use HTTPS" in Cloudflare will also do this once the real domain is connected.
const useHttps = `
if (location.protocol === "http:" && location.hostname !== "localhost") {
  location.replace("https:" + location.href.slice(5));
}`;

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${fontVariables} antialiased`} data-scroll-behavior="smooth">
      <head>
        <script dangerouslySetInnerHTML={{ __html: useHttps }} />
      </head>
      <body>
        <MotionProvider>{children}</MotionProvider>
      </body>
    </html>
  );
}

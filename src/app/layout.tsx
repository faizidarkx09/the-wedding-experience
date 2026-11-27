import type { Metadata, Viewport } from "next";
import { Cormorant_Garamond, Manrope, DM_Mono } from "next/font/google";
import "./globals.css";
import { images, wedding } from "@/config/wedding";
import CursorEffect from "@/components/effects/CursorEffect";
import LenisProvider from "@/components/effects/LenisProvider";
import ScrollProgress from "@/components/effects/ScrollProgress";

const cormorant = Cormorant_Garamond({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  style: ["normal", "italic"],
  variable: "--font-cormorant",
  display: "swap",
});

const manrope = Manrope({
  subsets: ["latin"],
  weight: ["300", "400", "500", "600", "700"],
  variable: "--font-manrope",
  display: "swap",
});

const dmMono = DM_Mono({
  subsets: ["latin"],
  weight: ["400", "500"],
  variable: "--font-dm-mono",
  display: "swap",
});

const siteTitle = `${wedding.couple.names} — ${wedding.projectName}`;
const siteDescription = `${wedding.couple.tagline} ${wedding.couple.names} are getting married on ${wedding.date.display} in ${wedding.venue.shortAddress}. ${wedding.concept}.`;

export const metadata: Metadata = {
  title: {
    default: siteTitle,
    template: `%s — ${wedding.couple.names}`,
  },
  description: siteDescription,
  icons: { icon: "/favicon.svg" },
  keywords: [
    "Maher and Elara",
    "wedding",
    "wedding invitation",
    "18 December 2026",
    "Lahore",
    "The Pearl Continental",
  ],
  authors: [{ name: wedding.couple.names }],
  robots: { index: true, follow: true },
  openGraph: {
    title: siteTitle,
    description: siteDescription,
    type: "website",
    siteName: wedding.projectName,
    locale: "en_GB",
    images: [{ url: images.hero, alt: images.heroAlt }],
  },
  twitter: {
    card: "summary_large_image",
    title: siteTitle,
    description: siteDescription,
    images: [images.hero],
  },
  // NOTE: add `metadataBase` + a canonical URL once the production
  // domain is known (deploy lane). No URL is invented here, so absolute
  // Open Graph / canonical values are deliberately left unset.
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#F8F5EF",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`${cormorant.variable} ${manrope.variable} ${dmMono.variable}`}
    >
      <body className="bg-ivory font-body text-ink antialiased">
        {/* Skip link — targets the <main id="main-content"> in page.tsx
            once the invitation opening has been dismissed. */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:absolute focus:left-4 focus:top-4 focus:z-[100] focus:rounded-full focus:bg-ink focus:px-5 focus:py-3 focus:font-mono focus:text-[0.7rem] focus:tracking-[0.25em] focus:text-paper"
        >
          SKIP TO THE INVITATION
        </a>
        {/* Site-wide providers/effects: smooth scroll (Lenis, disabled
            under prefers-reduced-motion), cursor ring (fine pointers
            only) and the gold scroll-progress bar. They live here so
            they persist across the opening gate in page.tsx; the
            opening-driven PageTransition stays in the page. */}
        <LenisProvider />
        <CursorEffect />
        <ScrollProgress />
        {children}
      </body>
    </html>
  );
}

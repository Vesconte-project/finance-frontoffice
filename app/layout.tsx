import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from '@clerk/nextjs'
import AnalyticsProvider from '@/components/analytics/AnalyticsProvider'
import SiteChromeMotion from '@/components/marketing/SiteChromeMotion'
import SignInInTurn from '@/components/auth/SignInInTurn'
import { ScrollRuntimeProvider } from '@/components/motion/ScrollRuntime'
import TabTitleWhileLoading from '@/components/TabTitleWhileLoading'
import RestoredPage from '@/components/arrival/RestoredPage'
import ConditionalFooter from '@/components/ConditionalFooter'
import SiteFooter from '@/components/SiteFooter'
import SiteBody from '@/components/early-input/SiteBody'
import ThemeSync from '@/components/theme/ThemeSync'
import { clerkAppearance } from '@/lib/clerk-appearance'
import { earlyInputScript } from '@/lib/early-input'
import { BROWSER_MEASUREMENT } from '@/lib/measurement'
import { HOME_TITLE, PAGE_TITLE_TEMPLATE } from '@/lib/page-title'
import { siteOrigin } from '@/lib/site-url'
import { themeBootScript, THEME_BAR_COLOR } from '@/lib/theme'
import 'lenis/dist/lenis.css'
import "./globals.css";

// Without a Google Fonts fetch during the build. Source packages, unmodified font files and licences: app/fonts/.
// A page is sent the Latin files at once. The symbols, and then the complete files, come only for a character that those before
// them do not have: globals.css puts the three in that order (`--font-plex-sans`, `--font-plex-mono`).
// Each has the range of what is in it, the complete ones too: for a character that is in none, no file is fetched.
const plexSansLatin = localFont({
  variable: "--font-plex-sans-latin",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexSans-Regular-Latin1.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-Medium-Latin1.woff2", weight: "500", style: "normal" },
  ],
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0000,U+000D,U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201A,U+201C-201E,U+2020-2022,U+2026,U+2030,U+2039-203A,U+2044,U+20AC,U+2122,U+2212,U+FB01-FB02" }],
});
const plexSansSymbols = localFont({
  variable: "--font-plex-sans-symbols",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexSans-Regular-Pi.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-Medium-Pi.woff2", weight: "500", style: "normal" },
  ],
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0E3F,U+2000-200D,U+2015,U+2028-2029,U+202F,U+2032-2033,U+2070,U+2074-2079,U+2080-2089,U+2113,U+2116,U+2126,U+212E,U+2150-2151,U+2153-215E,U+2190-2199,U+21A9-21AA,U+21B0-21B3,U+21B6-21B7,U+21BA-21BB,U+21C4,U+21C6,U+2202,U+2206,U+220F,U+2211,U+2215,U+221A,U+221E,U+222B,U+2248,U+2260,U+2264-2265,U+25CA,U+2713,U+274C,U+2B0E-2B11,U+ECE0,U+EFCC,U+FEFF,U+FFFD" }],
});
const plexSansComplete = localFont({
  variable: "--font-plex-sans-complete",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexSans-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-Medium.woff2", weight: "500", style: "normal" },
  ],
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0000,U+000D,U+0020-007E,U+00A0-017F,U+018F,U+0192,U+01A0-01A1,U+01AF-01B0,U+01CD-01DC,U+01FA-01FF,U+0218-021B,U+0237,U+0259,U+02BB-02BC,U+02C6-02C7,U+02D8-02DD,U+0300-0304,U+0306-030C,U+0312,U+0315,U+031B,U+0323,U+0326-0328,U+037E,U+0384-038A,U+038C,U+038E-03A1,U+03A3-03CE,U+0400-045F,U+0462-0463,U+046A-046B,U+0472-0475,U+0490-04C2,U+04CF-04D9,U+04DC-04E9,U+04EE-04F9,U+0524-0525,U+0E3F,U+1E80-1E85,U+1E9E,U+1EA0-1EF9,U+2000-200D,U+2010-2015,U+2018-201A,U+201C-201E,U+2020-2022,U+2026,U+2028-2029,U+202F-2030,U+2032-2033,U+2039-203A,U+2044,U+2070,U+2074-2079,U+2080-2089,U+20A1,U+20A4,U+20A6,U+20A8-20AE,U+20B1-20B2,U+20B4-20B5,U+20B8-20BA,U+20BD,U+20BF,U+2113,U+2116,U+2122,U+2126,U+212E,U+2150-2151,U+2153-215E,U+2190-2199,U+21A9-21AA,U+21B0-21B3,U+21B6-21B7,U+21BA-21BB,U+21C4,U+21C6,U+2202,U+2206,U+220F,U+2211-2212,U+2215,U+2219-221A,U+221E,U+222B,U+2236,U+2248,U+2260,U+2264-2265,U+25CA,U+2713,U+274C,U+2B0E-2B11,U+ECE0,U+EFCC,U+F6D7-F6D8,U+FB01-FB02,U+FEFF,U+FFFD" }],
});
const plexMonoLatin = localFont({
  variable: "--font-plex-mono-latin",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexMono-Regular-Latin1.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexMono-Medium-Latin1.woff2", weight: "500", style: "normal" },
  ],
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0020-007E,U+00A0-00FF,U+0131,U+0152-0153,U+02C6,U+02DA,U+02DC,U+2013-2014,U+2018-201A,U+201C-201E,U+2020-2022,U+2026,U+2030,U+2039-203A,U+2044,U+20AC,U+2122,U+2212,U+FB01-FB02" }],
});
const plexMonoSymbols = localFont({
  variable: "--font-plex-mono-symbols",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexMono-Regular-Pi.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexMono-Medium-Pi.woff2", weight: "500", style: "normal" },
  ],
  preload: false,
  adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+03C0,U+0E3F,U+2000-200D,U+2010-2012,U+2015,U+2028-2029,U+202F,U+2032-2033,U+203E,U+205F,U+2070,U+2074-2079,U+2080-2089,U+2113,U+2116,U+2126,U+212E,U+2150-2151,U+2153-215E,U+2190-2199,U+21A9-21AA,U+21B0-21B3,U+21B6-21B7,U+21BA-21BB,U+21C4,U+21C6,U+2202,U+2206,U+220F,U+2211,U+2215,U+2219-221A,U+221E,U+222B,U+2236,U+2248,U+2260,U+2264-2265,U+2400-2421,U+2500-259F,U+25CA,U+2713,U+274C,U+2B0E-2B11,U+3000,U+FEFF,U+FFFD" }],
});
const plexMonoComplete = localFont({
  variable: "--font-plex-mono-complete",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexMono-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexMono-Medium.woff2", weight: "500", style: "normal" },
  ],
  preload: false,
  declarations: [{ prop: "unicode-range", value: "U+0000,U+000D,U+0020-007E,U+00A0-017F,U+018F,U+0192,U+01A0-01A1,U+01AF-01B0,U+01CD-01DC,U+01FA-01FF,U+0218-021B,U+0237,U+0259,U+02BB-02BC,U+02C6-02C7,U+02D8-02DD,U+0300-0304,U+0306-030C,U+0312,U+0315,U+031B,U+0323,U+0326-0328,U+032D-032E,U+0331,U+03C0,U+0400-045F,U+0462-0463,U+046A-046B,U+0472-0475,U+0490-04C2,U+04CF-04D9,U+04DC-04E9,U+04EE-04F9,U+0524-0525,U+0E3F,U+1E0C-1E0D,U+1E12-1E13,U+1E24-1E25,U+1E36-1E37,U+1E3C-1E3D,U+1E40-1E47,U+1E4A-1E4B,U+1E62-1E63,U+1E6C-1E6D,U+1E70-1E71,U+1E80-1E85,U+1E92-1E93,U+1E9E,U+1EA0-1EF9,U+2000-200D,U+2010-2015,U+2018-201A,U+201C-201E,U+2020-2022,U+2026,U+2028-2029,U+202F-2030,U+2032-2033,U+2039-203A,U+203E,U+2044,U+205F,U+2070,U+2074-2079,U+2080-2089,U+20A1,U+20A4,U+20A6,U+20A8-20AE,U+20B1-20B2,U+20B4-20B5,U+20B8-20BA,U+20BD,U+20BF,U+2113,U+2116,U+2122,U+2126,U+212E,U+2150-2151,U+2153-215E,U+2190-2199,U+21A9-21AA,U+21B0-21B3,U+21B6-21B7,U+21BA-21BB,U+21C4,U+21C6,U+2202,U+2206,U+220F,U+2211-2212,U+2215,U+2219-221A,U+221E,U+222B,U+2236,U+2248,U+2260,U+2264-2265,U+2400-2421,U+2500-259F,U+25CA,U+2713,U+274C,U+2B0E-2B11,U+3000,U+F6D7-F6D8,U+FB01-FB02,U+FEFF,U+FFFD" }],
});
const PLEX = [plexSansLatin, plexSansSymbols, plexSansComplete, plexMonoLatin, plexMonoSymbols, plexMonoComplete].map(({ variable }) => variable).join(" ");

export const metadata: Metadata = {
  metadataBase: new URL(siteOrigin()),
  title: { template: PAGE_TITLE_TEMPLATE, default: HOME_TITLE },
  description: "Explore company data, rankings, relationships and watchlists in Vesconte.",
};

// The browser's own bars and first canvas, for System. A reader who chose Light or
// Dark gets two metas ahead of these (themeBootScript, lib/theme-store.ts).
export const viewport: Viewport = {
  colorScheme: 'light dark',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: THEME_BAR_COLOR.light },
    { media: '(prefers-color-scheme: dark)', color: THEME_BAR_COLOR.dark },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${PLEX} h-full antialiased`}
      // The head script may have put the reader's theme here before React reads it.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
        <script dangerouslySetInnerHTML={{ __html: earlyInputScript() }} />
      </head>
      <SiteBody className="min-h-full flex flex-col">
        <ThemeSync />
        <ClerkProvider appearance={clerkAppearance}>
          <SignInInTurn />
          <ScrollRuntimeProvider defaultProfile="standard">
            <RestoredPage />
            <SiteChromeMotion />
            <TabTitleWhileLoading />
            {BROWSER_MEASUREMENT ? <AnalyticsProvider /> : null}
            {children}
            <ConditionalFooter>
              <SiteFooter />
            </ConditionalFooter>
          </ScrollRuntimeProvider>
        </ClerkProvider>
      </SiteBody>
    </html>
  );
}

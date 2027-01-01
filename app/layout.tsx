import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { ClerkProvider } from '@clerk/nextjs'
import AnalyticsProvider from '@/components/analytics/AnalyticsProvider'
import SiteChromeMotion from '@/components/marketing/SiteChromeMotion'
import { ScrollRuntimeProvider } from '@/components/motion/ScrollRuntime'
import TabTitleWhileLoading from '@/components/TabTitleWhileLoading'
import RestoredPage from '@/components/arrival/RestoredPage'
import ConditionalFooter from '@/components/ConditionalFooter'
import SiteFooter from '@/components/SiteFooter'
import ThemeSync from '@/components/theme/ThemeSync'
import { clerkAppearance } from '@/lib/clerk-appearance'
import { earlyInputScript } from '@/lib/early-input'
import { BROWSER_MEASUREMENT } from '@/lib/measurement'
import { HOME_TITLE, PAGE_TITLE_TEMPLATE } from '@/lib/page-title'
import { siteOrigin } from '@/lib/site-url'
import { themeBootScript, THEME_BAR_COLOR } from '@/lib/theme'
import 'lenis/dist/lenis.css'
import "./globals.css";

// Keep the existing families and weights without a Google Fonts fetch during
// the build. Source packages, unmodified font files and licences: app/fonts/.
const plexSans = localFont({
  variable: "--font-plex-sans",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexSans-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexSans-Medium.woff2", weight: "500", style: "normal" },
  ],
});
const plexMono = localFont({
  variable: "--font-plex-mono",
  display: "swap",
  src: [
    { path: "./fonts/IBMPlexMono-Regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/IBMPlexMono-Medium.woff2", weight: "500", style: "normal" },
  ],
});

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
      className={`${plexSans.variable} ${plexMono.variable} h-full antialiased`}
      // The head script may have put the reader's theme here before React reads it.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootScript() }} />
        <script dangerouslySetInnerHTML={{ __html: earlyInputScript() }} />
      </head>
      <body className="min-h-full flex flex-col">
        <ThemeSync />
        <ClerkProvider appearance={clerkAppearance}>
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
      </body>
    </html>
  );
}

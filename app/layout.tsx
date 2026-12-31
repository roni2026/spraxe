// app/layout.tsx

import { jsonLdText } from '@/lib/seo/json-ld';
import './globals.css';
import type { Metadata, Viewport } from 'next';
import Script from 'next/script';
import { Suspense } from 'react';
import { LocaleProvider } from '@/components/locale-provider';
import { AuthProvider } from '@/lib/auth/auth-context';
import { CartProvider } from '@/lib/cart/cart-context';
import { CompareProvider } from '@/lib/compare/compare-context';
import { WishlistProvider } from '@/lib/wishlist/wishlist-context';
import { Toaster } from '@/components/ui/toaster';
import { FloatingCartButton } from '@/components/cart/floating-cart-button';
import { CompareBar } from '@/components/compare/compare-bar';
import GAEvents from '@/components/GAEvents';
import { getSiteUrl } from '@/lib/supabase/server';
import { toSafeUrl } from '@/lib/site-url.server';

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_ID || 'G-XXXXXXXXXX';

// Performance: warm up connections to Supabase (storage + rest) to speed up
// first-image and first-data load on cold clients.
let SUPABASE_ORIGIN: string | null = null;
try {
  const u = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (u) SUPABASE_ORIGIN = new URL(u).origin;
} catch {
  SUPABASE_ORIGIN = null;
}

export async function generateMetadata(): Promise<Metadata> {
  // Use the configured canonical site URL (env-based) rather than the per-request
  // host. Reading request headers here would force every page to render
  // dynamically and defeat CDN caching; the canonical domain is also better for SEO.
  const base = getSiteUrl();
  const metadataBase = toSafeUrl(base);

  return {
    title: {
      default: 'Spraxe Bangladesh | Gadgets, Watches, Fashion & Home Appliances',
      template: '%s | Spraxe',
    },
    description:
      'Explore gadgets, computer accessories, fashion and home appliances at Spraxe Bangladesh.',
    applicationName: 'Spraxe',
    metadataBase,
    openGraph: {
      type: 'website',
      siteName: 'Spraxe Bangladesh',
      title: 'Spraxe Bangladesh | Gadgets, Watches, Fashion & Home Appliances',
      description:
        'Shop gadgets, power banks, earbuds, smartwatches, fashion and home appliances in Bangladesh.',
      url: '/',
      images: [
        {
          url: '/og.png',
          width: 1200,
          height: 630,
          alt: 'Spraxe Bangladesh | Gadgets, Watches, Fashion & Home Appliances',
        },
      ],
    },
    twitter: {
      card: 'summary_large_image',
      title: 'Spraxe Bangladesh | Gadgets, Watches, Fashion & Home Appliances',
      description:
        'Shop gadgets, power banks, earbuds, smartwatches, fashion and home appliances in Bangladesh.',
      images: ['/og.png'],
    },
    icons: {
      icon: [
        { url: '/favicon.ico' },
        { url: '/favicon-16x16.png', sizes: '16x16', type: 'image/png' },
        { url: '/favicon-32x32.png', sizes: '32x32', type: 'image/png' },
      ],
      apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
      other: [{ rel: 'mask-icon', url: '/favicon.ico' }],
    },
    manifest: '/site.webmanifest',
  };
}

// Next.js 14+ requires themeColor (and viewport settings) to live in a
// dedicated `viewport` export instead of `metadata`.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#0F48A2',
};


export default function RootLayout({ children }: { children: React.ReactNode }) {
  const siteOrigin = getSiteUrl();
  return (
    // NOTE: We intentionally avoid `next/font/google` here.
    // Some hosting/build environments block outbound access to Google Fonts,
    // which causes builds to fail.
    <html lang="en-BD" className="antialiased" suppressHydrationWarning>
      <head>
        {SUPABASE_ORIGIN ? (
          <>
            <link rel="preconnect" href={SUPABASE_ORIGIN} crossOrigin="" />
            <link rel="dns-prefetch" href={SUPABASE_ORIGIN} />
          </>
        ) : null}
        <link rel="preconnect" href="https://res.cloudinary.com" crossOrigin="" />
        <link rel="dns-prefetch" href="https://res.cloudinary.com" />
      </head>
      <body className="min-h-screen bg-white text-gray-900 antialiased font-sans overflow-x-hidden pb-14 md:pb-0">
        {/* Skip link for keyboard users */}
        <a
          href="#main-content"
          className="sr-only focus:not-sr-only focus:fixed focus:top-4 focus:left-4 focus:z-[100] focus:rounded-lg focus:bg-white focus:px-4 focus:py-2 focus:text-sm focus:shadow-lg focus:ring-2 focus:ring-blue-900"
        >
          Skip to content
        </a>
        {/* ✅ Google Analytics (GA4) */}
        {GA_MEASUREMENT_ID && GA_MEASUREMENT_ID !== 'G-XXXXXXXXXX' && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${GA_MEASUREMENT_ID}', { anonymize_ip: true });
              `}
            </Script>

            {/* Track client-side route changes (SPA navigation) */}
            <Suspense fallback={null}>
              <GAEvents />
            </Suspense>
          </>
        )}


        {/* ✅ Structured data for Google */}
        <Script
          id="ld-org"
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{
            __html: jsonLdText({
              '@context': 'https://schema.org',
              '@type': 'Organization',
              name: 'Spraxe Bangladesh',
              url: siteOrigin,
              logo: `${siteOrigin}/apple-touch-icon.png`,
            }),
          }}
        />
        <Script
          id="ld-website"
          type="application/ld+json"
          // eslint-disable-next-line react/no-danger
          dangerouslySetInnerHTML={{
            __html: jsonLdText({
              '@context': 'https://schema.org',
              '@type': 'WebSite',
              name: 'Spraxe Bangladesh',
              url: siteOrigin,
              potentialAction: {
                '@type': 'SearchAction',
                target: `${siteOrigin}/products?search={search_term_string}`,
                'query-input': 'required name=search_term_string',
              },
            }),
          }}
        />


        <LocaleProvider>
        <AuthProvider>
          <CartProvider>
            <WishlistProvider>
              <CompareProvider>
                <div id="main-content" tabIndex={-1} className="min-h-screen outline-none">
                  {children}
                </div>
                <FloatingCartButton />
                <CompareBar />
                <Toaster />
              </CompareProvider>
            </WishlistProvider>
          </CartProvider>
        </AuthProvider>
        </LocaleProvider>
      </body>
    </html>
  );
}

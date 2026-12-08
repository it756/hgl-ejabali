import type { Metadata } from 'next';
import { Inter } from 'next/font/google';

import './globals.css';

import { Toaster } from '@medusajs/ui';

import { retrieveCart } from '@/lib/data/cart';
import { retrieveWishlistProductIds } from '@/lib/data/wishlist';
import { COLOR_MODE_SCRIPT } from '@/lib/theme/color-mode-script';

import { Providers } from './providers';

const inter = Inter({
  subsets: ['latin', 'latin-ext'],
  variable: '--font-inter',
  display: 'swap'
});

export const metadata: Metadata = {
  title: {
    template: `%s | ${
      process.env.NEXT_PUBLIC_SITE_NAME || 'Ejabali Marketplace'
    }`,
    default: process.env.NEXT_PUBLIC_SITE_NAME || 'Ejabali Marketplace'
  },
  description:
    process.env.NEXT_PUBLIC_SITE_DESCRIPTION || 'Ejabali Marketplace',
  metadataBase: new URL(process.env.NEXT_PUBLIC_BASE_URL || 'http://localhost:3000')
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cartPromise = retrieveCart();
  const wishlistPromise = retrieveWishlistProductIds();

  // LocaleProvider sets the visitor's language once the [locale] segment renders.
  const htmlLang = 'en';

  return (
    <html
      lang={htmlLang}
      // The inline script below sets the colour mode class before hydration.
      suppressHydrationWarning
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: COLOR_MODE_SCRIPT }} />
        <link
          rel="preconnect"
          href="https://i.imgur.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://i.imgur.com"
        />
        {/* Image origins for faster LCP */}
        <link
          rel="preconnect"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://medusa-public-images.s3.eu-west-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://mercur-connect.s3.eu-central-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://mercur-connect.s3.eu-central-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://s3.eu-central-1.amazonaws.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://s3.eu-central-1.amazonaws.com"
        />
        <link
          rel="preconnect"
          href="https://api.mercurjs.com"
          crossOrigin="anonymous"
        />
        <link
          rel="dns-prefetch"
          href="https://api.mercurjs.com"
        />
      </head>
      <body className={`${inter.variable} relative bg-primary text-secondary antialiased`}>
        <Providers
          cartPromise={cartPromise}
          wishlistPromise={wishlistPromise}
        >
          {children}
        </Providers>
        <Toaster position="top-right" />
      </body>
    </html>
  );
}

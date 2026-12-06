import { BannerSection } from '@/components/sections/BannerSection/BannerSection';
import { BlogSection } from '@/components/sections/BlogSection/BlogSection';
import { Hero } from '@/components/sections/Hero/Hero';
import { HomeCategories } from '@/components/sections/HomeCategories/HomeCategories';
import { HomeProductSection } from '@/components/sections/HomeProductSection/HomeProductSection';
import { ShopByStyleSection } from '@/components/sections/ShopByStyle/ShopByStyleSection';
import { SkeletonProductCard } from '@/components/organisms/ProductCard/SkeletonProductCard';
import { productGridClasses } from '@/components/organisms/ProductGrid/grid-classes';

import type { Metadata } from "next"
import { getBaseUrl } from "@/lib/helpers/base-url"
import Script from "next/script"
import { Suspense } from "react"
import { listRegions } from "@/lib/data/regions"
import {
  buildHreflangAlternates,
  getStorefrontLocales,
  toHreflang,
} from "@/lib/helpers/hreflang"

export async function generateMetadata({
  params,
}: {
  params: Promise<{ locale: string }>
}): Promise<Metadata> {
  const { locale } = await params

  const baseUrl = getBaseUrl()

  let locales: string[] = []
  try {
    locales = getStorefrontLocales(await listRegions())
  } catch {
    locales = [locale]
  }

  const { canonical, languages } = buildHreflangAlternates({
    baseUrl,
    path: "",
    locale,
    locales,
  })

  const title = "Home"
  const description =
    process.env.NEXT_PUBLIC_SITE_DESCRIPTION ||
    "Shop groceries, fashion, beauty and home essentials from trusted sellers on Ejabali."
  const ogImage = "/B2C_Storefront_Open_Graph.png"

  return {
    title,
    description,
    robots: {
      index: true,
      follow: true,
      googleBot: {
        index: true,
        follow: true,
        "max-image-preview": "large",
        "max-video-preview": -1,
        "max-snippet": -1,
      },
    },
    alternates: {
      canonical,
      languages,
    },
    openGraph: {
      title: `${title} | ${
        process.env.NEXT_PUBLIC_SITE_NAME ||
        "Ejabali Marketplace"
      }`,
      description,
      url: canonical,
      siteName:
        process.env.NEXT_PUBLIC_SITE_NAME ||
        "Ejabali Marketplace",
      type: "website",
      images: [
        {
          url: ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`,
          width: 1200,
          height: 630,
          alt:
            process.env.NEXT_PUBLIC_SITE_NAME ||
            "Ejabali Marketplace",
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [ogImage.startsWith("http") ? ogImage : `${baseUrl}${ogImage}`],
    },
  }
}

type HomeParams = Promise<{ locale: string }>

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "Ejabali Marketplace"

// The locale comes from the URL, so everything that needs it streams in behind
// Suspense and the rest of the page is part of the instant shell.
const StructuredData = async ({ params }: { params: HomeParams }) => {
  const { locale } = await params
  const baseUrl = getBaseUrl()

  return (
    <>
      <Script
        id="ld-org"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "Organization",
            name: SITE_NAME,
            url: `${baseUrl}/${locale}`,
            logo: `${baseUrl}/favicon.ico`,
          }),
        }}
      />
      <Script
        id="ld-website"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            name: SITE_NAME,
            url: `${baseUrl}/${locale}`,
            inLanguage: toHreflang(locale),
          }),
        }}
      />
    </>
  )
}

const TrendingProducts = async ({ params }: { params: HomeParams }) => {
  const { locale } = await params

  return (
    <HomeProductSection
      heading="Trending now"
      locale={locale}
      link={{ href: "/categories", label: "View all products" }}
    />
  )
}

const TrendingProductsSkeleton = () => (
  <div aria-busy="true" className="w-full" data-testid="home-product-section-skeleton">
    <div className="mb-8 h-10 w-56 animate-pulse rounded-sm bg-secondary" />
    <div className={productGridClasses()}>
      {Array.from({ length: 4 }, (_, index) => (
        <SkeletonProductCard key={index} />
      ))}
    </div>
  </div>
)

export default function Home({ params }: { params: HomeParams }) {
  return (
    <main className="container flex flex-col gap-16 text-primary lg:gap-24">
      <Suspense fallback={null}>
        <StructuredData params={params} />
      </Suspense>

      <Hero
        image="/images/hero/Image.jpg"
        eyebrow="The Ejabali marketplace"
        heading="Everything you need. One marketplace."
        paragraph="Groceries, fashion, beauty and home essentials from trusted sellers, delivered across Zambia and beyond."
        buttons={[
          { label: "Shop now", path: "/categories" },
          ...(process.env.NEXT_PUBLIC_VENDOR_URL
            ? [{ label: "Sell on Ejabali", path: process.env.NEXT_PUBLIC_VENDOR_URL }]
            : []),
        ]}
      />
      <HomeCategories heading="Shop by category" />
      <Suspense fallback={<TrendingProductsSkeleton />}>
        <TrendingProducts params={params} />
      </Suspense>
      <BannerSection />
      <ShopByStyleSection />
      <BlogSection />
    </main>
  )
}

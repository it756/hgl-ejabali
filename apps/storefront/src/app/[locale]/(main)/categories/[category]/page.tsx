import { ProductListingSkeleton } from "@/components/organisms/ProductListingSkeleton/ProductListingSkeleton"
import { getCategoryByHandle, collectCategorySubtreeIds, listCategories } from "@/lib/data/categories"
import { Suspense } from "react"

import type { Metadata } from "next"
import { getBaseUrl } from "@/lib/helpers/base-url"
import { Breadcrumbs } from '@/components/atoms/Breadcrumbs/Breadcrumbs';
import { PageTheme } from '@/components/atoms/PageTheme/PageTheme';
import { ListingNarrowing } from '@/components/organisms/ListingNarrowing/ListingNarrowing';
import { getBrowseSummary } from '@/lib/data/browse-summary';
import { buildCategoryTree, getAncestors } from '@/lib/helpers/category-tree';
import { buildCategoryNarrowing } from '@/lib/helpers/listing-narrowing';
import { getThemeForCategoryHandles } from '@/lib/theme/category-themes';
import { SearchProductsListing } from '@/components/sections/ProductListing/SearchProductsListing';
import { notFound } from "next/navigation"
import { listRegions } from "@/lib/data/regions"
import { searchProducts } from "@/lib/data/products"
import { PRODUCT_LIMIT } from "@/const"
import {
  buildHreflangAlternates,
  getStorefrontLocales,
} from "@/lib/helpers/hreflang"


export async function generateMetadata({
  params,
}: {
  params: Promise<{ category: string; locale: string }>
}): Promise<Metadata> {
  const { category: categoryHandle, locale } = await params
  const baseUrl = getBaseUrl()

  const cat = await getCategoryByHandle(categoryHandle)
  if (!cat) {
    return {}
  }

  let locales: string[] = []
  try {
    locales = getStorefrontLocales(await listRegions())
  } catch {
    locales = [locale]
  }

  const { canonical, languages } = buildHreflangAlternates({
    baseUrl,
    path: `/categories/${categoryHandle}`,
    locale,
    locales,
  })

  const title = `${cat.name} Category`
  const description = `${cat.name} Category - ${
    process.env.NEXT_PUBLIC_SITE_NAME || "Storefront"
  }`

  return {
    title,
    description,
    alternates: {
      canonical,
      languages,
    },
    robots: { index: true, follow: true },
    openGraph: {
      title: `${title} | ${process.env.NEXT_PUBLIC_SITE_NAME || "Storefront"}`,
      description,
      url: canonical,
      siteName: process.env.NEXT_PUBLIC_SITE_NAME || "Storefront",
      type: "website",
    },
  }
}

export default function CategoryPage({
  params,
  searchParams,
}: PageProps<"/[locale]/categories/[category]">) {
  return (
    <main className="container">
      <Suspense
        fallback={
          <div aria-busy="true" data-testid="category-page-loading">
            <ProductListingSkeleton />
          </div>
        }
      >
        <Category params={params} searchParams={searchParams} />
      </Suspense>
    </main>
  )
}

async function Category({
  params,
  searchParams,
}: Pick<PageProps<"/[locale]/categories/[category]">, "params" | "searchParams">) {
  const { category: categoryHandle, locale } = await params

  const category = await getCategoryByHandle(categoryHandle)

  if (!category) {
    return notFound()
  }

  // Include the whole category subtree so a parent department page lists every
  // product in its sub-categories, not just products attached to the parent.
  const categoryIds = collectCategorySubtreeIds(category)

  const [{ allCategories }, summary, listingParams] = await Promise.all([
    listCategories(),
    getBrowseSummary(),
    searchParams,
  ])
  const tree = buildCategoryTree(allCategories)
  const ancestors = getAncestors(tree, category.id)

  // The page takes the colour theme of its top-level department.
  const departmentHandle = ancestors[0]?.handle ?? categoryHandle
  const pageTheme = getThemeForCategoryHandles([departmentHandle, categoryHandle])

  const description = tree.byId.get(category.id)?.description?.trim()
  const narrowing = buildCategoryNarrowing({
    tree,
    summary,
    category: tree.byId.get(category.id) ?? category,
    params: listingParams,
  })

  const breadcrumbsItems = [
    { path: "/", label: "Home" },
    { path: "/categories", label: "All products" },
    ...ancestors.map((ancestor) => ({
      path: `/categories/${ancestor.handle}`,
      label: ancestor.name,
    })),
    { path: `/categories/${categoryHandle}`, label: category.name },
  ]

  const baseUrl = getBaseUrl()
  const { products: jsonLdProducts } = await searchProducts({
    countryCode: locale,
    category_id: categoryIds,
    limit: PRODUCT_LIMIT,
  })

  const itemList = jsonLdProducts.slice(0, 8).map((p, idx) => ({
    "@type": "ListItem",
    position: idx + 1,
    url: `${baseUrl}/${locale}/products/${p.handle}`,
    name: p.title,
  }))

  return (
    <>
      <PageTheme theme={pageTheme} />
      <script
        id="ld-breadcrumbs-category"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "BreadcrumbList",
            itemListElement: breadcrumbsItems.map((item, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: item.label,
              item: `${baseUrl}/${locale}${item.path === "/" ? "" : item.path}`,
            })),
          }),
        }}
      />
      <script
        id="ld-itemlist-category"
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "ItemList",
            itemListElement: itemList,
          }),
        }}
      />
      <div className="mb-2">
        <Breadcrumbs items={breadcrumbsItems} />
      </div>

      <h1 className="heading-xl text-primary">{category.name}</h1>
      {description && (
        <p className="text-md mt-2 max-w-2xl text-secondary">{description}</p>
      )}

      <ListingNarrowing {...narrowing} />

      <SearchProductsListing
        category_id={categoryIds}
        locale={locale}
        searchParams={searchParams}
      />
    </>
  )
}

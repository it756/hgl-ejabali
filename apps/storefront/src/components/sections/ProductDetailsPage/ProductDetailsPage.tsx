import { PageTheme } from '@/components/atoms/PageTheme/PageTheme';
import {
  ProductAdditionalAttributes,
  type ProductAttribute,
} from '@/components/cells/ProductAdditionalAttributes/ProductAdditionalAttributes';
import { ProductDetails } from '@/components/organisms/ProductDetails/ProductDetails';
import { ProductGallery } from '@/components/organisms/ProductGallery/ProductGallery';
import { listCategories } from "@/lib/data/categories"
import { listProducts } from "@/lib/data/products"
import { listOffers } from "@/lib/data/offers"
import { listProductRatings } from "@/lib/data/ratings"
import { retrieveCustomer } from "@/lib/data/customer"
import { StoreOffer } from "@/lib/helpers/buybox"
import { getActiveParentHandle } from "@/lib/helpers/category-utils"
import { getThemeForCategoryHandles } from "@/lib/theme/category-themes"
import { HttpTypes } from "@medusajs/types"
import { HomeProductSection } from "../HomeProductSection/HomeProductSection"
import NotFound from "@/app/not-found"

const SIMILAR_LIMIT = 4

type DetailedProduct = HttpTypes.StoreProduct & {
  attributes?: ProductAttribute[]
  seller?: { store_status?: string }
}

export const ProductDetailsPage = async ({
  handle,
  locale,
}: {
  handle: string
  locale: string
}) => {
  const userPromise = retrieveCustomer()

  const prod = (await listProducts({
    countryCode: locale,
    queryParams: { handle: [handle], limit: 1 },
  }).then(({ response }) => response.products[0])) as DetailedProduct | undefined

  if (!prod) return null

  if (prod.seller?.store_status === "SUSPENDED") {
    return NotFound()
  }

  const productCategories = prod.categories ?? []
  const categoryIds = productCategories.map(({ id }) => id)

  const [{ offers }, user, ratings, { categories, parentCategories }, similar] =
    await Promise.all([
      listOffers({ productId: prod.id, countryCode: locale }),
      userPromise,
      listProductRatings([prod.id]),
      listCategories(),
      categoryIds.length
        ? listProducts({
            countryCode: locale,
            category_id: categoryIds,
            forCards: true,
            // One extra so the grid is still full after this product is left out.
            queryParams: { limit: SIMILAR_LIMIT + 1, order: "-created_at" },
          }).then(({ response }) => response.products)
        : Promise.resolve([] as HttpTypes.StoreProduct[]),
    ])

  // The page takes the colour theme of the product's top-level department.
  const categoryHandles = productCategories.map(({ handle: categoryHandle }) => categoryHandle)
  const departmentHandles = categoryHandles.map((categoryHandle) =>
    getActiveParentHandle(categoryHandle, categories, parentCategories)
  )
  const pageTheme = getThemeForCategoryHandles([...departmentHandles, ...categoryHandles])

  const similarProducts = similar.filter(({ id }) => id !== prod.id).slice(0, SIMILAR_LIMIT)
  const primaryCategory = productCategories[0]

  return (
    <>
      <PageTheme theme={pageTheme} />
      <div
        className="grid gap-x-12 gap-y-10 md:grid-cols-2 lg:gap-x-16"
        data-testid="product-details-page"
      >
        <div className="md:col-start-1 md:row-start-1" data-testid="product-gallery-container">
          <ProductGallery images={prod.images} title={prod.title} />
        </div>
        {/* Spans both rows on desktop so the specification table can sit under the gallery. */}
        <div className="md:col-start-2 md:row-span-2 md:row-start-1" data-testid="product-details-container">
          <ProductDetails
            product={prod}
            locale={locale}
            offers={offers as StoreOffer[]}
            user={user}
            rating={ratings[prod.id]}
          />
        </div>
        <div className="md:col-start-1 md:row-start-2">
          <ProductAdditionalAttributes attributes={prod.attributes || []} />
        </div>
      </div>
      {similarProducts.length > 0 && (
        <div className="mt-16 lg:mt-24">
          <HomeProductSection
            heading="Similar to this"
            products={similarProducts}
            locale={locale}
            limit={SIMILAR_LIMIT}
            link={
              primaryCategory
                ? { href: `/categories/${primaryCategory.handle}`, label: "See all" }
                : undefined
            }
          />
        </div>
      )}
    </>
  )
}

export const ProductDetailsPageSkeleton = () => (
  <div
    aria-busy="true"
    className="grid gap-x-12 gap-y-10 md:grid-cols-2 lg:gap-x-16"
    data-testid="product-details-page-skeleton"
  >
    <div className="aspect-square w-full animate-pulse rounded-xl bg-secondary" />
    <div className="flex flex-col gap-4">
      <div className="h-4 w-32 animate-pulse rounded-xs bg-secondary" />
      <div className="h-12 w-3/4 animate-pulse rounded-sm bg-secondary" />
      <div className="h-10 w-40 animate-pulse rounded-sm bg-secondary" />
      <div className="mt-6 h-12 w-full animate-pulse rounded-sm bg-secondary" />
      <div className="h-40 w-full animate-pulse rounded-md bg-secondary" />
    </div>
  </div>
)

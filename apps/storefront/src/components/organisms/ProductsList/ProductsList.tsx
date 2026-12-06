import { HttpTypes } from "@medusajs/types"

import { ProductGrid } from "@/components/organisms/ProductGrid/ProductGrid"

export const ProductsList = ({
  products,
  locale,
}: {
  products: HttpTypes.StoreProduct[]
  locale: string
}) => <ProductGrid products={products} locale={locale} />

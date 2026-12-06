export const SkeletonProductCard = () => {
  return (
    <div
      aria-hidden="true"
      className="flex animate-pulse flex-col"
      data-testid="skeleton-product-card"
    >
      <div className="aspect-square rounded-lg bg-secondary" />
      <div className="mt-4 h-3 w-1/3 rounded-xs bg-secondary" />
      <div className="mt-2 h-4 w-3/4 rounded-xs bg-secondary" />
      <div className="mt-2 h-5 w-1/4 rounded-xs bg-secondary" />
      <div className="mt-4 h-10 rounded-sm bg-secondary" />
    </div>
  )
}

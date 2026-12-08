import { StarIcon } from "@/icons"

const FILLED = "rgba(var(--content-primary))"
const FILLED_DISABLED = "rgba(var(--content-disabled))"
// Empty stars stay visible so the five-point scale reads at a glance.
const EMPTY = "rgba(var(--bg-disabled))"

export const StarRating = ({
  rate,
  starSize = 20,
  disabled,
  "data-testid": dataTestId,
}: {
  rate: number
  starSize?: number
  disabled?: boolean
  "data-testid"?: string
}) => {
  return (
    <div className="flex" data-testid={dataTestId ?? 'star-rating'}>
      {[...Array(5)].map((_, i) => {
        const starColor = i < Math.round(rate) ? (disabled ? FILLED_DISABLED : FILLED) : EMPTY
        return <StarIcon size={starSize} key={i} color={starColor} />
      })}
    </div>
  )
}

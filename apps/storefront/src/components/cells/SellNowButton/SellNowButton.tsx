import { Button } from '@/components/atoms/Button/Button';
import { ArrowRightIcon } from "@/icons"
import Link from "next/link"

export const SellNowButton = () => {
  return (
    <Link
      href={process.env.NEXT_PUBLIC_VENDOR_URL || "https://vendor.mercurjs.com"}
    >
      <Button className="group !font-bold pl-12 gap-1 flex items-center">
        Sell now
        <ArrowRightIcon
          color="rgba(var(--content-action-on-primary))"
          className="w-5 h-5 group-hover:opacity-100 opacity-0 transition-all duration-300"
        />
      </Button>
    </Link>
  )
}

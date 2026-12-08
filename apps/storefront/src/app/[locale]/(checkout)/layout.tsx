import { Button } from '@/components/atoms/Button/Button';
import LocalizedClientLink from "@/components/molecules/LocalizedLink/LocalizedLink"
import { CollapseIcon } from "@/icons"
import { Wordmark } from "@/components/atoms/Wordmark/Wordmark"

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <>
      <header className="border-b">
        <div className="relative flex h-16 w-full items-center px-4 lg:px-8">
          <div className="absolute left-4 lg:left-8">
            <LocalizedClientLink href="/cart">
              <Button variant="tonal" className="flex items-center gap-2">
                <CollapseIcon className="rotate-90" />
                <span className="hidden lg:block">Back to cart</span>
              </Button>
            </LocalizedClientLink>
          </div>
          <div className="flex w-full items-center justify-center">
            <Wordmark />
          </div>
        </div>
      </header>
      {children}
    </>
  )
}

import Image from 'next/image';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { SectionHeading } from '@/components/molecules/SectionHeading/SectionHeading';
import { ArrowRightIcon } from '@/icons';
import { Style } from '@/types/styles';

export const styles: Style[] = [
  { id: 1, name: 'Luxury', href: '/collections/luxury' },
  { id: 2, name: 'Vintage', href: '/collections/vintage' },
  { id: 3, name: 'Casual', href: '/collections/casual' },
  { id: 4, name: 'Streetwear', href: '/collections/streetwear' },
  { id: 5, name: 'Y2K', href: '/collections/y2k' }
];

export function ShopByStyleSection() {
  return (
    <section
      className="w-full"
      data-testid="shop-by-style"
    >
      <SectionHeading title="Shop by style" />
      <div className="grid items-stretch gap-6 lg:grid-cols-2">
        <ul className="flex flex-col justify-center divide-y border-y">
          {styles.map((style) => (
            <li key={style.id}>
              <LocalizedClientLink
                href={style.href}
                className="group flex items-center justify-between py-5 text-primary"
              >
                <span className="heading-lg">{style.name}</span>
                <ArrowRightIcon className="-translate-x-2 opacity-0 transition-all duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:transition-none" />
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
        <div className="relative hidden min-h-[480px] overflow-hidden rounded-xl bg-secondary lg:block">
          <Image
            loading="lazy"
            src="/images/shop-by-styles/Image.jpg"
            alt="Models showcasing luxury fashion styles"
            fill
            sizes="50vw"
            className="object-cover"
          />
        </div>
      </div>
    </section>
  );
}

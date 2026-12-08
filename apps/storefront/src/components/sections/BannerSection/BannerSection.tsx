import Image from 'next/image';

import { buttonClasses } from '@/components/atoms/Button/Button';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { cn } from '@/lib/utils';

export const BannerSection = () => {
  return (
    <section
      className="grid w-full overflow-hidden rounded-xl bg-tertiary text-tertiary lg:grid-cols-2"
      data-testid="banner-section"
    >
      <div className="flex flex-col justify-between gap-12 px-6 py-10 md:px-12 lg:py-16">
        <div className="flex flex-col gap-5">
          <span className="label-caps opacity-70">Collection</span>
          <h2 className="display-sm">Boho vibes: where comfort meets creativity</h2>
          <p className="text-lg max-w-lg opacity-80">
            Discover boho styles that inspire adventure and embrace the beauty of the unconventional.
          </p>
        </div>
        <LocalizedClientLink
          href="/collections/boho"
          // On the inverted panel the primary button flips too, so it stays the strongest element.
          className={cn(
            buttonClasses('filled', 'large'),
            'inline-flex h-12 w-fit items-center bg-primary py-0 text-primary hover:bg-secondary active:bg-secondary'
          )}
        >
          Explore
        </LocalizedClientLink>
      </div>
      <div className="relative min-h-[280px] lg:min-h-[520px]">
        <Image
          loading="lazy"
          src="/images/banner-section/Image.jpg"
          alt="Boho fashion collection - Model wearing a floral dress with yellow boots"
          fill
          className="object-cover object-top"
          sizes="(min-width: 1024px) 50vw, 100vw"
        />
      </div>
    </section>
  );
};

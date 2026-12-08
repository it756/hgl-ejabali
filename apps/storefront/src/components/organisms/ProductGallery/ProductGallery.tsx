'use client';

import { useCallback, useEffect, useState } from 'react';

import { HttpTypes } from '@medusajs/types';
import useEmblaCarousel from 'embla-carousel-react';
import Image from 'next/image';

import { ArrowLeftIcon, ArrowRightIcon } from '@/icons';
import { cn } from '@/lib/utils';

const arrowClasses =
  'absolute top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-action shadow-[0_2px_10px_rgba(0,0,0,0.2)] transition-transform duration-150 hover:scale-105 active:scale-95 motion-reduce:transition-none';

export const ProductGallery = ({
  images,
  title
}: {
  images: HttpTypes.StoreProduct['images'];
  title: string;
}) => {
  const slides = [...(images ?? [])].sort((a, b) => (a.rank ?? 0) - (b.rank ?? 0));
  const hasMany = slides.length > 1;

  // Embla gives the main image swipe on touch and drag on desktop.
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: hasMany, align: 'start' });
  const [selectedIndex, setSelectedIndex] = useState(0);

  useEffect(() => {
    if (!emblaApi) return;

    const onSelect = () => setSelectedIndex(emblaApi.selectedScrollSnap());
    onSelect();
    emblaApi.on('select', onSelect).on('reInit', onSelect);

    return () => {
      emblaApi.off('select', onSelect).off('reInit', onSelect);
    };
  }, [emblaApi]);

  const scrollTo = useCallback((index: number) => emblaApi?.scrollTo(index), [emblaApi]);

  if (!slides.length) {
    return (
      <div
        className="relative aspect-square overflow-hidden rounded-xl bg-secondary"
        data-testid="product-gallery"
      >
        <Image
          src="/images/placeholder.svg"
          alt=""
          fill
          sizes="(min-width: 768px) 50vw, 100vw"
          className="object-contain p-16 opacity-40"
        />
      </div>
    );
  }

  return (
    <div data-testid="product-gallery">
      <div
        className="relative overflow-hidden rounded-xl bg-secondary"
        role="group"
        aria-roledescription="carousel"
        aria-label={`${title} images`}
      >
        <div
          ref={emblaRef}
          className="embla__viewport overflow-hidden"
          data-testid="product-carousel-viewport"
        >
          <div className="embla__container flex">
            {slides.map((slide, index) => (
              <div
                key={slide.id}
                className="embla__slide relative aspect-square"
                role="group"
                aria-roledescription="slide"
                aria-label={`Image ${index + 1} of ${slides.length}`}
                data-testid={`product-carousel-slide-${index}`}
              >
                <Image
                  src={decodeURIComponent(slide.url)}
                  alt={index === 0 ? title : `${title}, image ${index + 1}`}
                  fill
                  priority={index === 0}
                  quality={index === 0 ? 85 : 75}
                  sizes="(min-width: 768px) 50vw, 100vw"
                  className="object-contain"
                  data-testid={`product-carousel-image-${index}`}
                />
              </div>
            ))}
          </div>
        </div>

        {hasMany && (
          <>
            <button
              type="button"
              onClick={() => emblaApi?.scrollPrev()}
              aria-label="Previous image"
              className={cn(arrowClasses, 'left-4')}
              data-testid="product-gallery-previous"
            >
              <ArrowLeftIcon
                size={20}
                color="rgba(var(--content-action-on-primary))"
              />
            </button>
            <button
              type="button"
              onClick={() => emblaApi?.scrollNext()}
              aria-label="Next image"
              className={cn(arrowClasses, 'right-4')}
              data-testid="product-gallery-next"
            >
              <ArrowRightIcon
                size={20}
                color="rgba(var(--content-action-on-primary))"
              />
            </button>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-x-0 bottom-4 flex justify-center gap-1.5"
            >
              {slides.map((slide, index) => (
                <span
                  key={slide.id}
                  className={cn(
                    'h-0.5 w-6 rounded-full bg-action transition-opacity duration-200',
                    index === selectedIndex ? 'opacity-100' : 'opacity-25'
                  )}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {hasMany && (
        <ul
          className="no-scrollbar mt-4 flex gap-3 overflow-x-auto p-0.5"
          data-testid="product-gallery-thumbnails"
        >
          {slides.map((slide, index) => (
            <li
              key={slide.id}
              className="shrink-0"
            >
              <button
                type="button"
                onClick={() => scrollTo(index)}
                aria-label={`Show image ${index + 1}`}
                aria-current={index === selectedIndex}
                className={cn(
                  'relative block h-20 w-20 overflow-hidden rounded-md border-2 bg-secondary transition-colors md:h-24 md:w-24',
                  index === selectedIndex ? 'border-action' : 'border-transparent hover:border-primary'
                )}
              >
                <Image
                  src={decodeURIComponent(slide.url)}
                  alt=""
                  fill
                  sizes="96px"
                  className="object-contain"
                />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

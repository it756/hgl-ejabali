import Image from 'next/image';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';

export function CategoryCard({
  category
}: {
  category: { name: string; handle: string; image?: string | null };
}) {
  return (
    <LocalizedClientLink
      href={`/categories/${category.handle}`}
      className="group flex flex-col items-center gap-3"
      data-testid={`category-card-${category.handle}`}
    >
      <span className="relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-full bg-secondary transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none">
        {category.image ? (
          <Image
            src={category.image}
            alt=""
            fill
            loading="lazy"
            sizes="(min-width: 1024px) 180px, 30vw"
            className="object-contain p-[18%]"
          />
        ) : (
          // No picture yet: the initial keeps the tile from looking broken.
          <span
            aria-hidden="true"
            className="heading-xl text-secondary"
          >
            {category.name.charAt(0)}
          </span>
        )}
      </span>
      <span className="label-md text-center text-primary">{category.name}</span>
    </LocalizedClientLink>
  );
}

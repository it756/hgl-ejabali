import Image from 'next/image';

import { buttonClasses } from '@/components/atoms/Button/Button';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { ArrowRightIcon } from '@/icons';
import { cn } from '@/lib/utils';

type HeroProps = {
  image: string;
  heading: string;
  paragraph: string;
  buttons: { label: string; path: string }[];
  eyebrow?: string;
};

export const Hero = ({ image, heading, paragraph, buttons, eyebrow }: HeroProps) => {
  return (
    <section
      className="grid w-full overflow-hidden rounded-xl bg-secondary lg:grid-cols-2"
      data-testid="hero"
    >
      <div className="flex flex-col justify-center gap-6 px-6 py-12 md:px-12 lg:py-24">
        {eyebrow && <p className="label-caps text-accent">{eyebrow}</p>}
        <h1 className="display-sm text-primary">{heading}</h1>
        <p className="text-lg max-w-md text-secondary">{paragraph}</p>
        {buttons.length > 0 && (
          <div className="flex flex-wrap gap-3 pt-2">
            {buttons.map(({ label, path }, index) => {
              const isPrimary = index === 0;
              const className = cn(
                buttonClasses(isPrimary ? 'filled' : 'outlined', 'large'),
                'inline-flex h-12 items-center gap-2 py-0'
              );
              const content = (
                <>
                  {label}
                  <ArrowRightIcon
                    size={18}
                    color={isPrimary ? 'rgba(var(--content-action-on-primary))' : undefined}
                  />
                </>
              );

              // Site paths keep the shopper's country in the URL; anything else is an outside link.
              return path.startsWith('/') ? (
                <LocalizedClientLink
                  key={path}
                  href={path}
                  className={className}
                >
                  {content}
                </LocalizedClientLink>
              ) : (
                <a
                  key={path}
                  href={path}
                  className={className}
                >
                  {content}
                </a>
              );
            })}
          </div>
        )}
      </div>
      <div className="relative min-h-[280px] lg:min-h-[560px]">
        <Image
          src={decodeURIComponent(image)}
          alt=""
          fill
          priority
          fetchPriority="high"
          sizes="(min-width: 1024px) 50vw, 100vw"
          className="object-cover"
        />
      </div>
    </section>
  );
};

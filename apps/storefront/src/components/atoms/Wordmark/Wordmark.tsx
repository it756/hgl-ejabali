import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { cn } from '@/lib/utils';

export const BRAND_NAME = 'Ejabali';

export function Wordmark({
  className,
  'data-testid': dataTestId = 'header-logo-link'
}: {
  className?: string;
  'data-testid'?: string;
}) {
  return (
    <LocalizedClientLink
      href="/"
      aria-label={`${BRAND_NAME} home`}
      // The negative margin cancels the tracking after the last letter so the word stays optically centred.
      className={cn(
        'mr-[-0.28em] inline-flex items-center text-[18px] font-semibold uppercase leading-none tracking-[0.28em] text-primary md:text-[22px]',
        className
      )}
      data-testid={dataTestId}
    >
      {BRAND_NAME}
    </LocalizedClientLink>
  );
}

'use client';

import Link, { useLinkStatus } from 'next/link';

import { buttonClasses } from '@/components/atoms/Button/Button';
import Spinner from '@/icons/spinner';
import { cn } from '@/lib/utils';

const Label = () => {
  const { pending } = useLinkStatus();

  return (
    <>
      {/* Always rendered, so the button keeps its width while loading. */}
      <span className={cn('transition-opacity', pending && 'opacity-0')}>Load more</span>
      {pending && (
        <span className="absolute inset-0 flex items-center justify-center" role="status">
          <Spinner />
          <span className="sr-only">Loading more products</span>
        </span>
      )}
    </>
  );
};

/**
 * A real link to the next page of a listing. The page it leads to shows every
 * product up to that page, so the address can be shared and the back button
 * returns here. The products on screen stay put while the next ones load.
 */
export const LoadMoreLink = ({ href }: { href: string }) => (
  <Link
    href={href}
    scroll={false}
    prefetch={false}
    className={cn(
      buttonClasses('outlined', 'large'),
      'relative inline-flex min-h-12 min-w-40 items-center justify-center'
    )}
    data-testid="listing-load-more"
  >
    <Label />
  </Link>
);

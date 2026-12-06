'use client';

import { useEffect, useRef, useState } from 'react';

import { useRouter } from 'next/navigation';

import { Tooltip } from '@/components/atoms/Tooltip/Tooltip';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { useLocale } from '@/components/providers/Locale/LocaleProvider';
import { CloseIcon, HeartIcon, ProfileIcon, SearchIcon, TruckIcon } from '@/icons';
import { cn } from '@/lib/utils';

const actionClasses =
  'relative flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-action-secondary-hover';

export function HeaderActions({ wishlistIndicator }: { wishlistIndicator?: React.ReactNode }) {
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const searchButtonRef = useRef<HTMLButtonElement>(null);
  const router = useRouter();
  const locale = useLocale();

  useEffect(() => {
    if (isSearchOpen) inputRef.current?.focus();
  }, [isSearchOpen]);

  const closeSearch = () => {
    setIsSearchOpen(false);
    searchButtonRef.current?.focus();
  };

  const submitSearch = () => {
    const term = query.trim();
    if (!term) return closeSearch();

    router.push(`/${locale}/categories?query=${encodeURIComponent(term)}`);
    setIsSearchOpen(false);
  };

  return (
    <div
      className="flex items-center justify-end gap-1"
      data-testid="header-actions"
    >
      <form
        role="search"
        inert={!isSearchOpen}
        onSubmit={(event) => {
          event.preventDefault();
          submitSearch();
        }}
        className={cn(
          'flex items-center gap-2 overflow-hidden transition-[width,opacity] duration-300 ease-out motion-reduce:transition-none',
          // On phones the field covers the whole header row; from md up it opens beside the icons.
          'max-md:absolute max-md:inset-0 max-md:z-10 max-md:bg-primary max-md:px-4',
          isSearchOpen
            ? 'w-full opacity-100 md:w-[260px] lg:w-[340px]'
            : 'pointer-events-none w-0 opacity-0 max-md:hidden'
        )}
        data-testid="header-search-form"
      >
        <input
          ref={inputRef}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Escape') {
              // The sidebar also listens for Escape; this press belongs to the search field.
              event.stopPropagation();
              closeSearch();
            }
          }}
          onBlur={(event) => {
            const next = event.relatedTarget as Node | null;
            if (!query.trim() && !event.currentTarget.form?.contains(next) && next !== searchButtonRef.current) {
              setIsSearchOpen(false);
            }
          }}
          placeholder="Search products"
          aria-label="Search products"
          className="text-md h-10 w-full min-w-0 rounded-full border bg-component px-4 text-primary placeholder:text-secondary focus:border-action focus:outline-none"
          data-testid="header-search-input"
        />
        <button
          type="button"
          onClick={closeSearch}
          aria-label="Close search"
          className={cn(actionClasses, 'shrink-0 md:hidden')}
        >
          <CloseIcon size={20} />
        </button>
      </form>

      <Tooltip label="Search">
        <button
          ref={searchButtonRef}
          type="button"
          onClick={() => (isSearchOpen ? submitSearch() : setIsSearchOpen(true))}
          aria-label="Search"
          aria-expanded={isSearchOpen}
          className={actionClasses}
          data-testid="header-search-button"
        >
          <SearchIcon size={22} />
        </button>
      </Tooltip>

      <Tooltip
        label="Profile"
        className="max-sm:hidden"
      >
        <LocalizedClientLink
          href="/user"
          aria-label="Profile"
          className={actionClasses}
          data-testid="header-profile-link"
        >
          <ProfileIcon size={22} />
        </LocalizedClientLink>
      </Tooltip>

      <Tooltip label="Wishlist">
        <LocalizedClientLink
          href="/wishlist"
          aria-label="Wishlist"
          className={actionClasses}
          data-testid="header-wishlist-link"
        >
          <HeartIcon size={22} />
          {wishlistIndicator}
        </LocalizedClientLink>
      </Tooltip>

      <Tooltip
        label="Track order"
        align="end"
        className="max-sm:hidden"
      >
        <LocalizedClientLink
          href="/user/orders"
          aria-label="Track order"
          className={actionClasses}
          data-testid="header-track-order-link"
        >
          <TruckIcon size={22} />
        </LocalizedClientLink>
      </Tooltip>
    </div>
  );
}

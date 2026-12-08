'use client';

import { Dialog, DialogBackdrop, DialogPanel, DialogTitle } from '@headlessui/react';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useMemo, useOptimistic, useState, useTransition } from 'react';

import { buttonClasses } from '@/components/atoms/Button/Button';
import { CloseIcon, CollapseIcon, FilterIcon } from '@/icons';
import {
  LISTING_SORTS,
  RESERVED_LISTING_PARAMS,
  listingHref,
  splitValues,
  toggleValue
} from '@/lib/helpers/listing-params';
import { cn } from '@/lib/utils';

export type ListingFacet = {
  handle: string;
  name: string;
  /** `option` attributes are sizes and colours; `group` attributes describe the product. */
  kind: 'group' | 'option';
  /** Only values present in the listing. `count` is left out when it is not known. */
  values: { value: string; count?: number }[];
};

type ActiveChip = { key: string; label: string; changes: Record<string, string[] | null> };

const capitalise = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);

/**
 * The bar above a product grid: the Filters button, the filters in force as
 * removable chips, and the sort order. Everything is kept in the address, so a
 * filtered listing can be shared and the back button undoes one step.
 */
export function ListingToolbar({
  facets,
  collection
}: {
  facets: ListingFacet[];
  /** The collection the listing is narrowed to through the `collection` param. */
  collection?: { handle: string; title: string } | null;
}) {
  const pathname = usePathname();
  const currentParams = useSearchParams();
  const router = useRouter();
  const [isPanelOpen, setIsPanelOpen] = useState(false);
  const [isPending, startTransition] = useTransition();
  // A tick shows at once; the address catches up when the new results arrive.
  const [search, setSearch] = useOptimistic(currentParams.toString());
  const searchParams = useMemo(() => new URLSearchParams(search), [search]);

  const go = (changes: Record<string, string | string[] | null>) => {
    const href = listingHref(pathname, searchParams, changes);
    startTransition(() => {
      setSearch(href.split('?')[1] ?? '');
      router.push(href, { scroll: false });
    });
  };

  const selected = (handle: string) => splitValues(searchParams.get(handle) ?? undefined);
  const names = new Map(facets.map((facet) => [facet.handle, facet.name]));

  const filterChips: ActiveChip[] = [];
  const filterHandles: string[] = [];
  for (const handle of new Set(searchParams.keys())) {
    if (RESERVED_LISTING_PARAMS.has(handle)) continue;
    const values = selected(handle);
    filterHandles.push(handle);
    for (const value of values) {
      filterChips.push({
        key: `${handle}:${value}`,
        label: `${names.get(handle) ?? capitalise(handle)}: ${value}`,
        changes: { [handle]: toggleValue(values, value) }
      });
    }
  }

  const chips: ActiveChip[] = [...filterChips];
  const query = searchParams.get('query');
  if (query) {
    chips.unshift({ key: 'query', label: `Search: “${query}”`, changes: { query: null } });
  }
  if (searchParams.get('collection')) {
    chips.push({
      key: 'collection',
      label: `Collection: ${collection?.title ?? searchParams.get('collection')}`,
      changes: { collection: null }
    });
  }

  const hasFilters = filterChips.length > 0 || Boolean(searchParams.get('collection'));

  // Search words stay: they are what the shopper came for.
  const clearFilters = () =>
    go({ collection: null, ...Object.fromEntries(filterHandles.map((handle) => [handle, null])) });

  const sortBy = LISTING_SORTS.some(({ value }) => value === searchParams.get('sortBy'))
    ? searchParams.get('sortBy')!
    : LISTING_SORTS[0].value;

  return (
    <div className="mt-6 border-y py-3" aria-busy={isPending || undefined} data-testid="listing-toolbar">
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => setIsPanelOpen(true)}
          aria-haspopup="dialog"
          aria-expanded={isPanelOpen}
          disabled={!facets.length}
          className={cn(buttonClasses('outlined'), 'inline-flex min-h-10 items-center gap-2 rounded-full')}
          data-testid="listing-filters-button"
        >
          <FilterIcon size={20} />
          Filters
          {filterChips.length > 0 && (
            <span
              className="flex h-5 min-w-5 items-center justify-center rounded-full bg-action px-1 text-[11px] text-action-on-primary"
              data-testid="listing-filters-count"
            >
              <span className="sr-only">active: </span>
              {filterChips.length}
            </span>
          )}
        </button>

        <label className="label-md relative flex items-center gap-2 text-secondary">
          Sort
          <select
            value={sortBy}
            onChange={(event) =>
              go({ sortBy: event.target.value === LISTING_SORTS[0].value ? null : event.target.value })
            }
            className="label-md min-h-10 cursor-pointer appearance-none rounded-full border bg-primary py-2 pl-4 pr-10 text-primary hover:bg-component-hover"
            data-testid="listing-sort"
          >
            {LISTING_SORTS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <CollapseIcon size={20} className="pointer-events-none absolute right-3" />
        </label>
      </div>

      {chips.length > 0 && (
        <div className="mt-3 flex items-center gap-2" data-testid="listing-active-filters">
          <ul className="no-scrollbar flex min-w-0 gap-2 overflow-x-auto md:flex-wrap md:overflow-visible">
            {chips.map((chip) => (
              <li key={chip.key} className="shrink-0">
                <button
                  type="button"
                  onClick={() => go(chip.changes)}
                  aria-label={`Remove ${chip.label}`}
                  className="label-md inline-flex min-h-10 items-center gap-2 whitespace-nowrap rounded-full border bg-component pl-4 pr-3 text-primary transition-colors hover:bg-component-hover"
                >
                  {chip.label}
                  <CloseIcon size={16} />
                </button>
              </li>
            ))}
          </ul>
          {hasFilters && (
            <button
              type="button"
              onClick={clearFilters}
              className="label-md min-h-10 shrink-0 px-2 text-primary underline underline-offset-4"
              data-testid="listing-clear-filters"
            >
              Clear all
            </button>
          )}
        </div>
      )}

      <Dialog open={isPanelOpen} onClose={() => setIsPanelOpen(false)} className="relative z-50">
        <DialogBackdrop
          transition
          className="fixed inset-0 bg-overlay transition-opacity duration-200 ease-out data-[closed]:opacity-0 motion-reduce:transition-none"
        />
        <div className="fixed inset-y-0 right-0 flex w-full max-w-md">
          <DialogPanel
            transition
            className="flex h-full w-full flex-col bg-primary shadow-lg transition-transform duration-300 ease-out data-[closed]:translate-x-full motion-reduce:transition-none"
            data-testid="listing-filter-panel"
          >
            <div className="flex items-center justify-between border-b px-4 py-4">
              <DialogTitle className="heading-md">Filters</DialogTitle>
              <button
                type="button"
                onClick={() => setIsPanelOpen(false)}
                aria-label="Close filters"
                className="flex h-10 w-10 cursor-pointer items-center justify-center"
                data-testid="listing-filter-panel-close"
              >
                <CloseIcon size={20} />
              </button>
            </div>

            <div
              className={cn(
                'flex-1 overflow-y-auto px-4 transition-opacity motion-reduce:transition-none',
                isPending && 'opacity-60'
              )}
            >
              {facets.map((facet) => {
                const values = selected(facet.handle);
                const toggle = (value: string) => go({ [facet.handle]: toggleValue(values, value) });
                const headingId = `listing-filter-${facet.handle}-heading`;

                return (
                  <div
                    key={facet.handle}
                    role="group"
                    aria-labelledby={headingId}
                    className="border-b py-5 last:border-b-0"
                    data-testid={`listing-filter-${facet.handle}`}
                  >
                    <h3 id={headingId} className="label-lg mb-3 text-primary">
                      {facet.name}
                    </h3>
                    {facet.kind === 'option' ? (
                      <ul className="flex flex-wrap gap-2">
                        {facet.values.map(({ value, count }) => (
                          <li key={value}>
                            <button
                              type="button"
                              aria-pressed={values.includes(value)}
                              onClick={() => toggle(value)}
                              className={cn(
                                'label-md inline-flex min-h-10 min-w-12 items-center justify-center gap-2 rounded-full border px-4 text-primary transition-colors hover:bg-component-hover',
                                values.includes(value) ? 'border-action bg-component' : 'bg-primary'
                              )}
                            >
                              {value}
                              {count !== undefined && (
                                <span className="text-sm font-normal text-secondary">{count}</span>
                              )}
                            </button>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <ul className="flex flex-col">
                        {facet.values.map(({ value, count }) => (
                          <li key={value}>
                            <label className="label-md flex min-h-10 cursor-pointer items-center gap-3 text-primary">
                              <input
                                type="checkbox"
                                checked={values.includes(value)}
                                onChange={() => toggle(value)}
                                className="h-5 w-5 shrink-0 cursor-pointer accent-[rgba(var(--bg-action-primary))]"
                              />
                              <span className="flex-1">{value}</span>
                              {count !== undefined && (
                                <span className="text-sm font-normal text-secondary">{count}</span>
                              )}
                            </label>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="flex gap-3 border-t px-4 py-4">
              <button
                type="button"
                onClick={clearFilters}
                disabled={!hasFilters}
                className={cn(buttonClasses('outlined', 'large'), 'min-h-12 flex-1')}
                data-testid="listing-filter-panel-clear"
              >
                Clear all
              </button>
              <button
                type="button"
                onClick={() => setIsPanelOpen(false)}
                className={cn(buttonClasses('filled', 'large'), 'min-h-12 flex-1')}
                data-testid="listing-filter-panel-done"
              >
                Show results
              </button>
            </div>
          </DialogPanel>
        </div>
      </Dialog>
    </div>
  );
}

/** Holds the toolbar's place while its facets load. */
export const ListingToolbarSkeleton = () => (
  <div className="mt-6 flex items-center justify-between border-y py-3" aria-hidden="true">
    <div className="h-10 w-28 animate-pulse rounded-full bg-secondary" />
    <div className="h-10 w-40 animate-pulse rounded-full bg-secondary" />
  </div>
);

import Image from 'next/image';

import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { cn } from '@/lib/utils';

export type NarrowingTile = {
  key: string;
  href: string;
  name: string;
  imageUrl: string | null;
  /** Left out when the number is unknown. */
  count?: number;
  selected?: boolean;
};

export type NarrowingChipRow = {
  key: string;
  label: string;
  chips: {
    key: string;
    href: string;
    label: string;
    /** Left out when the number is unknown. */
    count?: number;
    selected?: boolean;
  }[];
};

// More tiles than this fold behind "Show all".
const VISIBLE_TILES = 12;

const Tile = ({ tile }: { tile: NarrowingTile }) => (
  <LocalizedClientLink
    href={tile.href}
    aria-current={tile.selected ? 'true' : undefined}
    className="group flex w-[38vw] shrink-0 snap-start flex-col gap-2 sm:w-auto"
    data-testid={`narrowing-tile-${tile.key}`}
  >
    <span
      className={cn(
        'relative flex aspect-square w-full items-center justify-center overflow-hidden rounded-lg bg-secondary',
        tile.selected && 'outline outline-2 outline-offset-2 outline-[rgba(var(--accent))]'
      )}
    >
      {tile.imageUrl ? (
        <Image
          src={tile.imageUrl}
          alt=""
          fill
          loading="lazy"
          sizes="(min-width: 1024px) 16vw, (min-width: 640px) 25vw, 38vw"
          className="object-cover transition-transform duration-200 group-hover:scale-[1.04] motion-reduce:transition-none"
        />
      ) : (
        // No picture: the name carries the tile.
        <span aria-hidden="true" className="heading-md px-3 text-center text-secondary">
          {tile.name.charAt(0)}
        </span>
      )}
    </span>
    <span className="flex flex-col">
      <span className="label-md text-primary">{tile.name}</span>
      {tile.count !== undefined && (
        <span className="text-sm text-secondary">
          {tile.count} {tile.count === 1 ? 'product' : 'products'}
        </span>
      )}
    </span>
  </LocalizedClientLink>
);

const tileGridClasses =
  'flex snap-x gap-4 overflow-x-auto pb-2 sm:grid sm:grid-cols-4 sm:overflow-visible sm:pb-0 lg:grid-cols-6';

/**
 * The "next, narrower step" rows above a product grid: picture tiles for
 * subcategories or a category's main group, then rows of one-tap chips.
 */
export function ListingNarrowing({
  tilesLabel,
  tiles,
  chipRows
}: {
  tilesLabel?: string;
  tiles: NarrowingTile[];
  chipRows: NarrowingChipRow[];
}) {
  const rows = chipRows.filter((row) => row.chips.length > 0);

  if (!tiles.length && !rows.length) {
    return null;
  }

  const visible = tiles.slice(0, VISIBLE_TILES);
  const folded = tiles.slice(VISIBLE_TILES);

  return (
    <div className="my-6 flex flex-col gap-6" data-testid="listing-narrowing">
      {tiles.length > 0 && (
        <section aria-label={tilesLabel ?? 'Narrow your search'}>
          {tilesLabel && <h2 className="label-md mb-3 text-secondary">{tilesLabel}</h2>}
          <div className={tileGridClasses}>
            {visible.map((tile) => (
              <Tile key={tile.key} tile={tile} />
            ))}
          </div>
          {folded.length > 0 && (
            <details className="mt-4">
              <summary className="label-md inline-flex min-h-10 cursor-pointer items-center text-primary underline underline-offset-4">
                Show all {tiles.length}
              </summary>
              <div className={cn(tileGridClasses, 'mt-4')}>
                {folded.map((tile) => (
                  <Tile key={tile.key} tile={tile} />
                ))}
              </div>
            </details>
          )}
        </section>
      )}

      {rows.map((row) => (
        <section
          key={row.key}
          aria-label={row.label}
          className="flex flex-col gap-2 sm:flex-row sm:items-center sm:gap-4"
          data-testid={`narrowing-chips-${row.key}`}
        >
          <h2 className="label-md shrink-0 text-secondary">{row.label}</h2>
          <ul className="flex gap-2 overflow-x-auto pb-1 sm:flex-wrap sm:overflow-visible sm:pb-0">
            {row.chips.map((chip) => (
              <li key={chip.key} className="shrink-0">
                <LocalizedClientLink
                  href={chip.href}
                  aria-current={chip.selected ? 'true' : undefined}
                  className={cn(
                    'label-md inline-flex min-h-10 items-center gap-2 rounded-full border px-4 text-primary transition-colors hover:bg-component-hover',
                    chip.selected ? 'border-action bg-component' : 'bg-primary'
                  )}
                >
                  {chip.label}
                  {chip.count !== undefined && (
                    <span className="text-sm font-normal text-secondary">{chip.count}</span>
                  )}
                </LocalizedClientLink>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

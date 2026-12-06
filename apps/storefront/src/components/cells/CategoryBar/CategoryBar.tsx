'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

import { ActiveCategory } from '@/components/molecules/ActiveCategory/ActiveCategory';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { CloseIcon } from '@/icons';
import { cn } from '@/lib/utils';

const PANEL_ID = 'mega-menu';
const OPEN_DELAY_MS = 90;
const CLOSE_DELAY_MS = 140;

export type CategoryBarItem = { id: string; handle: string; name: string };

type CategoryBarProps = {
  items: CategoryBarItem[];
  /** Server-rendered mega menu content, keyed by category id. */
  panels: Record<string, React.ReactNode>;
  /** Maps every category handle to the handle of its top-level category. */
  rootByHandle: Record<string, string>;
};

const linkClasses =
  'label-md relative flex h-12 shrink-0 items-center whitespace-nowrap px-3 text-secondary transition-colors hover:text-primary';

const activeClasses =
  'text-primary after:absolute after:inset-x-3 after:bottom-0 after:h-0.5 after:bg-accent';

const CategoryBarView = ({
  activeHandle,
  items,
  panels
}: Pick<CategoryBarProps, 'items' | 'panels'> & { activeHandle?: string }) => {
  const [openId, setOpenId] = useState<string | null>(null);
  // Keeps the last panel mounted while the menu fades out.
  const [shownId, setShownId] = useState<string | null>(null);

  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  const openTimer = useRef<number | undefined>(undefined);
  const closeTimer = useRef<number | undefined>(undefined);
  const lastPointerType = useRef<string>('mouse');

  const clearTimers = () => {
    window.clearTimeout(openTimer.current);
    window.clearTimeout(closeTimer.current);
  };

  const open = useCallback((id: string) => {
    setOpenId(id);
    setShownId(id);
  }, []);

  const close = useCallback(() => setOpenId(null), []);

  const scheduleOpen = (id: string) => {
    clearTimers();
    // Moving between categories with the menu already open should feel instant.
    openTimer.current = window.setTimeout(() => open(id), openId ? 0 : OPEN_DELAY_MS);
  };

  const scheduleClose = () => {
    clearTimers();
    closeTimer.current = window.setTimeout(close, CLOSE_DELAY_MS);
  };

  useEffect(() => clearTimers, []);

  // Touch has no "mouse leave", so a tap anywhere else closes the menu.
  useEffect(() => {
    if (!openId) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) close();
    };

    document.addEventListener('pointerdown', onPointerDown);
    return () => document.removeEventListener('pointerdown', onPointerDown);
  }, [openId, close]);

  const focusTrigger = (id: string) => {
    rootRef.current?.querySelector<HTMLElement>(`[data-category-id="${id}"]`)?.focus();
  };

  const handleKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && openId) {
      event.stopPropagation();
      const id = openId;
      close();
      focusTrigger(id);
    }
  };

  const handleTriggerKeyDown = (event: React.KeyboardEvent<HTMLAnchorElement>, id: string) => {
    if (event.key !== 'ArrowDown') return;
    event.preventDefault();
    open(id);
    // The panel becomes focusable on the next frame, once it is no longer `invisible`.
    window.requestAnimationFrame(() => {
      panelRef.current
        ?.querySelector<HTMLElement>(`[data-panel-id="${id}"] a, [data-panel-id="${id}"] button`)
        ?.focus();
    });
  };

  const isOpen = openId !== null;

  return (
    <div
      ref={rootRef}
      className="relative"
      onKeyDown={handleKeyDown}
      onMouseLeave={scheduleClose}
      onBlur={(event) => {
        // Keyboard focus moving elsewhere closes the menu. A null target is a tap or click, which
        // the pointer handlers deal with.
        const next = event.relatedTarget as Node | null;
        if (next && !event.currentTarget.contains(next)) close();
      }}
      data-testid="category-bar"
    >
      <nav
        aria-label="Categories"
        className="no-scrollbar relative z-30 flex overflow-x-auto border-b bg-primary px-1 md:px-3 lg:justify-center lg:px-5"
        onMouseEnter={() => window.clearTimeout(closeTimer.current)}
      >
        <LocalizedClientLink
          href="/categories"
          className={linkClasses}
          onMouseEnter={scheduleClose}
          data-testid="category-bar-all-products"
        >
          All products
        </LocalizedClientLink>

        {items.map(({ id, handle, name }) => {
          const hasPanel = Boolean(panels[id]);
          const isItemOpen = openId === id;

          return (
            <LocalizedClientLink
              key={id}
              href={`/categories/${handle}`}
              data-category-id={id}
              aria-current={handle === activeHandle ? 'page' : undefined}
              aria-expanded={hasPanel ? isItemOpen : undefined}
              aria-controls={hasPanel ? PANEL_ID : undefined}
              className={cn(
                linkClasses,
                (handle === activeHandle || isItemOpen) && 'text-primary',
                handle === activeHandle && activeClasses
              )}
              onPointerDown={(event: React.PointerEvent) => {
                lastPointerType.current = event.pointerType;
              }}
              onMouseEnter={() => (hasPanel ? scheduleOpen(id) : scheduleClose())}
              onFocus={(event: React.FocusEvent<HTMLAnchorElement>) => {
                // Only keyboard focus opens the menu; a tap or click is handled below.
                if (hasPanel && event.currentTarget.matches(':focus-visible')) open(id);
              }}
              onKeyDown={(event: React.KeyboardEvent<HTMLAnchorElement>) =>
                hasPanel && handleTriggerKeyDown(event, id)
              }
              onClick={(event: React.MouseEvent) => {
                // On touch the first tap opens the menu and the second follows the link.
                if (hasPanel && lastPointerType.current === 'touch' && !isItemOpen) {
                  event.preventDefault();
                  open(id);
                  return;
                }
                close();
              }}
              data-testid={`category-bar-link-${handle}`}
            >
              {name}
            </LocalizedClientLink>
          );
        })}
      </nav>

      <div
        ref={panelRef}
        id={PANEL_ID}
        onMouseEnter={() => window.clearTimeout(closeTimer.current)}
        onClick={(event) => {
          if ((event.target as HTMLElement).closest('a')) close();
        }}
        className={cn(
          'absolute inset-x-0 top-full z-20 max-h-[calc(100vh-var(--chrome-height))] overflow-y-auto border-b bg-primary shadow-[0_32px_48px_-32px_rgba(0,0,0,0.35)] motion-reduce:!transition-none',
          // Visibility flips at once on open (so the panel can take focus) and only after the fade on close.
          isOpen
            ? 'visible translate-y-0 opacity-100 [transition:opacity_200ms_ease-out,transform_200ms_ease-out]'
            : 'invisible -translate-y-2 opacity-0 [transition:opacity_200ms_ease-out,transform_200ms_ease-out,visibility_0s_linear_200ms]'
        )}
        data-testid="mega-menu"
        data-state={isOpen ? 'open' : 'closed'}
      >
        {/* On a phone the panel can fill the screen, leaving nothing outside it to tap. */}
        <button
          type="button"
          onClick={close}
          aria-label="Close menu"
          className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-action-secondary-hover md:hidden"
          data-testid="mega-menu-close"
        >
          <CloseIcon size={20} />
        </button>
        {items.map(({ id, name }) =>
          panels[id] ? (
            <section
              key={id}
              aria-label={`${name} menu`}
              hidden={shownId !== id}
              data-panel-id={id}
            >
              {panels[id]}
            </section>
          ) : null
        )}
      </div>

      {/* Dims the page under the open menu; moving onto it counts as leaving the menu. */}
      <div
        aria-hidden="true"
        onMouseEnter={scheduleClose}
        onClick={close}
        className={cn(
          'absolute inset-x-0 top-full z-10 h-screen bg-overlay transition-opacity duration-200 motion-reduce:transition-none',
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
      />
    </div>
  );
};

export function CategoryBar({ items, panels, rootByHandle }: CategoryBarProps) {
  return (
    <ActiveCategory
      fallback={
        <CategoryBarView
          items={items}
          panels={panels}
        />
      }
    >
      {(category) => (
        <CategoryBarView
          items={items}
          panels={panels}
          activeHandle={category ? rootByHandle[category] : undefined}
        />
      )}
    </ActiveCategory>
  );
}

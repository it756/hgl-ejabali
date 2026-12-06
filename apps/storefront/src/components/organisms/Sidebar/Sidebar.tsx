'use client';

import { useEffect, useRef, useState } from 'react';

import { HttpTypes } from '@medusajs/types';

import { SIDEBAR_ID } from '@/components/cells/SidebarTrigger/SidebarTrigger';
import { ThemeToggle } from '@/components/cells/ThemeToggle/ThemeToggle';
import CountrySelector from '@/components/molecules/CountrySelector/CountrySelector';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { useSidebar } from '@/components/providers/Sidebar/SidebarProvider';
import {
  CloseIcon,
  CollapseIcon,
  HeartIcon,
  MessageIcon,
  ProfileIcon,
  TruckIcon
} from '@/icons';
import { cn } from '@/lib/utils';
import type { NavCategory } from '@/types/navigation';

const linkClasses =
  'label-md flex min-h-10 items-center gap-3 rounded-sm px-3 text-primary transition-colors hover:bg-action-secondary-hover';

const accountLinks = [
  { href: '/user', label: 'Profile', Icon: ProfileIcon },
  { href: '/wishlist', label: 'Wishlist', Icon: HeartIcon },
  { href: '/user/orders', label: 'Track order', Icon: TruckIcon },
  { href: '/user/messages', label: 'Messages', Icon: MessageIcon }
];

const SectionLabel = ({ children }: { children: React.ReactNode }) => (
  <h2 className="label-caps mb-2 px-3 text-secondary">{children}</h2>
);

const CategoryBranch = ({ category }: { category: NavCategory }) => {
  const [expanded, setExpanded] = useState(false);
  const { children } = category;
  const listId = `sidebar-category-${category.id}`;

  return (
    <li>
      <div className="flex items-center">
        <LocalizedClientLink
          href={`/categories/${category.handle}`}
          className={cn(linkClasses, 'flex-1')}
          data-testid={`sidebar-category-${category.handle}`}
        >
          {category.name}
        </LocalizedClientLink>
        {children.length > 0 && (
          <button
            type="button"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
            aria-controls={listId}
            aria-label={`${expanded ? 'Hide' : 'Show'} ${category.name} subcategories`}
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-sm transition-colors hover:bg-action-secondary-hover"
          >
            <CollapseIcon
              size={18}
              className={cn(
                'transition-transform duration-200 motion-reduce:transition-none',
                expanded && 'rotate-180'
              )}
            />
          </button>
        )}
      </div>
      {children.length > 0 && (
        <ul
          id={listId}
          hidden={!expanded}
          className="mb-1 ml-3 border-l pl-2"
        >
          {children.map((child) => (
            <li key={child.id}>
              <LocalizedClientLink
                href={`/categories/${child.handle}`}
                className={cn(linkClasses, 'text-md min-h-9 font-normal text-secondary hover:text-primary')}
              >
                {child.name}
              </LocalizedClientLink>
            </li>
          ))}
        </ul>
      )}
    </li>
  );
};

export function Sidebar({
  categories,
  regions,
  vendorUrl
}: {
  categories: NavCategory[];
  regions: HttpTypes.StoreRegion[];
  vendorUrl?: string;
}) {
  const { close, isDesktop, isOpen } = useSidebar();
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const isDrawer = !isDesktop;

  // The drawer is modal, so focus moves into it; the desktop panel is a disclosure and leaves focus on the trigger.
  useEffect(() => {
    if (isOpen && isDrawer) closeButtonRef.current?.focus();
  }, [isOpen, isDrawer]);

  // Following a link dismisses the drawer; the desktop panel stays open while browsing.
  const handleNavigation = (event: React.MouseEvent<HTMLElement>) => {
    if (isDrawer && (event.target as HTMLElement).closest('a')) close();
  };

  return (
    <>
      <div
        aria-hidden="true"
        onClick={close}
        className={cn(
          'fixed inset-0 z-40 bg-overlay transition-opacity duration-300 motion-reduce:transition-none lg:hidden',
          isOpen ? 'opacity-100' : 'pointer-events-none opacity-0'
        )}
        data-testid="sidebar-backdrop"
      />
      <aside
        id={SIDEBAR_ID}
        aria-label="Marketplace menu"
        role={isDrawer && isOpen ? 'dialog' : undefined}
        aria-modal={isDrawer && isOpen ? true : undefined}
        inert={!isOpen}
        onClick={handleNavigation}
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-[86vw] max-w-[320px] bg-primary transition-transform duration-300 ease-out motion-reduce:transition-none',
          'lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:max-w-none lg:shrink-0 lg:translate-x-0 lg:overflow-hidden lg:transition-[width]',
          isOpen ? 'translate-x-0 lg:w-[300px]' : '-translate-x-full lg:w-0'
        )}
        data-testid="sidebar"
        data-state={isOpen ? 'open' : 'closed'}
      >
        {/* Fixed inner width keeps the content from reflowing while the panel animates. */}
        <div className="flex h-full w-[86vw] max-w-[320px] flex-col overflow-y-auto border-r lg:w-[300px] lg:max-w-none">
          <div className="flex h-16 shrink-0 items-center justify-between border-b px-5">
            <span className="label-caps text-secondary">Menu</span>
            <button
              ref={closeButtonRef}
              type="button"
              onClick={close}
              aria-label="Close menu"
              className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-action-secondary-hover"
              data-testid="sidebar-close"
            >
              <CloseIcon size={20} />
            </button>
          </div>

          <div className="flex flex-1 flex-col gap-8 px-2 py-6">
            <nav aria-label="Shop">
              <SectionLabel>Shop</SectionLabel>
              <ul>
                <li>
                  <LocalizedClientLink
                    href="/categories"
                    className={linkClasses}
                    data-testid="sidebar-all-products"
                  >
                    All products
                  </LocalizedClientLink>
                </li>
                {categories.map((category) => (
                  <CategoryBranch
                    key={category.id}
                    category={category}
                  />
                ))}
              </ul>
            </nav>

            <nav aria-label="Account">
              <SectionLabel>Account</SectionLabel>
              <ul>
                {accountLinks.map(({ href, label, Icon }) => (
                  <li key={href}>
                    <LocalizedClientLink
                      href={href}
                      className={linkClasses}
                    >
                      <Icon size={18} />
                      {label}
                    </LocalizedClientLink>
                  </li>
                ))}
              </ul>
            </nav>

            {vendorUrl && (
              <div>
                <SectionLabel>Sell</SectionLabel>
                <a
                  href={vendorUrl}
                  className={linkClasses}
                  data-testid="sidebar-sell-link"
                >
                  Sell on Ejabali
                </a>
              </div>
            )}
          </div>

          <div className="flex shrink-0 flex-col gap-3 border-t px-5 py-5">
            <CountrySelector regions={regions} />
            <ThemeToggle />
          </div>
        </div>
      </aside>
    </>
  );
}

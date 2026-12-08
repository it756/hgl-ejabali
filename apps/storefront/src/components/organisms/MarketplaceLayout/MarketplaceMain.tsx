'use client';

import { useSidebar } from '@/components/providers/Sidebar/SidebarProvider';

/** Everything beside the sidebar. It is inert while the sidebar is open as a modal drawer. */
export function MarketplaceMain({ children }: { children: React.ReactNode }) {
  const { isDesktop, isOpen } = useSidebar();

  return (
    <div
      inert={isOpen && !isDesktop}
      className="flex min-w-0 flex-1 flex-col"
      data-testid="marketplace-main"
    >
      {children}
    </div>
  );
}

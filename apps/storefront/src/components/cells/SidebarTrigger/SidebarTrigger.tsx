'use client';

import { Tooltip } from '@/components/atoms/Tooltip/Tooltip';
import { useSidebar } from '@/components/providers/Sidebar/SidebarProvider';
import { HamburgerMenuIcon } from '@/icons';

export const SIDEBAR_ID = 'marketplace-sidebar';

export function SidebarTrigger() {
  const { isOpen, toggle, triggerRef } = useSidebar();

  return (
    <Tooltip
      label={isOpen ? 'Close menu' : 'Menu'}
      side="right"
    >
      <button
        ref={triggerRef}
        type="button"
        onClick={toggle}
        aria-label="Menu"
        aria-expanded={isOpen}
        aria-controls={SIDEBAR_ID}
        className="flex h-10 w-10 items-center justify-center rounded-full transition-colors hover:bg-action-secondary-hover"
        data-testid="sidebar-trigger"
      >
        <HamburgerMenuIcon size={22} />
      </button>
    </Tooltip>
  );
}

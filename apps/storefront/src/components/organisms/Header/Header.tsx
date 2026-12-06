import { Wordmark } from '@/components/atoms/Wordmark/Wordmark';
import { HeaderActions } from '@/components/cells/HeaderActions/HeaderActions';
import { SidebarTrigger } from '@/components/cells/SidebarTrigger/SidebarTrigger';
import { WishlistIndicator } from '@/components/cells/WishlistButton/WishlistButton';

export const Header = () => (
  <header
    className="border-b"
    data-testid="header"
  >
    <div className="relative grid h-16 grid-cols-[1fr_auto_1fr] items-center gap-3 px-4 md:px-6 lg:px-8">
      <div className="flex items-center">
        <SidebarTrigger />
      </div>
      <Wordmark />
      <HeaderActions wishlistIndicator={<WishlistIndicator />} />
    </div>
  </header>
);

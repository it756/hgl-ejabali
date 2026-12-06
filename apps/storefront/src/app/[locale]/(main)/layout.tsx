import { MarketplaceLayout } from '@/components/organisms/MarketplaceLayout/MarketplaceLayout';

export default function MainLayout({ children, params }: LayoutProps<'/[locale]'>) {
  return <MarketplaceLayout params={params}>{children}</MarketplaceLayout>;
}

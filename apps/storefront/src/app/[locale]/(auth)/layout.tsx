import { MarketplaceLayout } from '@/components/organisms/MarketplaceLayout/MarketplaceLayout';

export default function AuthLayout({ children, params }: LayoutProps<'/[locale]'>) {
  return <MarketplaceLayout params={params}>{children}</MarketplaceLayout>;
}

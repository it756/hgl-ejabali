import { MarketplaceLayout } from '@/components/organisms/MarketplaceLayout/MarketplaceLayout';

export default function ResetPasswordLayout({ children, params }: LayoutProps<'/[locale]'>) {
  return <MarketplaceLayout params={params}>{children}</MarketplaceLayout>;
}

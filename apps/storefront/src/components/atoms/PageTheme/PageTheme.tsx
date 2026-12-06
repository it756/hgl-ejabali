import type { PageThemeName } from '@/lib/theme/category-themes';

// Marker read by `:root:has([data-page-theme=...])` in app/colors.css.
export function PageTheme({ theme }: { theme: PageThemeName }) {
  if (theme === 'home') return null;

  return (
    <div
      hidden
      data-page-theme={theme}
    />
  );
}

/**
 * Central theme configuration. A theme only changes the accent colour (see
 * `app/colors.css`); layout, sizes and positions are shared by every page.
 *
 * To theme a new department, add its category handle to `handles`, or a word
 * its handle contains to `keywords`.
 */
export type PageThemeName =
  | 'home'
  | 'clothing'
  | 'groceries'
  | 'footwear'
  | 'home-living'
  | 'beauty';

type CategoryTheme = {
  theme: Exclude<PageThemeName, 'home'>;
  handles: string[];
  keywords: string[];
};

export const CATEGORY_THEMES: CategoryTheme[] = [
  {
    theme: 'footwear',
    handles: ['footwear', 'shoes'],
    keywords: ['footwear', 'shoe', 'sneaker', 'boot', 'sandal']
  },
  {
    theme: 'clothing',
    handles: ['clothing', 'fashion', 'apparel'],
    keywords: ['cloth', 'fashion', 'apparel']
  },
  {
    theme: 'groceries',
    handles: ['groceries', 'grocery', 'food'],
    keywords: ['grocer', 'food', 'beverage', 'drink', 'pantry']
  },
  {
    theme: 'home-living',
    handles: ['home-living', 'home-and-living', 'household', 'home'],
    keywords: ['home', 'living', 'household', 'furniture', 'kitchen']
  },
  {
    theme: 'beauty',
    handles: ['beauty', 'health-beauty', 'cosmetics'],
    keywords: ['beauty', 'cosmetic', 'skincare', 'makeup', 'fragrance']
  }
];

export const DEFAULT_PAGE_THEME: PageThemeName = 'home';

const normalise = (handle: string) => handle.trim().toLowerCase();

/** Theme for one category handle; `home` when nothing matches. */
export function getThemeForCategoryHandle(handle?: string | null): PageThemeName {
  if (!handle) return DEFAULT_PAGE_THEME;
  const value = normalise(handle);

  const exact = CATEGORY_THEMES.find(({ handles }) => handles.includes(value));
  if (exact) return exact.theme;

  const partial = CATEGORY_THEMES.find(({ keywords }) =>
    keywords.some((keyword) => value.includes(keyword))
  );
  return partial?.theme ?? DEFAULT_PAGE_THEME;
}

/** First themed handle wins, so pass the top-level category first. */
export function getThemeForCategoryHandles(
  handles: (string | null | undefined)[]
): PageThemeName {
  for (const handle of handles) {
    const theme = getThemeForCategoryHandle(handle);
    if (theme !== DEFAULT_PAGE_THEME) return theme;
  }
  return DEFAULT_PAGE_THEME;
}

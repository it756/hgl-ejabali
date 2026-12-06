/**
 * Resolves a colour token to a plain CSS colour. Needed for embeds such as the
 * Stripe card field, which render in their own frame and cannot read our CSS
 * variables.
 */
export const resolveTokenColor = (token: string, fallback: string): string => {
  if (typeof window === 'undefined') return fallback;

  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();

  return value ? `rgb(${value})` : fallback;
};

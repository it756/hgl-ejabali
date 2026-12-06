'use client';

import { useColorMode } from '@/lib/theme/use-color-mode';
import { MoonIcon, SunIcon } from '@/icons';
import { cn } from '@/lib/utils';

export function ThemeToggle() {
  const { mode, toggle } = useColorMode();
  const isDark = mode === 'dark';

  return (
    <button
      type="button"
      role="switch"
      aria-checked={isDark}
      onClick={toggle}
      className="flex w-full items-center justify-between gap-4 rounded-sm py-2 text-primary"
      data-testid="theme-toggle"
    >
      <span className="label-md">Dark mode</span>
      <span
        aria-hidden="true"
        className="relative h-8 w-[60px] shrink-0 rounded-full border bg-component-secondary"
      >
        <span
          className={cn(
            'absolute left-[3px] top-[3px] flex h-6 w-6 items-center justify-center rounded-full bg-action transition-transform duration-200 motion-reduce:transition-none',
            isDark && 'translate-x-[28px]'
          )}
        >
          {isDark ? (
            <MoonIcon
              size={14}
              color="rgba(var(--content-action-on-primary))"
            />
          ) : (
            <SunIcon
              size={14}
              color="rgba(var(--content-action-on-primary))"
            />
          )}
        </span>
      </span>
    </button>
  );
}

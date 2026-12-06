import { cn } from '@/lib/utils';

type TooltipSide = 'top' | 'bottom' | 'left' | 'right';
type TooltipAlign = 'center' | 'end';

const sideClasses: Record<TooltipSide, string> = {
  bottom: 'top-full mt-2',
  top: 'bottom-full mb-2',
  left: 'right-full top-1/2 mr-2 -translate-y-1/2',
  right: 'left-full top-1/2 ml-2 -translate-y-1/2'
};

// `end` keeps a bubble inside the viewport when its control sits at the right edge.
const alignClasses: Record<TooltipAlign, string> = {
  center: 'left-1/2 -translate-x-1/2',
  end: 'right-0'
};

/**
 * Visual hint for icon-only controls. The control itself must carry the
 * accessible name (`aria-label`); the bubble is hidden from assistive tech so
 * the name is not announced twice. It shows on pointer hover and keyboard
 * focus, never on touch.
 */
export function Tooltip({
  label,
  side = 'bottom',
  align = 'center',
  className,
  children
}: {
  label: string;
  side?: TooltipSide;
  align?: TooltipAlign;
  className?: string;
  children: React.ReactNode;
}) {
  const isVertical = side === 'top' || side === 'bottom';

  return (
    <span className={cn('group/tooltip relative inline-flex', className)}>
      {children}
      <span
        aria-hidden="true"
        className={cn(
          'label-sm pointer-events-none absolute z-50 whitespace-nowrap rounded-xs bg-tertiary px-2 py-1 text-tertiary opacity-0 transition-opacity duration-150',
          'group-has-[:focus-visible]/tooltip:opacity-100 [@media(hover:hover)]:group-hover/tooltip:opacity-100',
          sideClasses[side],
          isVertical && alignClasses[align]
        )}
        data-testid="tooltip"
      >
        {label}
      </span>
    </span>
  );
}

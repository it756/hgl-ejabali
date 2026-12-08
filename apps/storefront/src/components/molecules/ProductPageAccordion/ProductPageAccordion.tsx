'use client';

import { useId, useState } from 'react';

import { CollapseIcon } from '@/icons';
import { cn } from '@/lib/utils';

export const ProductPageAccordion = ({
  children,
  heading,
  defaultOpen = true,
  'data-testid': dataTestId
}: {
  children: React.ReactNode;
  heading: string;
  defaultOpen?: boolean;
  'data-testid'?: string;
}) => {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();

  return (
    <div
      className="border-b"
      data-testid={dataTestId}
    >
      <h3>
        <button
          type="button"
          onClick={() => setOpen((value) => !value)}
          aria-expanded={open}
          aria-controls={panelId}
          className="label-lg flex w-full items-center justify-between py-5 text-left text-primary"
        >
          {heading}
          <CollapseIcon
            size={20}
            className={cn(
              'shrink-0 transition-transform duration-200 motion-reduce:transition-none',
              open && 'rotate-180'
            )}
          />
        </button>
      </h3>
      {/* Grid rows animate the height without measuring the content. */}
      <div
        id={panelId}
        className={cn(
          'grid transition-[grid-template-rows] duration-200 ease-out motion-reduce:transition-none',
          open ? 'grid-rows-[1fr]' : 'grid-rows-[0fr]'
        )}
      >
        <div
          className="overflow-hidden"
          inert={!open}
        >
          <div className="pb-5">{children}</div>
        </div>
      </div>
    </div>
  );
};

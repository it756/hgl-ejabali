import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import { ArrowRightIcon } from '@/icons';

/** Section title with an optional "view all" link on the right. */
export function SectionHeading({
  title,
  link,
  as: Heading = 'h2'
}: {
  title: string;
  link?: { href: string; label: string };
  as?: 'h1' | 'h2' | 'h3';
}) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
      <Heading className="heading-lg text-primary">{title}</Heading>
      {link && (
        <LocalizedClientLink
          href={link.href}
          className="label-md inline-flex shrink-0 items-center gap-2 text-primary underline-offset-4 hover:underline"
        >
          {link.label}
          <ArrowRightIcon size={16} />
        </LocalizedClientLink>
      )}
    </div>
  );
}

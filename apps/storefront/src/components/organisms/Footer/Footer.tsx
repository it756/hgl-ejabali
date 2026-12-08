import { Wordmark } from '@/components/atoms/Wordmark/Wordmark';
import LocalizedClientLink from '@/components/molecules/LocalizedLink/LocalizedLink';
import footerLinks from '@/data/footerLinks';

const linkClasses = 'text-md block text-secondary transition-colors hover:text-primary';

const testId = (label: string) => `footer-link-${label.toLowerCase().replace(/\s+/g, '-')}`;

const columns = [
  { key: 'customer-services', title: 'Customer services', links: footerLinks.customerServices },
  { key: 'about', title: 'About', links: footerLinks.about }
];

export function Footer() {
  return (
    <footer
      className="mt-16 border-t bg-secondary"
      data-testid="footer"
    >
      <div className="mx-auto grid w-full max-w-[1280px] gap-10 px-4 py-12 md:grid-cols-2 md:px-6 lg:grid-cols-[1.6fr_1fr_1fr_1fr] lg:px-8 lg:py-16">
        <div>
          <Wordmark data-testid="footer-logo-link" />
          <p className="text-md mt-4 max-w-xs text-secondary">
            {process.env.NEXT_PUBLIC_SITE_DESCRIPTION ||
              'One marketplace for trusted sellers, in Zambia and beyond.'}
          </p>
        </div>

        {columns.map(({ key, title, links }) => (
          <div
            key={key}
            data-testid={`footer-${key}`}
          >
            <h2 className="label-caps mb-4 text-primary">{title}</h2>
            <nav
              className="space-y-3"
              aria-label={`${title} navigation`}
            >
              {links.map(({ label, path }) => (
                <LocalizedClientLink
                  key={label}
                  href={path}
                  className={linkClasses}
                  data-testid={testId(label)}
                >
                  {label}
                </LocalizedClientLink>
              ))}
            </nav>
          </div>
        ))}

        <div data-testid="footer-connect">
          <h2 className="label-caps mb-4 text-primary">Connect</h2>
          <nav
            className="space-y-3"
            aria-label="Social media navigation"
          >
            {footerLinks.connect.map(({ label, path }) => (
              <a
                key={label}
                href={path}
                aria-label={`Go to ${label} page`}
                className={linkClasses}
                target="_blank"
                rel="noopener noreferrer"
                data-testid={testId(label)}
              >
                {label}
              </a>
            ))}
          </nav>
        </div>
      </div>

      <div className="border-t">
        {/* Right padding keeps the copyright clear of the floating cart button. */}
        <div
          className="mx-auto w-full max-w-[1280px] px-4 py-5 pr-24 md:px-6 md:pr-28 lg:px-8"
          data-testid="footer-copyright"
        >
          <p className="text-sm text-secondary">© 2026 Ejabali. All rights reserved.</p>
        </div>
      </div>
    </footer>
  );
}

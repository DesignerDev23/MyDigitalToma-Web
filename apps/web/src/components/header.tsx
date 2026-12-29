import { Logo, ThemeToggle } from '@mdt/ui';
import { featureNav } from '../content/features';
import { solutionNav } from '../content/solutions';
import { SiteHeader } from './site-header';

export function Header() {
  return (
    <SiteHeader
      logo={
        <>
          <Logo variant="symbol" className="size-8 min-[400px]:hidden" />
          <Logo className="h-6 max-[399px]:hidden sm:h-7" />
        </>
      }
      theme={<ThemeToggle />}
      features={featureNav}
      solutions={solutionNav}
    />
  );
}

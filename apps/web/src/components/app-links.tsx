'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import { track } from '../lib/analytics';
import { captureRef, signupUrl } from '../lib/links';
import { buttonClass, type ButtonTone } from './button-class';

export function SignupLink({ src, children = 'Get started', tone = 'primary', large, className }: { src: string; children?: ReactNode; tone?: ButtonTone; large?: boolean; className?: string }) {
  const [ref, setRef] = useState<string | null>(null);
  useEffect(() => setRef(captureRef(window.location.search)), []);
  return (
    <a href={signupUrl(src, ref)} className={buttonClass(tone, large, className)} onClick={() => track({ name: 'signup_click', placement: src })}>
      {children}
    </a>
  );
}

export function PageTracker() {
  const pathname = usePathname();
  useEffect(() => {
    captureRef(window.location.search);
    track({ name: 'page_view', path: pathname });
  }, [pathname]);
  return null;
}

export function NavLink({ href, className, children, onClick }: { href: string; className: string; children: ReactNode; onClick?: () => void }) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);
  return (
    <Link href={href} className={className} onClick={onClick} aria-current={pathname === href ? 'page' : undefined} data-active={active || undefined}>
      {children}
    </Link>
  );
}

import type { MDXComponents } from 'mdx/types';
import Link from 'next/link';
import type { ComponentProps, ReactNode } from 'react';
import { headingId } from './content/help';

function textOf(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node);
  if (Array.isArray(node)) return node.map(textOf).join('');
  if (node && typeof node === 'object' && 'props' in node) return textOf((node.props as { children?: ReactNode }).children);
  return '';
}

function Heading({ children }: ComponentProps<'h2'>) {
  const id = headingId(textOf(children));
  return (
    <h2 id={id} className="group">
      <a href={`#${id}`} className="text-fg! no-underline! hover:underline!">{children}</a>
    </h2>
  );
}

function Note({ title = 'Note', children }: { title?: string; children: ReactNode }) {
  return (
    <aside className="rounded-lg border-l-2 border-signal bg-signal-surface px-5 py-4 [&>p+p]:mt-2">
      <p className="font-semibold text-fg">{title}</p>
      {children}
    </aside>
  );
}

const components: MDXComponents = {
  h2: Heading,
  a: ({ href = '', children }: ComponentProps<'a'>) =>
    href.startsWith('/') ? <Link href={href}>{children}</Link> : <a href={href}>{children}</a>,
  Note,
};

export function useMDXComponents(): MDXComponents {
  return components;
}

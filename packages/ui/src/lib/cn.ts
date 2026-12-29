import { clsx, type ClassValue } from 'clsx';
import { extendTailwindMerge } from 'tailwind-merge';

const merge = extendTailwindMerge({
  extend: {
    classGroups: {
      'font-size': [
        { text: ['label', 'body', 'lead', 'card-title', 'section', 'title', 'display', 'metric', 'hero'] },
      ],
      shadow: [{ shadow: ['card', 'raised', 'floating', 'modal'] }],
    },
  },
});

export function cn(...inputs: ClassValue[]): string {
  return merge(clsx(inputs));
}

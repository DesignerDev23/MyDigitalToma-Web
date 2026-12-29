'use client';

import type { ReactNode } from 'react';
import { MotionProvider } from '../motion/effects';
import { ThemeProvider } from '../theme/theme-provider';
import { ToastProvider } from './feedback';
import { TooltipProvider } from './overlay';

export function UIProvider({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <MotionProvider>
        <TooltipProvider>
          <ToastProvider>{children}</ToastProvider>
        </TooltipProvider>
      </MotionProvider>
    </ThemeProvider>
  );
}

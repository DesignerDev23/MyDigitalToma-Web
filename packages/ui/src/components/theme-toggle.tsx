'use client';

import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useTheme } from '../theme/theme-provider';
import { IconButton } from './button';
import { Dropdown } from './overlay';
import { SegmentedControl } from './selection';

export function ThemeToggle() {
  const { theme, resolvedTheme, setTheme } = useTheme();
  const choices = [
    { value: 'light', label: 'Light', icon: Sun },
    { value: 'dark', label: 'Dark', icon: Moon },
    { value: 'system', label: 'System', icon: Monitor },
  ] as const;
  return (
    <Dropdown
      trigger={<IconButton icon={resolvedTheme === 'dark' ? Moon : Sun} label={`Theme: ${theme}`} />}
      items={choices.map((c) => ({
        label: c.label,
        icon: theme === c.value ? Check : c.icon,
        selected: theme === c.value,
        onSelect: () => setTheme(c.value),
      }))}
    />
  );
}

export function DensityToggle() {
  const { density, setDensity } = useTheme();
  return (
    <SegmentedControl
      label="Density"
      value={density}
      onValueChange={setDensity}
      options={[
        { value: 'comfortable', label: 'Comfortable' },
        { value: 'compact', label: 'Compact' },
      ]}
    />
  );
}

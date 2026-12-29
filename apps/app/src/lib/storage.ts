export function readStored(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

export function store(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    // Preferences simply last for this visit.
  }
}

export const keys = {
  workspace: 'mdt-workspace',
  sidebar: 'mdt-sidebar',
  tour: 'mdt-tour-seen',
  mentionView: 'mdt-mention-view',
  checkout: 'mdt-checkout',
  checklist: 'mdt-checklist-hidden',
};

export type ThemePreference = 'light' | 'dark' | 'system';
export type ResolvedTheme = 'light' | 'dark';
export type Density = 'comfortable' | 'compact';

export const THEME_STORAGE_KEY = 'mdt-theme';
export const DENSITY_STORAGE_KEY = 'mdt-density';

/** Runs before first paint so the saved theme never flashes. */
export const themeBootScript = `(function(){try{var d=document.documentElement;var t=localStorage.getItem('${THEME_STORAGE_KEY}');var r=t==='light'||t==='dark'?t:(matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light');d.dataset.theme=r;d.dataset.themePreference=t==='light'||t==='dark'?t:'system';var n=localStorage.getItem('${DENSITY_STORAGE_KEY}');d.dataset.density=n==='compact'?'compact':'comfortable';var c=navigator.connection;var low=(navigator.deviceMemory&&navigator.deviceMemory<=2)||(c&&(c.saveData||/2g/.test(c.effectiveType||'')));if(low)d.dataset.lowPower='true';}catch(e){}})();`;

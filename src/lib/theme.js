// Light / dark / system appearance. The choice is remembered per browser.
// The resolved theme ("light" or "dark") is written to <html data-theme>, which the CSS and the map follow.
// index.html runs the same logic before the page paints, so there is no flash of the wrong theme.
const KEY = 'vuokrapaska:theme';
const media = window.matchMedia?.('(prefers-color-scheme: dark)');
const listeners = new Set();

export function getChoice() {
  try {
    const v = localStorage.getItem(KEY);
    return v === 'light' || v === 'dark' ? v : 'system';
  } catch {
    return 'system';
  }
}

export const isDark = () => (getChoice() === 'system' ? Boolean(media?.matches) : getChoice() === 'dark');

function apply() {
  const dark = isDark();
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', dark ? '#0e0e10' : '#fafafa');
  listeners.forEach((fn) => fn(dark));
}

export function setChoice(choice) {
  try {
    if (choice === 'system') localStorage.removeItem(KEY);
    else localStorage.setItem(KEY, choice);
  } catch {}
  apply();
}

// Calls back with true/false whenever the resolved theme changes. Returns an unsubscribe function.
export function onThemeChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

media?.addEventListener?.('change', () => getChoice() === 'system' && apply());
apply();

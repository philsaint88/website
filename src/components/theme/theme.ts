/** Storage key + shared constants for the light/dark theme. */
export const THEME_STORAGE_KEY = 'foundry-theme'

export const THEME_COLORS = {
  dark: '#05070f',
  light: '#f6f7fb'
} as const

/**
 * Runs before first paint. Dark is the default, so we only ever add the `.light`
 * class — that keeps the server-rendered markup and the no-JS experience dark
 * and avoids a flash for users who never opted in.
 */
export const themeScript = `(function () {
  try {
    if (localStorage.getItem('${THEME_STORAGE_KEY}') === 'light') {
      document.documentElement.classList.add('light');
      var meta = document.querySelector('meta[name="theme-color"]');
      if (meta) meta.setAttribute('content', '${THEME_COLORS.light}');
    }
  } catch (error) {
    /* Storage can be unavailable (private browsing): stay on the dark default. */
  }
})();`

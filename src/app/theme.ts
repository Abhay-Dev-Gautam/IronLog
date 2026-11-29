import { settingsStore } from '../services/settingsStore'
import type { ThemePreference } from '../types/domain'

/**
 * Applies the theme setting to the page. The resolved theme is also kept in
 * localStorage, which a tiny script in index.html reads before the first
 * paint, so a light-theme user never sees a dark flash on launch.
 */

const STORAGE_KEY = 'ironlog:theme'
const THEME_COLORS = { dark: '#0a0a0b', light: '#f1f1ee' } as const

function resolve(preference: ThemePreference): 'dark' | 'light' {
  if (preference !== 'system') return preference
  return window.matchMedia('(prefers-color-scheme: light)').matches ? 'light' : 'dark'
}

function apply(preference: ThemePreference): void {
  const theme = resolve(preference)
  const root = document.documentElement
  if (theme === 'light') root.dataset.theme = 'light'
  else delete root.dataset.theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', THEME_COLORS[theme])
  document.querySelector('meta[name="color-scheme"]')?.setAttribute('content', theme)
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Private mode: the theme still applies, it just isn't pre-painted next launch.
  }
}

/** Keeps the page in sync with the setting and, for "system", with the phone. Call once at startup. */
export function startTheme(): void {
  // Until saved settings load, leave the pre-painted theme alone instead of flashing the default.
  let current: ThemePreference | null = null
  const sync = () => {
    if (!settingsStore.getState().loaded) return
    const next = settingsStore.getSettings().theme
    if (next === current) return
    current = next
    apply(next)
  }
  sync()
  settingsStore.subscribe(sync)
  window.matchMedia('(prefers-color-scheme: light)').addEventListener('change', () => {
    if (current === 'system') apply(current)
  })
}

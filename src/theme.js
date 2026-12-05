/**
 * Light / dark theme for every Positioning % surface: Dashboard, Vault, Hub, New Today.
 * The inline boot script in each page head sets `data-theme` on <html> before first
 * paint (stored `p-theme`, else light). An explicit stored dark choice is kept.
 * This module wires the topbar toggle, keeps aria-pressed and theme-color in step,
 * follows a change made in another tab, and fires `p-theme` on document so plots that
 * resolve token colors in script can redraw.
 */
export const THEME_KEY = "p-theme";
export const THEMES = ["light", "dark"];
export const THEME_PAGE = { light: "#f6f7f7", dark: "#171a20" };

export function resolveTheme(stored, _prefersDark) {
  if (THEMES.includes(stored)) return stored;
  return "light";
}

function readStored() {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
}

function store(theme) {
  try {
    localStorage.setItem(THEME_KEY, theme);
  } catch {
    /* Private mode: the choice holds for this page view only. */
  }
}

function apply(theme) {
  document.documentElement.dataset.theme = theme;
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", THEME_PAGE[theme]);
  for (const button of document.querySelectorAll("[data-theme-set]")) {
    button.setAttribute("aria-pressed", String(button.dataset.themeSet === theme));
  }
  document.dispatchEvent(new CustomEvent("p-theme", { detail: theme }));
}

if (typeof document !== "undefined") {
  const current = () => resolveTheme(document.documentElement.dataset.theme ?? readStored());
  const first = current();
  if (!THEMES.includes(readStored())) store(first);
  apply(first);

  document.addEventListener("click", (event) => {
    const button = event.target instanceof Element ? event.target.closest("[data-theme-set]") : null;
    if (!button || !THEMES.includes(button.dataset.themeSet)) return;
    store(button.dataset.themeSet);
    apply(button.dataset.themeSet);
  });
  /* Gated rooms clone their topbar from a template after sign-in. */
  document.addEventListener("vault-open", () => apply(current()));
  window.addEventListener("storage", (event) => {
    if (event.key === THEME_KEY && THEMES.includes(event.newValue)) apply(event.newValue);
  });
}

(() => {
  const key = 'wellnest-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  let preference;
  let toggle;

  try {
    const saved = localStorage.getItem(key);
    if (saved === 'light' || saved === 'dark') preference = saved;
  } catch {
    // The switch still works for the current page if storage is unavailable.
  }

  function applyTheme() {
    const theme = preference ?? (system.matches ? 'dark' : 'light');
    document.documentElement.dataset.theme = theme;
    document.querySelector('meta[name="theme-color"]')?.setAttribute('content', theme === 'dark' ? '#181d17' : '#f8f7ef');
    toggle?.setAttribute('aria-pressed', String(theme === 'dark'));
  }

  applyTheme();
  system.addEventListener('change', applyTheme);
  document.addEventListener('DOMContentLoaded', () => {
    toggle = document.querySelector('.theme-toggle');
    applyTheme();
    toggle.hidden = false;
    toggle.addEventListener('click', () => {
      preference = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
      try {
        localStorage.setItem(key, preference);
      } catch {
        // The selected theme is still applied below.
      }
      applyTheme();
    });
  });
})();

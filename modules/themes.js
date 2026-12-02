import { playThemeChime, playHover } from './sfx.js';
import { showCyberToast } from './toast.js';

function safeGetStorage(key, fallback = null) {
  try {
    return localStorage.getItem(key) ?? fallback;
  } catch (_) {
    return fallback;
  }
}

function safeSetStorage(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (_) {}
}

export const THEMES = ['cyan', 'amber', 'green', 'mono'];

export const THEME_NAMES = {
  cyan: 'CYAN',
  amber: 'AMBER',
  green: 'MATRIX',
  mono: 'MONO'
};

export function getCurrentTheme() {
  if (typeof window === 'undefined') return 'cyan';
  return safeGetStorage('arka_portfolio_theme', 'cyan');
}

export function applyTheme(themeName, playSound = false) {
  const valid = THEMES.includes(themeName) ? themeName : 'cyan';
  document.documentElement.setAttribute('data-theme', valid);
  safeSetStorage('arka_portfolio_theme', valid);
  window.dispatchEvent(new CustomEvent('themechange', { detail: { theme: valid } }));

  document.querySelectorAll('.theme-label').forEach((el) => {
    el.textContent = THEME_NAMES[valid];
  });

  if (playSound) {
    playThemeChime();
    showCyberToast(`[✓] HUD THEME: ${THEME_NAMES[valid]}`);
  }
}

export function cycleTheme(originEl = null) {
  const current = getCurrentTheme();
  const nextIdx = (THEMES.indexOf(current) + 1) % THEMES.length;
  const nextTheme = THEMES[nextIdx];

  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const targetDot = originEl?.querySelector?.('.theme-dot') || document.querySelector('#theme-toggle-btn .theme-dot');
  const rect = targetDot ? targetDot.getBoundingClientRect() : null;
  const x = rect ? rect.left + rect.width / 2 : window.innerWidth - 160;
  const y = rect ? rect.top + rect.height / 2 : 36;
  const endRadius = Math.hypot(
    Math.max(x, window.innerWidth - x),
    Math.max(y, window.innerHeight - y)
  );

  if (typeof document !== 'undefined' && typeof document.startViewTransition === 'function' && !reducedMotion) {
    const transition = document.startViewTransition(() => {
      applyTheme(nextTheme, true);
    });
    transition.ready.then(() => {
      document.documentElement.animate(
        {
          clipPath: [
            `circle(0px at ${x}px ${y}px)`,
            `circle(${endRadius}px at ${x}px ${y}px)`
          ]
        },
        {
          duration: 540,
          easing: 'cubic-bezier(0.22, 1, 0.36, 1)',
          pseudoElement: '::view-transition-new(root)'
        }
      );
    }).catch(() => {});
  } else {
    applyTheme(nextTheme, true);
    if (!reducedMotion && typeof document !== 'undefined') {
      const wave = document.createElement('div');
      wave.className = 'theme-ripple-fallback';
      wave.style.left = `${x}px`;
      wave.style.top = `${y}px`;
      document.body.appendChild(wave);
      setTimeout(() => wave.remove(), 550);
    }
  }
}

export function initTheme() {
  applyTheme(getCurrentTheme(), false);
  const themeBtns = document.querySelectorAll('.theme-toggle-btn');
  themeBtns.forEach((btn) => {
    btn.addEventListener('click', () => cycleTheme(btn));
    btn.addEventListener('mouseenter', playHover);
  });
}

import { initAudio, playHover, playClick } from './sfx.js';

/**
 * Kinetic Prefix-Locked Scroll Interlude (#origins)
 * Keeps "I engineer" anchored while scrolling rotates domains
 * and animates minimalist SVG wordography glyphs tied to the --accent dot.
 */
export function initKineticInterlude() {
  const section = document.getElementById('origins');
  if (!section) return;

  const words = Array.from(section.querySelectorAll('.kinetic-word'));
  const descs = Array.from(section.querySelectorAll('.kinetic-desc-item'));
  const glyphs = Array.from(section.querySelectorAll('.kinetic-glyph'));
  const pills = Array.from(section.querySelectorAll('.kinetic-pillar-pill'));
  const progressBar = section.querySelector('.kinetic-progress-fill');
  const stage = section.querySelector('.kinetic-glyph-stage');

  const count = words.length;
  if (count === 0) return;

  let activeIdx = -1;
  let manualOverrideUntil = 0;

  function setActive(index, playSfx = false) {
    const idx = Math.max(0, Math.min(count - 1, index));
    if (idx === activeIdx) return;
    activeIdx = idx;

    words.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      el.classList.toggle('is-above', i < idx);
      el.classList.toggle('is-below', i > idx);
    });
    descs.forEach((el, i) => el.classList.toggle('is-active', i === idx));
    glyphs.forEach((el, i) => el.classList.toggle('is-active', i === idx));
    pills.forEach((el, i) => {
      el.classList.toggle('is-active', i === idx);
      el.setAttribute('aria-pressed', i === idx ? 'true' : 'false');
    });

    if (stage) {
      stage.setAttribute('data-active-index', String(idx));
    }

    if (playSfx) {
      playHover();
    }
  }

  pills.forEach((pill, idx) => {
    pill.addEventListener('click', () => {
      initAudio();
      playClick();
      manualOverrideUntil = performance.now() + 2600;
      setActive(idx, false);
      if (progressBar) {
        progressBar.style.width = `${((idx + 1) / count) * 100}%`;
      }
    });
  });

  // Initial state
  setActive(0, false);

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reducedMotion) return;

  let ticking = false;
  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      if (window.innerWidth <= 960) return;
      if (performance.now() < manualOverrideUntil) return;

      const rect = section.getBoundingClientRect();
      const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);
      if (scrollable <= 20) return;

      const progress = Math.max(0, Math.min(1, -rect.top / scrollable));
      if (progressBar) {
        progressBar.style.width = `${Math.max(8, progress * 100).toFixed(1)}%`;
      }

      const nextIdx = Math.min(count - 1, Math.floor(progress * count * 0.999));
      setActive(nextIdx, false);
    });
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  window.addEventListener('resize', onScroll, { passive: true });
}

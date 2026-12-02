/**
 * Preloader: Dot Birth -> Kinetic Intro -> Snap to AD. Logo
 * Runs once per session on index.html unless prefers-reduced-motion is active.
 */
export function initDotPreloader() {
  const preloader = document.getElementById('dot-preloader');
  if (!preloader) return;

  const finish = () => {
    document.documentElement.classList.remove('preloader-active');
    preloader.classList.add('is-done');
    try {
      sessionStorage.setItem('arka_preloader_done', '1');
    } catch (_) {}
    setTimeout(() => {
      preloader.remove();
    }, 500);
  };

  let alreadyDone = false;
  try {
    alreadyDone = sessionStorage.getItem('arka_preloader_done') === '1';
  } catch (_) {}

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (alreadyDone || reducedMotion) {
    finish();
    return;
  }

  const dot = preloader.querySelector('.preloader-dot');
  const words = preloader.querySelectorAll('.preloader-word');
  const logoEl = document.getElementById('site-logo');
  const skipBtn = preloader.querySelector('.preloader-skip');

  let completed = false;
  const dismissNow = () => {
    if (completed) return;
    completed = true;
    finish();
  };

  if (skipBtn) {
    skipBtn.addEventListener('click', dismissNow);
  }
  preloader.addEventListener('click', dismissNow);
  const onKey = () => dismissNow();
  window.addEventListener('keydown', onKey, { once: true });

  // Hard safety fallback so preloader never blocks UI
  const safetyTimer = setTimeout(dismissNow, 3400);

  // Compute exact landing coordinates for the period of "AD." logo
  const snapDotToLogo = () => {
    if (completed) return;
    if (logoEl && dot) {
      const logoRect = logoEl.getBoundingClientRect();
      // The period sits near the right edge and lower baseline of "AD."
      const targetX = logoRect.right - 3;
      const targetY = logoRect.bottom - 7;
      const dotRect = dot.getBoundingClientRect();
      const dx = targetX - (dotRect.left + dotRect.width / 2);
      const dy = targetY - (dotRect.top + dotRect.height / 2);

      dot.style.transition = 'transform 0.82s cubic-bezier(0.22, 1, 0.36, 1), width 0.5s ease, height 0.5s ease, opacity 0.28s ease 0.66s';
      dot.style.transform = `translate(${dx.toFixed(1)}px, ${dy.toFixed(1)}px) scale(0.45)`;
      dot.classList.add('is-streaking');
    }

    preloader.classList.add('is-fading');
    setTimeout(() => {
      clearTimeout(safetyTimer);
      window.removeEventListener('keydown', onKey);
      dismissNow();
    }, 840);
  };

  // Phase sequence: 0ms converging streaks -> 360ms kinetic words -> 1220ms slower dot glide to AD.
  requestAnimationFrame(() => {
    preloader.classList.add('phase-converge');
    setTimeout(() => {
      if (completed) return;
      preloader.classList.add('phase-type');
      words.forEach((w, idx) => {
        setTimeout(() => w.classList.add('in'), idx * 135);
      });
    }, 360);

    setTimeout(() => {
      if (completed) return;
      snapDotToLogo();
    }, 1220);
  });
}

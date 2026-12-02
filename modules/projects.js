import { initAudio, playClick } from './sfx.js';

export function initProjectFilters() {
  const tabsWrap = document.querySelector('.project-filter-tabs');
  const filterTabs = document.querySelectorAll('.filter-tab');
  const projectCards = Array.from(document.querySelectorAll('.project-card'));
  const reducedMotion = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Inject sliding UI pill track indicator (like the video's UI toggle/slider)
  let activePill = null;
  if (tabsWrap && filterTabs.length > 0) {
    activePill = document.createElement('span');
    activePill.className = 'filter-active-pill';
    activePill.setAttribute('aria-hidden', 'true');
    tabsWrap.prepend(activePill);
  }

  function positionPill(targetTab, animate = true) {
    if (!activePill || !tabsWrap || !targetTab) return;
    if (!animate) activePill.style.transition = 'none';
    activePill.style.width = `${targetTab.offsetWidth}px`;
    activePill.style.height = `${targetTab.offsetHeight}px`;
    activePill.style.transform = `translate3d(${targetTab.offsetLeft}px, ${targetTab.offsetTop}px, 0)`;
    if (!animate) {
      // Force layout reflow so instant snap applies before re-enabling transitions
      void activePill.offsetWidth;
      activePill.style.transition = '';
    }
  }

  const initialActive = document.querySelector('.filter-tab.active') || filterTabs[0];
  if (initialActive) {
    requestAnimationFrame(() => positionPill(initialActive, false));
    window.addEventListener('resize', () => {
      const curr = document.querySelector('.filter-tab.active');
      if (curr) positionPill(curr, false);
    });
  }

  filterTabs.forEach((tab) => {
    tab.addEventListener('click', () => {
      initAudio();
      playClick();
      const filter = tab.getAttribute('data-filter') || 'all';

      filterTabs.forEach((t) => {
        t.classList.toggle('active', t === tab);
        t.setAttribute('aria-selected', t === tab ? 'true' : 'false');
      });
      positionPill(tab, !reducedMotion);

      if (reducedMotion) {
        projectCards.forEach((card) => {
          const catTokens = (card.getAttribute('data-category') || '').trim().split(/\s+/);
          card.classList.toggle('is-hidden', !(filter === 'all' || catTokens.includes(filter)));
        });
        return;
      }

      // FLIP: First — capture current positions of visible cards
      const firstRects = new Map();
      projectCards.forEach((card) => {
        if (!card.classList.contains('is-hidden')) {
          firstRects.set(card, card.getBoundingClientRect());
        }
      });

      const newlyShown = [];
      projectCards.forEach((card) => {
        const catTokens = (card.getAttribute('data-category') || '').trim().split(/\s+/);
        const shouldShow = filter === 'all' || catTokens.includes(filter);
        const wasHidden = card.classList.contains('is-hidden');

        card.classList.toggle('is-hidden', !shouldShow);
        if (shouldShow && wasHidden) {
          newlyShown.push(card);
        }
      });

      // FLIP: Last & Invert — smoothly slide surviving cards into new slots
      const movedCards = [];
      projectCards.forEach((card) => {
        if (card.classList.contains('is-hidden')) return;
        const first = firstRects.get(card);
        if (first) {
          const last = card.getBoundingClientRect();
          const dx = first.left - last.left;
          const dy = first.top - last.top;
          if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
            card.style.transition = 'none';
            card.style.transform = `translate3d(${dx}px, ${dy}px, 0)`;
            movedCards.push(card);
          }
        }
      });

      newlyShown.forEach((card, i) => {
        card.style.transition = 'none';
        card.style.opacity = '0';
        card.style.transform = 'scale(0.94) translateY(14px)';
        card.dataset.enterDelay = String(Math.min(i * 45, 220));
      });

      // FLIP: Play
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          movedCards.forEach((card) => {
            card.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1)';
            card.style.transform = '';
            setTimeout(() => {
              card.style.transition = '';
            }, 440);
          });

          newlyShown.forEach((card) => {
            const delay = card.dataset.enterDelay || '0';
            card.style.transition = `transform 0.38s cubic-bezier(0.22, 1, 0.36, 1) ${delay}ms, opacity 0.32s ease ${delay}ms`;
            card.style.opacity = '1';
            card.style.transform = '';
            setTimeout(() => {
              card.style.transition = '';
              card.style.opacity = '';
              delete card.dataset.enterDelay;
            }, 460 + parseInt(delay, 10));
          });
        });
      });
    });
  });
}

export function initCardTilt() {
  if (typeof window === 'undefined') return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches || window.innerWidth <= 960) {
    return;
  }

  const cards = document.querySelectorAll('.project-card');

  cards.forEach((card) => {
    let isHovered = false;
    let tiltTicking = false;
    let mouseX = 0;
    let mouseY = 0;

    let glareEl = card.querySelector('.project-card-glare');
    if (!glareEl) {
      glareEl = document.createElement('div');
      glareEl.className = 'project-card-glare';
      card.appendChild(glareEl);
    }

    function updateTilt() {
      if (!isHovered) return;
      const rect = card.getBoundingClientRect();
      const x = mouseX - rect.left;
      const y = mouseY - rect.top;

      const centerX = rect.width / 2;
      const centerY = rect.height / 2;

      const rotateX = ((y - centerY) / centerY) * -5.5;
      const rotateY = ((x - centerX) / centerX) * 5.5;

      card.style.transform = `perspective(900px) rotateX(${rotateX.toFixed(2)}deg) rotateY(${rotateY.toFixed(2)}deg) scale3d(1.015, 1.015, 1.015)`;

      if (glareEl) {
        const glareX = (x / rect.width) * 100;
        const glareY = (y / rect.height) * 100;
        glareEl.style.background = `radial-gradient(circle 280px at ${glareX}% ${glareY}%, var(--accent-dim), transparent 70%)`;
        glareEl.style.opacity = '1';
      }

      tiltTicking = false;
    }

    card.addEventListener('mouseenter', () => {
      isHovered = true;
    });

    card.addEventListener('mousemove', (e) => {
      mouseX = e.clientX;
      mouseY = e.clientY;
      if (!tiltTicking) {
        requestAnimationFrame(updateTilt);
        tiltTicking = true;
      }
    });

    card.addEventListener('mouseleave', () => {
      isHovered = false;
      card.style.transform = '';
      if (glareEl) {
        glareEl.style.opacity = '0';
      }
    });
  });
}

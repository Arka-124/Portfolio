const isTouchDevice = window.matchMedia('(pointer: coarse)').matches;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ============================================================
   DOT-ZOOM INTER-PAGE TRANSITION ENGINE
   ============================================================ */
(function initPageTransitions() {
  function clearVeils() {
    document.querySelectorAll('.page-dot-veil').forEach((el) => el.remove());
  }

  window.addEventListener('pageshow', (e) => {
    if (e.persisted) clearVeils();
  });

  let shouldEnter = false;
  try {
    shouldEnter = sessionStorage.getItem('arka_page_transition') === '1';
    if (shouldEnter) sessionStorage.removeItem('arka_page_transition');
  } catch (_) {}

  if (shouldEnter && !prefersReducedMotion) {
    const enterVeil = document.createElement('div');
    enterVeil.className = 'page-dot-veil';
    enterVeil.style.clipPath = 'circle(150vmax at 50% 50%)';
    document.body.appendChild(enterVeil);
    requestAnimationFrame(() => {
      const anim = enterVeil.animate(
        [
          { clipPath: 'circle(150vmax at 50% 50%)', opacity: 1 },
          { clipPath: 'circle(0px at 50% 50%)', opacity: 0.9 }
        ],
        { duration: 340, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
      );
      anim.onfinish = () => enterVeil.remove();
      setTimeout(() => enterVeil.remove(), 420);
    });
  }

  let navigating = false;
  window.arkaNavigate = function arkaNavigate(url, eventOrCoords) {
    if (!url || navigating) return;
    if (prefersReducedMotion) {
      window.location.href = url;
      return;
    }

    navigating = true;
    let x = window.innerWidth / 2;
    let y = window.innerHeight / 2;
    if (eventOrCoords && typeof eventOrCoords.clientX === 'number' && (eventOrCoords.clientX > 0 || eventOrCoords.clientY > 0)) {
      x = eventOrCoords.clientX;
      y = eventOrCoords.clientY;
    }

    try {
      sessionStorage.setItem('arka_page_transition', '1');
    } catch (_) {}

    const veil = document.createElement('div');
    veil.className = 'page-dot-veil';
    veil.style.setProperty('--veil-x', `${x}px`);
    veil.style.setProperty('--veil-y', `${y}px`);
    veil.style.clipPath = `circle(0px at ${x}px ${y}px)`;
    document.body.appendChild(veil);

    const endRadius = Math.hypot(
      Math.max(x, window.innerWidth - x),
      Math.max(y, window.innerHeight - y)
    );

    const anim = veil.animate(
      [
        { clipPath: `circle(0px at ${x}px ${y}px)` },
        { clipPath: `circle(${endRadius}px at ${x}px ${y}px)` }
      ],
      { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)', fill: 'forwards' }
    );

    anim.onfinish = () => {
      window.location.href = url;
    };
    setTimeout(() => {
      window.location.href = url;
    }, 340);
  };

  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor) return;

    const href = anchor.getAttribute('href');
    if (!href || href.startsWith('#') || href.startsWith('mailto:') || href.startsWith('tel:') || href.startsWith('javascript:')) return;
    if (anchor.hasAttribute('download') || anchor.getAttribute('target') === '_blank') return;

    try {
      const targetUrl = new URL(anchor.href, window.location.href);
      if (targetUrl.origin !== window.location.origin) return;
      if (targetUrl.pathname === window.location.pathname && targetUrl.hash) return;
      e.preventDefault();
      window.arkaNavigate(targetUrl.href, e);
    } catch (_) {}
  });
})();

const cursorDot     = document.querySelector('.cursor-dot');
const cursorOutline = document.querySelector('.cursor-outline');

if (!isTouchDevice && cursorDot && cursorOutline) {
  document.body.classList.add('custom-cursor-enabled');

  const coordsTag = document.createElement('div');
  coordsTag.className = 'cursor-coords-tag';
  coordsTag.setAttribute('aria-hidden', 'true');
  document.body.appendChild(coordsTag);

  let mouseX = window.innerWidth / 2;
  let mouseY = window.innerHeight / 2;
  let outlineX = mouseX;
  let outlineY = mouseY;
  let isMoving = false;
  let isPrecisionHover = false;

  window.addEventListener('mousemove', (e) => {
    mouseX = e.clientX;
    mouseY = e.clientY;
    cursorDot.style.left = mouseX + 'px';
    cursorDot.style.top  = mouseY + 'px';
    if (isPrecisionHover) {
      coordsTag.style.left = mouseX + 'px';
      coordsTag.style.top  = mouseY + 'px';
      coordsTag.textContent = `X:${String(Math.round(mouseX)).padStart(4, '0')} Y:${String(Math.round(mouseY)).padStart(4, '0')}`;
    }
    if (!isMoving) {
      cursorDot.style.opacity = '1';
      cursorOutline.style.opacity = '0.6';
      isMoving = true;
    }
  }, { passive: true });

  document.addEventListener('mouseleave', () => {
    cursorDot.style.opacity = '0';
    cursorOutline.style.opacity = '0';
    coordsTag.style.opacity = '';
    isMoving = false;
  });

  document.addEventListener('mouseenter', () => {
    cursorDot.style.opacity = '1';
    cursorOutline.style.opacity = '0.6';
    isMoving = true;
  });

  (function animateOutline() {
    outlineX += (mouseX - outlineX) * 0.18;
    outlineY += (mouseY - outlineY) * 0.18;
    cursorOutline.style.left = outlineX + 'px';
    cursorOutline.style.top  = outlineY + 'px';
    requestAnimationFrame(animateOutline);
  })();

  // Click feedback & radar ripple across all pages
  window.addEventListener('pointerdown', (e) => {
    document.body.classList.add('clicking');
    const wave = document.createElement('div');
    wave.className = 'radar-ping-wave';
    wave.style.left = e.clientX + 'px';
    wave.style.top = e.clientY + 'px';
    document.body.appendChild(wave);
    setTimeout(() => {
      if (wave && wave.parentNode) {
        wave.parentNode.removeChild(wave);
      }
    }, 650);
  });

  window.addEventListener('pointerup', () => {
    document.body.classList.remove('clicking');
  });

  // Precision CAD crosshair targets
  const PRECISION_SELECTOR = '.project-card, .stack-icon-item, .marquee-card, .detail-card';

  // Delegated hover triggers covering index, contact, and all project subpages
  const INTERACTIVE_SELECTOR = [
    'a', 'button', 'video', 'input', 'textarea', 'select',
    '.project-card', '.contributor-card', '.stack-icon-item', '.hero-chip',
    '.marquee-card', '#glass-button-container', '#github-toggle',
    '.filter-tab', '.cmd-palette-btn', '.sfx-toggle-btn', '.cmd-item',
    '.tech-project-chip', '.detail-card', '.grid-item', '.tag',
    '.feature-item', '.repo-link', '.stat-item', '.hero-stat',
    '.header-bar a', '.preview-external-link', '.browser-action-btn',
    '.preview-browser-header', '[data-interactive="true"]', '[role="button"]',
    '.floating-badge', '.social-link', '.copy-btn', '.back-arrow',
    '.hero-title', '.hero-eyebrow', '.about-action-pill', '.timeline-item',
    '.resume-btn', '.resume-modal-close', '.resume-action-btn', '.copy-coord-btn',
    '.hero-cv-badge', '.theme-toggle-btn', '.dossier-stat', '.logo',
    '.hud-scroll-rail', '.hud-rail-track', '.hud-rail-node'
  ].join(', ');

  document.addEventListener('mouseover', (e) => {
    if (e.target && e.target.closest) {
      if (e.target.closest(INTERACTIVE_SELECTOR)) {
        document.body.classList.add('hovering');
      }
      if (e.target.closest(PRECISION_SELECTOR)) {
        document.body.classList.add('hovering-precision');
        isPrecisionHover = true;
        coordsTag.style.left = mouseX + 'px';
        coordsTag.style.top  = mouseY + 'px';
        coordsTag.textContent = `X:${String(Math.round(mouseX)).padStart(4, '0')} Y:${String(Math.round(mouseY)).padStart(4, '0')}`;
      }
    }
  });

  document.addEventListener('mouseout', (e) => {
    const related = e.relatedTarget;
    if (!related || !related.closest || !related.closest(INTERACTIVE_SELECTOR)) {
      document.body.classList.remove('hovering');
    }
    if (!related || !related.closest || !related.closest(PRECISION_SELECTOR)) {
      document.body.classList.remove('hovering-precision');
      isPrecisionHover = false;
    }
  });

} else {
  if (cursorDot)     cursorDot.style.display = 'none';
  if (cursorOutline) cursorOutline.style.display = 'none';
  document.body.classList.remove('custom-cursor-enabled');
  document.body.style.cursor = 'auto';
}

/* ============================================================
   INTERACTIVE HUD TELEMETRY SCROLL RAIL (Replaces Native Scrollbars)
   ============================================================ */
(function initHudScrollRail() {
  if (!document.body) return;

  const rail = document.createElement('aside');
  rail.id = 'hud-scroll-rail';
  rail.className = 'hud-scroll-rail';
  rail.setAttribute('role', 'slider');
  rail.setAttribute('aria-label', 'Interactive page scroll telemetry');
  rail.setAttribute('aria-valuemin', '0');
  rail.setAttribute('aria-valuemax', '100');
  rail.setAttribute('aria-valuenow', '0');
  rail.tabIndex = 0;

  const track = document.createElement('div');
  track.className = 'hud-rail-track';

  const fill = document.createElement('div');
  fill.className = 'hud-rail-fill';

  const thumb = document.createElement('div');
  thumb.className = 'hud-rail-thumb';

  const readout = document.createElement('div');
  readout.className = 'hud-rail-readout';
  readout.innerHTML = '<span class="hud-rail-pct">00%</span><span class="hud-rail-label">TOP</span>';

  const pctEl = readout.querySelector('.hud-rail-pct');
  const labelEl = readout.querySelector('.hud-rail-label');

  track.appendChild(fill);
  track.appendChild(thumb);
  rail.appendChild(track);
  rail.appendChild(readout);
  document.body.appendChild(rail);

  const LANDMARK_MAP = [
    { selector: '#hero', label: 'HERO' },
    { selector: '#origins', label: 'FOCUS' },
    { selector: '#projects', label: 'PROJECTS' },
    { selector: '#experience', label: 'EXPERIENCE' },
    { selector: '#stack', label: 'STACK' },
    { selector: '#halftone-showcase', label: 'PORTRAIT' },
    { selector: '.site-footer', label: 'FOOTER' }
  ];

  const SUBPAGE_MAP = [
    { selector: '.hero-title', label: 'OVERVIEW' },
    { selector: '.detail-card.wide', label: 'ARCHITECTURE' },
    { selector: '.video-section', label: 'DEMO' },
    { selector: '.contributors-section', label: 'TEAM' },
    { selector: '.bottom-left', label: 'SPECS' }
  ];

  let nodes = [];
  let waypoints = [];
  let idleTimer = null;
  let isDragging = false;
  let ticking = false;

  function clamp01(v) {
    return Math.max(0, Math.min(1, v));
  }

  function getMaxScroll() {
    return Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  }

  function buildWaypoints() {
    nodes.forEach((n) => n.el.remove());
    nodes = [];
    waypoints = [];

    const maxScroll = getMaxScroll();
    if (maxScroll < 80) {
      rail.classList.add('is-hidden');
      return;
    }
    rail.classList.remove('is-hidden');

    const isMain = !!document.getElementById('hero');
    const sourceMap = isMain ? LANDMARK_MAP : SUBPAGE_MAP;

    sourceMap.forEach((item) => {
      const target = document.querySelector(item.selector);
      if (!target) return;
      const top = Math.max(0, Math.min(maxScroll, target.getBoundingClientRect().top + window.scrollY));
      const pct = (top / maxScroll) * 100;
      waypoints.push({ target, label: item.label, top, pct });
    });

    // Deduplicate nodes clustered too close vertically (< 6%)
    const filtered = [];
    waypoints.sort((a, b) => a.pct - b.pct).forEach((wp) => {
      const prev = filtered[filtered.length - 1];
      if (!prev || Math.abs(wp.pct - prev.pct) >= 6) {
        filtered.push(wp);
      }
    });
    waypoints = filtered;

    waypoints.forEach((wp) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'hud-rail-node';
      btn.style.top = `${wp.pct.toFixed(2)}%`;
      btn.setAttribute('aria-label', `Jump to ${wp.label}`);

      const tip = document.createElement('span');
      tip.className = 'hud-rail-node-tip';
      tip.textContent = wp.label;
      btn.appendChild(tip);

      btn.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
      });
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        wp.target.scrollIntoView({ behavior: prefersReducedMotion ? 'auto' : 'smooth', block: 'start' });
      });

      track.appendChild(btn);
      nodes.push({ el: btn, wp });
    });
  }

  function updateRail() {
    ticking = false;
    const maxScroll = getMaxScroll();
    if (maxScroll < 80) {
      rail.classList.add('is-hidden');
      return;
    }
    rail.classList.remove('is-hidden');

    const ratio = clamp01(window.scrollY / maxScroll);
    const pct = ratio * 100;

    fill.style.height = `${pct.toFixed(2)}%`;
    thumb.style.top = `${pct.toFixed(2)}%`;
    readout.style.top = `${Math.max(6, Math.min(94, pct)).toFixed(2)}%`;

    const pctRounded = Math.round(pct);
    rail.setAttribute('aria-valuenow', String(pctRounded));
    if (pctEl) pctEl.textContent = `${String(pctRounded).padStart(2, '0')}%`;

    let activeLabel = pctRounded < 3 ? 'TOP' : (pctRounded > 96 ? 'END' : 'SCROLL');
    const scrollCenter = window.scrollY + window.innerHeight * 0.28;
    for (let i = 0; i < waypoints.length; i++) {
      if (scrollCenter >= waypoints[i].top) {
        activeLabel = waypoints[i].label;
      }
    }
    if (labelEl) labelEl.textContent = activeLabel;

    nodes.forEach(({ el, wp }) => {
      el.classList.toggle('is-passed', pct + 1.5 >= wp.pct);
    });
  }

  function requestRailUpdate() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(updateRail);
    }
  }

  function scrubToPointer(clientY) {
    const rect = track.getBoundingClientRect();
    const ratio = clamp01((clientY - rect.top) / Math.max(1, rect.height));
    const maxScroll = getMaxScroll();
    window.scrollTo({ top: ratio * maxScroll, behavior: 'instant' });
    requestRailUpdate();
  }

  track.addEventListener('pointerdown', (e) => {
    if (e.target && e.target.closest && e.target.closest('.hud-rail-node')) return;
    isDragging = true;
    rail.classList.add('is-dragging');
    try {
      track.setPointerCapture(e.pointerId);
    } catch (_) {}
    scrubToPointer(e.clientY);
  });

  track.addEventListener('pointermove', (e) => {
    if (!isDragging) return;
    scrubToPointer(e.clientY);
  });

  const endDrag = (e) => {
    if (!isDragging) return;
    isDragging = false;
    rail.classList.remove('is-dragging');
    try {
      track.releasePointerCapture(e.pointerId);
    } catch (_) {}
  };
  track.addEventListener('pointerup', endDrag);
  track.addEventListener('pointercancel', endDrag);

  rail.addEventListener('keydown', (e) => {
    const step = window.innerHeight * 0.25;
    if (e.key === 'ArrowDown' || e.key === 'PageDown') {
      e.preventDefault();
      window.scrollBy({ top: e.key === 'PageDown' ? window.innerHeight * 0.85 : step, behavior: 'smooth' });
    } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
      e.preventDefault();
      window.scrollBy({ top: -(e.key === 'PageUp' ? window.innerHeight * 0.85 : step), behavior: 'smooth' });
    } else if (e.key === 'Home') {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (e.key === 'End') {
      e.preventDefault();
      window.scrollTo({ top: getMaxScroll(), behavior: 'smooth' });
    }
  });

  window.addEventListener('scroll', () => {
    rail.classList.add('is-scrolling');
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => rail.classList.remove('is-scrolling'), 900);
    requestRailUpdate();
  }, { passive: true });

  window.addEventListener('resize', () => {
    buildWaypoints();
    requestRailUpdate();
  }, { passive: true });

  window.addEventListener('load', () => {
    buildWaypoints();
    requestRailUpdate();
  });

  // Recompute if filter tabs resize #projects height
  document.addEventListener('click', (e) => {
    if (e.target && e.target.closest && e.target.closest('.filter-tab')) {
      setTimeout(() => {
        buildWaypoints();
        requestRailUpdate();
      }, 480);
    }
  });

  buildWaypoints();
  updateRail();
})();

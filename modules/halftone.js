/**
 * Exponential Scale Dot Matrix -> Halftone Portrait Morph
 * Mirroring 00:20-00:27: 4 -> 64 -> 1,024 -> 2,000+ zoom-out resolving into Arka's halftone portrait.
 */
const THEME_ACCENT_HEX = {
  cyan: '#00f0ff',
  amber: '#ffb000',
  green: '#00ff66',
  mono: '#ffffff'
};

function getAccentColor() {
  const theme = (typeof document !== 'undefined' && document.documentElement.getAttribute('data-theme')) || 'cyan';
  return THEME_ACCENT_HEX[theme] || '#00f0ff';
}

function lerp(a, b, t) {
  return a + (b - a) * t;
}

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(edge0, edge1, x) {
  const t = clamp01((x - edge0) / (edge1 - edge0));
  return t * t * (3 - 2 * t);
}

export function initHalftoneShowcase() {
  const section = document.getElementById('halftone-showcase');
  const canvas = document.getElementById('halftone-canvas');
  if (!section || !canvas) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const counterNumEl = document.getElementById('halftone-counter-num');
  const counterSubEl = document.getElementById('halftone-counter-sub');
  const counterWrapEl = document.getElementById('halftone-counter-box');
  const finaleWrapEl = document.getElementById('halftone-finale-copy');

  const isMobile = window.innerWidth <= 768;
  const GRID_N = isMobile ? 32 : 44; // 32x32=1024 on mobile, 44x44=1936 on desktop
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Normalized luminance buffer [0..1] for each cell
  const portraitLum = new Float32Array(GRID_N * GRID_N);
  // Seed a clean fallback gradient silhouette before image loads
  for (let y = 0; y < GRID_N; y++) {
    for (let x = 0; x < GRID_N; x++) {
      const nx = (x / (GRID_N - 1)) * 2 - 1;
      const ny = (y / (GRID_N - 1)) * 2 - 1;
      const d = Math.hypot(nx * 1.15, ny * 0.9 + 0.1);
      portraitLum[y * GRID_N + x] = d < 0.72 ? clamp01((0.72 - d) * 1.2) : 0.04;
    }
  }

  // Sample pixel brightness from hero-photo.webp once
  const img = new Image();
  img.src = 'images/hero-photo.webp';
  img.onload = () => {
    try {
      const off = document.createElement('canvas');
      off.width = GRID_N;
      off.height = GRID_N;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;

      octx.fillStyle = '#000000';
      octx.fillRect(0, 0, GRID_N, GRID_N);

      // Crop nicely around upper portrait & shoulders
      const sw = img.naturalWidth;
      const sh = img.naturalHeight;
      const cropSize = Math.min(sw, sh * 0.85);
      const sx = (sw - cropSize) * 0.5;
      const sy = sh * 0.04;

      octx.drawImage(img, sx, sy, cropSize, cropSize, 0, 0, GRID_N, GRID_N);
      const data = octx.getImageData(0, 0, GRID_N, GRID_N).data;

      for (let i = 0; i < GRID_N * GRID_N; i++) {
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];
        const a = data[i * 4 + 3] / 255;
        const lum = ((0.299 * r + 0.587 * g + 0.114 * b) / 255) * a;
        // Lift facial midtones while filtering dark background noise
        const boosted = lum < 0.07 ? 0.025 : Math.pow(clamp01((lum - 0.04) / 0.78), 0.72);
        portraitLum[i] = boosted;
      }
      renderFrame(currentProgress);
    } catch (_) {}
  };

  let canvasSize = 460;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    const rect = canvas.parentElement.getBoundingClientRect();
    canvasSize = Math.max(240, Math.min(540, Math.floor(Math.min(rect.width, rect.height || rect.width))));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvasSize * dpr;
    canvas.height = canvasSize * dpr;
    canvas.style.width = `${canvasSize}px`;
    canvas.style.height = `${canvasSize}px`;
  }

  let currentProgress = reducedMotion ? 1 : 0;

  // Choose one signature coordinate for the highlighted --accent dot (bottom-right quadrant)
  const ACCENT_CELL_X = Math.floor(GRID_N * 0.72);
  const ACCENT_CELL_Y = Math.floor(GRID_N * 0.74);

  function updateHUDLabels(p) {
    if (!counterNumEl || !counterSubEl || !counterWrapEl || !finaleWrapEl) return;

    if (p < 0.24) {
      counterNumEl.textContent = '4';
      counterSubEl.textContent = 'core domains';
    } else if (p < 0.48) {
      counterNumEl.textContent = '64';
      counterSubEl.textContent = 'hardware & software modules';
    } else if (p < 0.68) {
      counterNumEl.textContent = '1,024';
      counterSubEl.textContent = 'sensor & telemetry signals';
    } else {
      counterNumEl.textContent = '2,000+';
      counterSubEl.textContent = 'commits & engineering hours';
    }

    const morphT = smoothstep(0.70, 0.90, p);
    counterWrapEl.style.opacity = String(1 - morphT);
    counterWrapEl.style.transform = `translateY(${(-morphT * 18).toFixed(1)}px) scale(${(1 - morphT * 0.08).toFixed(3)})`;
    finaleWrapEl.style.opacity = String(morphT);
    finaleWrapEl.style.transform = `translateY(${((1 - morphT) * 20).toFixed(1)}px)`;
    finaleWrapEl.style.pointerEvents = morphT > 0.5 ? 'auto' : 'none';
  }

  function renderFrame(progress) {
    currentProgress = progress;
    updateHUDLabels(progress);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasSize, canvasSize);

    const accentHex = getAccentColor();

    // Exponential zoom factor: visible grid count goes from ~2 -> GRID_N
    // Map progress [0..0.72] exponentially from 2 visible rows up to GRID_N visible rows
    const zoomPhase = clamp01(progress / 0.72);
    const visibleCols = 2 * Math.pow(GRID_N / 2, zoomPhase);
    const cellSpacing = canvasSize / visibleCols;

    // Morph factor from uniform grid dots -> luminance-driven halftone portrait
    const morphPhase = smoothstep(0.68, 0.94, progress);

    // Offset so the grid stays centered around ACCENT_CELL when zoomed in,
    // transitioning smoothly to frame the entire GRID_N x GRID_N portrait
    const portraitOriginX = 0;
    const portraitOriginY = 0;
    const zoomedCenterX = ACCENT_CELL_X * cellSpacing - canvasSize * 0.68;
    const zoomedCenterY = ACCENT_CELL_Y * cellSpacing - canvasSize * 0.68;

    const gridOffsetX = lerp(zoomedCenterX, portraitOriginX, smoothstep(0.18, 0.68, progress));
    const gridOffsetY = lerp(zoomedCenterY, portraitOriginY, smoothstep(0.18, 0.68, progress));

    // Base dot radius relative to spacing
    const uniformRadius = Math.max(1.2, cellSpacing * 0.19);
    const maxPortraitRadius = cellSpacing * 0.42;

    for (let gy = 0; gy < GRID_N; gy++) {
      const py = gy * cellSpacing - gridOffsetY + cellSpacing * 0.5;
      if (py < -cellSpacing || py > canvasSize + cellSpacing) continue;

      for (let gx = 0; gx < GRID_N; gx++) {
        const px = gx * cellSpacing - gridOffsetX + cellSpacing * 0.5;
        if (px < -cellSpacing || px > canvasSize + cellSpacing) continue;

        const isAccent = gx === ACCENT_CELL_X && gy === ACCENT_CELL_Y;
        const lum = portraitLum[gy * GRID_N + gx];
        const portraitRadius = lum <= 0.04 ? 0.55 : lerp(0.8, maxPortraitRadius, lum);

        const r = isAccent
          ? Math.max(2.8, lerp(uniformRadius * 1.15, cellSpacing * 0.42, morphPhase))
          : lerp(uniformRadius, portraitRadius, morphPhase);

        if (r < 0.45) continue;

        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);

        if (isAccent) {
          ctx.fillStyle = accentHex;
          ctx.shadowColor = accentHex;
          ctx.shadowBlur = 12;
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
          const alpha = lerp(0.75, lum < 0.08 ? 0.14 : 0.94, morphPhase);
          ctx.fillStyle = `rgba(240, 237, 232, ${alpha.toFixed(2)})`;
          ctx.fill();
        }
      }
    }

    ctx.restore();
  }

  resizeCanvas();
  renderFrame(reducedMotion ? 1 : 0);

  if (reducedMotion) {
    window.addEventListener('themechange', () => renderFrame(1));
    window.addEventListener('resize', () => {
      resizeCanvas();
      renderFrame(1);
    });
    return;
  }

  let isVisible = false;
  let ticking = false;

  function computeAndDraw() {
    ticking = false;
    if (!isVisible && window.innerWidth > 960) return;
    const rect = section.getBoundingClientRect();
    const scrollable = Math.max(1, section.offsetHeight - window.innerHeight);

    let p;
    if (window.innerWidth <= 960) {
      // On mobile (non-sticky compact layout), smoothly map section entering viewport
      const travel = window.innerHeight + section.offsetHeight * 0.5;
      p = clamp01((window.innerHeight - rect.top) / travel);
    } else {
      p = clamp01(-rect.top / scrollable);
    }

    renderFrame(p);
  }

  function requestUpdate() {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(computeAndDraw);
    }
  }

  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        isVisible = entry.isIntersecting;
        if (isVisible) requestUpdate();
      });
    }, { threshold: 0.01 });
    io.observe(section);
  } else {
    isVisible = true;
  }

  window.addEventListener('scroll', requestUpdate, { passive: true });
  window.addEventListener('resize', () => {
    resizeCanvas();
    requestUpdate();
  }, { passive: true });
  window.addEventListener('themechange', () => renderFrame(currentProgress));
}

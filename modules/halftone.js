/**
 * Full-Bleed Exponential Scale Dot Matrix -> High-Contrast Halftone Portrait Morph
 * Spans the entire viewport section (100% width x 100vh) and resolves into a tight,
 * contrast-enhanced halftone headshot sampled from images/hero-photo.webp.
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

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const PORTRAIT_RES = 64; // High-res headshot luminance lookup grid

  // Normalized luminance [0..1] + foreground presence [0..1]
  const portraitLum = new Float32Array(PORTRAIT_RES * PORTRAIT_RES);
  const portraitMask = new Float32Array(PORTRAIT_RES * PORTRAIT_RES);

  // Fallback silhouette until image loads
  for (let y = 0; y < PORTRAIT_RES; y++) {
    for (let x = 0; x < PORTRAIT_RES; x++) {
      const nx = (x / (PORTRAIT_RES - 1)) * 2 - 1;
      const ny = (y / (PORTRAIT_RES - 1)) * 2 - 1;
      const d = Math.hypot(nx * 1.15, ny * 0.95);
      portraitLum[y * PORTRAIT_RES + x] = d < 0.72 ? clamp01((0.72 - d) * 1.2) : 0;
      portraitMask[y * PORTRAIT_RES + x] = d < 0.75 ? 1 : 0;
    }
  }

  // Sample tight head-and-collar crop from hero-photo.webp with local edge enhancement
  const img = new Image();
  img.src = 'images/hero-photo.webp';
  img.onload = () => {
    try {
      const off = document.createElement('canvas');
      off.width = PORTRAIT_RES;
      off.height = PORTRAIT_RES;
      const octx = off.getContext('2d', { willReadFrequently: true });
      if (!octx) return;

      octx.fillStyle = '#000000';
      octx.fillRect(0, 0, PORTRAIT_RES, PORTRAIT_RES);

      const sw = img.naturalWidth;
      const sh = img.naturalHeight;
      // Tight crop focusing strictly on head, hair, glasses, beard, and upper collar
      const sx = sw * 0.25;
      const sy = sh * 0.005;
      const cropW = sw * 0.50;
      const cropH = sh * 0.48;

      octx.drawImage(img, sx, sy, cropW, cropH, 0, 0, PORTRAIT_RES, PORTRAIT_RES);
      const data = octx.getImageData(0, 0, PORTRAIT_RES, PORTRAIT_RES).data;

      const rawLum = new Float32Array(PORTRAIT_RES * PORTRAIT_RES);
      const fgSamples = [];

      for (let i = 0; i < PORTRAIT_RES * PORTRAIT_RES; i++) {
        const r = data[i * 4];
        const g = data[i * 4 + 1];
        const b = data[i * 4 + 2];
        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        rawLum[i] = lum;
        // Background in hero-photo.webp is pure black (< 0.04)
        const isFg = lum > 0.045;
        portraitMask[i] = isFg ? 1 : 0;
        if (isFg) fgSamples.push(lum);
      }

      // Compute foreground 5th and 95th percentile to stretch facial contrast cleanly
      fgSamples.sort((a, b) => a - b);
      const pLow = fgSamples[Math.floor(fgSamples.length * 0.06)] ?? 0.06;
      const pHigh = fgSamples[Math.floor(fgSamples.length * 0.94)] ?? 0.85;
      const span = Math.max(0.15, pHigh - pLow);

      // Normalize + apply 3x3 unsharp local contrast so glasses rims, eyes, beard & hair separate crisply
      const norm = new Float32Array(PORTRAIT_RES * PORTRAIT_RES);
      for (let i = 0; i < rawLum.length; i++) {
        if (!portraitMask[i]) {
          norm[i] = 0;
        } else {
          norm[i] = clamp01((rawLum[i] - pLow) / span);
        }
      }

      for (let y = 0; y < PORTRAIT_RES; y++) {
        for (let x = 0; x < PORTRAIT_RES; x++) {
          const idx = y * PORTRAIT_RES + x;
          if (!portraitMask[idx]) {
            portraitLum[idx] = 0;
            continue;
          }

          let sum = 0;
          let cnt = 0;
          for (let dy = -1; dy <= 1; dy++) {
            for (let dx = -1; dx <= 1; dx++) {
              const ny = y + dy;
              const nx = x + dx;
              if (nx >= 0 && nx < PORTRAIT_RES && ny >= 0 && ny < PORTRAIT_RES) {
                sum += norm[ny * PORTRAIT_RES + nx];
                cnt++;
              }
            }
          }
          const avg = sum / cnt;
          // Unsharp enhancement + subtle floor lift inside head silhouette so dark hair outlines stay visible
          const sharpened = clamp01(norm[idx] + 0.7 * (norm[idx] - avg));
          portraitLum[idx] = clamp01(0.16 + sharpened * 0.84);
        }
      }

      renderFrame(currentProgress);
    } catch (_) {}
  };

  let canvasW = window.innerWidth;
  let canvasH = window.innerHeight;
  let dpr = Math.min(window.devicePixelRatio || 1, 2);

  function resizeCanvas() {
    const parent = canvas.parentElement;
    const rect = parent ? parent.getBoundingClientRect() : { width: window.innerWidth, height: window.innerHeight };
    canvasW = Math.max(320, Math.floor(rect.width || window.innerWidth));
    canvasH = Math.max(420, Math.floor(rect.height || window.innerHeight));
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = canvasW * dpr;
    canvas.height = canvasH * dpr;
    canvas.style.width = `${canvasW}px`;
    canvas.style.height = `${canvasH}px`;
  }

  let currentProgress = reducedMotion ? 1 : 0;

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

    const morphT = smoothstep(0.68, 0.88, p);
    counterWrapEl.style.opacity = String(1 - morphT);
    counterWrapEl.style.transform = `translate(-50%, calc(-50% - ${(morphT * 18).toFixed(1)}px)) scale(${(1 - morphT * 0.08).toFixed(3)})`;
    finaleWrapEl.style.opacity = String(morphT);
    finaleWrapEl.style.transform = `translateY(${((1 - morphT) * 20).toFixed(1)}px)`;
    finaleWrapEl.style.pointerEvents = morphT > 0.5 ? 'auto' : 'none';
  }

  function samplePortraitAt(nx, ny) {
    if (nx < 0 || nx > 1 || ny < 0 || ny > 1) return { lum: 0, mask: 0 };
    const fx = nx * (PORTRAIT_RES - 1);
    const fy = ny * (PORTRAIT_RES - 1);
    const x0 = Math.floor(fx);
    const y0 = Math.floor(fy);
    const x1 = Math.min(PORTRAIT_RES - 1, x0 + 1);
    const y1 = Math.min(PORTRAIT_RES - 1, y0 + 1);
    const tx = fx - x0;
    const ty = fy - y0;

    const i00 = y0 * PORTRAIT_RES + x0;
    const i10 = y0 * PORTRAIT_RES + x1;
    const i01 = y1 * PORTRAIT_RES + x0;
    const i11 = y1 * PORTRAIT_RES + x1;

    const lum = lerp(lerp(portraitLum[i00], portraitLum[i10], tx), lerp(portraitLum[i01], portraitLum[i11], tx), ty);
    const mask = lerp(lerp(portraitMask[i00], portraitMask[i10], tx), lerp(portraitMask[i01], portraitMask[i11], tx), ty);
    return { lum, mask };
  }

  function renderFrame(progress) {
    currentProgress = progress;
    updateHUDLabels(progress);

    ctx.save();
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, canvasW, canvasH);

    const accentHex = getAccentColor();
    const isNarrow = canvasW <= 960;

    // Target full-screen fine dot grid spacing (~12px on desktop, ~11px on mobile)
    const targetSpacing = isNarrow ? 11 : 12;
    const targetCols = Math.ceil(canvasW / targetSpacing);

    // Exponential camera zoom-out: visible horizontal dot columns grow from 3 -> targetCols
    const zoomPhase = clamp01(progress / 0.70);
    const visibleCols = 3 * Math.pow(targetCols / 3, zoomPhase);
    const cellSpacing = canvasW / visibleCols;
    const visibleRows = Math.ceil(canvasH / cellSpacing) + 2;
    const colsCount = Math.ceil(visibleCols) + 2;

    // Center the grid neatly around viewport center
    const originX = (canvasW - (colsCount - 2) * cellSpacing) * 0.5;
    const originY = (canvasH - (visibleRows - 2) * cellSpacing) * 0.5;

    const morphPhase = smoothstep(0.66, 0.94, progress);

    // Portrait framing box in final morphed state
    const portraitSize = isNarrow ? Math.min(canvasW * 0.85, canvasH * 0.52) : Math.min(canvasW * 0.52, canvasH * 0.78);
    const portraitLeft = isNarrow ? (canvasW - portraitSize) * 0.5 : canvasW * 0.63 - portraitSize * 0.5;
    const portraitTop = isNarrow ? canvasH * 0.08 : canvasH * 0.50 - portraitSize * 0.5;

    // Signature accent dot coordinates (near lower-right of active viewport)
    const accentCol = Math.floor((colsCount - 2) * 0.74);
    const accentRow = Math.floor((visibleRows - 2) * 0.76);

    const uniformRadius = Math.max(1.25, Math.min(cellSpacing * 0.21, 34));
    const maxPortraitRadius = cellSpacing * 0.45;
    const ambientBgRadius = Math.max(0.85, cellSpacing * 0.08);

    for (let gy = -1; gy < visibleRows; gy++) {
      const py = originY + gy * cellSpacing;
      if (py < -cellSpacing || py > canvasH + cellSpacing) continue;

      for (let gx = -1; gx < colsCount; gx++) {
        const px = originX + gx * cellSpacing;
        if (px < -cellSpacing || px > canvasW + cellSpacing) continue;

        const isAccent = gx === accentCol && gy === accentRow;

        let targetR = ambientBgRadius;
        let alpha = lerp(0.75, 0.16, morphPhase);

        if (morphPhase > 0.001) {
          const nx = (px - portraitLeft) / portraitSize;
          const ny = (py - portraitTop) / portraitSize;
          if (nx >= 0 && nx <= 1 && ny >= 0 && ny <= 1) {
            const { lum, mask } = samplePortraitAt(nx, ny);
            if (mask > 0.2) {
              targetR = lerp(ambientBgRadius, maxPortraitRadius * lum, mask);
              alpha = lerp(0.75, lerp(0.22, 0.96, lum), morphPhase);
            }
          }
        }

        const r = isAccent
          ? Math.max(3.2, lerp(uniformRadius * 1.15, cellSpacing * 0.42, morphPhase))
          : lerp(uniformRadius, targetR, morphPhase);

        if (r < 0.35) continue;

        ctx.beginPath();
        ctx.arc(px, py, r, 0, Math.PI * 2);

        if (isAccent) {
          ctx.fillStyle = accentHex;
          ctx.shadowColor = accentHex;
          ctx.shadowBlur = 14;
          ctx.fill();
          ctx.shadowBlur = 0;
        } else {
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
      const travel = window.innerHeight + section.offsetHeight * 0.35;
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

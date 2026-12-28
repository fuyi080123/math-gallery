import { getWebGLDpr, onStableResize } from './viewportUtils.js';

// =========================================================================
// Exact Complex Riemann Zeta Evaluator via Euler-Maclaurin Summation
// Valid across the entire Critical Strip σ ∈ [0.05, 0.95], t ∈ [0, 55]
// Accuracy < 1e-6 at all first 10 non-trivial zeros.
// =========================================================================
const EM_N = 32;
const BERNOULLI_COEFFS = [
  1 / 12,
  -1 / 720,
  1 / 30240,
  -1 / 1209600,
  1 / 47900160,
  -691 / 1307674368000,
];

// Precompute ln(n) for n = 1..EM_N
const LN_TABLE = new Float64Array(EM_N + 1);
for (let i = 1; i <= EM_N; i++) LN_TABLE[i] = Math.log(i);

export const RIEMANN_ZEROS = [
  14.134725,
  21.022040,
  25.010858,
  30.424876,
  32.935062,
  37.586178,
  40.918719,
  43.327073,
  48.005151,
  49.773832,
];

export function evalZeta(sigma, t) {
  let re = 0;
  let im = 0;

  // 1. Direct finite sum: Σ_{n=1}^{N-1} n^{-s}
  for (let n = 1; n < EM_N; n++) {
    const ln = LN_TABLE[n];
    const mag = Math.exp(-sigma * ln);
    const ang = -t * ln;
    re += mag * Math.cos(ang);
    im += mag * Math.sin(ang);
  }

  // N^{-s}
  const lnN = LN_TABLE[EM_N];
  const nMag = Math.exp(-sigma * lnN);
  const nAng = -t * lnN;
  const nRe = nMag * Math.cos(nAng);
  const nIm = nMag * Math.sin(nAng);

  // 2. Integral term: N^{1-s} / (s - 1) = N * N^{-s} / ((σ - 1) + i t)
  const sm1Re = sigma - 1;
  const sm1Im = t;
  const denom = sm1Re * sm1Re + sm1Im * sm1Im + 1e-18;
  const numRe = EM_N * nRe;
  const numIm = EM_N * nIm;
  re += (numRe * sm1Re + numIm * sm1Im) / denom;
  im += (numIm * sm1Re - numRe * sm1Im) / denom;

  // 3. Half boundary term: 0.5 * N^{-s}
  re += 0.5 * nRe;
  im += 0.5 * nIm;

  // 4. Euler-Maclaurin asymptotic correction terms
  // term_k = (B_{2k} / (2k)!) * [s(s+1)...(s+2k-2)] * N^{-(s + 2k - 1)}
  const invN = 1 / EM_N;
  const invN2 = invN * invN;

  // Start with p = s * N^{-(s+1)}
  let pRe = (sigma * nRe - t * nIm) * invN;
  let pIm = (sigma * nIm + t * nRe) * invN;

  for (let k = 0; k < BERNOULLI_COEFFS.length; k++) {
    const c = BERNOULLI_COEFFS[k];
    re += c * pRe;
    im += c * pIm;

    if (k + 1 < BERNOULLI_COEFFS.length) {
      // Multiply p by (s + 2k + 1)(s + 2k + 2) / N^2
      const a1 = sigma + (2 * k + 1);
      const a2 = sigma + (2 * k + 2);
      // first multiply by (a1 + i t)
      const t1Re = pRe * a1 - pIm * t;
      const t1Im = pRe * t + pIm * a1;
      // then multiply by (a2 + i t) * invN2
      pRe = (t1Re * a2 - t1Im * t) * invN2;
      pIm = (t1Re * t + t1Im * a2) * invN2;
    }
  }

  return { re, im, mag: Math.hypot(re, im) };
}

export class ZetaSpiralLabCanvas {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    this.onChange = opts.onChange || (() => {});
    this.onSnap = opts.onSnap || (() => {});

    this.sigma = 0.5;
    this.tCurrent = 14.134725;
    this.tMax = 52.0;
    this.sweeping = false;
    this.sweepSpeed = 2.6;
    this.showFullGhost = true;
    this.showOriginGlow = true;

    this.w = 720;
    this.h = 460;
    this.dirty = true;
    this.draggingScrub = false;

    // Cached full trajectory for current sigma (steps of 0.05 -> 1041 points)
    this.sampleStep = 0.05;
    this.cachedSigma = -1;
    this.trailPoints = [];

    this.resize();
    onStableResize(() => this.resize());
    this.bindEvents();
    this.rebuildTrail();
    this.emit();
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = getWebGLDpr(1.75, 1.5);
    this.w = Math.max(280, Math.floor(rect.width));
    this.h = Math.max(260, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dirty = true;
  }

  markDirty() {
    this.dirty = true;
  }

  rebuildTrail() {
    if (Math.abs(this.cachedSigma - this.sigma) < 1e-6) return;
    this.cachedSigma = this.sigma;
    const count = Math.floor(this.tMax / this.sampleStep) + 1;
    this.trailPoints = new Array(count);
    for (let i = 0; i < count; i++) {
      const tau = i * this.sampleStep;
      const z = evalZeta(this.sigma, tau);
      this.trailPoints[i] = { t: tau, re: z.re, im: z.im };
    }
    this.dirty = true;
  }

  setSigma(s) {
    const clamped = Math.max(0.15, Math.min(0.85, s));
    const snapped = Math.abs(clamped - 0.5) < 0.015 ? 0.5 : clamped;
    if (snapped === 0.5 && this.sigma !== 0.5) this.onSnap();
    this.sigma = snapped;
    this.rebuildTrail();
    this.emit();
  }

  setT(t) {
    this.tCurrent = Math.max(0, Math.min(this.tMax, t));
    this.dirty = true;
    this.emit();
  }

  jumpToZero(tZero) {
    this.sweeping = false;
    this.sigma = 0.5;
    this.rebuildTrail();
    this.tCurrent = tZero;
    this.onSnap();
    this.dirty = true;
    this.emit();
  }

  toggleSweep() {
    this.sweeping = !this.sweeping;
    if (this.sweeping && this.tCurrent >= this.tMax - 0.2) {
      this.tCurrent = 0;
    }
    this.dirty = true;
    this.emit();
    return this.sweeping;
  }

  bindEvents() {
    const updateFromPointer = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      // Right-hand strip (or horizontal drag) scrubs t when dragging on the strip
      if (this.dragMode === 'strip') {
        const padT = 36;
        const padB = 42;
        const frac = 1 - Math.max(0, Math.min(1, (py - padT) / Math.max(1, this.h - padT - padB)));
        this.setT(frac * this.tMax);
      } else if (this.dragMode === 'sigma') {
        const stripX0 = this.w - 88;
        const stripW = 62;
        const frac = Math.max(0, Math.min(1, (px - stripX0) / stripW));
        this.setSigma(0.15 + frac * 0.70);
      }
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      if (px >= this.w - 102) {
        this.sweeping = false;
        this.dragMode = e.shiftKey ? 'sigma' : 'strip';
        this.draggingScrub = true;
        this.canvas.setPointerCapture(e.pointerId);
        updateFromPointer(e);
      } else {
        // Click main complex plane to toggle sweep or nudge sigma toward 0.5
        const cx = (this.w - 106) * 0.48;
        const cy = this.h * 0.52;
        if (Math.hypot(px - cx, e.clientY - rect.top - cy) < 28) {
          this.setSigma(0.5);
        }
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.draggingScrub) return;
      updateFromPointer(e);
    });

    const release = () => {
      this.draggingScrub = false;
      this.dragMode = null;
    };
    this.canvas.addEventListener('pointerup', release);
    this.canvas.addEventListener('pointercancel', release);
  }

  emit() {
    const z = evalZeta(this.sigma, this.tCurrent);
    let nearestZero = RIEMANN_ZEROS[0];
    let minD = Infinity;
    for (const tz of RIEMANN_ZEROS) {
      const d = Math.abs(this.tCurrent - tz);
      if (d < minD) {
        minD = d;
        nearestZero = tz;
      }
    }
    const atZero = z.mag < 0.06;
    this.onChange({
      sigma: this.sigma,
      t: this.tCurrent,
      re: z.re,
      im: z.im,
      mag: z.mag,
      atZero,
      nearestZero,
      sweeping: this.sweeping,
    });
  }

  render(dt = 0.016) {
    if (this.sweeping) {
      this.tCurrent += dt * this.sweepSpeed;
      if (this.tCurrent >= this.tMax) {
        this.tCurrent = this.tMax;
        this.sweeping = false;
      }
      this.dirty = true;
      this.emit();
    }

    if (!this.dirty || !this.ctx) return;
    this.dirty = false;

    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);

    // Subtle drafting alabaster card surface
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, w, h);

    const stripPanelW = w > 520 ? 104 : 76;
    const planeW = w - stripPanelW;
    const cx = planeW * 0.44;
    const cy = h * 0.52;
    const scale = Math.min(planeW * 0.135, h * 0.145);

    const toX = (re) => cx + re * scale;
    const toY = (im) => cy - im * scale;

    // 1. Complex plane architectural grid & concentric modulus rings
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.055)';
    ctx.lineWidth = 1;
    for (let g = -4; g <= 5; g++) {
      const gx = toX(g);
      if (gx > 12 && gx < planeW - 8) {
        ctx.beginPath();
        ctx.moveTo(gx, 14);
        ctx.lineTo(gx, h - 14);
        ctx.stroke();
      }
      const gy = toY(g);
      if (gy > 14 && gy < h - 14) {
        ctx.beginPath();
        ctx.moveTo(12, gy);
        ctx.lineTo(planeW - 8, gy);
        ctx.stroke();
      }
    }

    // Concentric modulus circles |ζ| = 1, 2, 3
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.08)';
    ctx.setLineDash([3, 4]);
    for (let r = 1; r <= 3; r++) {
      ctx.beginPath();
      ctx.arc(cx, cy, r * scale, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.setLineDash([]);

    // Principal Real & Imaginary axes
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.22)';
    ctx.lineWidth = 1.1;
    ctx.beginPath();
    ctx.moveTo(14, cy);
    ctx.lineTo(planeW - 10, cy);
    ctx.moveTo(cx, 16);
    ctx.lineTo(cx, h - 16);
    ctx.stroke();

    ctx.fillStyle = 'rgba(9, 12, 18, 0.45)';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText('Re(ζ)', planeW - 44, cy - 8);
    ctx.fillText('Im(ζ)', cx + 8, 28);

    // 2. Origin (0, 0) Precision Target Reticle
    const curZ = evalZeta(this.sigma, this.tCurrent);
    const nearZero = curZ.mag < 0.09;
    if (this.showOriginGlow) {
      ctx.strokeStyle = nearZero ? 'rgba(0, 47, 167, 0.72)' : 'rgba(196, 40, 71, 0.42)';
      ctx.lineWidth = nearZero ? 1.8 : 1.1;
      ctx.beginPath();
      ctx.arc(cx, cy, nearZero ? 15 : 10, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = nearZero ? '#002FA7' : '#C42847';
      ctx.beginPath();
      ctx.arc(cx, cy, 3.2, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '500 9.5px "JetBrains Mono", monospace';
      ctx.fillStyle = nearZero ? '#002FA7' : 'rgba(196, 40, 71, 0.8)';
      ctx.fillText('ORIGIN (0, 0)', cx + 14, cy + 16);
    }

    // 3. Optional Full Ghost Trajectory up to tMax
    const pts = this.trailPoints;
    if (this.showFullGhost && pts.length > 1) {
      ctx.save();
      ctx.beginPath();
      ctx.rect(8, 8, planeW - 16, h - 16);
      ctx.clip();

      ctx.strokeStyle = Math.abs(this.sigma - 0.5) < 0.005
        ? 'rgba(0, 47, 167, 0.13)'
        : 'rgba(196, 40, 71, 0.14)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const px = toX(pts[i].re);
        const py = toY(pts[i].im);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
      ctx.restore();
    }

    // 4. Active Luminous Trajectory from τ = 0 to tCurrent
    const maxIdx = Math.min(pts.length - 1, Math.floor(this.tCurrent / this.sampleStep));
    const onCritical = Math.abs(this.sigma - 0.5) < 0.005;

    ctx.save();
    ctx.beginPath();
    ctx.rect(8, 8, planeW - 16, h - 16);
    ctx.clip();

    if (maxIdx >= 1) {
      // Soft trail body
      ctx.strokeStyle = onCritical ? '#002FA7' : '#C42847';
      ctx.lineWidth = 1.9;
      ctx.beginPath();
      for (let i = 0; i <= maxIdx; i++) {
        const px = toX(pts[i].re);
        const py = toY(pts[i].im);
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineTo(toX(curZ.re), toY(curZ.im));
      ctx.stroke();

      // Recent segment highlight (last 3.5 units of t)
      const tailStart = Math.max(0, maxIdx - Math.floor(3.5 / this.sampleStep));
      ctx.strokeStyle = onCritical ? '#2558FF' : '#E03B5A';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      for (let i = tailStart; i <= maxIdx; i++) {
        const px = toX(pts[i].re);
        const py = toY(pts[i].im);
        if (i === tailStart) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.lineTo(toX(curZ.re), toY(curZ.im));
      ctx.stroke();
    }

    // Vector radius from origin to current ζ(s)
    const curX = toX(curZ.re);
    const curY = toY(curZ.im);
    ctx.strokeStyle = onCritical ? 'rgba(0, 47, 167, 0.35)' : 'rgba(196, 40, 71, 0.35)';
    ctx.lineWidth = 1;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(curX, curY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active Point Marker
    ctx.fillStyle = onCritical ? '#002FA7' : '#C42847';
    ctx.beginPath();
    ctx.arc(curX, curY, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.restore();

    // 5. Right Side-Panel: Vertical Critical Strip (0 < Re(s) < 1) Scrubber
    const panelX = planeW + 8;
    const panelW = stripPanelW - 18;
    const padT = 36;
    const padB = 42;
    const stripH = h - padT - padB;

    ctx.fillStyle = 'rgba(243, 244, 246, 0.9)';
    ctx.fillRect(panelX, padT, panelW, stripH);
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.14)';
    ctx.lineWidth = 1;
    ctx.strokeRect(panelX, padT, panelW, stripH);

    // Critical line Re(s) = 0.5 inside strip
    const midStripX = panelX + panelW * 0.5;
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.55)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(midStripX, padT);
    ctx.lineTo(midStripX, padT + stripH);
    ctx.stroke();
    ctx.setLineDash([]);

    // Known non-trivial zeros ticks on Re(s) = 0.5
    for (const tz of RIEMANN_ZEROS) {
      if (tz > this.tMax) continue;
      const zy = padT + stripH * (1 - tz / this.tMax);
      const isHit = Math.abs(this.tCurrent - tz) < 0.25 && onCritical;
      ctx.fillStyle = isHit ? '#2558FF' : 'rgba(0, 47, 167, 0.65)';
      ctx.beginPath();
      ctx.arc(midStripX, zy, isHit ? 4 : 2.3, 0, Math.PI * 2);
      ctx.fill();
    }

    // Current s = σ + it crosshair in strip
    const sx = panelX + ((this.sigma - 0.15) / 0.70) * panelW;
    const sy = padT + stripH * (1 - this.tCurrent / this.tMax);
    ctx.strokeStyle = onCritical ? '#002FA7' : '#C42847';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.moveTo(panelX, sy);
    ctx.lineTo(panelX + panelW, sy);
    ctx.stroke();

    ctx.fillStyle = onCritical ? '#002FA7' : '#C42847';
    ctx.beginPath();
    ctx.arc(sx, sy, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Strip headers & footers
    ctx.fillStyle = 'rgba(9, 12, 18, 0.56)';
    ctx.font = '500 9px "JetBrains Mono", monospace';
    ctx.fillText('STRIP s', panelX + 2, padT - 10);
    ctx.fillText('σ=½', midStripX - 10, padT + stripH + 15);
    ctx.fillText(`t=${this.tCurrent.toFixed(1)}`, panelX + 2, padT + stripH + 29);

    // Top-left live status stamp
    ctx.fillStyle = onCritical ? '#002FA7' : '#C42847';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText(
      `s = ${this.sigma.toFixed(2)} + ${this.tCurrent.toFixed(2)}i   |ζ(s)| = ${curZ.mag.toFixed(4)}`,
      16,
      24
    );
    if (nearZero && onCritical) {
      ctx.fillStyle = '#002FA7';
      ctx.fillText('● NON-TRIVIAL ZERO LOCKED', 16, 40);
    } else if (!onCritical) {
      ctx.fillStyle = '#C42847';
      ctx.fillText('OFF CRITICAL LINE · ORIGIN MISSED', 16, 40);
    }
  }
}

import { getHitRadius } from './viewportUtils.js';

/**
 * Shared Base Class for 6 Dirty-Flagged 2D Probability & Statistics Plates
 * Enforces 120fps idle = 0ms budget + Solemn Klein Blue optical resonance pulse.
 */
class BaseProbPlate {
  constructor(canvas, { onChange, onSnap } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = onChange || (() => {});
    this.onSnap = onSnap || (() => {});
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.dirty = true;
    this.resonance = 0;

    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    if (rect.width < 10 || rect.height < 10) return;
    this.width = rect.width;
    this.height = rect.height;
    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    this.dirty = true;
  }

  markDirty() {
    this.dirty = true;
  }

  triggerResonance() {
    this.resonance = 1.0;
    this.dirty = true;
  }

  drawResonance(cx, cy) {
    if (this.resonance <= 0.005) return;
    const ctx = this.ctx;
    const progress = 1 - this.resonance;
    const maxR = Math.min(this.width, this.height) * 0.45;
    const rad = 18 + progress * maxR;
    ctx.save();
    ctx.strokeStyle = `rgba(0, 47, 167, ${(this.resonance * 0.72).toFixed(3)})`;
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(cx, cy, rad, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = `rgba(37, 88, 255, ${(this.resonance * 0.34).toFixed(3)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, rad * 0.68, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  render(dt) {
    if (this.width < 10 || this.height < 10) {
      this.resize();
      if (this.width < 10) return;
    }
    let pulsing = false;
    if (this.resonance > 0.004) {
      this.resonance *= Math.exp(-2.4 * dt);
      pulsing = true;
    } else {
      this.resonance = 0;
    }
    if (!this.dirty && !pulsing) return;
    this.dirty = false;
    this.draw(dt);
    this.drawResonance(this.width * 0.5, this.height * 0.5);
  }
}

// =========================================================================
// PLATE 01 · Law of Large Numbers (大数定律)
// =========================================================================
export class LawOfLargeNumbersCanvas extends BaseProbPlate {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.trueP = 0.5;
    this.total = 0;
    this.heads = 0;
    this.history = []; // [{n, freq}]
    this.draggingP = false;

    this.bindEvents();
    this.addTrials(18);
  }

  setTrueP(p) {
    this.trueP = Math.max(0.1, Math.min(0.9, p));
    this.reset();
    this.addTrials(15);
  }

  reset() {
    this.total = 0;
    this.heads = 0;
    this.history = [];
    this.dirty = true;
    this.emit();
  }

  addTrials(count) {
    const stepStore = count > 100 ? Math.max(1, Math.floor(count / 80)) : 1;
    for (let i = 0; i < count; i++) {
      this.total++;
      if (Math.random() < this.trueP) this.heads++;
      if (i % stepStore === 0 || i === count - 1) {
        this.history.push({ n: this.total, freq: this.heads / this.total });
      }
    }
    if (this.history.length > 420) {
      // Keep clean downsampled curve
      const next = [];
      const stride = this.history.length / 360;
      for (let k = 0; k < 360; k++) next.push(this.history[Math.floor(k * stride)]);
      next.push(this.history[this.history.length - 1]);
      this.history = next;
    }
    this.dirty = true;
    this.emit();
  }

  emit() {
    const freq = this.total > 0 ? this.heads / this.total : 0;
    const err = Math.abs(freq - this.trueP);
    this.onChange({ n: this.total, trueP: this.trueP, freq, err });
  }

  bindEvents() {
    const box = () => ({ x0: 48, y0: 36, w: Math.max(10, this.width - 76), h: Math.max(10, this.height - 78) });
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sy = e.clientY - rect.top;
      const b = box();
      const py = b.y0 + (1 - this.trueP) * b.h;
      if (Math.abs(sy - py) < getHitRadius(e, 20)) {
        this.draggingP = true;
        this.canvas.setPointerCapture(e.pointerId);
      } else {
        this.addTrials(40);
        this.onSnap();
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sy = e.clientY - rect.top;
      const b = box();
      if (!this.draggingP) {
        const py = b.y0 + (1 - this.trueP) * b.h;
        this.canvas.style.cursor = Math.abs(sy - py) < 18 ? 'ns-resize' : 'pointer';
        return;
      }
      const p = Math.max(0.15, Math.min(0.85, Math.round((1 - (sy - b.y0) / b.h) * 20) / 20));
      if (Math.abs(p - this.trueP) > 0.001) {
        this.trueP = p;
        this.onSnap();
        this.reset();
        this.addTrials(20);
      }
    });
    const up = () => { this.draggingP = false; };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
  }

  draw() {
    const ctx = this.ctx;
    const padL = 48, padR = 28, padT = 36, padB = 42;
    const w = this.width - padL - padR;
    const h = this.height - padT - padB;
    const x0 = padL, y0 = padT, baseY = y0 + h;

    ctx.clearRect(0, 0, this.width, this.height);

    // Grid
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let k = 0; k <= 4; k++) {
      const py = y0 + (h * k) / 4;
      ctx.moveTo(x0, py);
      ctx.lineTo(x0 + w, py);
    }
    ctx.stroke();

    // Y labels
    ctx.fillStyle = '#586174';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'right';
    for (let k = 0; k <= 4; k++) {
      const v = 1 - k * 0.25;
      ctx.fillText(v.toFixed(2), x0 - 8, y0 + (h * k) / 4 + 3);
    }

    const maxN = Math.max(50, this.total);
    const nToX = (n) => x0 + (n / maxN) * w;
    const pToY = (p) => y0 + (1 - Math.max(0, Math.min(1, p))) * h;

    // Translucent ±1/√n convergence funnel
    ctx.beginPath();
    const steps = 80;
    for (let i = 0; i <= steps; i++) {
      const n = Math.max(2, (i / steps) * maxN);
      const band = Math.sqrt((this.trueP * (1 - this.trueP)) / n) * 1.96;
      const px = nToX(n);
      const py = pToY(this.trueP + band);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    for (let i = steps; i >= 0; i--) {
      const n = Math.max(2, (i / steps) * maxN);
      const band = Math.sqrt((this.trueP * (1 - this.trueP)) / n) * 1.96;
      ctx.lineTo(nToX(n), pToY(this.trueP - band));
    }
    ctx.closePath();
    ctx.fillStyle = 'rgba(0, 47, 167, 0.075)';
    ctx.fill();

    // True probability horizontal line p (draggable)
    const trueY = pToY(this.trueP);
    ctx.strokeStyle = '#002FA7';
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.moveTo(x0, trueY);
    ctx.lineTo(x0 + w, trueY);
    ctx.stroke();
    ctx.setLineDash([]);

    // Handle on left for dragging p
    ctx.fillStyle = '#ffffff';
    ctx.strokeStyle = '#002FA7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(x0 + 12, trueY, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#002FA7';
    ctx.textAlign = 'left';
    ctx.fillText(`TRUE p = ${this.trueP.toFixed(2)}`, x0 + 24, trueY - 7);

    // Running empirical frequency path
    if (this.history.length > 1) {
      ctx.beginPath();
      this.history.forEach((pt, idx) => {
        const px = nToX(pt.n);
        const py = pToY(pt.freq);
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.strokeStyle = '#0B0E15';
      ctx.lineWidth = 2;
      ctx.stroke();

      const last = this.history[this.history.length - 1];
      const lx = nToX(last.n);
      const ly = pToY(last.freq);
      ctx.fillStyle = Math.abs(last.freq - this.trueP) <= 0.025 ? '#002FA7' : '#C42847';
      ctx.beginPath();
      ctx.arc(lx, ly, 4.5, 0, Math.PI * 2);
      ctx.fill();
    }

    // Bottom axis
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.25)';
    ctx.beginPath();
    ctx.moveTo(x0, baseY);
    ctx.lineTo(x0 + w, baseY);
    ctx.stroke();

    ctx.fillStyle = '#586174';
    ctx.textAlign = 'center';
    ctx.fillText(`N = ${this.total} TRIALS (CLICK CANVAS TO FIRE +40)`, x0 + w * 0.5, baseY + 24);
    ctx.restore();
  }
}

// =========================================================================
// PLATE 02 · Central Limit Theorem (中心极限定理)
// =========================================================================
export class CentralLimitCanvas extends BaseProbPlate {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.parentType = 'ushape'; // 'ushape' | 'skewed' | 'uniform'
    this.sampleN = 1;
    this.bins = new Array(36).fill(0);
    this.recompute();
  }

  setParent(type) {
    this.parentType = type;
    this.recompute();
  }

  setSampleN(n) {
    this.sampleN = Math.max(1, Math.min(30, Math.round(n)));
    this.recompute();
  }

  sampleOne() {
    const u = Math.random();
    if (this.parentType === 'ushape') {
      // Arcsine / U-shaped bimodal chaos in [0, 1]
      return 0.5 - 0.5 * Math.cos(Math.PI * u);
    }
    if (this.parentType === 'skewed') {
      // Heavily right-skewed exponential-like truncated in [0, 1]
      return Math.pow(u, 3.2);
    }
    return u;
  }

  getParentStats() {
    if (this.parentType === 'ushape') return { mu: 0.5, sigma: Math.sqrt(0.125) };
    if (this.parentType === 'skewed') return { mu: 1 / 4.2, sigma: Math.sqrt(1 / 7.4 - (1 / 4.2) ** 2) };
    return { mu: 0.5, sigma: Math.sqrt(1 / 12) };
  }

  recompute() {
    const B = 36;
    const counts = new Array(B).fill(0);
    const trials = 3200;
    const n = this.sampleN;

    for (let t = 0; t < trials; t++) {
      let s = 0;
      for (let k = 0; k < n; k++) s += this.sampleOne();
      const mean = s / n;
      const idx = Math.min(B - 1, Math.max(0, Math.floor(mean * B)));
      counts[idx]++;
    }
    this.bins = counts.map((c) => c / (trials * (1 / B))); // normalized density
    this.dirty = true;
    const st = this.getParentStats();
    this.onChange({
      parentType: this.parentType,
      n: this.sampleN,
      se: st.sigma / Math.sqrt(this.sampleN),
    });
  }

  draw() {
    const ctx = this.ctx;
    const padL = 36, padR = 26, padT = 38, padB = 40;
    const w = this.width - padL - padR;
    const h = this.height - padT - padB;
    const x0 = padL, y0 = padT, baseY = y0 + h;

    ctx.clearRect(0, 0, this.width, this.height);

    const st = this.getParentStats();
    const se = st.sigma / Math.sqrt(this.sampleN);
    const peakGauss = 1 / (se * Math.sqrt(2 * Math.PI));
    const maxD = Math.max(2.2, ...this.bins, peakGauss) * 1.15;

    ctx.save();
    // Histogram bars of sample means
    const B = this.bins.length;
    const bw = w / B;
    for (let i = 0; i < B; i++) {
      const bh = (this.bins[i] / maxD) * h;
      ctx.fillStyle = this.sampleN >= 16 ? 'rgba(0, 47, 167, 0.22)' : 'rgba(11, 14, 21, 0.14)';
      ctx.strokeStyle = this.sampleN >= 16 ? 'rgba(0, 47, 167, 0.58)' : 'rgba(11, 14, 21, 0.35)';
      ctx.lineWidth = 1;
      ctx.fillRect(x0 + i * bw + 1, baseY - bh, bw - 2, bh);
      ctx.strokeRect(x0 + i * bw + 1, baseY - bh, bw - 2, bh);
    }

    // Theoretical Normal Bell Overlay N(μ, σ²/n)
    ctx.beginPath();
    const steps = 160;
    for (let i = 0; i <= steps; i++) {
      const x = i / steps;
      const g = Math.exp(-0.5 * ((x - st.mu) / se) ** 2) / (se * Math.sqrt(2 * Math.PI));
      const px = x0 + x * w;
      const py = baseY - (g / maxD) * h;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#002FA7';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Axis
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.25)';
    ctx.beginPath();
    ctx.moveTo(x0, baseY);
    ctx.lineTo(x0 + w, baseY);
    ctx.stroke();

    ctx.fillStyle = '#002FA7';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText(`SAMPLE MEAN DISTRIBUTION  X̄ₙ  (n = ${this.sampleN}, SE = ${se.toFixed(3)})`, x0, y0 - 12);
    ctx.restore();
  }
}

// =========================================================================
// PLATE 03 · Bayes' Theorem Geometric Area Square (贝叶斯面积直觉)
// =========================================================================
export class BayesSquareCanvas extends BaseProbPlate {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.prior = 0.25;     // P(H)
    this.tpr = 0.95;       // P(E | H) sensitivity
    this.fpr = 0.10;       // P(E | ~H) false positive rate
    this.dragging = null;  // 'prior' | 'tpr' | 'fpr'

    this.bindEvents();
    this.emit();
  }

  setParams({ prior, tpr, fpr }) {
    if (prior !== undefined) this.prior = Math.max(0.02, Math.min(0.95, prior));
    if (tpr !== undefined) this.tpr = Math.max(0.1, Math.min(0.99, tpr));
    if (fpr !== undefined) this.fpr = Math.max(0.01, Math.min(0.8, fpr));
    this.dirty = true;
    this.emit();
  }

  getPosterior() {
    const tp = this.prior * this.tpr;
    const fp = (1 - this.prior) * this.fpr;
    return tp / Math.max(1e-9, tp + fp);
  }

  emit() {
    this.onChange({
      prior: this.prior,
      tpr: this.tpr,
      fpr: this.fpr,
      posterior: this.getPosterior(),
    });
  }

  getSquare() {
    const s = Math.min(this.width - 110, this.height - 96);
    const size = Math.max(120, s);
    return {
      x: (this.width - size) * 0.5,
      y: (this.height - size) * 0.5 + 6,
      size,
    };
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const sq = this.getSquare();
      const splitX = sq.x + this.prior * sq.size;
      const tprY = sq.y + (1 - this.tpr) * sq.size;
      const fprY = sq.y + (1 - this.fpr) * sq.size;
      const r = getHitRadius(e, 20);

      if (Math.abs(sx - splitX) < r && sy >= sq.y - 10 && sy <= sq.y + sq.size + 10) {
        this.dragging = 'prior';
      } else if (sx < splitX && Math.abs(sy - tprY) < r) {
        this.dragging = 'tpr';
      } else if (sx > splitX && Math.abs(sy - fprY) < r) {
        this.dragging = 'fpr';
      }
      if (this.dragging) this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const sq = this.getSquare();
      const splitX = sq.x + this.prior * sq.size;

      if (!this.dragging) {
        const tprY = sq.y + (1 - this.tpr) * sq.size;
        const fprY = sq.y + (1 - this.fpr) * sq.size;
        if (Math.abs(sx - splitX) < 16) this.canvas.style.cursor = 'ew-resize';
        else if ((sx < splitX && Math.abs(sy - tprY) < 16) || (sx > splitX && Math.abs(sy - fprY) < 16)) {
          this.canvas.style.cursor = 'ns-resize';
        } else {
          this.canvas.style.cursor = 'default';
        }
        return;
      }

      if (this.dragging === 'prior') {
        this.prior = Math.max(0.02, Math.min(0.92, Math.round(((sx - sq.x) / sq.size) * 100) / 100));
      } else if (this.dragging === 'tpr') {
        this.tpr = Math.max(0.1, Math.min(0.99, Math.round((1 - (sy - sq.y) / sq.size) * 100) / 100));
      } else if (this.dragging === 'fpr') {
        this.fpr = Math.max(0.01, Math.min(0.75, Math.round((1 - (sy - sq.y) / sq.size) * 100) / 100));
      }
      this.dirty = true;
      this.emit();
    });

    const up = () => {
      if (this.dragging) this.onSnap();
      this.dragging = null;
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
  }

  draw() {
    const ctx = this.ctx;
    const sq = this.getSquare();
    ctx.clearRect(0, 0, this.width, this.height);

    const wH = this.prior * sq.size;
    const wNot = sq.size - wH;
    const hTP = this.tpr * sq.size;
    const hFP = this.fpr * sq.size;
    const splitX = sq.x + wH;

    ctx.save();
    // Base unit square background
    ctx.fillStyle = '#F3F4F6';
    ctx.fillRect(sq.x, sq.y, sq.size, sq.size);

    // True Positive Area (Klein Blue — H & E)
    ctx.fillStyle = 'rgba(0, 47, 167, 0.78)';
    ctx.fillRect(sq.x, sq.y + sq.size - hTP, wH, hTP);

    // False Positive Area (Crimson — ~H & E)
    ctx.fillStyle = 'rgba(196, 40, 71, 0.62)';
    ctx.fillRect(splitX, sq.y + sq.size - hFP, wNot, hFP);

    // Outer frame
    ctx.strokeStyle = '#0B0E15';
    ctx.lineWidth = 1.6;
    ctx.strokeRect(sq.x, sq.y, sq.size, sq.size);

    // Draggable vertical Prior P(H) line
    ctx.strokeStyle = '#0B0E15';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(splitX, sq.y);
    ctx.lineTo(splitX, sq.y + sq.size);
    ctx.stroke();

    // Handles
    const drawBead = (bx, by, col) => {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = col;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(bx, by, 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    };
    drawBead(splitX, sq.y + sq.size * 0.5, '#0B0E15');
    drawBead(sq.x + wH * 0.5, sq.y + sq.size - hTP, '#002FA7');
    drawBead(splitX + wNot * 0.5, sq.y + sq.size - hFP, '#C42847');

    // Architectural annotations
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillStyle = '#002FA7';
    ctx.fillText(`PRIOR P(H) = ${(this.prior * 100).toFixed(0)}%`, sq.x + Math.max(46, wH * 0.5), sq.y - 12);
    ctx.fillStyle = '#586174';
    ctx.fillText(`P(¬H) = ${((1 - this.prior) * 100).toFixed(0)}%`, splitX + Math.max(46, wNot * 0.5), sq.y - 12);

    const post = this.getPosterior();
    ctx.fillStyle = '#002FA7';
    ctx.fillText(
      `POSTERIOR P(H | E) = BLUE / (BLUE + RED) = ${(post * 100).toFixed(1)}%`,
      sq.x + sq.size * 0.5,
      sq.y + sq.size + 24
    );
    ctx.restore();
  }
}

// =========================================================================
// PLATE 04 · Ordinary Least Squares Regression (最小二乘残差正方形)
// =========================================================================
export class LeastSquaresCanvas extends BaseProbPlate {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.points = [
      { x: -2.4, y: -1.3 },
      { x: -1.5, y: -0.9 },
      { x: -0.6, y: 0.1 },
      { x: 0.4, y: 0.2 },
      { x: 1.3, y: 1.2 },
      { x: 2.2, y: 1.5 },
    ];
    // Manual line y = slope * x + intercept (intentionally tilted away from OLS initially)
    this.slope = 0.15;
    this.intercept = 0.55;
    this.dragTarget = null; // { type: 'point', idx } | { type: 'left' | 'right' }

    this.bindEvents();
    this.emit();
  }

  computeOLS() {
    const n = this.points.length;
    let sx = 0, sy = 0;
    for (const p of this.points) { sx += p.x; sy += p.y; }
    const mx = sx / n, my = sy / n;
    let num = 0, den = 0;
    for (const p of this.points) {
      num += (p.x - mx) * (p.y - my);
      den += (p.x - mx) * (p.x - mx);
    }
    const b1 = den > 1e-6 ? num / den : 0;
    const b0 = my - b1 * mx;
    let olsSse = 0;
    let curSse = 0;
    for (const p of this.points) {
      olsSse += (p.y - (b1 * p.x + b0)) ** 2;
      curSse += (p.y - (this.slope * p.x + this.intercept)) ** 2;
    }
    return { b1, b0, olsSse, curSse };
  }

  snapToOLS() {
    const { b1, b0 } = this.computeOLS();
    this.slope = b1;
    this.intercept = b0;
    this.dirty = true;
    this.emit();
  }

  resetSkewed() {
    this.points = [
      { x: -2.4, y: -1.3 },
      { x: -1.5, y: -0.9 },
      { x: -0.6, y: 0.1 },
      { x: 0.4, y: 0.2 },
      { x: 1.3, y: 1.2 },
      { x: 2.2, y: 1.5 },
    ];
    this.slope = 0.15;
    this.intercept = 0.55;
    this.dirty = true;
    this.emit();
  }

  emit() {
    const ols = this.computeOLS();
    this.onChange({
      slope: this.slope,
      intercept: this.intercept,
      sse: ols.curSse,
      olsSse: ols.olsSse,
      ratio: ols.curSse / Math.max(1e-5, ols.olsSse),
    });
  }

  toScreen(x, y) {
    const s = Math.min(this.width, this.height) / 6.6;
    return [this.width * 0.5 + x * s, this.height * 0.5 - y * s, s];
  }

  toWorld(sx, sy) {
    const s = Math.min(this.width, this.height) / 6.6;
    return [(sx - this.width * 0.5) / s, (this.height * 0.5 - sy) / s];
  }

  bindEvents() {
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const sx = e.clientX - rect.left;
      const sy = e.clientY - rect.top;
      const r = getHitRadius(e, 20);

      // Line endpoints at x = -2.8 and x = +2.8
      const [lx, ly] = this.toScreen(-2.8, this.slope * -2.8 + this.intercept);
      const [rx, ry] = this.toScreen(2.8, this.slope * 2.8 + this.intercept);
      if (Math.hypot(sx - lx, sy - ly) < r) {
        this.dragTarget = { type: 'left' };
      } else if (Math.hypot(sx - rx, sy - ry) < r) {
        this.dragTarget = { type: 'right' };
      } else {
        for (let i = 0; i < this.points.length; i++) {
          const [px, py] = this.toScreen(this.points[i].x, this.points[i].y);
          if (Math.hypot(sx - px, sy - py) < r) {
            this.dragTarget = { type: 'point', idx: i };
            break;
          }
        }
      }
      if (this.dragTarget) this.canvas.setPointerCapture(e.pointerId);
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (!this.dragTarget) return;
      const rect = this.canvas.getBoundingClientRect();
      const [wx, wy] = this.toWorld(e.clientX - rect.left, e.clientY - rect.top);
      const cy = Math.max(-2.6, Math.min(2.6, wy));

      if (this.dragTarget.type === 'point') {
        const pt = this.points[this.dragTarget.idx];
        pt.x = Math.max(-2.7, Math.min(2.7, wx));
        pt.y = cy;
      } else if (this.dragTarget.type === 'left') {
        const rightY = this.slope * 2.8 + this.intercept;
        this.slope = (rightY - cy) / 5.6;
        this.intercept = 0.5 * (rightY + cy);
      } else if (this.dragTarget.type === 'right') {
        const leftY = this.slope * -2.8 + this.intercept;
        this.slope = (cy - leftY) / 5.6;
        this.intercept = 0.5 * (cy + leftY);
      }
      this.dirty = true;
      this.emit();
    });

    const up = () => {
      if (this.dragTarget) this.onSnap();
      this.dragTarget = null;
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const ols = this.computeOLS();

    ctx.save();
    // Subtle coordinate grid
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let g = -3; g <= 3; g++) {
      const [x1, y1] = this.toScreen(g, -3);
      const [x2, y2] = this.toScreen(g, 3);
      ctx.moveTo(x1, y1); ctx.lineTo(x2, y2);
      const [hx1, hy1] = this.toScreen(-3, g);
      const [hx2, hy2] = this.toScreen(3, g);
      ctx.moveTo(hx1, hy1); ctx.lineTo(hx2, hy2);
    }
    ctx.stroke();

    // Faint optimal OLS dashed reference line
    const [ox1, oy1] = this.toScreen(-3.1, ols.b1 * -3.1 + ols.b0);
    const [ox2, oy2] = this.toScreen(3.1, ols.b1 * 3.1 + ols.b0);
    ctx.strokeStyle = 'rgba(0, 47, 167, 0.3)';
    ctx.setLineDash([5, 5]);
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(ox1, oy1);
    ctx.lineTo(ox2, oy2);
    ctx.stroke();
    ctx.setLineDash([]);

    // Residual Squares (literal geometric visualization of Σ eᵢ²)
    const isNearOpt = ols.curSse / Math.max(1e-5, ols.olsSse) <= 1.04;
    for (const pt of this.points) {
      const yHat = this.slope * pt.x + this.intercept;
      const [px, py] = this.toScreen(pt.x, pt.y);
      const [, hy] = this.toScreen(pt.x, yHat);
      const side = py - hy;
      const absS = Math.abs(side);

      ctx.fillStyle = isNearOpt ? 'rgba(0, 47, 167, 0.14)' : 'rgba(196, 40, 71, 0.13)';
      ctx.strokeStyle = isNearOpt ? 'rgba(0, 47, 167, 0.55)' : 'rgba(196, 40, 71, 0.52)';
      ctx.lineWidth = 1;
      const topY = Math.min(py, hy);
      ctx.fillRect(px, topY, absS, absS);
      ctx.strokeRect(px, topY, absS, absS);
    }

    // Active User Regression Line
    const [lx, ly] = this.toScreen(-2.8, this.slope * -2.8 + this.intercept);
    const [rx, ry] = this.toScreen(2.8, this.slope * 2.8 + this.intercept);
    ctx.strokeStyle = '#002FA7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(lx, ly);
    ctx.lineTo(rx, ry);
    ctx.stroke();

    // Line drag handles
    for (const [hx, hy] of [[lx, ly], [rx, ry]]) {
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#002FA7';
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.arc(hx, hy, 7.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    }

    // Draggable scatter points
    for (const pt of this.points) {
      const [px, py] = this.toScreen(pt.x, pt.y);
      ctx.fillStyle = '#0B0E15';
      ctx.beginPath();
      ctx.arc(px, py, 5, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// =========================================================================
// PLATE 05 · 95% Confidence Intervals (置信区间的真正含义)
// =========================================================================
export class ConfidenceIntervalCanvas extends BaseProbPlate {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.sampleSize = 25;
    this.intervals = [];
    this.totalDrawn = 0;
    this.totalHits = 0;

    this.drawBatch(18);
    this.canvas.addEventListener('pointerdown', () => {
      this.drawBatch(20);
      this.onSnap();
    });
  }

  setSampleSize(n) {
    this.sampleSize = Math.max(5, Math.min(100, Math.round(n)));
    this.reset();
    this.drawBatch(18);
  }

  reset() {
    this.intervals = [];
    this.totalDrawn = 0;
    this.totalHits = 0;
    this.dirty = true;
    this.emit();
  }

  drawBatch(count = 20) {
    // True population N(0, 1); draw sample mean & exact 95% z-interval
    const se = 1 / Math.sqrt(this.sampleSize);
    const margin = 1.96 * se;
    for (let k = 0; k < count; k++) {
      // Box-Muller sample mean ~ N(0, se^2)
      const u1 = Math.max(1e-6, Math.random());
      const u2 = Math.random();
      const xbar = Math.sqrt(-2 * Math.log(u1)) * Math.cos(2 * Math.PI * u2) * se;
      const lo = xbar - margin;
      const hi = xbar + margin;
      const hit = lo <= 0 && hi >= 0;
      this.totalDrawn++;
      if (hit) this.totalHits++;
      this.intervals.push({ xbar, lo, hi, hit });
    }
    if (this.intervals.length > 28) {
      this.intervals = this.intervals.slice(-28);
    }
    this.dirty = true;
    this.emit();
  }

  emit() {
    const rate = this.totalDrawn > 0 ? this.totalHits / this.totalDrawn : 0;
    this.onChange({
      n: this.sampleSize,
      drawn: this.totalDrawn,
      hits: this.totalHits,
      misses: this.totalDrawn - this.totalHits,
      rate,
    });
  }

  draw() {
    const ctx = this.ctx;
    const padL = 32, padR = 32, padT = 36, padB = 34;
    const w = this.width - padL - padR;
    const h = this.height - padT - padB;
    const cx = padL + w * 0.5;
    const span = 1.8; // x in [-1.8, +1.8]
    const xToPx = (x) => cx + (x / span) * (w * 0.5);

    ctx.clearRect(0, 0, this.width, this.height);
    ctx.save();

    // True population mean μ = 0 vertical spine
    ctx.strokeStyle = '#0B0E15';
    ctx.setLineDash([5, 4]);
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(cx, padT);
    ctx.lineTo(cx, padT + h);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#0B0E15';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText('TRUE MEAN μ', cx, padT - 12);

    // Draw stacked 95% confidence interval bars
    const rows = Math.max(1, this.intervals.length);
    const dy = h / 28;
    this.intervals.forEach((iv, idx) => {
      const y = padT + (idx + 0.5) * dy;
      const x1 = xToPx(iv.lo);
      const x2 = xToPx(iv.hi);
      const xm = xToPx(iv.xbar);
      const col = iv.hit ? '#002FA7' : '#C42847';

      ctx.strokeStyle = col;
      ctx.lineWidth = iv.hit ? 1.6 : 2.3;
      ctx.beginPath();
      ctx.moveTo(x1, y);
      ctx.lineTo(x2, y);
      // End caps
      ctx.moveTo(x1, y - 3.5); ctx.lineTo(x1, y + 3.5);
      ctx.moveTo(x2, y - 3.5); ctx.lineTo(x2, y + 3.5);
      ctx.stroke();

      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(xm, y, 2.6, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.fillStyle = '#586174';
    ctx.fillText(`SHOWING LATEST ${rows} INTERVALS · BLUE = CAPTURES μ · RED = MISS`, cx, padT + h + 20);
    ctx.restore();
  }
}

// =========================================================================
// PLATE 06 · Monte Carlo Estimation of π (蒙特卡洛几何求 π)
// =========================================================================
export class MonteCarloPiCanvas extends BaseProbPlate {
  constructor(canvas, opts) {
    super(canvas, opts);
    this.pts = [];
    this.inside = 0;
    this.total = 0;

    this.drop(60);
    this.canvas.addEventListener('pointerdown', () => {
      this.drop(150);
      this.onSnap();
    });
  }

  reset() {
    this.pts = [];
    this.inside = 0;
    this.total = 0;
    this.dirty = true;
    this.emit();
  }

  drop(count = 200) {
    for (let i = 0; i < count; i++) {
      const x = Math.random();
      const y = Math.random();
      const hit = x * x + y * y <= 1;
      this.total++;
      if (hit) this.inside++;
      if (this.pts.length < 3500) {
        this.pts.push([x, y, hit ? 1 : 0]);
      }
    }
    this.dirty = true;
    this.emit();
  }

  emit() {
    const piEst = this.total > 0 ? (4 * this.inside) / this.total : 0;
    this.onChange({
      total: this.total,
      inside: this.inside,
      piEst,
      err: Math.abs(piEst - Math.PI),
    });
  }

  draw() {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);
    const size = Math.max(120, Math.min(this.width - 80, this.height - 84));
    const sx = (this.width - size) * 0.5;
    const sy = (this.height - size) * 0.5 - 4;

    ctx.save();
    // Square & Quarter-Circle Sector
    ctx.fillStyle = 'rgba(0, 47, 167, 0.045)';
    ctx.beginPath();
    ctx.moveTo(sx, sy + size);
    ctx.arc(sx, sy + size, size, -Math.PI / 2, 0);
    ctx.closePath();
    ctx.fill();

    // Dart points
    for (let i = 0; i < this.pts.length; i++) {
      const [x, y, hit] = this.pts[i];
      ctx.fillStyle = hit ? 'rgba(0, 47, 167, 0.72)' : 'rgba(196, 40, 71, 0.45)';
      ctx.fillRect(sx + x * size - 1.3, sy + (1 - y) * size - 1.3, 2.6, 2.6);
    }

    // Architectural Quarter-Circle Arc & Outer Unit Square
    ctx.strokeStyle = '#002FA7';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.arc(sx, sy + size, size, -Math.PI / 2, 0);
    ctx.stroke();

    ctx.strokeStyle = '#0B0E15';
    ctx.lineWidth = 1.4;
    ctx.strokeRect(sx, sy, size, size);

    const piEst = this.total > 0 ? (4 * this.inside) / this.total : 0;
    ctx.fillStyle = '#002FA7';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.fillText(
      `π̂ = 4 × (${this.inside} / ${this.total}) = ${piEst.toFixed(4)}   [TRUE π = 3.1416]`,
      sx + size * 0.5,
      sy + size + 24
    );
    ctx.restore();
  }
}

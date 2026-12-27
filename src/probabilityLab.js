import { getHitRadius } from './viewportUtils.js';

/**
 * ACT IV · Distribution Caliper Lab (Applied Statistics Studio)
 * Supports Normal N(μ, σ²), Student-t (ν), Chi-Square χ²(k), and Exponential (λ).
 * Visitors drag two precision Klein Blue vertical calipers [a, b] directly on the curve
 * to shade and compute exact P(a <= X <= b) in real time, with PDF / CDF toggle.
 */

// Lanczos log-gamma for exact Student-t and Chi-Square densities
function logGamma(z) {
  const g = 7;
  const p = [
    0.99999999999980993, 676.5203681218851, -1259.1392167224028,
    771.32342877765313, -176.61502916214059, 12.507343278686905,
    -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7,
  ];
  if (z < 0.5) return Math.log(Math.PI / Math.sin(Math.PI * z)) - logGamma(1 - z);
  z -= 1;
  let x = p[0];
  for (let i = 1; i < g + 2; i++) x += p[i] / (z + i);
  const t = z + g + 0.5;
  return 0.5 * Math.log(2 * Math.PI) + (z + 0.5) * Math.log(t) - t + Math.log(x);
}

const DISTRIBUTIONS = {
  normal: {
    name: 'Normal N(μ, σ²)',
    domain: [-5, 5],
    p1: { label: 'MEAN μ', min: -2.2, max: 2.2, step: 0.1, def: 0 },
    p2: { label: 'STD DEV σ', min: 0.4, max: 2.2, step: 0.05, def: 1.0 },
    defaultCalipers: [-1.0, 1.0],
    pdf: (x, mu, sig) => Math.exp(-0.5 * ((x - mu) / sig) ** 2) / (sig * Math.sqrt(2 * Math.PI)),
    stats: (mu, sig) => ({ mean: mu, sd: sig }),
  },
  student: {
    name: 'Student-t (ν)',
    domain: [-5, 5],
    p1: { label: 'DEGREES OF FREEDOM ν', min: 1, max: 30, step: 1, def: 3 },
    p2: { label: 'SCALE s', min: 0.5, max: 1.8, step: 0.05, def: 1.0 },
    defaultCalipers: [-1.96, 1.96],
    pdf: (x, nu, s) => {
      const z = x / s;
      const c = Math.exp(logGamma((nu + 1) / 2) - logGamma(nu / 2)) / (Math.sqrt(nu * Math.PI) * s);
      return c * Math.pow(1 + (z * z) / nu, -(nu + 1) / 2);
    },
    stats: (nu, s) => ({ mean: nu > 1 ? 0 : NaN, sd: nu > 2 ? s * Math.sqrt(nu / (nu - 2)) : Infinity }),
  },
  chisq: {
    name: 'Chi-Square χ²(k)',
    domain: [0, 16],
    p1: { label: 'DEGREES OF FREEDOM k', min: 1, max: 10, step: 1, def: 4 },
    p2: { label: 'DISPLAY SCALE', min: 1, max: 1, step: 1, def: 1, hidden: true },
    defaultCalipers: [1.0, 7.8],
    pdf: (x, k) => {
      if (x <= 0.001) return k === 1 ? 0.8 : k === 2 ? 0.5 : 0;
      const halfK = k / 2;
      return Math.exp((halfK - 1) * Math.log(x) - x / 2 - halfK * Math.log(2) - logGamma(halfK));
    },
    stats: (k) => ({ mean: k, sd: Math.sqrt(2 * k) }),
  },
  exp: {
    name: 'Exponential Exp(λ)',
    domain: [0, 8],
    p1: { label: 'RATE λ', min: 0.3, max: 2.5, step: 0.05, def: 1.0 },
    p2: { label: 'DISPLAY SCALE', min: 1, max: 1, step: 1, def: 1, hidden: true },
    defaultCalipers: [0.0, 1.5],
    pdf: (x, lam) => (x < 0 ? 0 : lam * Math.exp(-lam * x)),
    stats: (lam) => ({ mean: 1 / lam, sd: 1 / lam }),
  },
};

export class ProbabilityLabCanvas {
  constructor(canvas, { onChange, onSnap } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = onChange || (() => {});
    this.onSnap = onSnap || (() => {});

    this.distKey = 'normal';
    this.p1 = DISTRIBUTIONS.normal.p1.def;
    this.p2 = DISTRIBUTIONS.normal.p2.def;
    this.caliperA = -1.0;
    this.caliperB = 1.0;
    this.showCdf = false;
    this.showSigma = true;
    this.dragging = null; // 'a' | 'b' | null
    this.hovering = null;
    this.lastSnapKey = '';
    this.dirty = true;

    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.bindPointer();
    this.resize();
    window.addEventListener('resize', () => this.resize(), { passive: true });
    this.emitChange();
  }

  getSpec() {
    return DISTRIBUTIONS[this.distKey];
  }

  setDistribution(key) {
    if (!DISTRIBUTIONS[key]) return;
    this.distKey = key;
    const spec = this.getSpec();
    this.p1 = spec.p1.def;
    this.p2 = spec.p2.def;
    this.caliperA = spec.defaultCalipers[0];
    this.caliperB = spec.defaultCalipers[1];
    this.dirty = true;
    this.emitChange();
  }

  setParams(p1, p2) {
    if (p1 !== undefined) this.p1 = p1;
    if (p2 !== undefined) this.p2 = p2;
    this.dirty = true;
    this.emitChange();
  }

  setCalipers(a, b) {
    const [xMin, xMax] = this.getSpec().domain;
    this.caliperA = Math.max(xMin, Math.min(xMax, Math.min(a, b)));
    this.caliperB = Math.max(xMin, Math.min(xMax, Math.max(a, b)));
    this.dirty = true;
    this.emitChange();
  }

  markDirty() {
    this.dirty = true;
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

  getPlotBox() {
    const padL = 44;
    const padR = 26;
    const padT = 48;
    const padB = 42;
    return {
      x0: padL,
      y0: padT,
      w: Math.max(10, this.width - padL - padR),
      h: Math.max(10, this.height - padT - padB),
    };
  }

  xToPx(x) {
    const [xMin, xMax] = this.getSpec().domain;
    const b = this.getPlotBox();
    return b.x0 + ((x - xMin) / (xMax - xMin)) * b.w;
  }

  pxToX(px) {
    const [xMin, xMax] = this.getSpec().domain;
    const b = this.getPlotBox();
    return xMin + ((px - b.x0) / b.w) * (xMax - xMin);
  }

  // Numerical Simpson integration for P(a <= X <= b)
  integrateProb(a, b) {
    const spec = this.getSpec();
    const lo = Math.min(a, b);
    const hi = Math.max(a, b);
    if (hi - lo < 1e-5) return 0;
    const steps = 160;
    const h = (hi - lo) / steps;
    let sum = spec.pdf(lo, this.p1, this.p2) + spec.pdf(hi, this.p1, this.p2);
    for (let i = 1; i < steps; i++) {
      sum += (i % 2 === 0 ? 2 : 4) * spec.pdf(lo + i * h, this.p1, this.p2);
    }
    return Math.max(0, Math.min(1, (sum * h) / 3));
  }

  emitChange() {
    const spec = this.getSpec();
    const prob = this.integrateProb(this.caliperA, this.caliperB);
    const st = spec.stats(this.p1, this.p2);
    this.onChange({
      distKey: this.distKey,
      spec,
      p1: this.p1,
      p2: this.p2,
      a: this.caliperA,
      b: this.caliperB,
      prob,
      mean: st.mean,
      sd: st.sd,
    });
  }

  bindPointer() {
    const getPos = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      return [e.clientX - rect.left, e.clientY - rect.top];
    };

    const hitCaliper = (sx, e) => {
      const rad = getHitRadius(e, 22);
      const da = Math.abs(sx - this.xToPx(this.caliperA));
      const db = Math.abs(sx - this.xToPx(this.caliperB));
      if (da < rad && da <= db) return 'a';
      if (db < rad) return 'b';
      return null;
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      const [sx] = getPos(e);
      const hit = hitCaliper(sx, e);
      if (hit) {
        this.dragging = hit;
        this.canvas.setPointerCapture(e.pointerId);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      const [sx] = getPos(e);
      if (!this.dragging) {
        this.hovering = hitCaliper(sx, e);
        this.canvas.style.cursor = this.hovering ? 'ew-resize' : 'default';
        return;
      }
      const [xMin, xMax] = this.getSpec().domain;
      let val = Math.max(xMin, Math.min(xMax, this.pxToX(sx)));
      const snapHalf = Math.round(val * 2) / 2;
      if (Math.abs(val - snapHalf) < 0.08) {
        val = snapHalf;
        const key = `${this.dragging}:${val.toFixed(1)}`;
        if (key !== this.lastSnapKey) {
          this.lastSnapKey = key;
          this.onSnap();
        }
      } else {
        val = Math.round(val * 20) / 20;
      }

      if (this.dragging === 'a') {
        this.caliperA = Math.min(val, this.caliperB - 0.05);
      } else {
        this.caliperB = Math.max(val, this.caliperA + 0.05);
      }
      this.dirty = true;
      this.emitChange();
    });

    const up = () => {
      this.dragging = null;
      this.canvas.style.cursor = this.hovering ? 'ew-resize' : 'default';
    };
    this.canvas.addEventListener('pointerup', up);
    this.canvas.addEventListener('pointercancel', up);
  }

  render() {
    if (this.width < 10 || this.height < 10) {
      this.resize();
      if (this.width < 10) return;
    }
    if (!this.dirty) return;
    this.dirty = false;

    const ctx = this.ctx;
    const spec = this.getSpec();
    const [xMin, xMax] = spec.domain;
    const box = this.getPlotBox();
    const baseY = box.y0 + box.h;

    ctx.clearRect(0, 0, this.width, this.height);

    // Sample curve & determine vertical scale
    const N = 220;
    const xs = new Float32Array(N + 1);
    const ys = new Float32Array(N + 1);
    let maxY = 0.01;
    let cdfAcc = 0;
    const dx = (xMax - xMin) / N;

    for (let i = 0; i <= N; i++) {
      const x = xMin + i * dx;
      xs[i] = x;
      const pdf = Math.min(2.2, spec.pdf(x, this.p1, this.p2));
      if (this.showCdf) {
        if (i > 0) cdfAcc += 0.5 * (spec.pdf(xs[i - 1], this.p1, this.p2) + pdf) * dx;
        ys[i] = Math.min(1, cdfAcc);
      } else {
        ys[i] = pdf;
      }
      if (ys[i] > maxY) maxY = ys[i];
    }
    if (this.showCdf) maxY = 1.05;
    else maxY = Math.max(0.55, maxY * 1.16);

    const yToPx = (y) => baseY - (y / maxY) * box.h;

    // 1. Hairline architectural grid & x-axis ticks
    ctx.save();
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.065)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    const stepTick = xMax - xMin > 10 ? 2 : 1;
    for (let tx = Math.ceil(xMin); tx <= Math.floor(xMax); tx += stepTick) {
      const px = this.xToPx(tx);
      ctx.moveTo(px, box.y0);
      ctx.lineTo(px, baseY);
    }
    for (let k = 1; k <= 4; k++) {
      const py = box.y0 + (box.h * k) / 4;
      ctx.moveTo(box.x0, py);
      ctx.lineTo(box.x0 + box.w, py);
    }
    ctx.stroke();

    // Base axis
    ctx.strokeStyle = 'rgba(11, 14, 21, 0.25)';
    ctx.beginPath();
    ctx.moveTo(box.x0, baseY);
    ctx.lineTo(box.x0 + box.w, baseY);
    ctx.stroke();

    // Axis labels
    ctx.fillStyle = '#586174';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    for (let tx = Math.ceil(xMin); tx <= Math.floor(xMax); tx += stepTick) {
      ctx.fillText(String(tx), this.xToPx(tx), baseY + 18);
    }

    // 2. Empirical 1σ / 2σ / 3σ guidelines (when Normal & toggled)
    if (this.showSigma && this.distKey === 'normal') {
      const mu = this.p1;
      const sig = this.p2;
      ctx.save();
      ctx.setLineDash([4, 4]);
      for (const k of [-2, -1, 0, 1, 2]) {
        const vx = mu + k * sig;
        if (vx < xMin || vx > xMax) continue;
        const px = this.xToPx(vx);
        ctx.strokeStyle = k === 0 ? 'rgba(0, 47, 167, 0.35)' : 'rgba(11, 14, 21, 0.14)';
        ctx.beginPath();
        ctx.moveTo(px, box.y0 + 10);
        ctx.lineTo(px, baseY);
        ctx.stroke();
        ctx.fillStyle = k === 0 ? '#002FA7' : '#7a8499';
        ctx.fillText(k === 0 ? 'μ' : `${k > 0 ? '+' : ''}${k}σ`, px, box.y0 + 6);
      }
      ctx.restore();
    }

    // 3. Shaded Probability Region [a, b]
    ctx.beginPath();
    let started = false;
    for (let i = 0; i <= N; i++) {
      if (xs[i] < this.caliperA || xs[i] > this.caliperB) continue;
      const px = this.xToPx(xs[i]);
      const py = yToPx(ys[i]);
      if (!started) {
        ctx.moveTo(this.xToPx(this.caliperA), baseY);
        ctx.lineTo(px, py);
        started = true;
      } else {
        ctx.lineTo(px, py);
      }
    }
    if (started) {
      ctx.lineTo(this.xToPx(this.caliperB), baseY);
      ctx.closePath();
      ctx.fillStyle = 'rgba(0, 47, 167, 0.16)';
      ctx.fill();
    }

    // 4. Primary Distribution Curve
    ctx.beginPath();
    for (let i = 0; i <= N; i++) {
      const px = this.xToPx(xs[i]);
      const py = yToPx(ys[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.strokeStyle = '#0B0E15';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // 5. Draggable Precision Klein Blue Calipers a & b
    for (const which of ['a', 'b']) {
      const val = which === 'a' ? this.caliperA : this.caliperB;
      const px = this.xToPx(val);
      const active = this.hovering === which || this.dragging === which;

      ctx.strokeStyle = '#002FA7';
      ctx.lineWidth = active ? 2.4 : 1.7;
      ctx.beginPath();
      ctx.moveTo(px, box.y0 + 18);
      ctx.lineTo(px, baseY);
      ctx.stroke();

      // Handle bead
      const handleY = baseY - box.h * 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#002FA7';
      ctx.lineWidth = active ? 2.4 : 1.6;
      ctx.beginPath();
      ctx.arc(px, handleY, active ? 9 : 6.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Label tag
      ctx.fillStyle = '#002FA7';
      ctx.font = '500 10.5px "JetBrains Mono", monospace';
      ctx.fillText(`${which}=${val.toFixed(2)}`, px, baseY + 33);
    }

    ctx.restore();
  }
}

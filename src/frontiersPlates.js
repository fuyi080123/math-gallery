import { getWebGLDpr, onStableResize } from './viewportUtils.js';
import { RIEMANN_ZEROS } from './frontiersLab.js';

// =========================================================================
// Shared Base Class for VOL. 04 Millennium Prize Exhibition Plates
// Strict 120fps Dirty-Flag Rendering (0ms idle CPU) + Klein Blue Resonance
// =========================================================================
class BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    this.onChange = opts.onChange || (() => {});
    this.onSnap = opts.onSnap || (() => {});
    this.w = 640;
    this.h = 440;
    this.dirty = true;
    this.resonance = 0;

    this.resize();
    onStableResize(() => this.resize());
  }

  resize() {
    if (!this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = getWebGLDpr(1.75, 1.5);
    this.w = Math.max(260, Math.floor(rect.width));
    this.h = Math.max(240, Math.floor(rect.height));
    this.canvas.width = Math.floor(this.w * dpr);
    this.canvas.height = Math.floor(this.h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.dirty = true;
  }

  markDirty() {
    this.dirty = true;
  }

  triggerResonance() {
    this.resonance = 1.0;
    this.dirty = true;
  }

  drawResonanceWave(ctx) {
    if (this.resonance <= 0.005) return;
    const r = (1 - this.resonance) * Math.hypot(this.w, this.h) * 0.58;
    ctx.save();
    ctx.strokeStyle = `rgba(0, 47, 167, ${(this.resonance * 0.55).toFixed(3)})`;
    ctx.lineWidth = 2.4 * this.resonance + 0.6;
    ctx.beginPath();
    ctx.arc(this.w * 0.5, this.h * 0.5, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  render(dt = 0.016) {
    if (!this.ctx) return;
    if (this.resonance > 0) {
      this.resonance = Math.max(0, this.resonance - dt * 1.15);
      this.dirty = true;
    }
    if (!this.dirty) return;
    this.dirty = false;
    this.draw(this.ctx, dt);
    this.drawResonanceWave(this.ctx);
  }

  draw() {}
}

// =========================================================================
// PLATE 01 · RIEMANN HYPOTHESIS (CRITICAL LINE & PRIME HARMONIC STAIRCASE)
// =========================================================================
const PRIMES_50 = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47];
const EXTRA_ZEROS = [
  ...RIEMANN_ZEROS,
  52.9703, 56.4462, 59.3470, 60.8318, 65.1125, 67.0798, 69.5464, 72.0672, 75.7047, 77.1448,
];

function exactPi(x) {
  let c = 0;
  for (let i = 0; i < PRIMES_50.length; i++) {
    if (PRIMES_50[i] <= x) c++;
    else break;
  }
  return c;
}

// Smooth logarithmic integral approximation + Riemann explicit harmonic correction
function approxLi(x) {
  if (x <= 2) return 1.045;
  // Simpson integration of dt / ln(t) from 2 to x
  const steps = 16;
  const h = (x - 2) / steps;
  let sum = 1 / Math.log(2) + 1 / Math.log(x);
  for (let i = 1; i < steps; i++) {
    const t = 2 + i * h;
    sum += (i % 2 === 0 ? 2 : 4) / Math.log(t);
  }
  return 1.045 + (h / 3) * sum;
}

export class RiemannPlateCanvas extends BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.sigma = 0.78; // Starts off the Critical Line!
    this.zeroCount = 4; // 1..20 zeros
    this.dragging = false;
    this.bindEvents();
    this.emit();
  }

  setSigma(s) {
    const clamped = Math.max(0.12, Math.min(0.88, s));
    const snapped = Math.abs(clamped - 0.5) < 0.025 ? 0.5 : clamped;
    if (snapped === 0.5 && this.sigma !== 0.5) this.onSnap();
    this.sigma = snapped;
    this.dirty = true;
    this.emit();
  }

  setZeroCount(k) {
    this.zeroCount = Math.max(1, Math.min(20, Math.round(k)));
    this.dirty = true;
    this.emit();
  }

  bindEvents() {
    if (!this.canvas) return;
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const stripL = 24;
      const stripW = Math.max(100, this.w * 0.30);
      const frac = Math.max(0.12, Math.min(0.88, (px - stripL) / stripW));
      this.setSigma(frac);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      if (px <= this.w * 0.38) {
        this.dragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        update(e);
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) update(e);
    });

    const stop = () => {
      this.dragging = false;
    };
    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
  }

  evalHarmonicPi(x) {
    const base = approxLi(x) - 0.5 * approxLi(Math.sqrt(x));
    const lnX = Math.log(x);
    let wave = 0;
    for (let k = 0; k < this.zeroCount; k++) {
      const gamma = EXTRA_ZEROS[k];
      const amp = k === 0 ? Math.pow(x, this.sigma) : Math.pow(x, 0.5);
      // Deviation off σ=0.5 injects amplified prime-counting error!
      const boost = k === 0 && Math.abs(this.sigma - 0.5) > 0.01 ? 1.85 : 1.0;
      const denom = Math.hypot(0.5, gamma) * lnX;
      wave -= boost * (2 * amp * Math.sin(gamma * lnX)) / Math.max(0.6, denom);
    }
    return Math.max(0, base + wave);
  }

  computeError() {
    let sumSq = 0;
    let count = 0;
    for (let x = 3; x <= 49; x += 1) {
      const diff = this.evalHarmonicPi(x) - exactPi(x);
      sumSq += diff * diff;
      count++;
    }
    return Math.sqrt(sumSq / count);
  }

  emit() {
    const err = this.computeError();
    this.onChange({
      sigma: this.sigma,
      zeroCount: this.zeroCount,
      err,
      onLine: Math.abs(this.sigma - 0.5) < 0.005,
    });
  }

  draw(ctx) {
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, w, h);

    const onLine = Math.abs(this.sigma - 0.5) < 0.005;
    const stripL = 24;
    const stripW = Math.max(100, w * 0.30);
    const padT = 44;
    const padB = 42;
    const plotH = h - padT - padB;

    // --- LEFT PANEL: CRITICAL STRIP 0 < Re(s) < 1 ---
    ctx.fillStyle = 'rgba(243, 244, 246, 0.9)';
    ctx.fillRect(stripL, padT, stripW, plotH);
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.14)';
    ctx.strokeRect(stripL, padT, stripW, plotH);

    // Critical Line Re(s) = 1/2
    const critX = stripL + stripW * 0.5;
    ctx.strokeStyle = '#002FA7';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.moveTo(critX, padT);
    ctx.lineTo(critX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    // Active harmonic zeros on critical line
    for (let k = 0; k < this.zeroCount; k++) {
      const zy = padT + plotH * (1 - (k + 0.8) / 21);
      const zx = k === 0 ? stripL + stripW * this.sigma : critX;
      ctx.fillStyle = k === 0 ? (onLine ? '#002FA7' : '#C42847') : 'rgba(0, 47, 167, 0.7)';
      ctx.beginPath();
      ctx.arc(zx, zy, k === 0 ? 7.5 : 3.2, 0, Math.PI * 2);
      ctx.fill();
      if (k === 0) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 2.2;
        ctx.stroke();
        ctx.fillStyle = onLine ? '#002FA7' : '#C42847';
        ctx.font = '600 9.5px "JetBrains Mono", monospace';
        ctx.fillText(`ρ₁ (${this.sigma.toFixed(2)})`, Math.max(stripL + 4, zx - 26), zy - 12);
      }
    }

    ctx.fillStyle = 'rgba(9, 12, 18, 0.55)';
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.fillText('CRITICAL STRIP', stripL, padT - 12);
    ctx.fillText('0', stripL - 2, padT + plotH + 16);
    ctx.fillStyle = '#002FA7';
    ctx.fillText('Re=½', critX - 13, padT + plotH + 16);
    ctx.fillStyle = 'rgba(9, 12, 18, 0.55)';
    ctx.fillText('1', stripL + stripW - 5, padT + plotH + 16);

    // --- RIGHT PANEL: PRIME COUNTING STAIRCASE π(x) ---
    const rightL = stripL + stripW + 34;
    const rightW = w - rightL - 22;
    const toX = (x) => rightL + ((x - 2) / 48) * rightW;
    const toY = (y) => padT + plotH * (1 - y / 18);

    // Architectural grid
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.06)';
    ctx.lineWidth = 1;
    for (let y = 0; y <= 18; y += 3) {
      const py = toY(y);
      ctx.beginPath();
      ctx.moveTo(rightL, py);
      ctx.lineTo(rightL + rightW, py);
      ctx.stroke();
    }

    // Exact Prime Staircase π(x)
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.82)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    let prevVal = 0;
    ctx.moveTo(toX(2), toY(0));
    for (let x = 2; x <= 50; x += 0.25) {
      const val = exactPi(x);
      if (val !== prevVal) {
        ctx.lineTo(toX(x), toY(prevVal));
        ctx.lineTo(toX(x), toY(val));
        prevVal = val;
      } else {
        ctx.lineTo(toX(x), toY(val));
      }
    }
    ctx.stroke();

    // Riemann Harmonic Reconstruction Wave
    ctx.strokeStyle = onLine ? '#002FA7' : '#C42847';
    ctx.lineWidth = 2.2;
    ctx.beginPath();
    for (let i = 0; i <= 160; i++) {
      const x = 2.1 + (i / 160) * 47.9;
      const y = Math.max(0, Math.min(18.5, this.evalHarmonicPi(x)));
      const px = toX(x);
      const py = toY(y);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    ctx.fillStyle = 'rgba(9, 12, 18, 0.6)';
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.fillText(`PRIME STAIRCASE π(x)  vs  ${this.zeroCount} ZETA HARMONICS`, rightL, padT - 12);
    ctx.fillText('x = 2', rightL, padT + plotH + 16);
    ctx.fillText('x = 50', rightL + rightW - 36, padT + plotH + 16);
  }
}

// =========================================================================
// PLATE 02 · P vs NP (GRAPH TOUR VERIFICATION & EXPONENTIAL CLIFF)
// =========================================================================
const TSP_NODES = [
  { id: 'A', x: 0.16, y: 0.28 },
  { id: 'B', x: 0.44, y: 0.17 },
  { id: 'C', x: 0.76, y: 0.24 },
  { id: 'D', x: 0.86, y: 0.56 },
  { id: 'E', x: 0.63, y: 0.77 },
  { id: 'F', x: 0.30, y: 0.76 },
  { id: 'G', x: 0.12, y: 0.56 },
];

function nodeDist(a, b) {
  return Math.hypot((a.x - b.x) * 10, (a.y - b.y) * 10);
}

// Optimal perimeter cycle length (0->1->2->3->4->5->6->0)
const OPTIMAL_TOUR = [0, 1, 2, 3, 4, 5, 6];
let OPTIMAL_LEN = 0;
for (let i = 0; i < OPTIMAL_TOUR.length; i++) {
  OPTIMAL_LEN += nodeDist(TSP_NODES[OPTIMAL_TOUR[i]], TSP_NODES[OPTIMAL_TOUR[(i + 1) % OPTIMAL_TOUR.length]]);
}

export class PvsNPPlateCanvas extends BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.path = [0]; // Starts at Node A
    this.nodeCountN = 7; // Complexity cliff slider 5..20
    this.budget = +(OPTIMAL_LEN * 1.12).toFixed(1);
    this.bindEvents();
    this.emit();
  }

  setComplexityN(n) {
    this.nodeCountN = Math.max(5, Math.min(20, Math.round(n)));
    this.dirty = true;
    this.emit();
  }

  clearPath() {
    this.path = [0];
    this.dirty = true;
    this.emit();
  }

  solveOptimal() {
    this.path = [...OPTIMAL_TOUR];
    this.onSnap();
    this.dirty = true;
    this.emit();
  }

  getTourLength() {
    if (this.path.length < 2) return 0;
    let total = 0;
    for (let i = 0; i < this.path.length - 1; i++) {
      total += nodeDist(TSP_NODES[this.path[i]], TSP_NODES[this.path[i + 1]]);
    }
    if (this.path.length === TSP_NODES.length) {
      total += nodeDist(TSP_NODES[this.path[this.path.length - 1]], TSP_NODES[this.path[0]]);
    }
    return total;
  }

  bindEvents() {
    if (!this.canvas) return;
    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const graphH = this.h - 86;

      for (let i = 0; i < TSP_NODES.length; i++) {
        const nx = TSP_NODES[i].x * this.w;
        const ny = 24 + TSP_NODES[i].y * (graphH - 24);
        if (Math.hypot(px - nx, py - ny) <= 26) {
          if (this.path.length === TSP_NODES.length) {
            this.path = [i];
          } else if (!this.path.includes(i)) {
            this.path.push(i);
            this.onSnap();
          } else if (this.path[this.path.length - 1] === i && this.path.length > 1) {
            this.path.pop();
          }
          this.dirty = true;
          this.emit();
          return;
        }
      }
    });
  }

  emit() {
    const complete = this.path.length === TSP_NODES.length;
    const len = this.getTourLength();
    const verified = complete && len <= this.budget;
    let fact = 1;
    for (let i = 2; i <= this.nodeCountN; i++) fact *= i;
    this.onChange({
      visited: this.path.length,
      total: TSP_NODES.length,
      length: len,
      budget: this.budget,
      verified,
      nodeCountN: this.nodeCountN,
      factorial: fact,
      polySteps: this.nodeCountN * this.nodeCountN,
    });
  }

  draw(ctx) {
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, w, h);

    const graphH = h - 86;
    const pos = (idx) => ({
      x: TSP_NODES[idx].x * w,
      y: 24 + TSP_NODES[idx].y * (graphH - 24),
    });

    // Subtle complete-graph web (NP search space)
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.08)';
    ctx.lineWidth = 1;
    for (let i = 0; i < TSP_NODES.length; i++) {
      for (let j = i + 1; j < TSP_NODES.length; j++) {
        const a = pos(i);
        const b = pos(j);
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    // Active user tour edges
    const complete = this.path.length === TSP_NODES.length;
    const len = this.getTourLength();
    const ok = complete && len <= this.budget;

    if (this.path.length >= 2) {
      ctx.strokeStyle = complete ? (ok ? '#002FA7' : '#C42847') : '#2558FF';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      const first = pos(this.path[0]);
      ctx.moveTo(first.x, first.y);
      for (let i = 1; i < this.path.length; i++) {
        const p = pos(this.path[i]);
        ctx.lineTo(p.x, p.y);
      }
      if (complete) ctx.lineTo(first.x, first.y);
      ctx.stroke();
    }

    // Nodes
    for (let i = 0; i < TSP_NODES.length; i++) {
      const p = pos(i);
      const order = this.path.indexOf(i);
      const visited = order !== -1;
      ctx.fillStyle = visited ? (ok ? '#002FA7' : '#090C12') : '#FFFFFF';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 14, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = visited ? '#002FA7' : 'rgba(9, 12, 18, 0.35)';
      ctx.lineWidth = 1.8;
      ctx.stroke();

      ctx.fillStyle = visited ? '#FFFFFF' : '#090C12';
      ctx.font = '600 10.5px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(TSP_NODES[i].id, p.x, p.y);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // Bottom Complexity Cliff Meter: P (O(N²)) vs NP Brute Force (N!)
    const barY = h - 72;
    ctx.fillStyle = 'rgba(243, 244, 246, 0.92)';
    ctx.fillRect(16, barY, w - 32, 58);
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.12)';
    ctx.strokeRect(16, barY, w - 32, 58);

    const logPoly = Math.log10(this.nodeCountN * this.nodeCountN);
    let logFact = 0;
    for (let k = 2; k <= this.nodeCountN; k++) logFact += Math.log10(k);

    const trackX = 112;
    const trackW = w - 144;
    const polyW = Math.max(4, (logPoly / 19) * trackW);
    const factW = Math.min(trackW, (logFact / 19) * trackW);

    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#002FA7';
    ctx.fillText(`VERIFY O(N²)`, 26, barY + 21);
    ctx.fillStyle = '#002FA7';
    ctx.fillRect(trackX, barY + 12, polyW, 10);

    ctx.fillStyle = '#C42847';
    ctx.fillText(`SEARCH N! (${this.nodeCountN})`, 26, barY + 45);
    ctx.fillStyle = '#C42847';
    ctx.fillRect(trackX, barY + 36, factW, 10);

    ctx.fillStyle = 'rgba(9, 12, 18, 0.65)';
    ctx.fillText(`10^${logFact.toFixed(1)} OPS`, Math.min(w - 88, trackX + factW + 6), barY + 45);
  }
}

// =========================================================================
// PLATE 03 · POINCARÉ CONJECTURE (SOLVED 2003 · LASSO SHRINK & RICCI FLOW)
// =========================================================================
export class PoincarePlateCanvas extends BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.surface = 'torus'; // Start on torus so snag is immediately felt, or sphere
    this.lasso = 0.85; // 1.0 (open) -> 0.0 (shrunk)
    this.bumpy = 1.0; // 1.0 deformed sphere -> 0.0 Ricci-smoothed sphere
    this.ricciActive = false;
    this.sawTorusSnag = false;
    this.sawSphereShrink = false;
    this.dragging = false;
    this.bindEvents();
    this.emit();
  }

  setSurface(surf) {
    this.surface = surf === 'sphere' ? 'sphere' : 'torus';
    this.lasso = 0.82;
    this.dirty = true;
    this.emit();
  }

  setLasso(val) {
    let clamped = Math.max(0.0, Math.min(1.0, val));
    // Torus physically prevents shrinking below inner tube collar 0.24!
    if (this.surface === 'torus' && clamped < 0.24) {
      clamped = 0.24;
      if (!this.sawTorusSnag) {
        this.sawTorusSnag = true;
        this.onSnap();
      }
    } else if (this.surface === 'sphere' && clamped <= 0.08) {
      if (!this.sawSphereShrink) {
        this.sawSphereShrink = true;
        this.onSnap();
      }
    }
    this.lasso = clamped;
    this.dirty = true;
    this.emit();
  }

  toggleRicciFlow() {
    this.surface = 'sphere';
    this.ricciActive = true;
    this.dirty = true;
    this.emit();
  }

  bindEvents() {
    if (!this.canvas) return;
    const updateFromY = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const py = e.clientY - rect.top;
      const dist = Math.hypot(px - this.w * 0.5, py - this.h * 0.5);
      const maxR = Math.min(this.w, this.h) * 0.34;
      this.setLasso(dist / Math.max(1, maxR));
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      updateFromY(e);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) updateFromY(e);
    });
    const stop = () => {
      this.dragging = false;
    };
    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
  }

  emit() {
    this.onChange({
      surface: this.surface,
      lasso: this.lasso,
      snagged: this.surface === 'torus' && this.lasso <= 0.26,
      shrunk: this.surface === 'sphere' && this.lasso <= 0.08,
      ricciDone: this.bumpy < 0.08,
      sawTorusSnag: this.sawTorusSnag,
      sawSphereShrink: this.sawSphereShrink,
    });
  }

  render(dt = 0.016) {
    if (this.ricciActive && this.bumpy > 0) {
      this.bumpy = Math.max(0, this.bumpy - dt * 0.9);
      if (this.bumpy === 0) {
        this.ricciActive = false;
        this.onSnap();
      }
      this.dirty = true;
      this.emit();
    }
    super.render(dt);
  }

  draw(ctx) {
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.51;
    const R = Math.min(w, h) * 0.33;

    if (this.surface === 'sphere') {
      // Deformed 3-Sphere outline smoothed by Ricci Flow
      const b = this.bumpy;
      ctx.fillStyle = 'rgba(0, 47, 167, 0.06)';
      ctx.strokeStyle = 'rgba(9, 12, 18, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      for (let i = 0; i <= 120; i++) {
        const a = (i / 120) * Math.PI * 2;
        const deform = 1 + b * (0.14 * Math.sin(3 * a) + 0.09 * Math.cos(5 * a));
        const px = cx + Math.cos(a) * R * deform;
        const py = cy + Math.sin(a) * R * deform;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      // Subtle latitude/longitude architectural wireframe
      ctx.strokeStyle = 'rgba(9, 12, 18, 0.12)';
      ctx.lineWidth = 1;
      for (let lat = -2; lat <= 2; lat++) {
        ctx.beginPath();
        ctx.ellipse(cx, cy + lat * R * 0.28, R * Math.cos(lat * 0.44), R * 0.14, 0, 0, Math.PI * 2);
        ctx.stroke();
      }

      // Contractible Klein Blue Lasso Loop
      const lr = Math.max(3, this.lasso * R * 0.88);
      ctx.strokeStyle = '#002FA7';
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy - R * 0.12, lr, lr * 0.56, -0.18, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#002FA7';
      ctx.beginPath();
      ctx.arc(cx, cy - R * 0.12, this.lasso <= 0.08 ? 5.5 : 2.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = '#002FA7';
      ctx.fillText(
        this.lasso <= 0.08 ? 'LOOP SHRUNK TO POINT · π₁(S³) = 0' : `SPHERE MANIFOLD · CURVATURE NOISE = ${(b * 100).toFixed(0)}%`,
        18,
        26
      );
    } else {
      // Torus projection with central topological hole
      ctx.fillStyle = 'rgba(9, 12, 18, 0.045)';
      ctx.strokeStyle = 'rgba(9, 12, 18, 0.72)';
      ctx.lineWidth = 1.8;
      ctx.beginPath();
      ctx.ellipse(cx, cy, R * 1.15, R * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      // Central topological hole (genus g = 1)
      ctx.fillStyle = '#FAFBFC';
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, R * 0.38, R * 0.18, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(9, 12, 18, 0.65)';
      ctx.lineWidth = 1.6;
      ctx.stroke();

      // Non-contractible lasso snagged around torus hole
      const snagged = this.lasso <= 0.26;
      const lrX = R * (0.40 + (this.lasso - 0.24) * 0.82);
      const lrY = R * (0.20 + (this.lasso - 0.24) * 0.52);
      ctx.strokeStyle = snagged ? '#C42847' : '#002FA7';
      ctx.lineWidth = snagged ? 3.2 : 2.4;
      ctx.beginPath();
      ctx.ellipse(cx, cy + 2, lrX, lrY, 0, 0, Math.PI * 2);
      ctx.stroke();

      ctx.font = '500 10px "JetBrains Mono", monospace';
      ctx.fillStyle = snagged ? '#C42847' : '#002FA7';
      ctx.fillText(
        snagged ? 'SNAGGED ON HOLE! · NON-CONTRACTIBLE LOOP (π₁ ≠ 0)' : 'TORUS (GENUS 1) · SHRINK LASSO TO TEST HOLE',
        18,
        26
      );
    }
  }
}

// =========================================================================
// PLATE 04 · NAVIER-STOKES EQUATIONS (2D INCOMPRESSIBLE VORTEX CHAMBER)
// Continuously animates while visible (visibility-gated by frontiersApp)
// =========================================================================
export class NavierStokesPlateCanvas extends BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.reynolds = 180; // 20..5000
    this.vortices = [
      { x: 0.42, y: 0.46, strength: 0.65, radius: 0.14 },
      { x: 0.66, y: 0.56, strength: -0.58, radius: 0.13 },
    ];
    this.userStirred = 0;
    this.particles = [];
    this.initParticles();
    this.bindEvents();
    this.emit();
  }

  initParticles() {
    this.particles = [];
    for (let i = 0; i < 240; i++) {
      this.particles.push({
        x: Math.random(),
        y: Math.random(),
        px: 0,
        py: 0,
        speed: 0,
      });
    }
  }

  setReynolds(re) {
    this.reynolds = Math.max(20, Math.min(5000, Math.round(re)));
    this.emit();
  }

  resetFlow() {
    this.vortices = [
      { x: 0.42, y: 0.46, strength: 0.65, radius: 0.14 },
      { x: 0.66, y: 0.56, strength: -0.58, radius: 0.13 },
    ];
    this.userStirred = 0;
    this.reynolds = 180;
    this.initParticles();
    this.emit();
  }

  bindEvents() {
    if (!this.canvas) return;
    let lastPos = null;
    const injectVortex = (e, dirSign = 1) => {
      const rect = this.canvas.getBoundingClientRect();
      const nx = Math.max(0.08, Math.min(0.92, (e.clientX - rect.left) / Math.max(1, this.w)));
      const ny = Math.max(0.1, Math.min(0.9, (e.clientY - rect.top) / Math.max(1, this.h)));
      this.vortices.push({
        x: nx,
        y: ny,
        strength: dirSign * (0.9 + Math.random() * 0.5),
        radius: 0.11,
      });
      if (this.vortices.length > 10) this.vortices.shift();
      this.userStirred++;
      this.onSnap();
      this.emit();
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      lastPos = { x: e.clientX, y: e.clientY };
      injectVortex(e, this.userStirred % 2 === 0 ? 1 : -1);
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (!lastPos || e.buttons === 0) return;
      if (Math.hypot(e.clientX - lastPos.x, e.clientY - lastPos.y) > 46) {
        const sign = e.clientY >= lastPos.y ? 1 : -1;
        lastPos = { x: e.clientX, y: e.clientY };
        injectVortex(e, sign);
      }
    });
    window.addEventListener('pointerup', () => {
      lastPos = null;
    });
  }

  getPeakVorticity() {
    const turbFactor = Math.pow(this.reynolds / 1200, 1.25);
    let maxW = 0;
    for (const v of this.vortices) {
      maxW = Math.max(maxW, Math.abs(v.strength) * (0.8 + turbFactor * 4.2));
    }
    return maxW;
  }

  emit() {
    const peakW = this.getPeakVorticity();
    this.onChange({
      reynolds: this.reynolds,
      peakVorticity: peakW,
      vortexCount: this.vortices.length,
      userStirred: this.userStirred,
      turbulent: this.reynolds >= 2600 && this.userStirred >= 1,
    });
  }

  render(dt = 0.016) {
    if (!this.ctx) return;
    if (this.resonance > 0) this.resonance = Math.max(0, this.resonance - dt * 1.15);

    const stepDt = Math.min(0.032, dt);
    const turb = Math.max(0, (this.reynolds - 200) / 4800);
    const baseVx = 0.14 + turb * 0.18;

    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      p.px = p.x;
      p.py = p.y;

      let vx = baseVx;
      let vy = 0;

      for (let j = 0; j < this.vortices.length; j++) {
        const v = this.vortices[j];
        const dx = p.x - v.x;
        const dy = p.y - v.y;
        const r2 = dx * dx + dy * dy + 0.0025;
        const swirl = (v.strength * (0.018 + turb * 0.055)) / (r2 + v.radius * v.radius * 0.45);
        vx += -dy * swirl;
        vy += dx * swirl;
      }

      if (turb > 0.25) {
        vx += (Math.sin(p.y * 28 + performance.now() * 0.004) * turb) * 0.09;
        vy += (Math.cos(p.x * 26 - performance.now() * 0.0045) * turb) * 0.09;
      }

      p.x += vx * stepDt;
      p.y += vy * stepDt;
      p.speed = Math.hypot(vx, vy);

      if (p.x > 1.02 || p.x < -0.02 || p.y > 1.02 || p.y < -0.02) {
        p.x = 0.0;
        p.y = Math.random();
        p.px = p.x;
        p.py = p.y;
      }
    }

    this.draw(this.ctx);
    this.drawResonanceWave(this.ctx);
  }

  draw(ctx) {
    const w = this.w;
    const h = this.h;
    ctx.fillStyle = 'rgba(250, 251, 252, 0.22)';
    ctx.fillRect(0, 0, w, h);

    const turb = Math.max(0, (this.reynolds - 200) / 4800);

    // Draw vortex cores
    for (const v of this.vortices) {
      ctx.strokeStyle = turb > 0.55 ? 'rgba(196, 40, 71, 0.26)' : 'rgba(0, 47, 167, 0.18)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.arc(v.x * w, v.y * h, 14 + turb * 8, 0, Math.PI * 2);
      ctx.stroke();
    }

    // Advected streamlines
    ctx.lineWidth = 1.65;
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (Math.hypot(p.x - p.px, p.y - p.py) > 0.15) continue;
      const hot = p.speed > 0.46 && turb > 0.45;
      ctx.strokeStyle = hot ? 'rgba(196, 40, 71, 0.85)' : 'rgba(0, 47, 167, 0.72)';
      ctx.beginPath();
      ctx.moveTo(p.px * w, p.py * h);
      ctx.lineTo(p.x * w, p.y * h);
      ctx.stroke();
    }

    // Crisp status bar header
    ctx.fillStyle = 'rgba(250, 251, 252, 0.88)';
    ctx.fillRect(10, 10, 290, 22);
    ctx.fillStyle = turb > 0.55 ? '#C42847' : '#002FA7';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(
      `Re = ${this.reynolds} · ${turb > 0.55 ? 'TURBULENT CASCADE' : 'LAMINAR FLOW'} · VORTICES = ${this.vortices.length}`,
      16,
      24
    );
  }
}

// =========================================================================
// PLATE 05 · YANG-MILLS & MASS GAP (QUARK FLUX TUBE & ENERGY SPECTRUM)
// =========================================================================
export class YangMillsPlateCanvas extends BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.sep = 0.26; // normalized separation 0.14..0.86
    this.snapped = false;
    this.dragging = null;
    this.bindEvents();
    this.emit();
  }

  setSeparation(s) {
    const clamped = Math.max(0.14, Math.min(0.86, s));
    const wasSnapped = this.snapped;
    this.sep = clamped;
    this.snapped = clamped >= 0.72;
    if (this.snapped && !wasSnapped) this.onSnap();
    this.dirty = true;
    this.emit();
  }

  bindEvents() {
    if (!this.canvas) return;
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const chamberW = this.w * 0.68;
      const center = chamberW * 0.5;
      const halfDist = Math.abs(px - center) / Math.max(1, chamberW * 0.44);
      this.setSeparation(halfDist);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      if (e.clientX - rect.left <= this.w * 0.72) {
        this.dragging = true;
        this.canvas.setPointerCapture(e.pointerId);
        update(e);
      }
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) update(e);
    });
    const stop = () => {
      this.dragging = false;
    };
    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
  }

  emit() {
    const energy = +(this.sep * 2.1).toFixed(2); // GeV
    this.onChange({
      sep: +(this.sep * 1.6).toFixed(2), // fm
      energy,
      snapped: this.snapped,
      massGap: 1.52, // GeV glueball mass gap Δ > 0
    });
  }

  draw(ctx) {
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, w, h);

    const chamberW = w * 0.68;
    const cx = chamberW * 0.5;
    const cy = h * 0.52;
    const halfPx = this.sep * chamberW * 0.43;
    const q1x = cx - halfPx;
    const q2x = cx + halfPx;

    // Subtle quantum field lattice
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 20; x < chamberW; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 22);
      ctx.lineTo(x, h - 24);
      ctx.stroke();
    }

    // Gluon Flux Tube (stretches linearly until confinement snap!)
    if (!this.snapped) {
      const bands = 5;
      for (let b = -2; b <= 2; b++) {
        ctx.strokeStyle = b === 0 ? '#002FA7' : 'rgba(37, 88, 255, 0.34)';
        ctx.lineWidth = b === 0 ? 3.2 : 1.3;
        ctx.beginPath();
        for (let i = 0; i <= 40; i++) {
          const t = i / 40;
          const x = q1x + (q2x - q1x) * t;
          const pinch = Math.sin(t * Math.PI);
          const y = cy + b * (6.5 * pinch) + Math.sin(t * 14 + b) * (1.8 * this.sep);
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    } else {
      // String breaking: newly created quark-antiquark pair in center!
      const m1 = cx - 22;
      const m2 = cx + 22;
      ctx.strokeStyle = '#002FA7';
      ctx.lineWidth = 2.6;
      ctx.beginPath();
      ctx.moveTo(q1x, cy);
      ctx.lineTo(m1, cy);
      ctx.moveTo(m2, cy);
      ctx.lineTo(q2x, cy);
      ctx.stroke();

      // New pair markers
      for (const [mx, col, lbl] of [[m1, '#C42847', 'q̄'], [m2, '#002FA7', 'q']]) {
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(mx, cy, 8, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#FFFFFF';
        ctx.font = '600 9px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(lbl, mx, cy);
      }
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }

    // Draggable Quarks q and q̄
    for (const [qx, col, lbl] of [[q1x, '#002FA7', 'q'], [q2x, '#C42847', 'q̄']]) {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(qx, cy, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2.5;
      ctx.stroke();
      ctx.fillStyle = '#FFFFFF';
      ctx.font = '600 11px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(lbl, qx, cy);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    // --- RIGHT PANEL: ENERGY SPECTRUM LADDER & MASS GAP Δ > 0 ---
    const ladX = chamberW + 14;
    const ladW = w - ladX - 18;
    const padT = 44;
    const padB = 42;
    const ladH = h - padT - padB;
    const yVac = padT + ladH * 0.88;
    const yGap = padT + ladH * 0.42;

    ctx.fillStyle = 'rgba(243, 244, 246, 0.92)';
    ctx.fillRect(ladX, padT, ladW, ladH);
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.14)';
    ctx.strokeRect(ladX, padT, ladW, ladH);

    // Forbidden Mass Gap Zone (0 < E < Δ)
    ctx.fillStyle = this.snapped ? 'rgba(0, 47, 167, 0.13)' : 'rgba(0, 47, 167, 0.07)';
    ctx.fillRect(ladX + 1, yGap, ladW - 2, yVac - yGap);

    // Vacuum line E = 0
    ctx.strokeStyle = '#090C12';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(ladX + 10, yVac);
    ctx.lineTo(ladX + ladW - 10, yVac);
    ctx.stroke();

    // Lowest excitation E₁ = Δ
    ctx.strokeStyle = '#002FA7';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(ladX + 10, yGap);
    ctx.lineTo(ladX + ladW - 10, yGap);
    ctx.stroke();

    // Continuum spectrum above Δ
    for (let k = 1; k <= 5; k++) {
      const y = yGap - k * 16;
      if (y < padT + 8) break;
      ctx.strokeStyle = 'rgba(0, 47, 167, 0.35)';
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.moveTo(ladX + 14, y);
      ctx.lineTo(ladX + ladW - 14, y);
      ctx.stroke();
    }

    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    ctx.fillStyle = '#002FA7';
    ctx.fillText('MASS GAP Δ > 0', ladX + 8, (yVac + yGap) * 0.5 + 3);
    ctx.fillStyle = '#090C12';
    ctx.fillText('VACUUM E₀=0', ladX + 8, yVac + 14);
    ctx.fillText('SPECTRUM', ladX + 8, padT - 10);

    ctx.fillStyle = this.snapped ? '#002FA7' : 'rgba(9, 12, 18, 0.72)';
    ctx.fillText(
      this.snapped ? 'FLUX TUBE SNAPPED · NEW q–q̄ PAIR CREATED' : 'DRAG QUARKS APART TO STRETCH GLUON FLUX TUBE',
      16,
      26
    );
  }
}

// =========================================================================
// PLATE 06 · BIRCH AND SWINNERTON-DYER (ELLIPTIC CURVE GROUP LAW & L(E,1))
// =========================================================================
export class BSDPlateCanvas extends BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    this.rankMode = 1; // 1 => y² = x³ - 2x + 2 (L(E,1)=0), 0 => y² = x³ + 2 (L(E,1)≠0)
    this.px = -0.85; // Draggable point P x-coord
    this.pySign = 1;
    this.qx = 1.15; // Fixed reference point Q x-coord
    this.dragging = false;
    this.hasAdded = false;
    this.bindEvents();
    this.emit();
  }

  getCurveParams() {
    return this.rankMode === 1 ? { a: -2.0, b: 2.0, lVal: 0.0 } : { a: 0.5, b: 1.8, lVal: 0.84 };
  }

  evalY(x) {
    const { a, b } = this.getCurveParams();
    const rhs = x * x * x + a * x + b;
    return rhs >= 0 ? Math.sqrt(rhs) : null;
  }

  setRankMode(r) {
    this.rankMode = r === 0 ? 0 : 1;
    this.px = this.rankMode === 1 ? -0.85 : -0.6;
    this.dirty = true;
    this.emit();
  }

  setPointX(x) {
    const clamped = Math.max(-1.65, Math.min(2.1, x));
    if (this.evalY(clamped) !== null && Math.abs(clamped - this.qx) > 0.14) {
      this.px = clamped;
      this.hasAdded = true;
      this.dirty = true;
      this.emit();
    }
  }

  computeSum() {
    const py0 = this.evalY(this.px);
    const qy0 = this.evalY(this.qx);
    if (py0 === null || qy0 === null) return null;
    const py = py0 * this.pySign;
    const qy = qy0;
    const m = (qy - py) / (this.qx - this.px);
    const rx = m * m - this.px - this.qx;
    const ry = py + m * (rx - this.px);
    return {
      P: { x: this.px, y: py },
      Q: { x: this.qx, y: qy },
      R: { x: rx, y: ry },
      S: { x: rx, y: -ry },
      slope: m,
    };
  }

  bindEvents() {
    if (!this.canvas) return;
    const update = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      const cx = this.w * 0.42;
      const cy = this.h * 0.52;
      const scale = Math.min(this.w * 0.13, this.h * 0.12);
      const x = (mx - cx) / scale;
      this.pySign = my <= cy ? 1 : -1;
      this.setPointX(x);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      this.dragging = true;
      this.canvas.setPointerCapture(e.pointerId);
      update(e);
      this.onSnap();
    });
    this.canvas.addEventListener('pointermove', (e) => {
      if (this.dragging) update(e);
    });
    const stop = () => {
      this.dragging = false;
    };
    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
  }

  emit() {
    const sum = this.computeSum();
    const { lVal } = this.getCurveParams();
    this.onChange({
      rank: this.rankMode,
      lVal,
      px: this.px,
      sx: sum ? sum.S.x : 0,
      sy: sum ? sum.S.y : 0,
      hasAdded: this.hasAdded,
    });
  }

  draw(ctx) {
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.42;
    const cy = h * 0.52;
    const scale = Math.min(w * 0.13, h * 0.12);
    const toX = (x) => cx + x * scale;
    const toY = (y) => cy - y * scale;

    // Axes
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.16)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(16, cy);
    ctx.lineTo(w - 16, cy);
    ctx.moveTo(cx, 20);
    ctx.lineTo(cx, h - 20);
    ctx.stroke();

    // Elliptic Curve upper & lower branches
    ctx.strokeStyle = '#090C12';
    ctx.lineWidth = 2.1;
    for (const sign of [1, -1]) {
      ctx.beginPath();
      let started = false;
      for (let i = 0; i <= 260; i++) {
        const x = -2.2 + (i / 260) * 5.2;
        const y = this.evalY(x);
        if (y === null) {
          started = false;
          continue;
        }
        const px = toX(x);
        const py = toY(sign * y);
        if (py < 10 || py > h - 10) {
          started = false;
          continue;
        }
        if (!started) {
          ctx.moveTo(px, py);
          started = true;
        } else {
          ctx.lineTo(px, py);
        }
      }
      ctx.stroke();
    }

    const sum = this.computeSum();
    if (sum) {
      // Secant line through P, Q, R
      const xMin = -2.4;
      const xMax = 3.2;
      const yMin = sum.P.y + sum.slope * (xMin - sum.P.x);
      const yMax = sum.P.y + sum.slope * (xMax - sum.P.x);
      ctx.strokeStyle = 'rgba(0, 47, 167, 0.62)';
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(toX(xMin), toY(yMin));
      ctx.lineTo(toX(xMax), toY(yMax));
      ctx.stroke();

      // Vertical reflection R -> P ⊕ Q
      ctx.strokeStyle = '#C42847';
      ctx.setLineDash([4, 3]);
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(toX(sum.R.x), toY(sum.R.y));
      ctx.lineTo(toX(sum.S.x), toY(sum.S.y));
      ctx.stroke();
      ctx.setLineDash([]);

      // Markers
      const drawPt = (pt, col, label, r = 6) => {
        const x = toX(pt.x);
        const y = toY(pt.y);
        if (x < 8 || x > w - 8 || y < 8 || y > h - 8) return;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.arc(x, y, r, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.8;
        ctx.stroke();
        ctx.fillStyle = col;
        ctx.font = '600 10px "JetBrains Mono", monospace';
        ctx.fillText(label, x + 9, y - 6);
      };

      drawPt(sum.P, '#002FA7', 'P (DRAG)', 7);
      drawPt(sum.Q, '#090C12', 'Q', 5.5);
      drawPt(sum.R, '#C42847', 'R', 4.5);
      drawPt(sum.S, '#2558FF', 'P ⊕ Q', 6.5);
    }

    // L-Function Stamp
    const { lVal } = this.getCurveParams();
    ctx.fillStyle = this.rankMode === 1 ? '#002FA7' : '#C42847';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(
      this.rankMode === 1
        ? 'E: y² = x³ − 2x + 2   ·   L(E, 1) = 0   →   INFINITE RANK (r ≥ 1)'
        : 'E: y² = x³ + 0.5x + 1.8   ·   L(E, 1) = 0.84 ≠ 0   →   FINITE RANK (r = 0)',
      16,
      24
    );
  }
}

// =========================================================================
// PLATE 07 · HODGE CONJECTURE (ALGEBRAIC CYCLE COHOMOLOGY COMPOSER)
// =========================================================================
export class HodgePlateCanvas extends BaseFrontierPlate {
  constructor(canvas, opts = {}) {
    super(canvas, opts);
    // Target Hodge cohomology class weights
    this.target = [0.80, -0.50, 0.60];
    this.weights = [0.20, 0.40, -0.20];
    this.emit();
  }

  setWeight(idx, val) {
    this.weights[idx] = Math.max(-1, Math.min(1, val));
    this.dirty = true;
    this.emit();
  }

  alignExact() {
    this.weights = [...this.target];
    this.onSnap();
    this.dirty = true;
    this.emit();
  }

  resetWeights() {
    this.weights = [0.20, 0.40, -0.20];
    this.dirty = true;
    this.emit();
  }

  evalCycleRadius(theta, w) {
    return 1.0 + 0.24 * w[0] * Math.cos(2 * theta) + 0.20 * w[1] * Math.sin(3 * theta) + 0.16 * w[2] * Math.cos(4 * theta);
  }

  computeFidelity() {
    const d0 = this.weights[0] - this.target[0];
    const d1 = this.weights[1] - this.target[1];
    const d2 = this.weights[2] - this.target[2];
    const dist = Math.hypot(d0, d1, d2);
    return Math.max(0, Math.min(1, 1 - dist / 1.45));
  }

  emit() {
    const fidelity = this.computeFidelity();
    this.onChange({
      weights: [...this.weights],
      fidelity,
      locked: fidelity >= 0.94,
    });
  }

  draw(ctx) {
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#FAFBFC';
    ctx.fillRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.52;
    const baseR = Math.min(w, h) * 0.31;
    const fidelity = this.computeFidelity();
    const locked = fidelity >= 0.94;

    // Projective polar reference rings
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.06)';
    ctx.lineWidth = 1;
    for (let r = 0.5; r <= 1.25; r += 0.25) {
      ctx.beginPath();
      ctx.arc(cx, cy, baseR * r, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 3 Faint Algebraic Polynomial Building-Block Slices (Z1, Z2, Z3)
    const basisCols = ['rgba(0,47,167,0.16)', 'rgba(9,12,18,0.12)', 'rgba(196,40,71,0.14)'];
    for (let k = 0; k < 3; k++) {
      const solo = [0, 0, 0];
      solo[k] = this.weights[k];
      ctx.strokeStyle = basisCols[k];
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      for (let i = 0; i <= 140; i++) {
        const a = (i / 140) * Math.PI * 2;
        const rad = baseR * this.evalCycleRadius(a, solo);
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
    }

    // Target Topological Hodge Class α (dashed architectural target)
    ctx.strokeStyle = 'rgba(9, 12, 18, 0.55)';
    ctx.lineWidth = 1.8;
    ctx.setLineDash([6, 4]);
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      const rad = baseR * this.evalCycleRadius(a, this.target);
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);

    // User's Linear Combination of Algebraic Cycles Σ cᵢ[Zᵢ]
    ctx.fillStyle = locked ? 'rgba(0, 47, 167, 0.14)' : 'rgba(0, 47, 167, 0.07)';
    ctx.strokeStyle = locked ? '#002FA7' : '#2558FF';
    ctx.lineWidth = 2.6;
    ctx.beginPath();
    for (let i = 0; i <= 180; i++) {
      const a = (i / 180) * Math.PI * 2;
      const rad = baseR * this.evalCycleRadius(a, this.weights);
      const px = cx + Math.cos(a) * rad;
      const py = cy + Math.sin(a) * rad;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = locked ? '#002FA7' : 'rgba(9, 12, 18, 0.68)';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(
      `HODGE CLASS RECONSTRUCTION · MATCH ${(fidelity * 100).toFixed(1)}% ${locked ? '· ALGEBRAIC LOCK ✓' : ''}`,
      16,
      24
    );
  }
}

import { getWebGLDpr, onStableResize } from './viewportUtils.js';

// =========================================================================
// Unsolved Elementary Atlas (Dark Obsidian Pavilion)
// Mode 1: Collatz Conjecture (3n + 1 Hailstone Trajectory)
// Mode 2: Goldbach Conjecture (2n = p + q Comet & Prime Decomposition)
// =========================================================================

function computeCollatz(seed) {
  let n = Math.max(2, Math.floor(seed));
  const seq = [n];
  let peak = n;
  let guard = 0;
  while (n !== 1 && guard < 600) {
    n = n % 2 === 0 ? n / 2 : 3 * n + 1;
    seq.push(n);
    if (n > peak) peak = n;
    guard++;
  }
  return { seed: Math.floor(seed), seq, steps: seq.length - 1, peak };
}

function buildPrimeSieve(limit) {
  const isPrime = new Uint8Array(limit + 1);
  isPrime.fill(1);
  isPrime[0] = 0;
  isPrime[1] = 0;
  for (let p = 2; p * p <= limit; p++) {
    if (isPrime[p]) {
      for (let m = p * p; m <= limit; m += p) isPrime[m] = 0;
    }
  }
  return isPrime;
}

const GOLDBACH_MAX = 400;
const IS_PRIME = buildPrimeSieve(GOLDBACH_MAX);

function getGoldbachPairs(evenN) {
  const pairs = [];
  const half = evenN >> 1;
  for (let p = 2; p <= half; p++) {
    if (IS_PRIME[p] && IS_PRIME[evenN - p]) {
      pairs.push([p, evenN - p]);
    }
  }
  return pairs;
}

const GOLDBACH_COMET = [];
let GOLDBACH_MAX_COUNT = 1;
for (let n = 4; n <= GOLDBACH_MAX; n += 2) {
  const pairs = getGoldbachPairs(n);
  if (pairs.length > GOLDBACH_MAX_COUNT) GOLDBACH_MAX_COUNT = pairs.length;
  GOLDBACH_COMET.push({ n, count: pairs.length, pairs });
}

export class FrontiersAtlasCanvas {
  constructor(canvas, opts = {}) {
    this.canvas = canvas;
    if (!canvas) return;
    this.ctx = canvas.getContext('2d');
    this.onChange = opts.onChange || (() => {});

    this.mode = 'collatz'; // 'collatz' | 'goldbach'
    this.collatzSeed = 27;
    this.collatzData = computeCollatz(27);
    this.collatzGhosts = [19, 31, 41, 73].map(computeCollatz);
    this.tracerProgress = 0; // 0..1 continuous animation in collatz mode
    this.animSpeed = 1.0;

    this.goldbachN = 100;
    this.draggingGoldbach = false;

    this.w = 720;
    this.h = 460;
    this.dirty = true;

    this.resize();
    onStableResize(() => this.resize());
    this.bindEvents();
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

  setMode(mode) {
    this.mode = mode === 'goldbach' ? 'goldbach' : 'collatz';
    this.tracerProgress = 0;
    this.dirty = true;
    this.emit();
  }

  setCollatzSeed(seed) {
    const clean = Math.max(3, Math.min(500, Math.round(seed)));
    this.collatzSeed = clean;
    this.collatzData = computeCollatz(clean);
    this.tracerProgress = 0;
    this.dirty = true;
    this.emit();
  }

  setGoldbachN(evenVal) {
    let v = Math.round(evenVal / 2) * 2;
    v = Math.max(4, Math.min(GOLDBACH_MAX, v));
    this.goldbachN = v;
    this.dirty = true;
    this.emit();
  }

  setSpeed(s) {
    this.animSpeed = Math.max(0.3, Math.min(2.4, s));
  }

  replayCollatz() {
    this.tracerProgress = 0;
    this.dirty = true;
  }

  bindEvents() {
    const pickGoldbach = (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const px = e.clientX - rect.left;
      const padL = 52;
      const padR = 26;
      const frac = Math.max(0, Math.min(1, (px - padL) / Math.max(1, this.w - padL - padR)));
      const n = 4 + frac * (GOLDBACH_MAX - 4);
      this.setGoldbachN(n);
    };

    this.canvas.addEventListener('pointerdown', (e) => {
      if (this.mode === 'goldbach') {
        this.draggingGoldbach = true;
        this.canvas.setPointerCapture(e.pointerId);
        pickGoldbach(e);
      } else {
        // Click in Collatz canvas replays hailstone pulse or picks nearby seed
        this.replayCollatz();
      }
    });

    this.canvas.addEventListener('pointermove', (e) => {
      if (this.mode === 'goldbach' && this.draggingGoldbach) {
        pickGoldbach(e);
      }
    });

    const stop = () => {
      this.draggingGoldbach = false;
    };
    this.canvas.addEventListener('pointerup', stop);
    this.canvas.addEventListener('pointercancel', stop);
  }

  emit() {
    if (this.mode === 'collatz') {
      const { seed, steps, peak } = this.collatzData;
      this.onChange({
        mode: 'collatz',
        seed,
        steps,
        peak,
        summary: `n₀ = ${seed} · STOPPING TIME = ${steps} STEPS · PEAK = ${peak}`,
      });
    } else {
      const entry = GOLDBACH_COMET[(this.goldbachN - 4) >> 1];
      const preview = entry.pairs
        .slice(0, 3)
        .map(([p, q]) => `${p}+${q}`)
        .join('  ·  ');
      this.onChange({
        mode: 'goldbach',
        evenN: this.goldbachN,
        pairCount: entry.count,
        pairs: entry.pairs,
        summary: `2n = ${this.goldbachN} · ${entry.count} PRIME PAIRS (${preview}${entry.count > 3 ? ' …' : ''})`,
      });
    }
  }

  render(dt = 0.016) {
    if (!this.ctx) return;
    if (this.mode === 'collatz') {
      this.tracerProgress += dt * 0.24 * this.animSpeed;
      if (this.tracerProgress > 1.25) this.tracerProgress = 0;
      this.drawCollatz();
    } else if (this.dirty) {
      this.dirty = false;
      this.drawGoldbach();
    }
  }

  drawCollatz() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);

    // Deep obsidian floor
    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    const padL = 54;
    const padR = 28;
    const padT = 46;
    const padB = 46;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const { seq, steps, peak, seed } = this.collatzData;
    const logPeak = Math.log10(Math.max(16, peak * 1.25));

    const toX = (i) => padL + (i / Math.max(1, steps)) * plotW;
    const toY = (val) => padT + plotH * (1 - Math.log10(Math.max(1, val)) / logPeak);

    // Log-decade architectural grid lines (1, 10, 100, 1000, 10000)
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    for (let exp = 0; exp <= 4; exp++) {
      const v = Math.pow(10, exp);
      if (v > peak * 1.3 && exp > 1) break;
      const gy = toY(v);
      ctx.strokeStyle = exp === 0 ? 'rgba(196, 40, 71, 0.36)' : 'rgba(243, 244, 246, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();

      ctx.fillStyle = exp === 0 ? '#E0526D' : 'rgba(243, 244, 246, 0.42)';
      ctx.fillText(String(v), 12, gy + 3);
    }

    // Subtle background ghost trajectories for atmospheric depth
    ctx.lineWidth = 1;
    for (const g of this.collatzGhosts) {
      ctx.strokeStyle = 'rgba(37, 88, 255, 0.12)';
      ctx.beginPath();
      const gSteps = Math.max(1, g.steps);
      for (let i = 0; i < g.seq.length; i++) {
        const gx = padL + (i / Math.max(steps, gSteps)) * plotW;
        const gy = toY(g.seq[i]);
        if (i === 0) ctx.moveTo(gx, gy);
        else ctx.lineTo(gx, gy);
      }
      ctx.stroke();
    }

    // Main hailstone trajectory curve
    const revealFrac = Math.min(1, this.tracerProgress);
    const exactIdx = revealFrac * steps;
    const drawLimit = Math.min(steps, Math.floor(exactIdx));

    // Faint full reference trace
    ctx.strokeStyle = 'rgba(37, 88, 255, 0.28)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const px = toX(i);
      const py = toY(seq[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();

    // Illuminated active pulse trace
    ctx.strokeStyle = '#3B74FF';
    ctx.lineWidth = 2.3;
    ctx.beginPath();
    for (let i = 0; i <= drawLimit; i++) {
      const px = toX(i);
      const py = toY(seq[i]);
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    const nextIdx = Math.min(steps, drawLimit + 1);
    const sub = exactIdx - drawLimit;
    const headX = toX(drawLimit) + (toX(nextIdx) - toX(drawLimit)) * sub;
    const headY = toY(seq[drawLimit]) + (toY(seq[nextIdx]) - toY(seq[drawLimit])) * sub;
    ctx.lineTo(headX, headY);
    ctx.stroke();

    // Highlight Peak Altitude Vertex
    const peakIdx = seq.indexOf(peak);
    const peakX = toX(peakIdx);
    const peakY = toY(peak);
    ctx.strokeStyle = 'rgba(243, 244, 246, 0.35)';
    ctx.setLineDash([3, 3]);
    ctx.beginPath();
    ctx.moveTo(peakX, peakY);
    ctx.lineTo(peakX, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.fillStyle = '#F3F4F6';
    ctx.beginPath();
    ctx.arc(peakX, peakY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(`PEAK ${peak} (STEP ${peakIdx})`, Math.min(w - 155, peakX + 8), Math.max(padT + 12, peakY - 8));

    // Terminal 4 -> 2 -> 1 gravity sink
    const endX = toX(steps);
    const endY = toY(1);
    ctx.fillStyle = '#E0526D';
    ctx.beginPath();
    ctx.arc(endX, endY, 4.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillText('4→2→1 TRAP', endX - 66, endY - 10);

    // Moving luminous hailstone head
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(headX, headY, 5.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#2558FF';
    ctx.lineWidth = 2.5;
    ctx.stroke();

    // Header telemetry
    ctx.fillStyle = 'rgba(243, 244, 246, 0.84)';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText(`COLLATZ ORBIT · n₀ = ${seed} · LOG₁₀ ALTITUDE`, padL, 26);

    ctx.fillStyle = 'rgba(243, 244, 246, 0.45)';
    ctx.fillText('STEP 0', padL, h - 16);
    ctx.fillText(`STEP ${steps}`, padL + plotW - 52, h - 16);
  }

  drawGoldbach() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    ctx.clearRect(0, 0, w, h);

    ctx.fillStyle = '#090C12';
    ctx.fillRect(0, 0, w, h);

    const padL = 52;
    const padR = 26;
    const padT = 46;
    const padB = 96; // bottom strip reserved for prime pair decomposition showcase
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;

    const toX = (n) => padL + ((n - 4) / (GOLDBACH_MAX - 4)) * plotW;
    const toY = (cnt) => padT + plotH * (1 - cnt / (GOLDBACH_MAX_COUNT + 2));

    // Horizontal count guides
    ctx.font = '500 9.5px "JetBrains Mono", monospace';
    for (let c = 0; c <= GOLDBACH_MAX_COUNT; c += 5) {
      const gy = toY(c);
      ctx.strokeStyle = c === 0 ? 'rgba(196, 40, 71, 0.4)' : 'rgba(243, 244, 246, 0.08)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(padL, gy);
      ctx.lineTo(padL + plotW, gy);
      ctx.stroke();
      ctx.fillStyle = 'rgba(243, 244, 246, 0.42)';
      ctx.fillText(String(c), 20, gy + 3);
    }

    // Goldbach Comet scatter points
    for (let i = 0; i < GOLDBACH_COMET.length; i++) {
      const pt = GOLDBACH_COMET[i];
      const px = toX(pt.n);
      const py = toY(pt.count);
      const isSelected = pt.n === this.goldbachN;
      // Mod-6 harmonics create the famous braided bands in Goldbach's Comet!
      const div6 = pt.n % 6 === 0;
      ctx.fillStyle = isSelected
        ? '#FFFFFF'
        : div6
          ? 'rgba(59, 116, 255, 0.88)'
          : 'rgba(148, 178, 255, 0.45)';
      ctx.beginPath();
      ctx.arc(px, py, isSelected ? 5.2 : div6 ? 2.4 : 1.9, 0, Math.PI * 2);
      ctx.fill();
    }

    // Selected even integer vertical caliper
    const selected = GOLDBACH_COMET[(this.goldbachN - 4) >> 1];
    const sx = toX(selected.n);
    const sy = toY(selected.count);

    ctx.strokeStyle = 'rgba(59, 116, 255, 0.75)';
    ctx.lineWidth = 1.2;
    ctx.setLineDash([4, 3]);
    ctx.beginPath();
    ctx.moveTo(sx, padT);
    ctx.lineTo(sx, padT + plotH);
    ctx.stroke();
    ctx.setLineDash([]);

    ctx.strokeStyle = '#3B74FF';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(sx, sy, 9.5, 0, Math.PI * 2);
    ctx.stroke();

    // Bottom Prime Pair Decomposition Bar (2n = p + q)
    const barY = h - 54;
    ctx.fillStyle = 'rgba(255, 255, 255, 0.04)';
    ctx.fillRect(padL, barY - 22, plotW, 56);
    ctx.strokeStyle = 'rgba(243, 244, 246, 0.14)';
    ctx.strokeRect(padL, barY - 22, plotW, 56);

    ctx.fillStyle = '#3B74FF';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText(`2n = ${selected.n}   →   g(${selected.n}) = ${selected.count} PRIME SUMS`, padL + 12, barY - 4);

    // Render up to 6 prime pairs cleanly
    const pairsStr = selected.pairs
      .slice(0, 7)
      .map(([p, q]) => `${p}+${q}`)
      .join('   ·   ');
    ctx.fillStyle = 'rgba(243, 244, 246, 0.86)';
    ctx.font = '400 11px "JetBrains Mono", monospace';
    ctx.fillText(
      pairsStr + (selected.pairs.length > 7 ? `   (+${selected.pairs.length - 7} MORE)` : ''),
      padL + 12,
      barY + 18
    );

    // Header
    ctx.fillStyle = 'rgba(243, 244, 246, 0.84)';
    ctx.font = '500 10.5px "JetBrains Mono", monospace';
    ctx.fillText('GOLDBACH COMET · g(2n) = #{(p, q) PRIME : p + q = 2n} · NEVER ZERO', padL, 26);
  }
}

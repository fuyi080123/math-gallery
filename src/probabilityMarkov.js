/**
 * ACT V · Dark Contrast Pavilion: Brownian Diffusion & Markov Chain Equilibrium
 * Mode 1 (brownian): Click/drag to release luminous particle clusters undergoing 2D random walk,
 *                    diffusing into expanding Gaussian halos with theoretical √(2Dt) ring.
 * Mode 2 (markov):   3-State Markov Transition System (A, B, C) showing particles flowing along
 *                    directed edges until empirical proportions converge onto stationary eigenvector πP = π!
 */

const MARKOV_PRESETS = {
  balanced: {
    name: 'SYMMETRIC ERGODIC',
    P: [
      [0.50, 0.30, 0.20],
      [0.20, 0.50, 0.30],
      [0.30, 0.20, 0.50],
    ],
    pi: [1 / 3, 1 / 3, 1 / 3],
  },
  attractor: {
    name: 'STATE A ATTRACTOR',
    P: [
      [0.75, 0.15, 0.10],
      [0.45, 0.40, 0.15],
      [0.40, 0.25, 0.35],
    ],
    pi: [0.631, 0.222, 0.147],
  },
  cyclic: {
    name: 'CYCLIC DRIFT',
    P: [
      [0.20, 0.70, 0.10],
      [0.10, 0.20, 0.70],
      [0.70, 0.10, 0.20],
    ],
    pi: [1 / 3, 1 / 3, 1 / 3],
  },
};

export class ProbabilityMarkovCanvas {
  constructor(canvas, { onChange } = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.onChange = onChange || (() => {});

    this.mode = 'brownian'; // 'brownian' | 'markov'
    this.volatility = 1.0;
    this.speed = 1.0;
    this.width = 0;
    this.height = 0;
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    // Brownian particles
    this.particles = [];
    this.elapsedDiffusion = 0;

    // Markov chain state
    this.markovPreset = 'attractor';
    this.markovParticles = [];
    this.markovStepAcc = 0;
    this.markovSteps = 0;

    this.bindEvents();
    this.resize();
    this.resetBrownian();
    this.resetMarkov();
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
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'brownian') this.resetBrownian();
    else this.resetMarkov();
  }

  setMarkovPreset(key) {
    if (!MARKOV_PRESETS[key]) return;
    this.markovPreset = key;
    this.resetMarkov();
  }

  setVolatility(v) {
    this.volatility = v;
  }

  setSpeed(s) {
    this.speed = s;
  }

  resetBrownian() {
    this.particles = [];
    this.elapsedDiffusion = 0;
    this.seedCluster(0, 0, 260);
  }

  seedCluster(wx, wy, count = 110) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: wx + (Math.random() - 0.5) * 4,
        y: wy + (Math.random() - 0.5) * 4,
        isLead: i === 0 && this.particles.length === 0,
        trail: [],
      });
    }
    if (this.particles.length > 650) {
      this.particles.splice(1, this.particles.length - 650);
    }
  }

  resetMarkov() {
    this.markovParticles = [];
    this.markovSteps = 0;
    // Start 100% of particles in State C so convergence to π is visually unmistakable!
    for (let i = 0; i < 240; i++) {
      this.markovParticles.push({
        state: 2,
        from: 2,
        to: 2,
        progress: 1,
        jitterA: Math.random() * Math.PI * 2,
        jitterR: 12 + Math.random() * 24,
      });
    }
    this.emitStats();
  }

  stepMarkov() {
    const P = MARKOV_PRESETS[this.markovPreset].P;
    for (const p of this.markovParticles) {
      const row = P[p.state];
      const r = Math.random();
      const next = r < row[0] ? 0 : r < row[0] + row[1] ? 1 : 2;
      p.from = p.state;
      p.to = next;
      p.state = next;
      p.progress = 0;
    }
    this.markovSteps++;
    this.emitStats();
  }

  emitStats() {
    if (this.mode === 'brownian') {
      const n = Math.max(1, this.particles.length);
      let sumR2 = 0;
      for (const p of this.particles) sumR2 += p.x * p.x + p.y * p.y;
      const rms = Math.sqrt(sumR2 / n);
      this.onChange({
        mode: 'brownian',
        summary: `N = ${this.particles.length} · RMS RADIUS = ${rms.toFixed(1)}px`,
      });
    } else {
      const counts = [0, 0, 0];
      for (const p of this.markovParticles) counts[p.state]++;
      const n = Math.max(1, this.markovParticles.length);
      const pi = MARKOV_PRESETS[this.markovPreset].pi;
      this.onChange({
        mode: 'markov',
        summary: `STEP ${this.markovSteps} · A ${(counts[0] / n * 100).toFixed(0)}% (π ${(pi[0] * 100).toFixed(0)}%) · B ${(counts[1] / n * 100).toFixed(0)}% · C ${(counts[2] / n * 100).toFixed(0)}%`,
      });
    }
  }

  bindEvents() {
    const spawnAt = (e) => {
      if (this.mode !== 'brownian') {
        this.stepMarkov();
        return;
      }
      const rect = this.canvas.getBoundingClientRect();
      const wx = e.clientX - rect.left - this.width * 0.5;
      const wy = e.clientY - rect.top - this.height * 0.5;
      this.seedCluster(wx, wy, 90);
      this.emitStats();
    };
    this.canvas.addEventListener('pointerdown', spawnAt);
  }

  render(dt) {
    if (this.width < 10 || this.height < 10) {
      this.resize();
      if (this.width < 10) return;
    }

    const ctx = this.ctx;
    const cx = this.width * 0.5;
    const cy = this.height * 0.5;

    ctx.clearRect(0, 0, this.width, this.height);

    // Subtle dark architectural crosshairs
    ctx.strokeStyle = 'rgba(243, 244, 246, 0.06)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(this.width, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, this.height);
    ctx.stroke();

    if (this.mode === 'brownian') {
      const stepSigma = 36 * this.volatility * Math.sqrt(dt * this.speed);
      this.elapsedDiffusion += dt * this.speed;

      for (const p of this.particles) {
        // Box-Muller isotropic Gaussian increment
        const u1 = Math.max(1e-6, Math.random());
        const u2 = Math.random();
        const mag = Math.sqrt(-2 * Math.log(u1)) * stepSigma;
        p.x += Math.cos(2 * Math.PI * u2) * mag;
        p.y += Math.sin(2 * Math.PI * u2) * mag;

        // Soft containment bounce
        const limX = cx - 18;
        const limY = cy - 18;
        if (Math.abs(p.x) > limX) p.x = Math.sign(p.x) * limX;
        if (Math.abs(p.y) > limY) p.y = Math.sign(p.y) * limY;

        if (p.isLead) {
          p.trail.push([p.x, p.y]);
          if (p.trail.length > 260) p.trail.shift();
        }
      }

      // Theoretical diffusion RMS radius √(2 D t)
      const theoR = Math.min(Math.min(cx, cy) - 24, 36 * this.volatility * Math.sqrt(2 * this.elapsedDiffusion));
      ctx.save();
      ctx.strokeStyle = 'rgba(59, 123, 255, 0.42)';
      ctx.setLineDash([6, 5]);
      ctx.lineWidth = 1.2;
      ctx.beginPath();
      ctx.arc(cx, cy, theoR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);

      // Draw ensemble particles
      for (const p of this.particles) {
        if (p.isLead) continue;
        ctx.fillStyle = 'rgba(59, 123, 255, 0.65)';
        ctx.beginPath();
        ctx.arc(cx + p.x, cy + p.y, 2.2, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw hero tracked particle path in crisp Ice-White
      const lead = this.particles[0];
      if (lead && lead.trail.length > 1) {
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.78)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        lead.trail.forEach((pt, idx) => {
          if (idx === 0) ctx.moveTo(cx + pt[0], cy + pt[1]);
          else ctx.lineTo(cx + pt[0], cy + pt[1]);
        });
        ctx.stroke();

        ctx.fillStyle = '#FFFFFF';
        ctx.beginPath();
        ctx.arc(cx + lead.x, cy + lead.y, 4, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();

      if (Math.floor(this.elapsedDiffusion * 4) !== Math.floor((this.elapsedDiffusion - dt * this.speed) * 4)) {
        this.emitStats();
      }
    } else {
      // 3-State Markov Chain Visualization
      const R = Math.min(this.width, this.height) * 0.30;
      const nodes = [
        { label: 'STATE A', x: cx, y: cy - R * 0.92 },
        { label: 'STATE B', x: cx - R * 0.98, y: cy + R * 0.65 },
        { label: 'STATE C', x: cx + R * 0.98, y: cy + R * 0.65 },
      ];

      this.markovStepAcc += dt * this.speed;
      if (this.markovStepAcc >= 1.1) {
        this.markovStepAcc = 0;
        this.stepMarkov();
      }

      const P = MARKOV_PRESETS[this.markovPreset].P;
      const pi = MARKOV_PRESETS[this.markovPreset].pi;
      const counts = [0, 0, 0];

      // Draw directed transition edges
      ctx.save();
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          if (i === j || P[i][j] < 0.05) continue;
          const a = nodes[i], b = nodes[j];
          ctx.strokeStyle = `rgba(168, 197, 255, ${(0.12 + P[i][j] * 0.45).toFixed(2)})`;
          ctx.lineWidth = 1 + P[i][j] * 1.5;
          ctx.beginPath();
          ctx.moveTo(a.x, a.y);
          ctx.lineTo(b.x, b.y);
          ctx.stroke();
        }
      }

      // Advance & draw transitioning particles
      for (const p of this.markovParticles) {
        counts[p.state]++;
        p.progress = Math.min(1, p.progress + dt * 1.7 * this.speed);
        const ease = 1 - Math.pow(1 - p.progress, 3);
        const fromN = nodes[p.from];
        const toN = nodes[p.to];
        const ox = Math.cos(p.jitterA) * p.jitterR;
        const oy = Math.sin(p.jitterA) * p.jitterR;
        const px = fromN.x + (toN.x - fromN.x) * ease + ox;
        const py = fromN.y + (toN.y - fromN.y) * ease + oy;

        ctx.fillStyle = p.progress < 0.98 ? '#FFFFFF' : 'rgba(59, 123, 255, 0.78)';
        ctx.beginPath();
        ctx.arc(px, py, p.progress < 0.98 ? 2.6 : 2.1, 0, Math.PI * 2);
        ctx.fill();
      }

      // Draw 3 State Architectural Rings + Live Proportion vs Eigenvector π
      const total = Math.max(1, this.markovParticles.length);
      nodes.forEach((n, idx) => {
        const emp = counts[idx] / total;
        const ringR = 36 + emp * 36;

        ctx.strokeStyle = 'rgba(59, 123, 255, 0.85)';
        ctx.fillStyle = 'rgba(9, 12, 18, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.arc(n.x, n.y, ringR, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        // Stationary eigenvector target ring (dashed gold/silver)
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.32)';
        ctx.setLineDash([4, 4]);
        ctx.beginPath();
        ctx.arc(n.x, n.y, 36 + pi[idx] * 36, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '500 11px "JetBrains Mono", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(n.label, n.x, n.y - 6);
        ctx.fillStyle = '#5C8DFF';
        ctx.fillText(`${(emp * 100).toFixed(0)}%`, n.x, n.y + 10);
        ctx.fillStyle = 'rgba(243, 244, 246, 0.55)';
        ctx.font = '400 9.5px "JetBrains Mono", monospace';
        ctx.fillText(`π=${(pi[idx] * 100).toFixed(0)}%`, n.x, n.y + 24);
      });
      ctx.restore();
    }
  }
}

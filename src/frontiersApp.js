import { DampedScrollEngine } from './scrollEngine.js';
import { ContourField } from './contourField.js';
import { SoundEngine } from './soundEngine.js';
import { FrontiersHero } from './frontiersHeroAstrolabe.js';
import {
  RiemannPlateCanvas,
  PvsNPPlateCanvas,
  PoincarePlateCanvas,
  NavierStokesPlateCanvas,
  YangMillsPlateCanvas,
  BSDPlateCanvas,
  HodgePlateCanvas,
} from './frontiersPlates.js';
import { ZetaSpiralLabCanvas } from './frontiersLab.js';
import { FrontiersAtlasCanvas } from './frontiersAtlas.js';
import { getGalleryLayoutMode, isCoarsePointer, onStableResize } from './viewportUtils.js';

// =========================================================================
// 1. Opening Museum Curtain Preloader
// =========================================================================
function runPreloader() {
  const preloader = document.getElementById('preloader');
  const countEl = document.getElementById('preloader-count');
  const fillEl = document.getElementById('preloader-fill');
  const zetaEl = document.getElementById('preloader-zeta');
  const bars = Array.from(document.querySelectorAll('#sanctuary-bars .sanctuary-bar'));
  if (!preloader) return;

  const romans = ['I', 'II', 'III · ✓', 'IV', 'V', 'VI', 'VII'];
  const start = performance.now();
  const duration = 980;

  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const progress = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const pct = Math.round(progress * 100);
    if (countEl) countEl.textContent = String(pct).padStart(3, '0');
    if (fillEl) fillEl.style.width = `${pct}%`;
    const litCount = Math.min(7, Math.floor(progress * 7.4));
    bars.forEach((b, idx) => b.classList.toggle('is-lit', idx < litCount));
    if (zetaEl && litCount > 0) zetaEl.textContent = `PEAK ${romans[litCount - 1]} / VII`;

    if (t < 1) {
      requestAnimationFrame(tick);
    } else {
      setTimeout(() => preloader.classList.add('is-done'), 160);
    }
  };
  requestAnimationFrame(tick);
}

runPreloader();

// =========================================================================
// 2. Core Shared Engines
// =========================================================================
const scrollEngine = new DampedScrollEngine({ lambda: 6.8, wheelMultiplier: 1.05 });
const contourField = new ContourField(document.getElementById('contour-canvas'));
const frontiersHero = new FrontiersHero(document.getElementById('frontiers-hero-canvas'));
const soundEngine = new SoundEngine();

// Audio Toggle Pill & Master Volume Fader (shared localStorage key)
const audioControl = document.getElementById('audio-control');
const audioBtn = document.getElementById('audio-toggle');
const audioLevelTrigger = document.getElementById('audio-level-trigger');
const audioLabel = document.getElementById('audio-label');
const audioVolSlider = document.getElementById('audio-volume');
const audioVolVal = document.getElementById('audio-vol-val');

if (audioVolSlider) {
  const initPct = Math.round(soundEngine.getVolume() * 100);
  audioVolSlider.value = String(initPct);
  if (audioVolVal) audioVolVal.textContent = `${initPct}%`;
  if (audioLevelTrigger) audioLevelTrigger.textContent = `${initPct}%`;
  audioVolSlider.addEventListener('input', () => {
    const pct = parseInt(audioVolSlider.value, 10);
    soundEngine.setVolume(pct / 100);
    if (audioVolVal) audioVolVal.textContent = `${pct}%`;
    if (audioLevelTrigger) audioLevelTrigger.textContent = `${pct}%`;
  });
}

audioLevelTrigger?.addEventListener('click', (e) => {
  e.stopPropagation();
  const isOpen = audioControl?.classList.toggle('is-open') ?? false;
  audioLevelTrigger.setAttribute('aria-expanded', String(isOpen));
});

document.addEventListener('pointerdown', (e) => {
  if (audioControl?.classList.contains('is-open') && !audioControl.contains(e.target)) {
    audioControl.classList.remove('is-open');
    audioLevelTrigger?.setAttribute('aria-expanded', 'false');
  }
});

audioBtn?.addEventListener('click', () => {
  const on = soundEngine.toggle();
  audioBtn.classList.toggle('is-on', on);
  audioBtn.setAttribute('aria-pressed', String(on));
  if (audioLabel) audioLabel.textContent = on ? 'AUDIO: ON' : 'AUDIO: OFF';
});

// Hero cursor telemetry
const heroCoordEl = document.getElementById('hero-cursor-coord');
window.addEventListener(
  'pointermove',
  (e) => {
    if (!heroCoordEl || e.pointerType === 'touch') return;
    const sigma = (0.1 + (e.clientX / Math.max(1, window.innerWidth)) * 0.8).toFixed(2);
    const tVal = (50 - (e.clientY / Math.max(1, window.innerHeight)) * 50).toFixed(2);
    heroCoordEl.textContent = `σ: ${sigma}  t: ${tVal}`;
  },
  { passive: true }
);

// =========================================================================
// 3. Curtain Navigation Menu & Smooth Damped Anchor Scrolling
// =========================================================================
const menuToggle = document.getElementById('menu-toggle');
const curtainMenu = document.getElementById('curtain-menu');

function setMenuOpen(open) {
  curtainMenu?.classList.toggle('is-open', open);
  curtainMenu?.setAttribute('aria-hidden', String(!open));
  menuToggle?.setAttribute('aria-expanded', String(open));
  scrollEngine.setLocked(open);
}

menuToggle?.addEventListener('click', () => {
  setMenuOpen(!curtainMenu?.classList.contains('is-open'));
});

document.querySelectorAll('[data-scroll-to]').forEach((btn) => {
  btn.addEventListener('click', (e) => {
    e.preventDefault();
    const target = btn.getAttribute('data-scroll-to');
    if (curtainMenu?.classList.contains('is-open')) setMenuOpen(false);
    scrollEngine.scrollTo(target);
  });
});

// =========================================================================
// 4. ACT III · 7 Solemn Play Millennium Prize Exhibition Plates
// =========================================================================
const plateCanvases = [];
const solvedCalibs = new Set();

function markCalibrated(id, canvasInst) {
  if (solvedCalibs.has(id)) return;
  solvedCalibs.add(id);
  const card = document.getElementById(`calib-card-${id}`);
  const plateEl = document.getElementById(`plate-el-${id}`);
  const pip = document.querySelector(`.pip[data-pip="${id}"]`);
  if (card) {
    card.classList.add('is-solved');
    const st = card.querySelector('[data-calib-state]');
    if (st) st.textContent = 'CALIBRATED ✓';
  }
  plateEl?.classList.add('is-calibrated');
  pip?.classList.add('is-lit');
  canvasInst?.triggerResonance?.();
  soundEngine.playResonance();
}

// PLATE 01: Riemann Hypothesis
const rhKSlider = document.getElementById('rh-k-slider');
const rhKVal = document.getElementById('rh-k-val');
let plate1;
plate1 = new RiemannPlateCanvas(document.getElementById('canvas-f-1'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ sigma, zeroCount, err, onLine }) => {
    if (rhKVal) rhKVal.textContent = `K = ${zeroCount}`;
    const wrap = document.getElementById('telemetry-f-1');
    if (wrap) {
      const sEl = wrap.querySelector('[data-field="sigma"]');
      sEl.textContent = sigma.toFixed(2);
      sEl.className = `tele-val ${onLine ? 'klein-text' : 'crimson-text'}`;
      wrap.querySelector('[data-field="err"]').textContent = err.toFixed(2);
      const stEl = wrap.querySelector('[data-field="status"]');
      stEl.textContent = onLine ? 'ON Re=½' : 'OFF-LINE';
      stEl.className = `tele-val ${onLine ? 'klein-text' : 'crimson-text'}`;
    }
    if (onLine && zeroCount >= 10) {
      markCalibrated(1, plate1);
    }
  },
});
plateCanvases.push(plate1);

rhKSlider?.addEventListener('input', () => plate1.setZeroCount(parseInt(rhKSlider.value, 10)));
document.getElementById('btn-rh-snap')?.addEventListener('click', () => {
  plate1.setSigma(0.5);
  if (plate1.zeroCount < 12) {
    plate1.setZeroCount(12);
    if (rhKSlider) rhKSlider.value = '12';
  }
});
document.getElementById('btn-rh-off')?.addEventListener('click', () => plate1.setSigma(0.8));

// PLATE 02: P vs NP
const pnpNSlider = document.getElementById('pnp-n-slider');
const pnpNVal = document.getElementById('pnp-n-val');
let plate2;
plate2 = new PvsNPPlateCanvas(document.getElementById('canvas-f-2'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ visited, total, length, verified, nodeCountN }) => {
    if (pnpNVal) pnpNVal.textContent = `N = ${nodeCountN}`;
    const wrap = document.getElementById('telemetry-f-2');
    if (wrap) {
      wrap.querySelector('[data-field="nodes"]').textContent = `${visited} / ${total}`;
      wrap.querySelector('[data-field="len"]').textContent = length.toFixed(1);
      const vEl = wrap.querySelector('[data-field="ver"]');
      vEl.textContent = verified ? 'PASS ✓' : visited === total ? 'OVER BUDGET' : 'OPEN';
      vEl.className = `tele-val ${verified ? 'klein-text' : visited === total ? 'crimson-text' : ''}`;
    }
    if (verified) {
      markCalibrated(2, plate2);
    }
  },
});
plateCanvases.push(plate2);

pnpNSlider?.addEventListener('input', () => plate2.setComplexityN(parseInt(pnpNSlider.value, 10)));
document.getElementById('btn-pnp-solve')?.addEventListener('click', () => plate2.solveOptimal());
document.getElementById('btn-pnp-clear')?.addEventListener('click', () => plate2.clearPath());

// PLATE 03: Poincaré Conjecture (SOLVED)
const poinSlider = document.getElementById('poin-r-slider');
const poinVal = document.getElementById('poin-r-val');
let plate3;
plate3 = new PoincarePlateCanvas(document.getElementById('canvas-f-3'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ surface, lasso, snagged, shrunk, ricciDone, sawTorusSnag, sawSphereShrink }) => {
    const pct = Math.round(lasso * 100);
    if (poinVal) poinVal.textContent = `${pct}%`;
    if (poinSlider && document.activeElement !== poinSlider) poinSlider.value = String(pct);

    const wrap = document.getElementById('telemetry-f-3');
    if (wrap) {
      wrap.querySelector('[data-field="surf"]').textContent = surface === 'sphere' ? 'SPHERE S³' : 'TORUS';
      const stEl = wrap.querySelector('[data-field="state"]');
      stEl.textContent = snagged ? 'SNAGGED!' : shrunk ? 'POINT ✓' : 'OPEN';
      stEl.className = `tele-val ${snagged ? 'crimson-text' : shrunk ? 'klein-text' : ''}`;
      wrap.querySelector('[data-field="pi1"]').textContent = surface === 'sphere' ? '0 (TRIVIAL)' : 'ℤ × ℤ';
    }
    if ((sawTorusSnag && sawSphereShrink) || (surface === 'sphere' && (shrunk || ricciDone))) {
      markCalibrated(3, plate3);
    }
  },
});
plateCanvases.push(plate3);

poinSlider?.addEventListener('input', () => plate3.setLasso(parseInt(poinSlider.value, 10) / 100));
document.querySelectorAll('[data-poin-surf]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-poin-surf]').forEach((b) => b.classList.toggle('btn-inline-klein', b === btn));
    plate3.setSurface(btn.getAttribute('data-poin-surf'));
  });
});
document.getElementById('btn-poin-ricci')?.addEventListener('click', () => {
  document.querySelectorAll('[data-poin-surf]').forEach((b) =>
    b.classList.toggle('btn-inline-klein', b.getAttribute('data-poin-surf') === 'sphere')
  );
  plate3.toggleRicciFlow();
});

// PLATE 04: Navier-Stokes Equations (continuous when corridor visible)
const nsReSlider = document.getElementById('ns-re-slider');
const nsReVal = document.getElementById('ns-re-val');
let plate4;
plate4 = new NavierStokesPlateCanvas(document.getElementById('canvas-f-4'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ reynolds, peakVorticity, turbulent }) => {
    if (nsReVal) nsReVal.textContent = `Re = ${reynolds}`;
    if (nsReSlider && document.activeElement !== nsReSlider) nsReSlider.value = String(reynolds);
    const wrap = document.getElementById('telemetry-f-4');
    if (wrap) {
      wrap.querySelector('[data-field="re"]').textContent = String(reynolds);
      const vEl = wrap.querySelector('[data-field="vort"]');
      vEl.textContent = peakVorticity.toFixed(2);
      vEl.className = `tele-val ${reynolds >= 2600 ? 'crimson-text' : 'klein-text'}`;
      const rEl = wrap.querySelector('[data-field="reg"]');
      rEl.textContent = reynolds >= 2600 ? 'TURBULENT' : 'LAMINAR';
      rEl.className = `tele-val ${reynolds >= 2600 ? 'crimson-text' : ''}`;
    }
    if (turbulent) {
      markCalibrated(4, plate4);
    }
  },
});
plateCanvases.push(plate4);

nsReSlider?.addEventListener('input', () => plate4.setReynolds(parseInt(nsReSlider.value, 10)));
document.getElementById('btn-ns-turb')?.addEventListener('click', () => {
  plate4.setReynolds(3800);
  plate4.userStirred = Math.max(1, plate4.userStirred);
  plate4.vortices.push({ x: 0.52, y: 0.5, strength: 1.35, radius: 0.11 });
  if (plate4.vortices.length > 10) plate4.vortices.shift();
  plate4.emit();
});
document.getElementById('btn-ns-reset')?.addEventListener('click', () => plate4.resetFlow());

// PLATE 05: Yang-Mills & Mass Gap
let plate5;
plate5 = new YangMillsPlateCanvas(document.getElementById('canvas-f-5'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ sep, energy, snapped }) => {
    const wrap = document.getElementById('telemetry-f-5');
    if (wrap) {
      wrap.querySelector('[data-field="sep"]').textContent = `${sep.toFixed(2)} fm`;
      wrap.querySelector('[data-field="energy"]').textContent = `${energy.toFixed(2)} GeV`;
      const gEl = wrap.querySelector('[data-field="gap"]');
      gEl.textContent = snapped ? 'Δ=1.52 GeV' : '> 0';
    }
    if (snapped) {
      markCalibrated(5, plate5);
    }
  },
});
plateCanvases.push(plate5);

document.getElementById('btn-ym-snap')?.addEventListener('click', () => plate5.setSeparation(0.78));
document.getElementById('btn-ym-reset')?.addEventListener('click', () => plate5.setSeparation(0.26));

// PLATE 06: Birch and Swinnerton-Dyer
let plate6;
plate6 = new BSDPlateCanvas(document.getElementById('canvas-f-6'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ rank, lVal, sx, sy, hasAdded }) => {
    const wrap = document.getElementById('telemetry-f-6');
    if (wrap) {
      const lEl = wrap.querySelector('[data-field="lval"]');
      lEl.textContent = lVal.toFixed(2);
      lEl.className = `tele-val ${rank === 1 ? 'klein-text' : 'crimson-text'}`;
      wrap.querySelector('[data-field="rank"]').textContent = rank === 1 ? '≥ 1 (∞)' : '0 (FINITE)';
      wrap.querySelector('[data-field="sum"]').textContent = `(${sx.toFixed(1)}, ${sy.toFixed(1)})`;
    }
    if (rank === 1 && hasAdded) {
      markCalibrated(6, plate6);
    }
  },
});
plateCanvases.push(plate6);

document.querySelectorAll('[data-bsd-rank]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-bsd-rank]').forEach((b) => b.classList.toggle('btn-inline-klein', b === btn));
    plate6.setRankMode(parseInt(btn.getAttribute('data-bsd-rank'), 10));
  });
});

// PLATE 07: Hodge Conjecture
const hodgeSliders = [
  { s: document.getElementById('hodge-s1'), v: document.getElementById('hodge-v1') },
  { s: document.getElementById('hodge-s2'), v: document.getElementById('hodge-v2') },
  { s: document.getElementById('hodge-s3'), v: document.getElementById('hodge-v3') },
];

let plate7;
plate7 = new HodgePlateCanvas(document.getElementById('canvas-f-7'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ weights, locked }) => {
    for (let i = 0; i < 3; i++) {
      const w = weights[i];
      if (hodgeSliders[i].v) hodgeSliders[i].v.textContent = `${w >= 0 ? '+' : ''}${w.toFixed(2)}`;
      if (hodgeSliders[i].s && document.activeElement !== hodgeSliders[i].s) {
        hodgeSliders[i].s.value = w.toFixed(2);
      }
    }
    if (locked) {
      markCalibrated(7, plate7);
    }
  },
});
plateCanvases.push(plate7);

hodgeSliders.forEach((item, idx) => {
  item.s?.addEventListener('input', () => plate7.setWeight(idx, parseFloat(item.s.value)));
});
document.getElementById('btn-hodge-align')?.addEventListener('click', () => plate7.alignExact());
document.getElementById('btn-hodge-reset')?.addEventListener('click', () => plate7.resetWeights());

// =========================================================================
// 5. ACT IV · Zeta Spiral Lab
// =========================================================================
const zetaBadge = document.getElementById('zeta-badge');
const zetaSigmaSlider = document.getElementById('zeta-sigma-slider');
const zetaSigmaVal = document.getElementById('zeta-sigma-val');
const zetaTSlider = document.getElementById('zeta-t-slider');
const zetaTVal = document.getElementById('zeta-t-val');
const zetaSweepBtn = document.getElementById('btn-zeta-sweep');

const zetaLab = new ZetaSpiralLabCanvas(document.getElementById('zeta-lab-canvas'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ sigma, t, re, im, mag, atZero, nearestZero, sweeping }) => {
    const onCrit = Math.abs(sigma - 0.5) < 0.005;
    if (zetaBadge) {
      zetaBadge.textContent = onCrit ? 'Re(s) = 0.50 · CRITICAL LINE' : `Re(s) = ${sigma.toFixed(2)} · OFF CRITICAL LINE`;
    }
    if (zetaSigmaVal) zetaSigmaVal.textContent = sigma.toFixed(2);
    if (zetaSigmaSlider && document.activeElement !== zetaSigmaSlider) zetaSigmaSlider.value = sigma.toFixed(2);
    if (zetaTVal) zetaTVal.textContent = t.toFixed(2);
    if (zetaTSlider && document.activeElement !== zetaTSlider) zetaTSlider.value = t.toFixed(2);
    if (zetaSweepBtn) zetaSweepBtn.textContent = sweeping ? 'PAUSE SWEEP ❚❚' : 'SWEEP t ▶';

    const valOut = document.getElementById('zeta-val-out');
    const magOut = document.getElementById('zeta-mag-out');
    const stateOut = document.getElementById('zeta-state-out');
    const nearOut = document.getElementById('zeta-near-out');

    if (valOut) valOut.textContent = `${re >= 0 ? '+' : ''}${re.toFixed(3)} ${im >= 0 ? '+' : '−'} ${Math.abs(im).toFixed(3)}i`;
    if (magOut) {
      magOut.textContent = mag.toFixed(4);
      magOut.className = atZero ? 'klein-text' : '';
    }
    if (stateOut) {
      stateOut.textContent = atZero ? 'ZERO LOCKED ✓' : onCrit ? 'ON CRITICAL LINE' : 'ORIGIN MISSED';
      stateOut.className = onCrit ? 'klein-text' : 'crimson-text';
    }
    if (nearOut) nearOut.textContent = `t = ${nearestZero.toFixed(3)}`;
  },
});

zetaSigmaSlider?.addEventListener('input', () => zetaLab.setSigma(parseFloat(zetaSigmaSlider.value)));
zetaTSlider?.addEventListener('input', () => {
  zetaLab.sweeping = false;
  zetaLab.setT(parseFloat(zetaTSlider.value));
});
zetaSweepBtn?.addEventListener('click', () => zetaLab.toggleSweep());
document.getElementById('btn-zeta-crit')?.addEventListener('click', () => zetaLab.setSigma(0.5));
document.getElementById('toggle-zeta-ghost')?.addEventListener('change', (e) => {
  zetaLab.showFullGhost = e.target.checked;
  zetaLab.markDirty();
});

document.querySelectorAll('[data-zeta-zero]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-zeta-zero]').forEach((b) => b.classList.toggle('is-active', b === btn));
    zetaLab.jumpToZero(parseFloat(btn.getAttribute('data-zeta-zero')));
  });
});

// =========================================================================
// 6. ACT V · Dark Contrast Pavilion: Unsolved Elementary Atlas
// =========================================================================
const atlasStatEl = document.getElementById('atlas-live-stat');
const atlasDescEl = document.getElementById('atlas-desc');
const atlasBadgeEl = document.getElementById('atlas-badge');
const collatzControls = document.getElementById('atlas-collatz-controls');
const goldbachControls = document.getElementById('atlas-goldbach-controls');
const collatzSeedSlider = document.getElementById('collatz-seed-slider');
const collatzSeedVal = document.getElementById('collatz-seed-val');
const goldbachNSlider = document.getElementById('goldbach-n-slider');
const goldbachNVal = document.getElementById('goldbach-n-val');
const atlasReplayBtn = document.getElementById('btn-atlas-replay');

const atlasCanvas = new FrontiersAtlasCanvas(document.getElementById('atlas-canvas'), {
  onChange: ({ mode, seed, evenN, summary }) => {
    if (atlasStatEl) atlasStatEl.textContent = summary;
    if (mode === 'collatz') {
      if (collatzSeedVal) collatzSeedVal.textContent = String(seed);
      if (collatzSeedSlider && document.activeElement !== collatzSeedSlider) collatzSeedSlider.value = String(seed);
    } else if (mode === 'goldbach') {
      if (goldbachNVal) goldbachNVal.textContent = String(evenN);
      if (goldbachNSlider && document.activeElement !== goldbachNSlider) goldbachNSlider.value = String(evenN);
    }
  },
});

document.querySelectorAll('[data-atlas-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.getAttribute('data-atlas-mode');
    document.querySelectorAll('[data-atlas-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
    atlasCanvas.setMode(mode);
    if (collatzControls) collatzControls.style.display = mode === 'collatz' ? '' : 'none';
    if (goldbachControls) goldbachControls.style.display = mode === 'goldbach' ? '' : 'none';
    if (atlasReplayBtn) atlasReplayBtn.style.display = mode === 'collatz' ? '' : 'none';
    if (atlasDescEl) {
      atlasDescEl.textContent =
        mode === 'collatz'
          ? '偶数除以 2，奇数乘 3 加 1——哪怕是区区 27，也会一路飙升至 9232 后才坍缩进 4→2→1 循环。埃尔德什曾说：“数学还没有准备好回答这样的问题。”'
          : '任意大于 2 的偶数是否都能写成两个素数之和？在右侧彗星图上拖动滑块，可见拆解种数 g(2n) 随着偶数增大呈辫状攀升，从未触及零线。';
    }
    if (atlasBadgeEl) {
      atlasBadgeEl.textContent =
        mode === 'collatz'
          ? 'CLICK TO REPLAY ORBIT · EVERY TESTED INTEGER FALLS TO 1'
          : 'DRAG ACROSS COMET · INSPECT 2n = p + q PRIME PAIRS';
    }
  });
});

collatzSeedSlider?.addEventListener('input', () => atlasCanvas.setCollatzSeed(parseInt(collatzSeedSlider.value, 10)));
document.querySelectorAll('[data-collatz-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-collatz-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
    atlasCanvas.setCollatzSeed(parseInt(btn.getAttribute('data-collatz-preset'), 10));
  });
});

goldbachNSlider?.addEventListener('input', () => atlasCanvas.setGoldbachN(parseInt(goldbachNSlider.value, 10)));
document.querySelectorAll('[data-goldbach-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-goldbach-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
    atlasCanvas.setGoldbachN(parseInt(btn.getAttribute('data-goldbach-preset'), 10));
  });
});

atlasReplayBtn?.addEventListener('click', () => atlasCanvas.replayCollatz());

// =========================================================================
// 7. Scroll Choreography (Vertical ↓ → Horizontal → → Vertical ↓)
//    Zero forced layout reads inside rAF!
// =========================================================================
const hudHeader = document.querySelector('.hud-header');
const hudSection = document.getElementById('hud-section');
const hudAxis = document.getElementById('hud-axis');
const hudVel = document.getElementById('hud-velocity');
const hudProg = document.getElementById('hud-progress');
const hudProgBar = document.getElementById('hud-progress-bar');

const manifestoEl = document.getElementById('manifesto');
const galleryRunway = document.getElementById('gallery-runway');
const galleryTrack = document.getElementById('gallery-track');
const galleryRailFill = document.getElementById('gallery-rail-fill');
const galleryIndicator = document.getElementById('gallery-plate-indicator');
const sandboxEl = document.getElementById('sandbox');
const atlasEl = document.getElementById('atlas');
const plateEls = Array.from(document.querySelectorAll('#gallery-track .plate'));
const railPrevBtn = document.getElementById('rail-prev');
const railNextBtn = document.getElementById('rail-next');
const TOTAL_PLATES = plateEls.length; // 7

const metrics = {
  mode: getGalleryLayoutMode(),
  winW: window.innerWidth,
  winH: window.innerHeight,
  manTop: 0,
  runwayTop: 0,
  runwayScrollable: 1,
  maxTranslate: 0,
  sandTop: 0,
  atlasTop: 0,
  plateTops: [],
};

let snapPlateIdx = 1;
let horizontalX = 0;
let lastSectionText = '';
let lastAxisText = '';
let lastPlateText = '';
let lastVelText = '';
let lastProgText = '';
let lastIsDark = true;

function updateSnapFromTrack() {
  if (metrics.mode !== 'snap' || !galleryTrack) return;
  const maxLeft = Math.max(1, galleryTrack.scrollWidth - galleryTrack.clientWidth);
  const snapProg = Math.max(0, Math.min(1, galleryTrack.scrollLeft / maxLeft));
  snapPlateIdx = Math.min(TOTAL_PLATES, Math.max(1, Math.round(snapProg * (TOTAL_PLATES - 1)) + 1));
  galleryRailFill.style.transform = `scaleX(${snapProg.toFixed(4)})`;
  const plateText = `PLATE 0${snapPlateIdx} / 0${TOTAL_PLATES}`;
  if (plateText !== lastPlateText) {
    galleryIndicator.textContent = plateText;
    lastPlateText = plateText;
  }
}

galleryTrack?.addEventListener('scroll', updateSnapFromTrack, { passive: true });

function jumpToPlate(idx) {
  const clamped = Math.max(0, Math.min(TOTAL_PLATES - 1, idx));
  if (metrics.mode === 'pinned') {
    const frac = clamped / Math.max(1, TOTAL_PLATES - 1);
    scrollEngine.scrollTo(metrics.runwayTop + frac * metrics.runwayScrollable);
  } else if (metrics.mode === 'snap') {
    const target = plateEls[clamped];
    if (target && galleryTrack) {
      const left = target.offsetLeft - (galleryTrack.clientWidth - target.offsetWidth) * 0.5;
      galleryTrack.scrollTo({ left: Math.max(0, left), behavior: 'smooth' });
    }
  } else {
    const target = plateEls[clamped];
    if (target) {
      const destY = target.getBoundingClientRect().top + (window.scrollY || 0) - 118;
      scrollEngine.scrollTo(destY);
    }
  }
}

document.querySelectorAll('[data-rail-jump], [data-peak-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = parseInt(btn.getAttribute('data-rail-jump') ?? btn.getAttribute('data-peak-jump'), 10);
    if (!Number.isNaN(idx)) jumpToPlate(idx);
  });
});

railPrevBtn?.addEventListener('click', () => jumpToPlate(snapPlateIdx - 2));
railNextBtn?.addEventListener('click', () => jumpToPlate(snapPlateIdx));

function cacheLayoutMetrics() {
  const prevMode = metrics.mode;
  metrics.mode = getGalleryLayoutMode();
  metrics.winW = window.innerWidth;
  metrics.winH = window.innerHeight;
  if (metrics.mode !== 'pinned' && galleryTrack) {
    galleryTrack.style.transform = '';
  }
  metrics.manTop = manifestoEl.offsetTop - 90;
  metrics.runwayTop = galleryRunway.offsetTop;
  metrics.runwayScrollable = Math.max(1, galleryRunway.offsetHeight - metrics.winH);
  metrics.maxTranslate = Math.max(0, galleryTrack.scrollWidth - metrics.winW + 48);
  metrics.sandTop = sandboxEl.offsetTop - 120;
  metrics.atlasTop = atlasEl.offsetTop - 100;
  const baseScroll = window.scrollY || 0;
  metrics.plateTops = plateEls.map((el) => el.getBoundingClientRect().top + baseScroll);
  if (metrics.mode === 'snap') updateSnapFromTrack();
  if (prevMode !== metrics.mode) {
    plateCanvases.forEach((c) => c.resize());
    zetaLab?.resize();
    atlasCanvas?.resize();
  }
  scrollEngine.updateBounds();
}

cacheLayoutMetrics();
onStableResize(cacheLayoutMetrics);
window.addEventListener(
  'load',
  () => {
    cacheLayoutMetrics();
    const plateMatch = window.location.hash.match(/^#plate=(\d+)$/);
    if (plateMatch) {
      setTimeout(() => jumpToPlate(parseInt(plateMatch[1], 10)), 110);
    } else if (window.location.hash && document.querySelector(window.location.hash)) {
      setTimeout(() => scrollEngine.scrollTo(window.location.hash), 80);
    }
  },
  { passive: true }
);

scrollEngine.onUpdate(({ scrollY, velocity, progress, dt }) => {
  contourField.setScrollState(scrollY, velocity);
  frontiersHero.setScrollProgress(scrollY);

  const velText = `v ${Math.abs(velocity).toFixed(0).padStart(4, '0')}`;
  if (velText !== lastVelText) {
    hudVel.textContent = velText;
    lastVelText = velText;
  }

  const progText = `${String(Math.round(progress * 100)).padStart(2, '0')}%`;
  if (progText !== lastProgText) {
    hudProg.textContent = progText;
    lastProgText = progText;
  }
  hudProgBar.style.transform = `scaleX(${progress.toFixed(4)})`;

  // Three-tier Exhibition Gallery Progression
  let plateIdx = snapPlateIdx;
  if (metrics.mode === 'pinned') {
    const rawHoriz = (scrollY - metrics.runwayTop) / metrics.runwayScrollable;
    const horiz = Math.max(0, Math.min(1, rawHoriz));
    const inCorridor = rawHoriz > 0 && rawHoriz < 1;

    const targetX = horiz * metrics.maxTranslate;
    horizontalX += (targetX - horizontalX) * (1 - Math.exp(-16 * dt));
    const skew = inCorridor && !isCoarsePointer() ? Math.max(-1.8, Math.min(1.8, velocity / 2200)) : 0;

    galleryTrack.style.transform = `translate3d(${(-horizontalX).toFixed(2)}px, 0, 0) skewX(${skew.toFixed(2)}deg)`;
    galleryRailFill.style.transform = `scaleX(${horiz.toFixed(4)})`;

    plateIdx = Math.min(TOTAL_PLATES, Math.floor(horiz * TOTAL_PLATES) + 1);
    const plateText = `PLATE 0${plateIdx} / 0${TOTAL_PLATES}`;
    if (plateText !== lastPlateText) {
      galleryIndicator.textContent = plateText;
      lastPlateText = plateText;
    }
  } else if (metrics.mode === 'vertical') {
    const probeY = scrollY + metrics.winH * 0.36;
    let found = 1;
    for (let i = 0; i < metrics.plateTops.length; i++) {
      if (probeY >= metrics.plateTops[i]) found = i + 1;
    }
    plateIdx = found;
    const vProg = (plateIdx - 1) / Math.max(1, metrics.plateTops.length - 1);
    galleryRailFill.style.transform = `scaleX(${vProg.toFixed(4)})`;
    const plateText = `PLATE 0${plateIdx} / 0${TOTAL_PLATES}`;
    if (plateText !== lastPlateText) {
      galleryIndicator.textContent = plateText;
      lastPlateText = plateText;
    }
  }

  // Dark / Light HUD Adaptation (Act I Cathedral + Act II Manifesto + Act V Dark Atlas)
  const isDarkBand = scrollY < metrics.runwayTop - 40 || scrollY >= metrics.atlasTop;
  if (isDarkBand !== lastIsDark) {
    hudHeader.classList.toggle('is-dark', isDarkBand);
    lastIsDark = isDarkBand;
  }

  let nextSection, nextAxis;
  if (scrollY < metrics.manTop) {
    nextSection = '01 / OVERTURE';
    nextAxis = 'AXIS: Y ↓';
  } else if (scrollY < metrics.runwayTop - 20) {
    nextSection = '02 / MANIFESTO';
    nextAxis = 'AXIS: Y ↓';
  } else if (scrollY < metrics.sandTop) {
    nextSection = `03 / EXHIBITION (0${plateIdx})`;
    nextAxis = metrics.mode === 'pinned' ? 'AXIS: X →' : metrics.mode === 'snap' ? 'AXIS: X ↔' : 'AXIS: Y ↓';
  } else if (scrollY < metrics.atlasTop) {
    nextSection = '04 / ZETA SPIRAL LAB';
    nextAxis = 'AXIS: Y ↓';
  } else {
    nextSection = '05 / UNSOLVED ATLAS';
    nextAxis = 'AXIS: Y ↓';
  }

  if (nextSection !== lastSectionText) {
    hudSection.textContent = nextSection;
    lastSectionText = nextSection;
  }
  if (nextAxis !== lastAxisText) {
    hudAxis.textContent = nextAxis;
    lastAxisText = nextAxis;
  }

  // Visibility-gated 120fps renders
  contourField.render(dt);
  if (scrollY < metrics.winH * 1.25) {
    frontiersHero.render(dt);
  }
  if (scrollY >= metrics.atlasTop - metrics.winH * 1.1) {
    atlasCanvas.render(dt);
  }
  if (scrollY >= metrics.sandTop - metrics.winH && scrollY <= metrics.atlasTop + metrics.winH * 0.5) {
    zetaLab.render(dt);
  }

  const corridorVisible = scrollY >= metrics.runwayTop - metrics.winH && scrollY <= metrics.sandTop + metrics.winH * 0.4;
  for (let i = 0; i < plateCanvases.length; i++) {
    // Gate continuous Navier-Stokes fluid (index 3) strictly when corridor is visible
    if (i === 3 && !corridorVisible) continue;
    plateCanvases[i].render(dt);
  }
});

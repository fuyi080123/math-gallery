import { DampedScrollEngine } from './scrollEngine.js';
import { ContourField } from './contourField.js';
import { SoundEngine } from './soundEngine.js';
import { ProbabilityHero } from './probabilityHero.js';
import {
  LawOfLargeNumbersCanvas,
  CentralLimitCanvas,
  BayesSquareCanvas,
  LeastSquaresCanvas,
  ConfidenceIntervalCanvas,
  MonteCarloPiCanvas,
} from './probabilityPlates.js';
import { ProbabilityLabCanvas } from './probabilityLab.js';
import { ProbabilityMarkovCanvas } from './probabilityMarkov.js';
import { getGalleryLayoutMode, isCoarsePointer, onStableResize } from './viewportUtils.js';

// =========================================================================
// 1. Opening Museum Curtain Preloader
// =========================================================================
function runPreloader() {
  const preloader = document.getElementById('preloader');
  const countEl = document.getElementById('preloader-count');
  const fillEl = document.getElementById('preloader-fill');
  const probEl = document.getElementById('preloader-prob');
  if (!preloader) return;

  const start = performance.now();
  const duration = 900;

  const tick = (now) => {
    const t = Math.min(1, (now - start) / duration);
    const progress = t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    const pct = Math.round(progress * 100);
    if (countEl) countEl.textContent = String(pct).padStart(3, '0');
    if (fillEl) fillEl.style.width = `${pct}%`;
    if (probEl) probEl.textContent = `P(Ω) = ${(0.1 + 0.9 * progress).toFixed(3)}`;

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
const probHero = new ProbabilityHero(document.getElementById('prob-hero-canvas'));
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
    const z1 = ((e.clientX / Math.max(1, window.innerWidth)) * 4 - 2).toFixed(2);
    const z2 = (-(e.clientY / Math.max(1, window.innerHeight)) * 4 + 2).toFixed(2);
    heroCoordEl.textContent = `z₁: ${z1 >= 0 ? '+' : ''}${z1}  z₂: ${z2 >= 0 ? '+' : ''}${z2}`;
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
// 4. ACT III · 6 Solemn Play Probability & Statistics Exhibition Plates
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

// PLATE 01: Law of Large Numbers
let plate1;
plate1 = new LawOfLargeNumbersCanvas(document.getElementById('canvas-prob-1'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ n, freq, err }) => {
    const wrap = document.getElementById('telemetry-prob-1');
    if (!wrap) return;
    wrap.querySelector('[data-field="n"]').textContent = String(n);
    wrap.querySelector('[data-field="freq"]').textContent = freq.toFixed(3);
    const errEl = wrap.querySelector('[data-field="err"]');
    errEl.textContent = err.toFixed(3);
    errEl.className = `tele-val ${err <= 0.025 && n >= 250 ? 'klein-text' : ''}`;
    if (n >= 250 && err <= 0.025) {
      markCalibrated(1, plate1);
    }
  },
});
plateCanvases.push(plate1);

document.getElementById('btn-lln-50')?.addEventListener('click', () => plate1.addTrials(50));
document.getElementById('btn-lln-300')?.addEventListener('click', () => plate1.addTrials(300));
document.getElementById('btn-lln-reset')?.addEventListener('click', () => {
  plate1.reset();
  plate1.addTrials(18);
});

// PLATE 02: Central Limit Theorem
const cltSlider = document.getElementById('clt-n-slider');
const cltVal = document.getElementById('clt-n-val');
let plate2;
plate2 = new CentralLimitCanvas(document.getElementById('canvas-prob-2'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ parentType, n }) => {
    if (cltVal) cltVal.textContent = `n = ${n}`;
    if (parentType === 'ushape' && n >= 16) {
      markCalibrated(2, plate2);
    }
  },
});
plateCanvases.push(plate2);

cltSlider?.addEventListener('input', () => {
  plate2.setSampleN(parseInt(cltSlider.value, 10));
});

document.querySelectorAll('[data-clt-parent]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-clt-parent]').forEach((b) => b.classList.toggle('btn-inline-klein', b === btn));
    plate2.setParent(btn.getAttribute('data-clt-parent'));
  });
});

// PLATE 03: Bayes' Theorem Geometric Square
let plate3;
plate3 = new BayesSquareCanvas(document.getElementById('canvas-prob-3'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ prior, fpr, posterior }) => {
    const wrap = document.getElementById('telemetry-prob-3');
    if (!wrap) return;
    wrap.querySelector('[data-field="prior"]').textContent = `${(prior * 100).toFixed(0)}%`;
    wrap.querySelector('[data-field="fpr"]').textContent = `${(fpr * 100).toFixed(0)}%`;
    const postEl = wrap.querySelector('[data-field="post"]');
    postEl.textContent = `${(posterior * 100).toFixed(1)}%`;
    postEl.className = `tele-val ${posterior < 0.25 ? 'crimson-text' : 'klein-text'}`;
    if (prior <= 0.05 && posterior < 0.35) {
      markCalibrated(3, plate3);
    }
  },
});
plateCanvases.push(plate3);

const bayesPresets = {
  rare: { prior: 0.02, tpr: 0.95, fpr: 0.10 },
  balanced: { prior: 0.25, tpr: 0.95, fpr: 0.10 },
  strict: { prior: 0.05, tpr: 0.99, fpr: 0.01 },
};
document.querySelectorAll('[data-bayes-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const cfg = bayesPresets[btn.getAttribute('data-bayes-preset')];
    if (cfg) plate3.setParams(cfg);
  });
});

// PLATE 04: Ordinary Least Squares Regression
let plate4;
plate4 = new LeastSquaresCanvas(document.getElementById('canvas-prob-4'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ slope, sse, olsSse, ratio }) => {
    const wrap = document.getElementById('telemetry-prob-4');
    if (!wrap) return;
    wrap.querySelector('[data-field="slope"]').textContent = slope.toFixed(2);
    const sseEl = wrap.querySelector('[data-field="sse"]');
    sseEl.textContent = sse.toFixed(2);
    sseEl.className = `tele-val ${ratio <= 1.04 ? 'klein-text' : 'crimson-text'}`;
    wrap.querySelector('[data-field="ols"]').textContent = olsSse.toFixed(2);
    if (ratio <= 1.04) {
      markCalibrated(4, plate4);
    }
  },
});
plateCanvases.push(plate4);

document.getElementById('btn-ols-snap')?.addEventListener('click', () => plate4.snapToOLS());
document.getElementById('btn-ols-reset')?.addEventListener('click', () => plate4.resetSkewed());

// PLATE 05: 95% Confidence Intervals
let plate5;
plate5 = new ConfidenceIntervalCanvas(document.getElementById('canvas-prob-5'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ drawn, misses, rate }) => {
    const wrap = document.getElementById('telemetry-prob-5');
    if (!wrap) return;
    wrap.querySelector('[data-field="drawn"]').textContent = String(drawn);
    wrap.querySelector('[data-field="misses"]').textContent = String(misses);
    wrap.querySelector('[data-field="rate"]').textContent = `${(rate * 100).toFixed(1)}%`;
    if (drawn >= 80 && misses >= 1) {
      markCalibrated(5, plate5);
    }
  },
});
plateCanvases.push(plate5);

document.getElementById('btn-ci-draw')?.addEventListener('click', () => plate5.drawBatch(25));
document.getElementById('btn-ci-wide')?.addEventListener('click', () => plate5.setSampleSize(10));
document.getElementById('btn-ci-narrow')?.addEventListener('click', () => plate5.setSampleSize(64));

// PLATE 06: Monte Carlo Pi Estimation
let plate6;
plate6 = new MonteCarloPiCanvas(document.getElementById('canvas-prob-6'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ total, piEst, err }) => {
    const wrap = document.getElementById('telemetry-prob-6');
    if (!wrap) return;
    wrap.querySelector('[data-field="total"]').textContent = String(total);
    wrap.querySelector('[data-field="pi"]').textContent = piEst.toFixed(4);
    const errEl = wrap.querySelector('[data-field="err"]');
    errEl.textContent = err.toFixed(4);
    errEl.className = `tele-val ${total >= 1200 && err < 0.05 ? 'klein-text' : ''}`;
    if (total >= 1200 && err < 0.06) {
      markCalibrated(6, plate6);
    }
  },
});
plateCanvases.push(plate6);

document.getElementById('btn-mc-200')?.addEventListener('click', () => plate6.drop(200));
document.getElementById('btn-mc-1000')?.addEventListener('click', () => plate6.drop(1000));
document.getElementById('btn-mc-reset')?.addEventListener('click', () => {
  plate6.reset();
  plate6.drop(60);
});

// =========================================================================
// 5. ACT IV · Distribution Caliper Lab
// =========================================================================
const labBadge = document.getElementById('lab-dist-badge');
const labP1 = document.getElementById('lab-p1');
const labP1Label = document.getElementById('lab-p1-label');
const labP1Val = document.getElementById('lab-p1-val');
const labP2 = document.getElementById('lab-p2');
const labP2Wrap = document.getElementById('lab-p2-wrap');
const labP2Label = document.getElementById('lab-p2-label');
const labP2Val = document.getElementById('lab-p2-val');

const labCanvas = new ProbabilityLabCanvas(document.getElementById('prob-lab-canvas'), {
  onSnap: () => soundEngine.playDetent(),
  onChange: ({ spec, p1, p2, a, b, prob, mean, sd }) => {
    if (labBadge) labBadge.textContent = spec.name;
    if (labP1Label) labP1Label.textContent = spec.p1.label;
    if (labP1Val) labP1Val.textContent = p1.toFixed(spec.p1.step >= 1 ? 0 : 2);
    if (labP1 && document.activeElement !== labP1) {
      labP1.min = String(spec.p1.min);
      labP1.max = String(spec.p1.max);
      labP1.step = String(spec.p1.step);
      labP1.value = String(p1);
    }

    if (labP2Wrap) labP2Wrap.style.display = spec.p2.hidden ? 'none' : '';
    if (!spec.p2.hidden) {
      if (labP2Label) labP2Label.textContent = spec.p2.label;
      if (labP2Val) labP2Val.textContent = p2.toFixed(2);
      if (labP2 && document.activeElement !== labP2) {
        labP2.min = String(spec.p2.min);
        labP2.max = String(spec.p2.max);
        labP2.step = String(spec.p2.step);
        labP2.value = String(p2);
      }
    }

    const probEl = document.getElementById('lab-prob');
    const ivEl = document.getElementById('lab-interval');
    const meanEl = document.getElementById('lab-mean');
    const sdEl = document.getElementById('lab-sd');
    if (probEl) probEl.textContent = `${(prob * 100).toFixed(2)}%`;
    if (ivEl) ivEl.textContent = `[${a.toFixed(2)}, ${b.toFixed(2)}]`;
    if (meanEl) meanEl.textContent = Number.isNaN(mean) ? 'UNDEFINED' : mean.toFixed(2);
    if (sdEl) sdEl.textContent = Number.isFinite(sd) ? sd.toFixed(2) : '∞';
  },
});

labP1?.addEventListener('input', () => labCanvas.setParams(parseFloat(labP1.value), undefined));
labP2?.addEventListener('input', () => labCanvas.setParams(undefined, parseFloat(labP2.value)));

document.querySelectorAll('[data-dist]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-dist]').forEach((b) => b.classList.toggle('is-active', b === btn));
    labCanvas.setDistribution(btn.getAttribute('data-dist'));
  });
});

document.getElementById('toggle-lab-cdf')?.addEventListener('change', (e) => {
  labCanvas.showCdf = e.target.checked;
  labCanvas.markDirty();
});

document.getElementById('toggle-lab-sigma')?.addEventListener('change', (e) => {
  labCanvas.showSigma = e.target.checked;
  labCanvas.markDirty();
});

// =========================================================================
// 6. ACT V · Dark Contrast Pavilion: Brownian Diffusion & Markov Equilibrium
// =========================================================================
const markovStatEl = document.getElementById('markov-live-stat');
const markovDescEl = document.getElementById('markov-desc');
const markovBadgeEl = document.getElementById('markov-badge');
const markovPresetsWrap = document.getElementById('markov-presets-wrap');
const markovSpeedSlider = document.getElementById('markov-speed');
const markovSpeedVal = document.getElementById('markov-speed-val');

const markovCanvas = new ProbabilityMarkovCanvas(document.getElementById('markov-canvas'), {
  onChange: ({ summary }) => {
    if (markovStatEl) markovStatEl.textContent = summary;
  },
});

document.querySelectorAll('[data-stoch-mode]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const mode = btn.getAttribute('data-stoch-mode');
    document.querySelectorAll('[data-stoch-mode]').forEach((b) => b.classList.toggle('is-active', b === btn));
    markovCanvas.setMode(mode);
    if (markovPresetsWrap) markovPresetsWrap.style.display = mode === 'markov' ? '' : 'none';
    if (markovDescEl) {
      markovDescEl.textContent =
        mode === 'markov'
          ? '所有 240 颗粒子从状态 C 出发，每步按转移矩阵 P 跃迁；观察它们最终精确收敛到虚线标出的稳态特征向量 π。'
          : '在右侧画布任意点击释放新的粒子簇；虚线圆为理论扩散半径 √(2Dt)，白色轨迹追踪单个随机漫步粒子。';
    }
    if (markovBadgeEl) {
      markovBadgeEl.textContent =
        mode === 'markov'
          ? 'CLICK TO STEP · STATIONARY EIGENVECTOR πP = π'
          : 'CLICK TO SEED BROWNIAN CLUSTER · √(2Dt) HALO';
    }
  });
});

document.querySelectorAll('[data-markov-preset]').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('[data-markov-preset]').forEach((b) => b.classList.toggle('is-active', b === btn));
    markovCanvas.setMarkovPreset(btn.getAttribute('data-markov-preset'));
  });
});

document.getElementById('btn-markov-reset')?.addEventListener('click', () => markovCanvas.resetMarkov());
document.getElementById('btn-stoch-reset')?.addEventListener('click', () => {
  if (markovCanvas.mode === 'brownian') markovCanvas.resetBrownian();
  else markovCanvas.resetMarkov();
});

markovSpeedSlider?.addEventListener('input', () => {
  const s = parseFloat(markovSpeedSlider.value);
  markovCanvas.setSpeed(s);
  if (markovSpeedVal) markovSpeedVal.textContent = `${s.toFixed(1)}×`;
});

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
const markovEl = document.getElementById('markov');
const plateEls = Array.from(document.querySelectorAll('#gallery-track .plate'));
const railPrevBtn = document.getElementById('rail-prev');
const railNextBtn = document.getElementById('rail-next');

const metrics = {
  mode: getGalleryLayoutMode(),
  winW: window.innerWidth,
  winH: window.innerHeight,
  manTop: 0,
  runwayTop: 0,
  runwayScrollable: 1,
  maxTranslate: 0,
  sandTop: 0,
  markovTop: 0,
  plateTops: [],
};

let snapPlateIdx = 1;
let horizontalX = 0;
let lastSectionText = '';
let lastAxisText = '';
let lastPlateText = '';
let lastVelText = '';
let lastProgText = '';
let lastIsDark = false;

function updateSnapFromTrack() {
  if (metrics.mode !== 'snap' || !galleryTrack) return;
  const maxLeft = Math.max(1, galleryTrack.scrollWidth - galleryTrack.clientWidth);
  const snapProg = Math.max(0, Math.min(1, galleryTrack.scrollLeft / maxLeft));
  snapPlateIdx = Math.min(6, Math.max(1, Math.round(snapProg * 5) + 1));
  galleryRailFill.style.transform = `scaleX(${snapProg.toFixed(4)})`;
  const plateText = `PLATE 0${snapPlateIdx} / 06`;
  if (plateText !== lastPlateText) {
    galleryIndicator.textContent = plateText;
    lastPlateText = plateText;
  }
}

galleryTrack?.addEventListener('scroll', updateSnapFromTrack, { passive: true });

function jumpToPlate(idx) {
  const clamped = Math.max(0, Math.min(plateEls.length - 1, idx));
  if (metrics.mode === 'pinned') {
    const frac = clamped / Math.max(1, plateEls.length - 1);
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

document.querySelectorAll('[data-rail-jump]').forEach((btn) => {
  btn.addEventListener('click', () => {
    const idx = parseInt(btn.getAttribute('data-rail-jump'), 10);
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
  metrics.markovTop = markovEl.offsetTop - 100;
  const baseScroll = window.scrollY || 0;
  metrics.plateTops = plateEls.map((el) => el.getBoundingClientRect().top + baseScroll);
  if (metrics.mode === 'snap') updateSnapFromTrack();
  if (prevMode !== metrics.mode) {
    plateCanvases.forEach((c) => c.resize());
    labCanvas?.resize();
    markovCanvas?.resize();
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
  probHero.setScrollProgress(scrollY);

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

    plateIdx = Math.min(6, Math.floor(horiz * 6) + 1);
    const plateText = `PLATE 0${plateIdx} / 06`;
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
    const plateText = `PLATE 0${plateIdx} / 06`;
    if (plateText !== lastPlateText) {
      galleryIndicator.textContent = plateText;
      lastPlateText = plateText;
    }
  }

  // Dark / Light HUD Adaptation
  const isDarkBand = (scrollY >= metrics.manTop && scrollY < metrics.runwayTop - 40) || scrollY >= metrics.markovTop;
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
  } else if (scrollY < metrics.markovTop) {
    nextSection = '04 / DISTRIBUTION LAB';
    nextAxis = 'AXIS: Y ↓';
  } else {
    nextSection = '05 / STOCHASTIC FLOW';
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
    probHero.render(dt);
  }
  if (scrollY >= metrics.markovTop - metrics.winH * 1.1) {
    markovCanvas.render(dt);
  }

  labCanvas.render();
  for (const c of plateCanvases) {
    c.render(dt);
  }
});

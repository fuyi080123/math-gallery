import { getWebGLDpr, isCompactViewport, onStableResize } from './viewportUtils.js';

// =========================================================================
// VOL. 04 · CONCEPT 1: MILLENNIUM PANTHEON ASTROLABE (七星穹顶星盘)
// Full-bleed WebGL 3D Sacred Observatory:
//   - Deep obsidian cathedral backdrop with central Critical-Line light shaft
//   - 7 nested celestial gimbal rings in Klein Blue, silver & Astronomical Brass
//   - 7 luminous orbital beacons (6 Unsolved Cobalt/Ice + 1 Solved Brass Crown)
// =========================================================================

function compileShader(gl, type, src) {
  const s = gl.createShader(type);
  gl.shaderSource(s, src);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.warn('Astrolabe shader error:', gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = compileShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = compileShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
    console.warn('Astrolabe link error:', gl.getProgramInfoLog(p));
    return null;
  }
  return p;
}

function perspective(fovRad, aspect, near, far) {
  const f = 1 / Math.tan(fovRad / 2);
  const nf = 1 / (near - far);
  return new Float32Array([
    f / aspect, 0, 0, 0,
    0, f, 0, 0,
    0, 0, (far + near) * nf, -1,
    0, 0, 2 * far * near * nf, 0,
  ]);
}

function mulMat4(a, b) {
  const out = new Float32Array(16);
  for (let i = 0; i < 4; i++) {
    for (let j = 0; j < 4; j++) {
      out[j * 4 + i] =
        a[0 * 4 + i] * b[j * 4 + 0] +
        a[1 * 4 + i] * b[j * 4 + 1] +
        a[2 * 4 + i] * b[j * 4 + 2] +
        a[3 * 4 + i] * b[j * 4 + 3];
    }
  }
  return out;
}

function rotX(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}
function rotY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}
function rotZ(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
}
function translate(x, y, z) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}

function xformPt(x, y, z, tiltX, tiltZ) {
  const cx = Math.cos(tiltX), sx = Math.sin(tiltX);
  const cz = Math.cos(tiltZ), sz = Math.sin(tiltZ);
  const y1 = y * cx - z * sx;
  const z1 = y * sx + z * cx;
  return [x * cz - y1 * sz, x * sz + y1 * cz, z1];
}

// 7 Celestial Rings corresponding to the 7 Millennium Problems
const RING_SPECS = [
  { r: 1.18, tiltX: 0.22, tiltZ: -0.16, speed: 0.14, phase: 0.4,  solved: false, brass: false }, // I   Riemann
  { r: 1.42, tiltX: -0.58, tiltZ: 0.34, speed: -0.11, phase: 1.6, solved: false, brass: false }, // II  P vs NP
  { r: 1.66, tiltX: 0.36, tiltZ: 0.48,  speed: 0.085, phase: 2.5, solved: true,  brass: true  }, // III Poincaré ✓
  { r: 1.90, tiltX: -0.28, tiltZ: -0.52, speed: -0.072, phase: 3.8, solved: false, brass: false }, // IV Navier-Stokes
  { r: 2.14, tiltX: 0.68, tiltZ: -0.22, speed: 0.06, phase: 4.9,  solved: false, brass: false }, // V   Yang-Mills
  { r: 2.38, tiltX: -0.44, tiltZ: 0.18, speed: -0.05, phase: 5.7, solved: false, brass: true  }, // VI  BSD
  { r: 2.64, tiltX: 0.14, tiltZ: 0.09,  speed: 0.04, phase: 0.9,  solved: false, brass: false }, // VII Hodge
];

function buildRingLines(spec, segs = 128) {
  const pos = [];
  const col = [];
  const push = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    col.push(c[0], c[1], c[2], c[3], c[0], c[1], c[2], c[3]);
  };

  const mainCol = spec.solved
    ? [0.85, 0.72, 0.46, 0.68] // Astronomical Brass for Poincaré (Solved 2003)
    : spec.brass
      ? [0.78, 0.66, 0.42, 0.28]
      : [0.18, 0.42, 1.0, 0.42];
  const tickCol = spec.solved
    ? [0.95, 0.84, 0.60, 0.75]
    : [0.78, 0.66, 0.42, 0.34];

  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    const p0 = xformPt(Math.cos(a0) * spec.r, 0, Math.sin(a0) * spec.r, spec.tiltX, spec.tiltZ);
    const p1 = xformPt(Math.cos(a1) * spec.r, 0, Math.sin(a1) * spec.r, spec.tiltX, spec.tiltZ);
    push(p0, p1, mainCol);

    if (i % 4 === 0) {
      const len = i % 16 === 0 ? 0.095 : 0.042;
      const pin = xformPt(Math.cos(a0) * (spec.r - len), 0, Math.sin(a0) * (spec.r - len), spec.tiltX, spec.tiltZ);
      push(pin, p0, tickCol);
    }
  }

  // Secondary parallel cathedral double-hairline for outer rings
  if (spec.r > 1.8 || spec.solved) {
    const r2 = spec.r + 0.032;
    const subCol = spec.solved ? [0.85, 0.72, 0.46, 0.26] : [0.55, 0.74, 1.0, 0.16];
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const p0 = xformPt(Math.cos(a0) * r2, 0, Math.sin(a0) * r2, spec.tiltX, spec.tiltZ);
      const p1 = xformPt(Math.cos(a1) * r2, 0, Math.sin(a1) * r2, spec.tiltX, spec.tiltZ);
      push(p0, p1, subCol);
    }
  }

  return {
    positions: new Float32Array(pos),
    colors: new Float32Array(col),
    count: pos.length / 3,
  };
}

function buildStaticArchitecture() {
  const pos = [];
  const col = [];
  const push = (a, b, c) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    col.push(c[0], c[1], c[2], c[3], c[0], c[1], c[2], c[3]);
  };

  // Grand fixed outer meridian vault (radius 2.95)
  const R = 2.95;
  const segs = 144;
  const vaultCol = [0.78, 0.66, 0.42, 0.24];
  const tickCol = [0.78, 0.66, 0.42, 0.48];
  for (let i = 0; i < segs; i++) {
    const a0 = (i / segs) * Math.PI * 2;
    const a1 = ((i + 1) / segs) * Math.PI * 2;
    push([Math.cos(a0) * R, Math.sin(a0) * R, 0], [Math.cos(a1) * R, Math.sin(a1) * R, 0], vaultCol);
    if (i % 6 === 0) {
      const rIn = i % 18 === 0 ? R - 0.14 : R - 0.06;
      push([Math.cos(a0) * rIn, Math.sin(a0) * rIn, 0], [Math.cos(a0) * R, Math.sin(a0) * R, 0], tickCol);
    }
  }

  // Central Critical-Line Axis of Reason vertical meridian line
  push([0, -3.6, 0], [0, 3.6, 0], [0.42, 0.68, 1.0, 0.45]);
  push([-3.4, 0, 0], [3.4, 0, 0], [0.78, 0.66, 0.42, 0.16]);

  return {
    positions: new Float32Array(pos),
    colors: new Float32Array(col),
    count: pos.length / 3,
  };
}

export class FrontiersHero {
  constructor(canvas) {
    this.canvas = canvas;
    if (!canvas) return;
    this.gl = canvas.getContext('webgl', { alpha: false, antialias: true, powerPreference: 'high-performance' });
    if (!this.gl) return;

    this.time = 0;
    this.rotX = 0.24;
    this.rotY = 0.0;
    this.targetRotX = 0.24;
    this.targetRotY = 0.0;
    this.scrollTilt = 0;

    this.initPrograms();
    this.initBuffers();
    this.resize();

    onStableResize(() => this.resize());
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        this.targetRotY = nx * 0.42;
        this.targetRotX = 0.24 + ny * 0.24;
      },
      { passive: true }
    );
  }

  initPrograms() {
    const gl = this.gl;

    // 1. Sacred Cathedral Backdrop Shader (Zenith Light Shaft + Celestial Aura + Star Dust)
    const bgVS = `
      precision highp float;
      attribute vec2 aPos;
      varying vec2 vUv;
      void main() {
        vUv = aPos * 0.5 + 0.5;
        gl_Position = vec4(aPos, 0.999, 1.0);
      }
    `;
    const bgFS = `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec2 uRes;
      uniform vec2 uParallax;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }

      void main() {
        vec2 uv = vUv;
        float aspect = uRes.x / max(1.0, uRes.y);
        vec2 p = (uv - 0.5) * vec2(aspect, 1.0) - uParallax * 0.04;

        // Deep nocturnal cathedral obsidian
        vec3 col = mix(vec3(0.018, 0.025, 0.048), vec3(0.032, 0.046, 0.088), smoothstep(1.15, 0.0, length(p)));

        // Central Cathedral Zenith Light Shaft (Axis of Reason / Re(s)=1/2)
        float shaft = exp(-abs(p.x) * 18.0) * (0.42 + 0.22 * smoothstep(-0.6, 0.6, p.y));
        float razorCore = exp(-abs(p.x) * 165.0) * 0.52;
        float oculus = exp(-length(p - vec2(0.0, 0.04)) * 2.45);
        float brassHalo = exp(-abs(length(p) - 0.36) * 28.0) * 0.16;

        vec3 klein = vec3(0.0, 0.22, 0.78);
        vec3 electric = vec3(0.22, 0.48, 1.0);
        vec3 brass = vec3(0.82, 0.68, 0.44);

        col += klein * oculus * 0.68;
        col += electric * shaft * 0.36;
        col += vec3(0.82, 0.92, 1.0) * razorCore * 0.48;
        col += brass * brassHalo * (0.85 + 0.15 * sin(uTime * 0.6));

        // Subtle high-altitude astronomical starfield
        vec2 grid = floor(uv * vec2(150.0, 90.0));
        vec2 f = fract(uv * vec2(150.0, 90.0)) - 0.5;
        float h = hash(grid);
        if (h > 0.986) {
          float tw = 0.55 + 0.45 * sin(uTime * (1.2 + h * 2.0) + h * 80.0);
          float star = exp(-length(f) * 14.0) * tw * 0.65;
          col += mix(vec3(0.75, 0.86, 1.0), brass, step(0.994, h)) * star;
        }

        // Vignette for museum solemnity
        float vig = smoothstep(1.38, 0.28, length(p * vec2(0.85, 1.05)));
        col *= mix(0.45, 1.0, vig);

        gl_FragColor = vec4(col, 1.0);
      }
    `;

    // 2. 3D Precision Line Program
    const lineVS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec4 aColor;
      uniform mat4 uMVP;
      varying vec4 vColor;
      void main() {
        vColor = aColor;
        gl_Position = uMVP * vec4(aPos, 1.0);
      }
    `;
    const lineFS = `
      precision highp float;
      varying vec4 vColor;
      void main() {
        gl_FragColor = vColor;
      }
    `;

    // 3. 7 Luminous Star-Beacon Sprite Program (diffraction cross + radiant core)
    const starVS = `
      precision highp float;
      attribute vec3 aPos;
      attribute vec4 aColor;
      attribute float aSize;
      uniform mat4 uMVP;
      uniform float uDpr;
      varying vec4 vColor;
      void main() {
        vColor = aColor;
        vec4 clip = uMVP * vec4(aPos, 1.0);
        gl_Position = clip;
        gl_PointSize = clamp((aSize * uDpr * 4.5) / max(0.8, clip.w), 8.0, 96.0);
      }
    `;
    const starFS = `
      precision highp float;
      varying vec4 vColor;
      void main() {
        vec2 c = gl_PointCoord * 2.0 - 1.0;
        float r = length(c);
        if (r > 1.0) discard;
        float core = exp(-r * 6.5);
        float halo = exp(-r * 2.6) * 0.55;
        float spikeH = exp(-abs(c.y) * 26.0) * exp(-abs(c.x) * 2.8) * 0.72;
        float spikeV = exp(-abs(c.x) * 26.0) * exp(-abs(c.y) * 2.8) * 0.72;
        float intensity = core + halo + spikeH + spikeV;
        vec3 col = mix(vColor.rgb, vec3(1.0), clamp(core * 0.9, 0.0, 1.0));
        gl_FragColor = vec4(col, clamp(intensity * vColor.a, 0.0, 1.0));
      }
    `;

    this.bgProg = createProgram(gl, bgVS, bgFS);
    this.lineProg = createProgram(gl, lineVS, lineFS);
    this.starProg = createProgram(gl, starVS, starFS);
  }

  initBuffers() {
    const gl = this.gl;

    this.quadBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);

    const segs = isCompactViewport() ? 88 : 136;
    this.ringBuffers = RING_SPECS.map((spec) => {
      const data = buildRingLines(spec, segs);
      const posBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, posBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data.positions, gl.STATIC_DRAW);
      const colBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, colBuf);
      gl.bufferData(gl.ARRAY_BUFFER, data.colors, gl.STATIC_DRAW);
      return { spec, posBuf, colBuf, count: data.count };
    });

    const arch = buildStaticArchitecture();
    this.archCount = arch.count;
    this.archPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.archPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, arch.positions, gl.STATIC_DRAW);
    this.archColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.archColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, arch.colors, gl.STATIC_DRAW);

    // Dynamic buffers for 7 beacon stars + central singularity glow
    this.starPosBuf = gl.createBuffer();
    this.starColBuf = gl.createBuffer();
    this.starSizeBuf = gl.createBuffer();
    this.starPositions = new Float32Array(8 * 3);
    this.starColors = new Float32Array(8 * 4);
    this.starSizes = new Float32Array(8);
  }

  resize() {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    this.dpr = getWebGLDpr(1.6, 1.25);
    this.canvas.width = Math.max(1, Math.floor(rect.width * this.dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * this.dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setScrollProgress(scrollY) {
    this.scrollTilt = Math.min(1.5, scrollY / Math.max(1, window.innerHeight));
  }

  render(dt) {
    const gl = this.gl;
    if (!gl || !this.bgProg || !this.lineProg || !this.starProg) return;

    this.time += dt;
    const damp = 1 - Math.exp(-3.4 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.28 - this.rotX) * damp;
    this.rotY += (this.targetRotY - this.rotY) * damp;

    gl.disable(gl.DEPTH_TEST);
    gl.disable(gl.BLEND);

    // 1. Draw Sacred Cathedral Backdrop
    gl.useProgram(this.bgProg);
    const bgLoc = gl.getAttribLocation(this.bgProg, 'aPos');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuf);
    gl.enableVertexAttribArray(bgLoc);
    gl.vertexAttribPointer(bgLoc, 2, gl.FLOAT, false, 0, 0);
    gl.uniform1f(gl.getUniformLocation(this.bgProg, 'uTime'), this.time);
    gl.uniform2f(gl.getUniformLocation(this.bgProg, 'uRes'), this.canvas.width, this.canvas.height);
    gl.uniform2f(gl.getUniformLocation(this.bgProg, 'uParallax'), this.rotY, this.rotX - 0.24);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);

    // Camera matrices (colossal scale)
    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((40 * Math.PI) / 180, aspect, 0.1, 50);
    const camZ = aspect < 1 ? -8.4 : -6.65;
    const view = translate(0, 0.12 - this.scrollTilt * 0.24, camZ);
    const baseTilt = mulMat4(rotX(this.rotX), rotY(this.rotY));

    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE);

    // 2. Draw Static Outer Brass Meridian Dome & Axis of Reason
    gl.useProgram(this.lineProg);
    const lPos = gl.getAttribLocation(this.lineProg, 'aPos');
    const lCol = gl.getAttribLocation(this.lineProg, 'aColor');
    const uMVP = gl.getUniformLocation(this.lineProg, 'uMVP');

    const archMVP = mulMat4(proj, mulMat4(view, mulMat4(rotX(this.rotX * 0.45), rotY(this.rotY * 0.55))));
    gl.bindBuffer(gl.ARRAY_BUFFER, this.archPosBuf);
    gl.enableVertexAttribArray(lPos);
    gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.archColBuf);
    gl.enableVertexAttribArray(lCol);
    gl.vertexAttribPointer(lCol, 4, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(uMVP, false, archMVP);
    gl.drawArrays(gl.LINES, 0, this.archCount);

    // 3. Draw 7 Precessing Celestial Gimbal Rings + Compute 7 Star Positions
    for (let i = 0; i < this.ringBuffers.length; i++) {
      const rb = this.ringBuffers[i];
      const sp = rb.spec;
      const spin = this.time * sp.speed + sp.phase * 0.25;
      const ringModel = mulMat4(baseTilt, rotY(spin));
      const mvp = mulMat4(proj, mulMat4(view, ringModel));

      gl.bindBuffer(gl.ARRAY_BUFFER, rb.posBuf);
      gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 0, 0);
      gl.bindBuffer(gl.ARRAY_BUFFER, rb.colBuf);
      gl.vertexAttribPointer(lCol, 4, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(uMVP, false, mvp);
      gl.drawArrays(gl.LINES, 0, rb.count);

      // Compute exact world position of Beacon i along Ring i
      const ang = sp.phase + this.time * (sp.speed * 1.45);
      const local = xformPt(Math.cos(ang) * sp.r, 0, Math.sin(ang) * sp.r, sp.tiltX, sp.tiltZ);
      // Transform local by rotY(spin)
      const cs = Math.cos(spin), ss = Math.sin(spin);
      const wx = local[0] * cs + local[2] * ss;
      const wy = local[1];
      const wz = -local[0] * ss + local[2] * cs;

      this.starPositions[i * 3 + 0] = wx;
      this.starPositions[i * 3 + 1] = wy;
      this.starPositions[i * 3 + 2] = wz;

      if (sp.solved) {
        // Poincaré (Solved 2003): Warm Astronomical Brass Gold
        this.starColors.set([0.96, 0.80, 0.48, 1.0], i * 4);
        this.starSizes[i] = 56;
      } else {
        // Unsolved Millennium Peaks: Electric Cobalt & Ice White
        this.starColors.set([0.36, 0.64, 1.0, 0.96], i * 4);
        this.starSizes[i] = 44;
      }
    }

    // 8th point: Central Zenith Singularity Node at (0, 0, 0)
    this.starPositions.set([0, 0, 0], 7 * 3);
    this.starColors.set([0.24, 0.52, 1.0, 0.85], 7 * 4);
    this.starSizes[7] = 68;

    // 4. Draw 7 Luminous Millennium Star Beacons
    gl.useProgram(this.starProg);
    const sPos = gl.getAttribLocation(this.starProg, 'aPos');
    const sCol = gl.getAttribLocation(this.starProg, 'aColor');
    const sSize = gl.getAttribLocation(this.starProg, 'aSize');

    gl.bindBuffer(gl.ARRAY_BUFFER, this.starPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.starPositions, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(sPos);
    gl.vertexAttribPointer(sPos, 3, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.starColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.starColors, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(sCol);
    gl.vertexAttribPointer(sCol, 4, gl.FLOAT, false, 0, 0);

    gl.bindBuffer(gl.ARRAY_BUFFER, this.starSizeBuf);
    gl.bufferData(gl.ARRAY_BUFFER, this.starSizes, gl.DYNAMIC_DRAW);
    gl.enableVertexAttribArray(sSize);
    gl.vertexAttribPointer(sSize, 1, gl.FLOAT, false, 0, 0);

    const starMVP = mulMat4(proj, mulMat4(view, baseTilt));
    gl.uniformMatrix4fv(gl.getUniformLocation(this.starProg, 'uMVP'), false, starMVP);
    gl.uniform1f(gl.getUniformLocation(this.starProg, 'uDpr'), this.dpr || 1);
    gl.drawArrays(gl.POINTS, 0, 8);
  }
}

import { getWebGLDpr } from './viewportUtils.js';

/**
 * WebGL 3D Bivariate Gaussian Bell Manifold + Monte Carlo Sample Cloud (VOL. 03 Hero)
 * Solemn, architectural museum centerpiece:
 *  - Translucent Obsidian-Sapphire 3D Gaussian density surface z = exp(-(x^2 + y^2)/(2*sigma^2))
 *  - Klein Blue Fresnel rim glow + engraved probability iso-elevation contours
 *  - Concentric 1σ / 2σ / 3σ confidence ellipse rings + precision coordinate axes
 *  - Gentle orbiting Monte Carlo sample points crystallizing over the bell surface
 */

function createShader(gl, type, source) {
  const s = gl.createShader(type);
  gl.shaderSource(s, source);
  gl.compileShader(s);
  if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
    console.error('ProbabilityHero shader error:', gl.getShaderInfoLog(s));
    return null;
  }
  return s;
}

function createProgram(gl, vsSrc, fsSrc) {
  const vs = createShader(gl, gl.VERTEX_SHADER, vsSrc);
  const fs = createShader(gl, gl.FRAGMENT_SHADER, fsSrc);
  if (!vs || !fs) return null;
  const p = gl.createProgram();
  gl.attachShader(p, vs);
  gl.attachShader(p, fs);
  gl.linkProgram(p);
  return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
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

function rotY(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]);
}

function rotX(a) {
  const c = Math.cos(a), s = Math.sin(a);
  return new Float32Array([1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]);
}

function translate(x, y, z) {
  return new Float32Array([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, x, y, z, 1]);
}

// Build polar-disc 2D UV grid for smooth radially symmetric Gaussian bell
function buildBellGrid(rings = 38, sectors = 64) {
  const uvs = [];
  const indices = [];
  const maxR = 1.95;

  for (let r = 0; r <= rings; r++) {
    const rad = (r / rings) * maxR;
    for (let s = 0; s <= sectors; s++) {
      const ang = (s / sectors) * Math.PI * 2;
      uvs.push(Math.cos(ang) * rad, Math.sin(ang) * rad);
    }
  }

  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < sectors; s++) {
      const a = r * (sectors + 1) + s;
      const b = a + sectors + 1;
      indices.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { uvs: new Float32Array(uvs), indices: new Uint16Array(indices) };
}

// Build 1σ, 2σ, 3σ confidence rings + architectural base axes
function buildSigmaArchitecture() {
  const verts = [];
  const cols = [];
  const push = (a, b, col) => {
    verts.push(a[0], a[1], a[2], b[0], b[1], b[2]);
    cols.push(col[0], col[1], col[2], col[3], col[0], col[1], col[2], col[3]);
  };

  const baseY = -0.62;
  const sigmas = [
    { r: 0.56, y: baseY + 0.01, col: [0.0, 0.184, 0.655, 0.72] },
    { r: 1.12, y: baseY + 0.01, col: [0.145, 0.345, 1.0, 0.45] },
    { r: 1.68, y: baseY + 0.01, col: [0.06, 0.08, 0.14, 0.25] },
  ];

  const segs = 96;
  for (const ring of sigmas) {
    for (let i = 0; i < segs; i++) {
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      push(
        [Math.cos(a0) * ring.r, ring.y, Math.sin(a0) * ring.r],
        [Math.cos(a1) * ring.r, ring.y, Math.sin(a1) * ring.r],
        ring.col
      );
    }
  }

  // Orthogonal X / Z base axes + central vertical mean axis μ
  const L = 2.05;
  push([-L, baseY, 0], [L, baseY, 0], [0.0, 0.184, 0.655, 0.52]);
  push([0, baseY, -L], [0, baseY, L], [0.77, 0.16, 0.28, 0.44]);
  push([0, baseY, 0], [0, baseY + 1.82, 0], [0.0, 0.184, 0.655, 0.85]);

  // Subtle base square perimeter
  const sq = 1.95;
  const corners = [[-sq, baseY, -sq], [sq, baseY, -sq], [sq, baseY, sq], [-sq, baseY, sq]];
  for (let i = 0; i < 4; i++) {
    push(corners[i], corners[(i + 1) % 4], [0.06, 0.08, 0.14, 0.18]);
  }

  return { positions: new Float32Array(verts), colors: new Float32Array(cols), count: verts.length / 3 };
}

// Deterministic Box-Muller 2D Gaussian Monte Carlo cloud
function buildSampleCloud(count = 260) {
  const pts = [];
  let seed = 202612;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < count; i++) {
    const u1 = Math.max(1e-5, rand());
    const u2 = rand();
    const mag = Math.sqrt(-2 * Math.log(u1)) * 0.56;
    const ang = 2 * Math.PI * u2;
    const x = Math.max(-1.85, Math.min(1.85, Math.cos(ang) * mag));
    const z = Math.max(-1.85, Math.min(1.85, Math.sin(ang) * mag));
    pts.push(x, z, rand() * Math.PI * 2);
  }
  return { data: new Float32Array(pts), count };
}

export class ProbabilityHero {
  constructor(canvas) {
    this.canvas = canvas;
    this.gl = canvas?.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
    if (!this.gl) return;

    this.time = 0;
    this.targetRotX = 0.56;
    this.targetRotY = 0.42;
    this.rotX = 0.56;
    this.rotY = 0.42;
    this.scrollTilt = 0;

    this.initPrograms();
    this.initBuffers();
    this.resize();

    window.addEventListener('resize', () => this.resize(), { passive: true });
    window.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch') return;
        const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
        const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
        this.targetRotY = 0.42 + nx * 0.65;
        this.targetRotX = 0.54 + ny * 0.34;
      },
      { passive: true }
    );
  }

  initPrograms() {
    const gl = this.gl;

    const bellVS = `
      precision highp float;
      attribute vec2 aXZ;
      uniform mat4 uMVP;
      uniform mat4 uModel;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vHeight;

      float bellH(vec2 p, float t) {
        // Gentle breathing variance σ(t) + subtle bivariate correlation ripple
        float s = 0.58 + 0.055 * sin(t * 0.75);
        float rho = 0.24 * sin(t * 0.48);
        float q = (p.x * p.x - 2.0 * rho * p.x * p.y + p.y * p.y) / (2.0 * s * s * (1.0 - rho * rho));
        return 1.48 * exp(-q);
      }

      void main() {
        float baseY = -0.62;
        float h = bellH(aXZ, uTime);
        vec3 pos = vec3(aXZ.x, baseY + h, aXZ.y);

        float eps = 0.025;
        float hx = bellH(aXZ + vec2(eps, 0.0), uTime) - h;
        float hz = bellH(aXZ + vec2(0.0, eps), uTime) - h;
        vec3 n = normalize(vec3(-hx / eps, 1.0, -hz / eps));

        vNormal = normalize((uModel * vec4(n, 0.0)).xyz);
        vWorldPos = (uModel * vec4(pos, 1.0)).xyz;
        vHeight = h;
        gl_Position = uMVP * vec4(pos, 1.0);
      }
    `;

    const bellFS = `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      varying float vHeight;
      uniform float uTime;

      void main() {
        vec3 N = normalize(vNormal);
        vec3 V = normalize(vec3(0.0, 0.0, 4.9) - vWorldPos);
        float ndotv = clamp(abs(dot(N, V)), 0.0, 1.0);
        float fresnel = pow(1.0 - ndotv, 2.2);

        vec3 core = vec3(0.035, 0.055, 0.13);
        vec3 klein = vec3(0.0, 0.184, 0.655);
        vec3 cobalt = vec3(0.16, 0.42, 1.0);
        vec3 ice = vec3(0.86, 0.94, 1.0);

        // Engraved probability iso-density contours along height
        float iso = abs(fract(vHeight * 7.5 - uTime * 0.18) - 0.5);
        float isoLine = 1.0 - smoothstep(0.0, 0.06, iso);

        vec3 L = normalize(vec3(1.4, 2.1, 2.3));
        vec3 H = normalize(L + V);
        float spec = pow(max(dot(N, H), 0.0), 42.0);

        vec3 col = mix(core, klein, smoothstep(0.06, 0.95, vHeight / 1.48));
        col += cobalt * fresnel * 0.9;
        col += ice * pow(fresnel, 3.2) * 0.7;
        col += ice * spec * 0.55;
        col += vec3(0.45, 0.74, 1.0) * isoLine * (0.18 + 0.35 * fresnel);

        float edgeFade = smoothstep(0.015, 0.18, vHeight);
        float alpha = clamp((0.68 + fresnel * 0.28 + isoLine * 0.14) * edgeFade, 0.0, 0.95);
        if (alpha < 0.02) discard;
        gl_FragColor = vec4(col, alpha);
      }
    `;

    this.bellProg = createProgram(gl, bellVS, bellFS);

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
      void main() { gl_FragColor = vColor; }
    `;
    this.lineProg = createProgram(gl, lineVS, lineFS);

    const cloudVS = `
      precision highp float;
      attribute vec3 aSeed;
      uniform mat4 uMVP;
      uniform float uTime;
      varying float vAlpha;
      void main() {
        float baseY = -0.62;
        float s = 0.58 + 0.055 * sin(uTime * 0.75);
        float rho = 0.24 * sin(uTime * 0.48);
        vec2 p = aSeed.xy;
        float q = (p.x * p.x - 2.0 * rho * p.x * p.y + p.y * p.y) / (2.0 * s * s * (1.0 - rho * rho));
        float h = 1.48 * exp(-q);
        float hover = 0.04 + 0.05 * sin(uTime * 1.4 + aSeed.z);
        vec3 pos = vec3(p.x, baseY + h + hover, p.y);
        vAlpha = 0.28 + 0.52 * clamp(h / 1.35, 0.0, 1.0);
        gl_Position = uMVP * vec4(pos, 1.0);
        gl_PointSize = 2.6 + 1.8 * clamp(h, 0.0, 1.0);
      }
    `;
    const cloudFS = `
      precision highp float;
      varying float vAlpha;
      void main() {
        vec2 d = gl_PointCoord - vec2(0.5);
        float r = dot(d, d);
        if (r > 0.25) discard;
        gl_FragColor = vec4(0.145, 0.345, 1.0, vAlpha * (1.0 - r * 3.5));
      }
    `;
    this.cloudProg = createProgram(gl, cloudVS, cloudFS);
  }

  initBuffers() {
    const gl = this.gl;
    const bell = buildBellGrid(38, 64);
    this.bellCount = bell.indices.length;
    this.bellPosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bellPosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, bell.uvs, gl.STATIC_DRAW);
    this.bellIdxBuf = gl.createBuffer();
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bellIdxBuf);
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, bell.indices, gl.STATIC_DRAW);

    const lines = buildSigmaArchitecture();
    this.lineCount = lines.count;
    this.linePosBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lines.positions, gl.STATIC_DRAW);
    this.lineColBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.bufferData(gl.ARRAY_BUFFER, lines.colors, gl.STATIC_DRAW);

    const cloud = buildSampleCloud(240);
    this.cloudCount = cloud.count;
    this.cloudBuf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuf);
    gl.bufferData(gl.ARRAY_BUFFER, cloud.data, gl.STATIC_DRAW);
  }

  resize() {
    if (!this.gl) return;
    const rect = this.canvas.getBoundingClientRect();
    const dpr = getWebGLDpr(1.5, 1.15);
    this.canvas.width = Math.max(1, Math.floor(rect.width * dpr));
    this.canvas.height = Math.max(1, Math.floor(rect.height * dpr));
    this.gl.viewport(0, 0, this.canvas.width, this.canvas.height);
  }

  setScrollProgress(scrollY) {
    this.scrollTilt = Math.min(1.2, scrollY / Math.max(1, window.innerHeight));
  }

  render(dt) {
    const gl = this.gl;
    if (!gl || !this.bellProg || !this.lineProg) return;

    this.time += dt;
    const alpha = 1 - Math.exp(-5.5 * dt);
    this.rotX += (this.targetRotX + this.scrollTilt * 0.25 - this.rotX) * alpha;
    this.rotY += (this.targetRotY - this.rotY) * alpha;

    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    const aspect = this.canvas.width / Math.max(1, this.canvas.height);
    const proj = perspective((38 * Math.PI) / 180, aspect, 0.1, 40);
    const view = translate(0, 0.08, -5.05);
    const model = mulMat4(rotX(this.rotX), rotY(this.time * 0.2 + this.rotY));
    const mvp = mulMat4(proj, mulMat4(view, model));

    // 1. Architecture rings & axes
    gl.useProgram(this.lineProg);
    const lp = gl.getAttribLocation(this.lineProg, 'aPos');
    const lc = gl.getAttribLocation(this.lineProg, 'aColor');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.linePosBuf);
    gl.enableVertexAttribArray(lp);
    gl.vertexAttribPointer(lp, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.lineColBuf);
    gl.enableVertexAttribArray(lc);
    gl.vertexAttribPointer(lc, 4, gl.FLOAT, false, 0, 0);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.lineProg, 'uMVP'), false, mvp);
    gl.drawArrays(gl.LINES, 0, this.lineCount);

    // 2. Translucent Bivariate Gaussian Bell
    gl.useProgram(this.bellProg);
    const bp = gl.getAttribLocation(this.bellProg, 'aXZ');
    gl.bindBuffer(gl.ARRAY_BUFFER, this.bellPosBuf);
    gl.enableVertexAttribArray(bp);
    gl.vertexAttribPointer(bp, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.bellIdxBuf);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.bellProg, 'uMVP'), false, mvp);
    gl.uniformMatrix4fv(gl.getUniformLocation(this.bellProg, 'uModel'), false, model);
    gl.uniform1f(gl.getUniformLocation(this.bellProg, 'uTime'), this.time);
    gl.drawElements(gl.TRIANGLES, this.bellCount, gl.UNSIGNED_SHORT, 0);

    // 3. Monte Carlo Sample Cloud
    if (this.cloudProg) {
      gl.useProgram(this.cloudProg);
      const cp = gl.getAttribLocation(this.cloudProg, 'aSeed');
      gl.bindBuffer(gl.ARRAY_BUFFER, this.cloudBuf);
      gl.enableVertexAttribArray(cp);
      gl.vertexAttribPointer(cp, 3, gl.FLOAT, false, 0, 0);
      gl.uniformMatrix4fv(gl.getUniformLocation(this.cloudProg, 'uMVP'), false, mvp);
      gl.uniform1f(gl.getUniformLocation(this.cloudProg, 'uTime'), this.time);
      gl.drawArrays(gl.POINTS, 0, this.cloudCount);
    }
  }
}

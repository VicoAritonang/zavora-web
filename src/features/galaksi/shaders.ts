/**
 * Shader Galaksi. Semua tekstur planet prosedural (noise 3D di koordinat
 * objek, jadi tanpa jahitan UV dan tanpa unduhan gambar). Satu shader
 * permukaan dengan enam gaya, dipilih lewat `uStyle`:
 *
 *   0 Temaram  lautan amber yang berayun + kilau lentera
 *   1 Hiruk    benua gelap, lampu kota berdenyut, garis pindai
 *   2 Teduh    lumut & air, urat bioluminesen yang bernapas, awan
 *   3 Gulali   pita gas pastel yang berpusar + kilau gula
 *   4 Hening   es retak (voronoi) yang bercahaya + aurora kutub
 *   5 Gelegar  pusaran badai + sambaran petir acak
 */

const NOISE = /* glsl */ `
  vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 permute(vec4 x) { return mod289(((x * 34.0) + 1.0) * x); }
  vec4 taylorInvSqrt(vec4 r) { return 1.79284291400159 - 0.85373472095314 * r; }
  float snoise(vec3 v) {
    const vec2 C = vec2(1.0 / 6.0, 1.0 / 3.0);
    const vec4 D = vec4(0.0, 0.5, 1.0, 2.0);
    vec3 i = floor(v + dot(v, C.yyy));
    vec3 x0 = v - i + dot(i, C.xxx);
    vec3 g = step(x0.yzx, x0.xyz);
    vec3 l = 1.0 - g;
    vec3 i1 = min(g.xyz, l.zxy);
    vec3 i2 = max(g.xyz, l.zxy);
    vec3 x1 = x0 - i1 + C.xxx;
    vec3 x2 = x0 - i2 + C.yyy;
    vec3 x3 = x0 - D.yyy;
    i = mod289(i);
    vec4 p = permute(permute(permute(i.z + vec4(0.0, i1.z, i2.z, 1.0)) + i.y + vec4(0.0, i1.y, i2.y, 1.0)) + i.x + vec4(0.0, i1.x, i2.x, 1.0));
    float n_ = 0.142857142857;
    vec3 ns = n_ * D.wyz - D.xzx;
    vec4 j = p - 49.0 * floor(p * ns.z * ns.z);
    vec4 x_ = floor(j * ns.z);
    vec4 y_ = floor(j - 7.0 * x_);
    vec4 x = x_ * ns.x + ns.yyyy;
    vec4 y = y_ * ns.x + ns.yyyy;
    vec4 h = 1.0 - abs(x) - abs(y);
    vec4 b0 = vec4(x.xy, y.xy);
    vec4 b1 = vec4(x.zw, y.zw);
    vec4 s0 = floor(b0) * 2.0 + 1.0;
    vec4 s1 = floor(b1) * 2.0 + 1.0;
    vec4 sh = -step(h, vec4(0.0));
    vec4 a0 = b0.xzyw + s0.xzyw * sh.xxyy;
    vec4 a1 = b1.xzyw + s1.xzyw * sh.zzww;
    vec3 p0 = vec3(a0.xy, h.x);
    vec3 p1 = vec3(a0.zw, h.y);
    vec3 p2 = vec3(a1.xy, h.z);
    vec3 p3 = vec3(a1.zw, h.w);
    vec4 norm = taylorInvSqrt(vec4(dot(p0, p0), dot(p1, p1), dot(p2, p2), dot(p3, p3)));
    p0 *= norm.x; p1 *= norm.y; p2 *= norm.z; p3 *= norm.w;
    vec4 m = max(0.6 - vec4(dot(x0, x0), dot(x1, x1), dot(x2, x2), dot(x3, x3)), 0.0);
    m = m * m;
    return 42.0 * dot(m * m, vec4(dot(p0, x0), dot(p1, x1), dot(p2, x2), dot(p3, x3)));
  }
  float fbm(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 5; i++) { s += a * snoise(p); p *= 2.03; a *= 0.5; }
    return s;
  }
  float fbm3(vec3 p) {
    float a = 0.5, s = 0.0;
    for (int i = 0; i < 3; i++) { s += a * snoise(p); p *= 2.03; a *= 0.5; }
    return s;
  }
  float hash13(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.zyx + 31.32);
    return fract((p.x + p.y) * p.z);
  }
  vec3 hash33(vec3 p) {
    p = fract(p * vec3(0.1031, 0.1030, 0.0973));
    p += dot(p, p.yxz + 33.33);
    return fract((p.xxy + p.yxx) * p.zyx);
  }
`;

export const planetVert = /* glsl */ `
  varying vec3 vObj;
  varying vec3 vN;
  varying vec3 vW;
  void main() {
    vObj = position;
    vN = normalize(mat3(modelMatrix) * normal);
    vec4 w = modelMatrix * vec4(position, 1.0);
    vW = w.xyz;
    gl_Position = projectionMatrix * viewMatrix * w;
  }
`;

export const planetFrag = /* glsl */ `
  uniform float uTime;
  uniform float uStyle;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  uniform vec3 uGlow;
  uniform vec3 uLight;
  uniform float uFlash;
  uniform float uHover;
  varying vec3 vObj;
  varying vec3 vN;
  varying vec3 vW;
  ${NOISE}

  vec2 voronoi(vec3 x) {
    vec3 p = floor(x);
    vec3 f = fract(x);
    float f1 = 8.0, f2 = 8.0;
    for (int k = -1; k <= 1; k++)
    for (int j = -1; j <= 1; j++)
    for (int i = -1; i <= 1; i++) {
      vec3 b = vec3(float(i), float(j), float(k));
      vec3 r = b - f + hash33(p + b);
      float d = dot(r, r);
      if (d < f1) { f2 = f1; f1 = d; } else if (d < f2) { f2 = d; }
    }
    return vec2(sqrt(f1), sqrt(f2));
  }

  vec3 rotY(vec3 p, float a) {
    float c = cos(a), s = sin(a);
    return vec3(c * p.x - s * p.z, p.y, s * p.x + c * p.z);
  }

  void main() {
    vec3 p = normalize(vObj);
    float t = uTime;
    vec3 col = uA;
    vec3 emit = vec3(0.0);
    // seberapa terang emisi di sisi siang (1 = sama dengan sisi malam)
    float dayEmit = 0.8;

    if (uStyle < 0.5) {
      // Temaram
      vec3 q = vec3(fbm3(p * 1.6 + vec3(0.0, 0.0, t * 0.02)), fbm3(p * 1.6 + vec3(5.2, 1.3, t * 0.025)), 0.0);
      float band = fbm(vec3(p.x * 1.3, p.y * 5.5, p.z * 1.3) + q * 1.9 + vec3(t * 0.03, 0.0, 0.0));
      col = mix(uA, uB, smoothstep(-0.45, 0.45, band));
      col = mix(col, uC, smoothstep(0.3, 0.75, band) * 0.75);
      float sp = pow(max(snoise(p * 38.0 + vec3(0.0, t * 0.25, 0.0)), 0.0), 7.0);
      emit = uC * sp * 2.5;
    } else if (uStyle < 1.5) {
      // Hiruk
      float land = fbm(p * 2.2);
      col = mix(uA, uA * 2.6 + vec3(0.05, 0.02, 0.08), smoothstep(-0.05, 0.35, land));
      vec3 g = p * 26.0;
      vec3 cell = floor(g);
      vec3 f = fract(g);
      float h = hash13(cell);
      float onLand = smoothstep(0.0, 0.2, land);
      vec3 fc = f - 0.5;
      float lamp = step(0.45, h) * onLand * smoothstep(0.42, 0.08, length(fc - dot(fc, p) * p));
      float pulse = 0.55 + 0.45 * sin(t * 3.4 + h * 40.0);
      emit = mix(uB, uC, step(0.78, h)) * lamp * pulse * 2.4;
      float road = (1.0 - smoothstep(0.0, 0.07, min(min(f.x, f.y), f.z))) * onLand;
      emit += uB * road * 0.28;
      float sweep = smoothstep(0.035, 0.0, abs(fract(p.y * 0.5 + 0.5 - t * 0.09) - 0.5));
      emit += uC * sweep * 0.7;
      dayEmit = 0.55;
    } else if (uStyle < 2.5) {
      // Teduh
      float h = fbm(p * 2.4 + fbm3(p * 1.3) * 0.6);
      col = mix(uA, uB, smoothstep(-0.05, 0.12, h));
      col = mix(col, uB * 1.35 + vec3(0.04, 0.06, 0.0), smoothstep(0.3, 0.62, h));
      float r = 1.0 - abs(snoise(p * 4.5 + vec3(0.0, t * 0.04, 0.0)));
      float vein = pow(r, 16.0) * smoothstep(0.0, 0.2, h);
      float breathe = 0.55 + 0.45 * sin(t * 0.9);
      emit = uC * vein * breathe * 1.8;
      float cl = smoothstep(0.12, 0.6, fbm3(p * 3.0 + vec3(t * 0.015, 0.0, t * 0.01)));
      col = mix(col, vec3(0.9, 0.98, 0.95), cl * 0.55);
    } else if (uStyle < 3.5) {
      // Gulali
      float w = fbm(p * 2.0 + vec3(t * 0.035, 0.0, 0.0));
      float lat = p.y * 6.5 + w * 2.4;
      col = mix(uA, uB, 0.5 + 0.5 * sin(lat * 1.6));
      col = mix(col, uC, smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(lat * 0.7 + 1.3)) * 0.75);
      float spot = smoothstep(0.32, 0.0, length(p - normalize(vec3(0.75, -0.3, 0.55))) + fbm3(p * 8.0) * 0.08);
      col = mix(col, vec3(1.0, 0.72, 0.85), spot * 0.8);
      vec3 sc = floor(p * 70.0);
      float sp = step(0.988, hash13(sc)) * (0.5 + 0.5 * sin(t * 4.0 + hash13(sc + 3.1) * 30.0));
      emit = vec3(1.0) * sp * 1.4;
    } else if (uStyle < 4.5) {
      // Hening
      vec2 v = voronoi(p * 4.2);
      float crack = 1.0 - smoothstep(0.0, 0.07, v.y - v.x);
      float frost = fbm(p * 6.0);
      col = mix(uA, uB, smoothstep(-0.35, 0.45, frost));
      col *= 0.82 + 0.3 * smoothstep(0.0, 0.7, v.x);
      float shimmer = 0.6 + 0.4 * sin(t * 0.7 + v.y * 12.0);
      emit = uC * crack * shimmer * 1.5;
      float pole = smoothstep(0.72, 0.97, abs(p.y));
      emit += mix(uC, vec3(0.75, 0.55, 1.0), 0.5 + 0.5 * sin(t * 0.8 + p.x * 6.0)) * pole * (0.45 + 0.35 * sin(t * 1.3 + p.z * 9.0));
    } else {
      // Gelegar
      vec3 q = rotY(p, sin(p.y * 3.2) * 1.5 + t * 0.06);
      float c = fbm(q * 3.0 + fbm3(q * 2.0 + vec3(t * 0.05)) * 1.3);
      col = mix(uA, uB, smoothstep(-0.45, 0.5, c));
      float eye = length(p - normalize(vec3(0.2, 0.55, 0.8)));
      col = mix(col, uA * 0.4, smoothstep(0.18, 0.0, eye));
      vec3 cg = p * 7.0;
      float k = floor(t * 7.0);
      float hh = hash13(floor(cg) + k * 0.137);
      float flash = step(0.982, hh) * smoothstep(0.62, 0.0, length(fract(cg) - 0.5));
      emit = uC * flash * 3.2 + uC * pow(max(c, 0.0), 3.0) * 0.5;
      dayEmit = 1.0;
    }

    vec3 N = normalize(vN);
    vec3 V = normalize(cameraPosition - vW);
    float day = smoothstep(-0.3, 0.55, dot(N, uLight));
    vec3 lit = col * (0.34 + 0.8 * day);
    float fres = pow(1.0 - max(dot(N, V), 0.0), 3.0);
    vec3 outc = lit + emit * mix(1.0, dayEmit, day) + uGlow * fres * (0.75 + uHover * 0.8) + uGlow * uFlash * 0.3;
    gl_FragColor = vec4(outc, 1.0);
  }
`;

export const atmoVert = /* glsl */ `
  varying vec3 vNv;
  void main() {
    vNv = normalize(normalMatrix * normal);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const atmoFrag = /* glsl */ `
  uniform vec3 uColor;
  uniform float uPower;
  varying vec3 vNv;
  void main() {
    float i = pow(clamp(-vNv.z * 1.55, 0.0, 1.0), 2.4);
    gl_FragColor = vec4(uColor * i * uPower, i);
  }
`;

export const ringVert = /* glsl */ `
  varying vec3 vP;
  void main() {
    vP = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const ringFrag = /* glsl */ `
  uniform float uInner;
  uniform float uOuter;
  uniform float uTime;
  uniform float uKind;
  uniform vec3 uColor;
  varying vec3 vP;
  float h12(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    float r = length(vP.xy);
    float x = clamp((r - uInner) / (uOuter - uInner), 0.0, 1.0);
    float ang = atan(vP.y, vP.x);
    vec3 col = uColor;
    float a;
    float edge = smoothstep(0.0, 0.08, x) * smoothstep(1.0, 0.86, x);
    if (uKind < 0.5) {
      float band = 0.5 + 0.5 * sin(x * 38.0) * sin(x * 11.0 + 1.7);
      float g = h12(floor(vec2((ang + uTime * 0.05) * 90.0, x * 30.0)));
      a = band * 0.3 * edge + step(0.982, g) * 0.9 * edge;
    } else if (uKind < 1.5) {
      float b = 0.5 + 0.5 * sin(x * 30.0 + sin(x * 7.0) * 2.0);
      col = mix(uColor, vec3(0.7, 0.96, 0.9), smoothstep(0.35, 0.75, 0.5 + 0.5 * sin(x * 9.0)));
      float g = h12(floor(vec2((ang - uTime * 0.04) * 160.0, x * 50.0)));
      a = (0.18 + 0.5 * b) * edge + step(0.992, g) * edge;
    } else {
      float core = smoothstep(1.0, 0.0, abs(x - 0.5) * 2.0);
      float dash = smoothstep(0.55, 1.0, 0.5 + 0.5 * sin(ang * 22.0 - uTime * 3.0));
      a = core * 0.3 + core * dash * 0.9;
    }
    gl_FragColor = vec4(col * a, a);
  }
`;

/** Partikel aura di sekitar planet: lentera naik, lalu lintas, spora, gula, kristal, ion. */
export const auraVert = /* glsl */ `
  uniform float uTime;
  uniform float uStyle;
  uniform float uR;
  attribute vec4 aSeed;
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  varying float vA;
  void main() {
    float ang = aSeed.x + uTime * aSeed.w;
    float r = aSeed.y;
    float y = aSeed.z;
    float a = 1.0;
    if (uStyle < 0.5 || (uStyle > 1.5 && uStyle < 2.5)) {
      float life = fract(aSeed.z * 7.13 + uTime * 0.025 * (0.6 + aSeed.w * 3.0));
      y = mix(-uR * 0.8, uR * 2.4, life);
      a = sin(life * 3.14159);
      r *= 0.85 + life * 0.35;
    } else if (uStyle < 1.5) {
      y = aSeed.z * 0.06;
      ang = aSeed.x + uTime * aSeed.w * 4.0;
    } else if (uStyle > 4.5) {
      r += sin(uTime * 23.0 + aSeed.x * 50.0) * 0.06 * uR;
      a = 0.5 + 0.5 * step(0.7, fract(sin(floor(uTime * 9.0) + aSeed.x * 91.0) * 43758.5));
    } else {
      a = 0.6 + 0.4 * sin(uTime * 2.0 + aSeed.x * 20.0);
    }
    vColor = aColor;
    vA = a;
    vec4 mv = modelViewMatrix * vec4(cos(ang) * r, y, sin(ang) * r, 1.0);
    gl_PointSize = aSize * (300.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

export const pointFrag = /* glsl */ `
  varying vec3 vColor;
  varying float vA;
  void main() {
    float d = length(gl_PointCoord - 0.5);
    float a = smoothstep(0.5, 0.0, d);
    gl_FragColor = vec4(vColor, a * a * vA);
  }
`;

/** Debu galaksi: lengan spiral yang berputar sangat pelan, berkelip. */
export const dustVert = /* glsl */ `
  attribute float aSize;
  attribute vec3 aColor;
  attribute float aPhase;
  uniform float uTime;
  varying vec3 vColor;
  varying float vA;
  void main() {
    vColor = aColor;
    vA = 0.6 + 0.4 * sin(uTime * 1.3 + aPhase);
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (300.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

export const skyVert = /* glsl */ `
  varying vec3 vDir;
  void main() {
    vDir = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

export const skyFrag = /* glsl */ `
  uniform float uTime;
  uniform vec3 uA;
  uniform vec3 uB;
  uniform vec3 uC;
  varying vec3 vDir;
  ${NOISE}
  void main() {
    vec3 d = normalize(vDir);
    float n1 = fbm3(d * 2.2 + vec3(0.0, uTime * 0.004, 0.0));
    float n2 = fbm3(d * 4.0 + 7.3);
    vec3 col = vec3(0.012, 0.008, 0.03);
    col += uA * smoothstep(0.0, 0.8, n1) * 0.2;
    col += uB * smoothstep(0.1, 0.9, n2) * 0.14 * smoothstep(-0.2, 0.6, d.y + n1 * 0.5);
    col += uC * exp(-abs(d.y + n1 * 0.15) * 6.0) * 0.09;
    vec3 g = d * 170.0;
    float st = step(0.995, hash13(floor(g))) * smoothstep(0.5, 0.0, length(fract(g) - 0.5));
    col += vec3(st) * (0.6 + 0.4 * sin(uTime * 2.0 + hash13(floor(g) + 1.7) * 20.0));
    gl_FragColor = vec4(col, 1.0);
  }
`;

/** Bintang karya (instanced): inti panas keputihan, tepi berwarna palet karya. */
export const starVert = /* glsl */ `
  varying vec3 vC;
  varying vec3 vNv;
  void main() {
    #ifdef USE_INSTANCING_COLOR
      vC = instanceColor;
    #else
      vC = vec3(1.0);
    #endif
    vNv = normalize(normalMatrix * mat3(instanceMatrix) * normal);
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;

export const starFrag = /* glsl */ `
  varying vec3 vC;
  varying vec3 vNv;
  void main() {
    float rim = pow(1.0 - abs(vNv.z), 1.4);
    gl_FragColor = vec4(mix(vec3(1.0, 0.97, 0.92), vC * 1.25, rim), 1.0);
  }
`;

/** Pendar lembut di sekitar bintang karya (titik, bukan bola transparan). */
export const glowVert = /* glsl */ `
  attribute vec3 aColor;
  attribute float aSize;
  varying vec3 vColor;
  varying float vA;
  void main() {
    vColor = aColor;
    vA = 0.5;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    gl_PointSize = aSize * (300.0 / -mv.z);
    gl_Position = projectionMatrix * mv;
  }
`;

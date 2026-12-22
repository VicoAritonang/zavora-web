/** Shader langit komunitas: bintang, pita rasi, dan aurora cahaya bersama. */

/**
 * Bintang sebagai titik GPU. `aJenis`: 0 kabar · 1 karya · 2 sinyal ·
 * 3 titik rasi terisi · 4 titik rasi kosong · 5 titik berikutnya · 6 sematan.
 */
export const bintangVert = /* glsl */ `
  attribute vec3 aWarna;
  attribute float aUkuran;
  attribute float aJenis;
  attribute float aLahir;
  attribute float aKilat;
  attribute float aFase;
  uniform float uTime;
  uniform float uPx;
  uniform float uGerak;
  varying vec3 vWarna;
  varying float vJenis;
  varying float vTerang;
  varying float vKilat;
  varying float vFase;
  varying float vKecil;
  void main() {
    float umur = clamp((uTime - aLahir) / 0.9, 0.0, 1.0);
    // muncul dengan sedikit lentingan
    float tumbuh = umur >= 1.0 ? 1.0 : 1.0 - pow(2.0, -9.0 * umur) * cos(umur * 9.0);
    float kelip = 1.0 + 0.16 * uGerak * sin(uTime * (0.7 + fract(aFase) * 1.3) + aFase);
    vKilat = exp(-max(0.0, uTime - aLahir) * 1.6) + exp(-max(0.0, uTime - aKilat) * 1.8);
    vWarna = aWarna;
    vJenis = aJenis;
    vFase = aFase;
    vTerang = tumbuh * kelip;
    vec4 mv = modelViewMatrix * vec4(position, 1.0);
    float ukuran = aUkuran * tumbuh * (1.0 + vKilat * 0.7) * uPx / -mv.z;
    // jauh sekalipun satu bintang tetap beberapa piksel, supaya tidak hilang
    gl_PointSize = clamp(ukuran, 11.0, 420.0);
    vKecil = smoothstep(16.0, 60.0, gl_PointSize);
    gl_Position = projectionMatrix * mv;
  }
`;

export const bintangFrag = /* glsl */ `
  uniform float uTime;
  uniform float uGerak;
  varying vec3 vWarna;
  varying float vJenis;
  varying float vTerang;
  varying float vKilat;
  varying float vFase;
  varying float vKecil;
  float cincin(float d, float r, float t) { return smoothstep(t, 0.0, abs(d - r)); }
  void main() {
    vec2 p = (gl_PointCoord - 0.5) * 2.0;
    float d = length(p);
    if (d > 1.0) discard;
    float tepi = smoothstep(1.0, 0.6, d);
    vec3 c = vec3(0.0);
    if (vJenis > 3.5 && vJenis < 5.5) {
      // titik rasi yang belum diisi: lingkar tipis; titik berikutnya berdenyut
      float berikut = step(4.5, vJenis);
      float r = 0.2 + 0.04 * berikut * sin(uTime * 3.0) * uGerak;
      c += vWarna * cincin(d, r, 0.05 + 0.03 * berikut) * mix(0.45, 1.1, berikut);
      float g = fract(uTime * 0.45);
      c += vWarna * berikut * uGerak * cincin(d, 0.2 + g * 0.7, 0.05) * (1.0 - g) * 0.9;
      gl_FragColor = vec4(c * tepi * vTerang, 1.0);
      return;
    }
    float inti = exp(-d * d * 150.0);
    float halo = exp(-d * d * 14.0) * 0.42 + exp(-d * 4.5) * 0.16;
    // sinar silang optik, hanya terlihat saat bintangnya cukup besar
    float silang = exp(-abs(p.x) * 46.0) * exp(-abs(p.y) * 4.2) + exp(-abs(p.y) * 46.0) * exp(-abs(p.x) * 4.2);
    c = vec3(1.0, 0.985, 0.96) * inti * 1.6 + vWarna * halo + mix(vWarna, vec3(1.0), 0.45) * silang * 0.5 * vKecil;
    if (vJenis > 0.5 && vJenis < 1.5) {
      float w = abs(p.x) + abs(p.y);
      c += vWarna * smoothstep(0.035, 0.0, abs(w - 0.42)) * 0.7 * vKecil;
    }
    if (vJenis > 1.5 && vJenis < 2.5) {
      for (int i = 0; i < 2; i++) {
        float g = fract(uTime * 0.38 * uGerak + float(i) * 0.5 + vFase);
        c += mix(vWarna, vec3(1.0), 0.35) * cincin(d, 0.1 + g * 0.82, 0.045) * (1.0 - g) * 1.15;
      }
    }
    if (vJenis > 5.5) c += vWarna * (cincin(d, 0.4, 0.035) * 0.8 + cincin(d, 0.52, 0.025) * 0.35) * vKecil;
    c += vec3(1.0) * vKilat * exp(-d * d * 9.0) * 0.7;
    gl_FragColor = vec4(c * tepi * vTerang, 1.0);
  }
`;

/** Pita datar menghadap kamera. `aGaya`: 0 garis rencana · 1 menyala · 2 jejak seseorang. */
export const pitaVert = /* glsl */ `
  attribute float aSisi;
  attribute float aU;
  attribute float aPanjang;
  attribute float aGaya;
  attribute vec3 aWarna;
  varying float vSisi;
  varying float vU;
  varying float vPanjang;
  varying float vGaya;
  varying vec3 vWarna;
  void main() {
    vSisi = aSisi;
    vU = aU;
    vPanjang = aPanjang;
    vGaya = aGaya;
    vWarna = aWarna;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const pitaFrag = /* glsl */ `
  uniform float uTime;
  uniform float uGerak;
  varying float vSisi;
  varying float vU;
  varying float vPanjang;
  varying float vGaya;
  varying vec3 vWarna;
  void main() {
    float inti = exp(-vSisi * vSisi * 26.0);
    float halo = exp(-vSisi * vSisi * 4.0) * 0.22;
    float jalan = vU * vPanjang;
    float a;
    if (vGaya < 0.5) a = inti * 0.34 * step(0.45, fract(jalan * 0.55));
    else if (vGaya < 1.5) {
      float denyut = exp(-pow(fract(vU - uTime * 0.16) - 0.5, 2.0) * 90.0) * uGerak;
      a = (inti + halo) * (0.62 + denyut * 0.8);
    } else a = (inti * 0.75 + halo * 0.6) * (0.35 + 0.65 * smoothstep(0.35, 0.5, fract(jalan * 0.24 - uTime * 0.5 * uGerak)));
    a *= smoothstep(1.0, 0.7, abs(vSisi));
    gl_FragColor = vec4(vWarna * a, 1.0);
  }
`;

/** Aurora: cahaya kegiatan pekan ini. Makin dekat target bersama, makin tinggi tirainya. */
export const auroraVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
export const auroraFrag = /* glsl */ `
  uniform float uTime;
  uniform float uKuat;
  uniform vec3 uA;
  uniform vec3 uB;
  varying vec2 vUv;
  float gelombang(float x, float t) {
    return sin(x * 3.1 + t * 0.21) * 0.5 + sin(x * 6.7 - t * 0.33) * 0.27 + sin(x * 13.0 + t * 0.52) * 0.12;
  }
  void main() {
    vec3 c = vec3(0.0);
    for (int i = 0; i < 3; i++) {
      float f = float(i);
      float dasar = 0.5 + f * 0.09 + gelombang(vUv.x * 2.0 + f * 1.7, uTime + f * 9.0) * 0.085;
      float h = vUv.y - dasar;
      float tirai = smoothstep(0.0, 0.025, h) * exp(-max(h, 0.0) * mix(16.0, 6.0, uKuat));
      float urat = 0.6 + 0.4 * sin(vUv.x * 90.0 + gelombang(vUv.x * 5.0, uTime) * 9.0 + f * 2.0);
      c += mix(uA, uB, clamp(h * 4.0 + f * 0.25, 0.0, 1.0)) * tirai * urat;
    }
    float sisi = smoothstep(0.0, 0.22, vUv.x) * smoothstep(1.0, 0.78, vUv.x) * smoothstep(1.0, 0.86, vUv.y);
    gl_FragColor = vec4(c * sisi * uKuat * 0.34, 1.0);
  }
`;

"use client";

/**
 * GlassKey: satu tuts kaca bening yang di-raymarch di WebGL2, dengan logo
 * Zavora tercetak di atasnya. Port dari "Single Glass Keyboard" (Originkit,
 * BerylCap): cahaya studio menembus kaca dan pecah jadi pinggiran spektral,
 * tuts melayang, berputar pelan, dan menekan dirinya sendiri sesekali.
 * Kursor dibaca terhadap tutsnya: mendekat membuatnya menoleh dan condong,
 * menempel membuatnya turun separuh, klik menekannya sampai dasar.
 *
 * Beda dari aslinya: tanpa kontrol Framer, cahaya studio memakai palet
 * Zavora (ungu, lavender, magenta, biru), dan kanvasnya transparan
 * (cahaya jadi alfa) supaya menyatu dengan orb dan latar halaman.
 */

import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";

const ADV = {
  turn: 38,
  elevation: 44,
  capHeight: 61,
  topRatio: 67,
  cornerRadius: 8,
  dishDepth: 4,
  wall: 10,
  tiltRange: 12,
  nodRange: 5,
  bobAmount: 5,
  driftPeriod: 8000,
  lightPeriod: 12000,
  pressInterval: 6,
  pressDepth: 10,
  pressTilt: 2,
  pressDamping: 52,
  ior: 155,
  lightIntensity: 100,
  rimStrength: 100,
  rimPower: 30,
  glow: 8,
  light1Color: "#7A4DFF",
  light1Angle: 172,
  light2Color: "#FF5FB8",
  light2Angle: 152,
  light3Color: "#4D74FF",
  light3Angle: 186,
  light4Color: "#D9D0FF",
  light4Angle: 183,
  keyColor: "#F4F2FF",
  keyAngle: 0,
  keyHeight: 65,
  hover: 50,
  grain: 0,
  vignette: 0,
};

export interface GlassKeyProps {
  /** Gambar yang dicetak di atas tuts (default: simbol Zavora). */
  mark?: string;
  /** Tinggi tuts di panggung (px); dibatasi agar selalu muat. */
  size?: number;
  /** Ukuran cetakan logo, % (100 = 42% sisi atas tuts). */
  printSize?: number;
  dispersion?: number;
  /** Tempo drift, sapuan cahaya, dan tekan otomatis. */
  speed?: number;
  /** Dipanggil bila WebGL2 tidak tersedia, supaya pemanggil bisa menampilkan cadangan. */
  onFail?: () => void;
  className?: string;
  style?: CSSProperties;
}

const EYE = 13;

const VERT = `#version 300 es
void main() {
    vec2 p = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
    gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
}`;

const FRAG = `#version 300 es
precision highp float;
out vec4 outColor;

uniform vec2 uCentre;
uniform float uPx;
uniform vec2 uRoll;
uniform mat3 uInv;
uniform vec3 uOff;
uniform vec3 uTarget;
uniform float uElev;
uniform vec4 uShape;
uniform vec3 uDish;
uniform vec2 uWall;
uniform vec2 uIor;
uniform float uEnvRot;
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform vec3 uC3;
uniform vec4 uAz;
uniform vec3 uKeyCol;
uniform vec2 uKeyDir;
uniform vec3 uPtr;
uniform float uPtrGain;
uniform vec4 uPL;
uniform float uLight;
uniform float uRim;
uniform float uRimPow;
uniform float uGlow;
uniform sampler2D uLegend;
uniform vec3 uLegendCol;
uniform float uLegendSize;
uniform float uLegLod;
uniform float uTint;
uniform float uGrain;
uniform float uSeed;
uniform float uVig;
uniform vec2 uRes;

const float PI = 3.14159265;
const float TAU = 6.28318531;
const int NS = 6;
const float EYE = ${EYE.toFixed(1)};
const float BOTTOM_ROUND = 0.03;
const int EV = 7;

float smax(float a, float b, float k) {
    float h = max(k - abs(a - b), 0.0) / k;
    return max(a, b) + h * h * k * 0.25;
}

float sdFrustum(vec3 p, float bw, float s, float h, float r, float eTop, float eBot, bool open) {
    float y = clamp(p.y, 0.0, h);
    float w = bw - s * y;
    float corner = min(r * (1.0 - 0.3 * y / h), w * 0.95);
    vec2 q = abs(p.xz) - vec2(w - corner);
    float dSide = (length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - corner) / sqrt(1.0 + s * s);
    float dY = open ? p.y - h : abs(p.y - h * 0.5) - h * 0.5;
    float e = p.y > h * 0.5 ? eTop : eBot;
    vec2 m = vec2(dSide + e, dY + e);
    return length(max(m, 0.0)) + min(max(m.x, m.y), 0.0) - e;
}

float sdCap(vec3 p) {
    float bw = uShape.x;
    float h = uShape.z;
    float s = (bw - uShape.y) / h;
    float d = sdFrustum(p, bw, s, h, uShape.w, uDish.z, BOTTOM_ROUND, false);
    d = smax(d, -(length(p - vec3(0.0, h + 3.0 - uDish.y, 0.0)) - 3.0), 0.05);
    if (uWall.x > 0.0) d = max(d, -sdFrustum(p, bw - uWall.x, s, uWall.y, max(uShape.w - uWall.x, 0.02), 0.05, 0.0, true));
    return d;
}

float exitT(vec3 p, vec3 d) {
    float bw = uShape.x;
    float h = uShape.z;
    float s = (bw - uShape.y) / h;
    float t = 1e4;
    float dn = d.x + s * d.y;
    if (dn > 0.0) t = min(t, (bw - p.x - s * p.y) / dn);
    dn = -d.x + s * d.y;
    if (dn > 0.0) t = min(t, (bw + p.x - s * p.y) / dn);
    dn = d.z + s * d.y;
    if (dn > 0.0) t = min(t, (bw - p.z - s * p.y) / dn);
    dn = -d.z + s * d.y;
    if (dn > 0.0) t = min(t, (bw + p.z - s * p.y) / dn);
    if (d.y < 0.0) t = min(t, -p.y / d.y);
    if (d.y > 0.0) t = min(t, (h - p.y) / d.y);
    vec3 oc = p - vec3(0.0, h + 3.0 - uDish.y, 0.0);
    float b = dot(oc, d);
    float disc = b * b - (dot(oc, oc) - 9.0);
    if (disc > 0.0) {
        float t0 = -b - sqrt(disc);
        if (t0 > 0.0) t = min(t, t0);
    }
    return max(t, 0.0);
}

void halfSpace(vec3 nrm, float o, vec3 p, vec3 d, bool isFloor, inout vec2 tt, inout bvec2 fl) {
    float nd = dot(nrm, d);
    float np = dot(nrm, p);
    if (abs(nd) < 1e-6) {
        if (np > o) tt.x = 1e5;
        return;
    }
    float t = (o - np) / nd;
    if (nd > 0.0) {
        if (t < tt.y) {
            tt.y = t;
            fl.y = isFloor;
        }
    } else if (t > tt.x) {
        tt.x = t;
        fl.x = isFloor;
    }
}

vec2 cavity(vec3 p, vec3 d, out bvec2 fl) {
    float s = (uShape.x - uShape.y) / uShape.z;
    float bi = uShape.x - uWall.x;
    vec2 tt = vec2(-1e4, 1e4);
    fl = bvec2(false);
    halfSpace(vec3(1.0, s, 0.0), bi, p, d, false, tt, fl);
    halfSpace(vec3(-1.0, s, 0.0), bi, p, d, false, tt, fl);
    halfSpace(vec3(0.0, s, 1.0), bi, p, d, false, tt, fl);
    halfSpace(vec3(0.0, s, -1.0), bi, p, d, false, tt, fl);
    halfSpace(vec3(0.0, 1.0, 0.0), uWall.y, p, d, false, tt, fl);
    halfSpace(vec3(0.0, -1.0, 0.0), 0.0, p, d, true, tt, fl);
    return tt;
}

vec3 calcN(vec3 p, float e) {
    const vec2 k = vec2(1.0, -1.0);
    return normalize(
        k.xyy * sdCap(p + k.xyy * e) +
        k.yyx * sdCap(p + k.yyx * e) +
        k.yxy * sdCap(p + k.yxy * e) +
        k.xxx * sdCap(p + k.xxx * e));
}

vec3 strip(float az, float el, vec3 c, float a0, float e0, float ang, float len, float wid) {
    vec2 q = vec2((mod(az - a0 + PI, TAU) - PI) * cos(e0), el - e0);
    float ca = cos(ang);
    float sa = sin(ang);
    vec2 r = vec2(ca * q.x + sa * q.y, ca * q.y - sa * q.x);
    float along = 1.0 - smoothstep(len * 0.55, len, abs(r.x));
    float x = abs(r.y) / wid;
    float body = 1.0 - smoothstep(0.45, 1.0, x);
    float core = exp(-x * x * 6.0);
    float ramp = 0.65 + 0.35 * r.x / len;
    return c * along * ramp * (body * 0.3 + core * 2.4);
}

vec3 env(vec3 d) {
    float el = asin(clamp(d.y, -1.0, 1.0));
    float az0 = atan(d.x, d.z);
    float az = az0 - uEnvRot;
    vec3 c = vec3(0.003, 0.003, 0.005) + vec3(0.012, 0.011, 0.02) * smoothstep(-0.2, 0.9, d.y);
    float r = 0.01745;
    vec3 s = strip(az, el, uC0, uAz.x, -36.0 * r, 0.2, 0.3, 0.09);
    s += strip(az, el, uC0, uAz.x + 33.0 * r, -42.0 * r, 1.45, 0.3, 0.04);
    s += strip(az, el, uC0, uAz.x, -70.0 * r, 0.0, 0.6, 0.035) * 0.35;
    s += strip(az, el, uC1, uAz.y, -42.0 * r, 1.5707, 0.35, 0.03);
    s += strip(az, el, uC1, uAz.y + 20.0 * r, -49.0 * r, 1.5707, 0.1, 0.03);
    s += strip(az, el, uC1, uAz.y + 130.0 * r, 20.0 * r, 1.3, 0.7, 0.08);
    s += strip(az, el, uC2, uAz.z, -45.0 * r, 1.5707, 0.3, 0.018) * 0.6;
    s += strip(az, el, uC2, uAz.z, 38.0 * r, 0.05, 1.0, 0.1);
    s += strip(az, el, uC3, uAz.w, -30.0 * r, 1.5707, 0.45, 0.1) * 0.04;
    s += strip(az, el, uC3, uAz.w - 123.0 * r, 20.0 * r, 1.5, 0.75, 0.05);
    s += strip(az, el, vec3(1.0), uAz.x + 28.0 * r, -55.0 * r, 0.05, 0.3, 0.025) * 1.2;
    s += strip(az, el, vec3(1.0), uAz.x + 43.0 * r, -40.0 * r, 1.5707, 0.3, 0.012);
    s += strip(az, el, vec3(1.0), uAz.z, 47.0 * r, 0.0, 0.6, 0.02) * 0.8;
    s += strip(az, el, vec3(1.0), uAz.x - 8.0 * r, -25.0 * r, 1.45, 0.3, 0.02);
    c += s * uLight;
    if (uPL.z > 0.0) {
        c += strip(az0, el, uKeyCol, PI - uPL.x, -40.0 * r + uPL.y, 1.5707, 0.35, 0.05) * uPL.z * 1.4;
        c += strip(az0, el, uKeyCol, uPL.x, 35.0 * r + uPL.y, 0.0, 0.3, 0.08) * uPL.z * 0.9;
    }
    c += strip(az0, el, uKeyCol, uKeyDir.x, uKeyDir.y, 0.0, 0.3, 0.12) * 1.2;
    return c;
}

uint hashU(uvec3 v) {
    uint x = v.x * 1597334677u ^ v.y * 3812015801u ^ v.z * 2798796415u;
    x ^= x >> 16;
    x *= 2246822519u;
    x ^= x >> 13;
    return x;
}

vec3 sampleAt(vec2 frag, out float sig) {
    sig = 0.0;
    vec2 uv = (frag - uCentre) / uPx;
    uv = mat2(uRoll.x, uRoll.y, -uRoll.y, uRoll.x) * uv;
    float se = sin(uElev);
    float ce = cos(uElev);
    vec3 fwd = -vec3(0.0, se, ce);
    vec3 up = vec3(0.0, ce, -se);
    vec3 rdW = normalize(vec3(uv.x, 0.0, 0.0) + up * uv.y + fwd * EYE);
    vec3 roW = uTarget - fwd * EYE;
    mat3 toW = transpose(uInv);
    vec3 ro = uInv * (roW - uOff);
    vec3 rd = uInv * rdW;

    float bw = uShape.x;
    float h = uShape.z;
    float pxW = 1.0 / uPx;
    vec3 col = vec3(0.0);
    float glass = 0.0;
    float legA = 0.0;
    vec3 legC = vec3(0.0);

    float mg = 0.2;
    vec3 inv = 1.0 / rd;
    vec3 t0 = (vec3(-bw - mg, -mg, -bw - mg) - ro) * inv;
    vec3 t1 = (vec3(bw + mg, h + mg, bw + mg) - ro) * inv;
    vec3 tmn = min(t0, t1);
    vec3 tmx = max(t0, t1);
    float tN = max(max(tmn.x, tmn.y), max(tmn.z, 0.0));
    float tF = min(min(tmx.x, tmx.y), tmx.z);

    if (tN < tF) {
        float t = 0.0;
        float minD = 1e9;
        bool hit = false;
        float eps = max(0.0004, pxW * 0.3);
        float s = (bw - uShape.y) / h;
        vec2 hc = vec2(-1e4, 1e4);
        bvec2 fl = bvec2(false);
        halfSpace(vec3(1.0, s, 0.0), bw, ro, rd, false, hc, fl);
        halfSpace(vec3(-1.0, s, 0.0), bw, ro, rd, false, hc, fl);
        halfSpace(vec3(0.0, s, 1.0), bw, ro, rd, false, hc, fl);
        halfSpace(vec3(0.0, s, -1.0), bw, ro, rd, false, hc, fl);
        halfSpace(vec3(0.0, 1.0, 0.0), h, ro, rd, false, hc, fl);
        halfSpace(vec3(0.0, -1.0, 0.0), 0.0, ro, rd, false, hc, fl);
        if (hc.x < hc.y && hc.y > 0.0) {
            t = max(hc.x, 0.0);
            for (int i = 0; i < 40; i++) {
                float d = sdCap(ro + rd * t);
                minD = min(minD, d);
                if (d < eps) { hit = true; break; }
                t += d;
                if (t > hc.y) break;
            }
        }
        if (!hit && uGlow > 0.0 && minD > pxW * 3.0) {
            float tg = tN;
            for (int i = 0; i < 28; i++) {
                float d = sdCap(ro + rd * tg);
                minD = min(minD, d);
                tg += max(d * 0.8, pxW * 0.5);
                if (tg > tF) break;
            }
        }
        if (hit) {
            vec3 p = ro + rd * t;
            float ne = max(0.0015, pxW * 0.8);
            vec3 n = calcN(p, ne);
            float cosi = clamp(dot(n, -rd), 0.0, 1.0);
            float ior = uIor.x;
            vec3 d = refract(rd, n, 1.0 / ior);
            vec3 q = p - n * 0.002;
            bool inGlass = true;
            vec3 evN[EV];
            int evK[EV];
            int nev = 0;
            int fate = 0;
            float path = 0.0;
            for (int i = 0; i < EV; i++) {
                bvec2 fl;
                if (inGlass) {
                    float tO = exitT(q, d);
                    float tC = 1e4;
                    if (uWall.x > 0.0) {
                        vec2 c = cavity(q, d, fl);
                        if (c.x <= c.y && c.x > 0.0 && !fl.x) tC = c.x;
                    }
                    float tt = min(tO, tC);
                    q += d * tt;
                    path += tt;
                    vec3 nn = calcN(q, ne);
                    evN[i] = nn;
                    nev = i + 1;
                    vec3 ex = refract(d, -nn, ior);
                    if (dot(ex, ex) < 1e-4) {
                        evK[i] = 0;
                        d = reflect(d, nn);
                        q -= nn * 0.002;
                        continue;
                    }
                    evK[i] = 1;
                    d = ex;
                    if (tC < tO) {
                        inGlass = false;
                        q += nn * 0.002;
                    } else {
                        fate = 1;
                        break;
                    }
                } else {
                    vec2 c = cavity(q, d, fl);
                    if (fl.y) {
                        fate = 2;
                        break;
                    }
                    q += d * c.y;
                    vec3 nn = calcN(q, ne);
                    evN[i] = nn;
                    evK[i] = 2;
                    nev = i + 1;
                    d = refract(d, nn, 1.0 / ior);
                    q -= nn * 0.002;
                    inGlass = true;
                }
            }

            sig = 1.0 + float(nev) + 10.0 * float(fate);

            vec3 tr = vec3(0.0);
            vec3 wsum = vec3(0.0);
            for (int k = 0; k < NS; k++) {
                float f = float(k) / float(NS - 1);
                vec3 w = clamp(abs(fract(f * 0.72 + vec3(0.0, 2.0 / 3.0, 1.0 / 3.0)) * 6.0 - 3.0) - 1.0, 0.0, 1.0);
                float ik = ior + uIor.y * (f * 2.0 - 1.0);
                vec3 dk = refract(rd, n, 1.0 / ik);
                for (int i = 0; i < EV; i++) {
                    if (i >= nev) break;
                    vec3 nn = evN[i];
                    if (evK[i] == 0) {
                        dk = reflect(dk, nn);
                    } else if (evK[i] == 1) {
                        vec3 ex = refract(dk, -nn, ik);
                        dk = dot(ex, ex) < 1e-4 ? reflect(dk, nn) : ex;
                    } else {
                        dk = refract(dk, nn, 1.0 / ik);
                    }
                }
                tr += w * env(toW * dk) * (fate == 0 ? 0.3 : 1.0);
                wsum += w;
            }
            tr /= wsum;
            tr *= mix(1.0, 0.75, clamp(path / 2.0, 0.0, 1.0));

            vec3 refl = env(toW * reflect(rd, n));
            float F = 0.04 + 0.96 * pow(1.0 - cosi, 5.0);
            col = tr * (1.0 - F) + refl * F;

            float g = 1.0 - cosi;
            col += vec3(pow(g, uRimPow * 1.08), pow(g, uRimPow), pow(g, uRimPow * 0.92)) * uRim;

            vec2 nh = abs(n.xz);
            float vert = smoothstep(0.45, 0.8, min(nh.x, nh.y) / max(max(nh.x, nh.y), 1e-3)) * (1.0 - smoothstep(0.45, 0.7, n.y));
            float lip = smoothstep(0.32, 0.5, n.y) * (1.0 - smoothstep(0.86, 0.95, n.y)) * step(h * 0.75, p.y);
            float base = smoothstep(0.1, 0.4, -n.y) * step(p.y, 0.1);
            float edge = max(max(vert, lip), base * 0.5);
            col += edge * (vec3(0.85, 0.88, 1.0) * 0.9 + tr) * uRim;

            vec2 dp = (frag - uPtr.xy) / uPtr.z;
            float pool = exp(-dot(dp, dp));
            col += uKeyCol * uPtrGain * pool * (0.2 + edge * 1.4 + F * 2.5 + exp(-dot(dp, dp) * 12.0) * 0.35);

            if (n.y > 0.6 && p.y > h * 0.85) {
                vec2 tuv = p.xz / uLegendSize + 0.5;
                if (tuv.x > 0.0 && tuv.x < 1.0 && tuv.y > 0.0 && tuv.y < 1.0) {
                    float fade = smoothstep(0.6, 0.8, n.y);
                    vec4 pr = textureLod(uLegend, tuv, uLegLod);
                    legA = pr.a * fade;
                    legC = mix(pr.rgb, uLegendCol, uTint);
                    float halo = textureLod(uLegend, tuv, uLegLod + 3.0).a * fade;
                    col += legC * halo * 0.18;
                }
            }
            glass = 1.0;
        } else {
            col = vec3(0.85, 0.85, 0.95) * uGlow * exp(-max(minD, 0.0) / (0.035 + pxW));
            glass = 1.0;
        }
    }

    col = 1.0 - exp(-col * 1.35);
    col = mix(col, legC, legA);
    return col * glass;
}

const vec2 RG[5] = vec2[5](vec2(0.0), vec2(0.125, 0.375), vec2(-0.375, 0.125), vec2(0.375, -0.125), vec2(-0.125, -0.375));

void main() {
    vec2 frag = gl_FragCoord.xy;
    vec3 outC = vec3(0.0);
    float n = 0.0;
    bool edge = false;
    for (int i = 0; i < 5; i++) {
        float sg;
        vec3 c = sampleAt(frag + RG[i], sg);
        if (i == 0) {
            vec3 fc = fwidth(c);
            edge = fwidth(sg) > 0.5 || max(fc.r, max(fc.g, fc.b)) > 0.12;
        }
        outC += c;
        n += 1.0;
        if (!edge) break;
    }
    outC /= n;

    vec2 nd = (frag - 0.5 * uRes) / (0.5 * uRes);
    outC *= 1.0 - uVig * smoothstep(0.2, 1.4, length(nd));
    uvec2 cell = uvec2(frag);
    float r = float(hashU(uvec3(cell, uint(uSeed))) >> 8) / 16777216.0;
    float lum = dot(outC, vec3(0.299, 0.587, 0.114));
    outC += (r - 0.5) * uGrain * (0.25 + 0.75 * smoothstep(0.0, 0.35, lum) * (1.0 - 0.6 * lum));
    outC = clamp(outC, 0.0, 1.0);
    // Panggung transparan: kaca ditulis sebagai cahaya (premultiplied), jadi
    // yang gelap tembus ke latar halaman dan yang terang menyala di atasnya.
    outColor = vec4(outC, max(outC.r, max(outC.g, outC.b)));
}`;

const D2R = Math.PI / 180;

const clampN = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

const colorCache = new Map<string, number[]>();
function toRgb(c: string, fb: number[]): number[] {
  const hit = colorCache.get(c);
  if (hit) return hit;
  let out: number[] | null = null;
  const hex = c.match(/#([0-9a-f]{3,8})/i);
  if (hex) {
    let h = hex[1];
    if (h.length === 3 || h.length === 4) h = h.split("").map((x) => x + x).join("");
    out = [parseInt(h.slice(0, 2), 16) / 255, parseInt(h.slice(2, 4), 16) / 255, parseInt(h.slice(4, 6), 16) / 255];
  }
  const res = out && out.every((x) => isFinite(x)) ? out : fb;
  colorCache.set(c, res);
  return res;
}

function bezier(x1: number, y1: number, x2: number, y2: number, x: number) {
  let lo = 0;
  let hi = 1;
  let t = x;
  for (let i = 0; i < 20; i++) {
    const bx = 3 * (1 - t) * (1 - t) * t * x1 + 3 * (1 - t) * t * t * x2 + t * t * t;
    if (bx < x) lo = t;
    else hi = t;
    t = (lo + hi) / 2;
  }
  return 3 * (1 - t) * (1 - t) * t * y1 + 3 * (1 - t) * t * t * y2 + t * t * t;
}

const PRINT_TEX = 1024;
const MARK_SHARE = 0.42;
/** Anggaran piksel perangkat untuk kanvas: shader ini berat, jadi dijaga. */
const PIXEL_BUDGET = 1_400_000;
const LIGHT_SWAY = 22 * D2R;
const TOP_ROUND = 0.07;

/** Mencetak logo di ruang sisi atas tuts: kanvas = persegi sisi atas, pusatnya = pusat sisi atas. */
function drawPrint(ctx: CanvasRenderingContext2D, img: HTMLImageElement | null, size: number) {
  const N = PRINT_TEX;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, N, N);
  if (!img) return;
  ctx.translate(N / 2, N / 2);
  const k = Math.max(0.05, size / 100);
  const iw = img.naturalWidth || 1;
  const ih = img.naturalWidth ? img.naturalHeight || 1 : 1;
  const f = (N * MARK_SHARE * k) / Math.max(iw, ih);
  ctx.drawImage(img, (-iw * f) / 2, (-ih * f) / 2, iw * f, ih * f);
}

const NAMES = [
  "uCentre", "uPx", "uRoll", "uInv", "uOff", "uTarget", "uElev", "uShape", "uDish", "uIor",
  "uWall", "uEnvRot", "uC0", "uC1", "uC2", "uC3", "uAz", "uKeyCol", "uKeyDir", "uPtr", "uPtrGain", "uPL",
  "uLight", "uRim", "uRimPow", "uGlow", "uLegend", "uLegendCol", "uLegendSize", "uLegLod", "uTint", "uGrain",
  "uSeed", "uVig", "uRes",
] as const;
type UName = (typeof NAMES)[number];

export function GlassKey({ mark = "/brand/symbol-dark-960.webp", size = 400, printSize = 150, dispersion = 50, speed = 50, onFail, className, style }: GlassKeyProps) {
  const rootRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const live = { size, dispersion, speed, printSize };
  const liveRef = useRef(live);
  const printDirty = useRef(true);
  const wakeRef = useRef<() => void>(() => {});
  const onFailRef = useRef(onFail);
  const [generation, setGeneration] = useState(0);

  useEffect(() => {
    liveRef.current = live;
    onFailRef.current = onFail;
    wakeRef.current();
  });

  const markRef = useRef<{ img: HTMLImageElement | null; ok: boolean }>({ img: null, ok: false });
  useEffect(() => {
    const img = new window.Image();
    const entry = { img, ok: false };
    markRef.current = entry;
    img.onload = () => {
      if (markRef.current !== entry) return;
      entry.ok = true;
      printDirty.current = true;
      wakeRef.current();
    };
    img.src = mark;
  }, [mark]);

  useEffect(() => {
    printDirty.current = true;
    wakeRef.current();
  }, [printSize]);

  useEffect(() => {
    const rootEl = rootRef.current;
    const canvasEl = canvasRef.current;
    if (!rootEl || !canvasEl) return;
    const ctx = canvasEl.getContext("webgl2", {
      antialias: false,
      alpha: true,
      premultipliedAlpha: true,
      powerPreference: "low-power",
      preserveDrawingBuffer: false,
    });
    if (!ctx) {
      onFailRef.current?.();
      return;
    }
    const root: HTMLDivElement = rootEl;
    const canvas: HTMLCanvasElement = canvasEl;
    const gl: WebGL2RenderingContext = ctx;

    let disposed = false;
    let raf = 0;
    let program: WebGLProgram | null = null;
    let tex: WebGLTexture | null = null;
    let vao: WebGLVertexArrayObject | null = null;
    const slots = {} as Record<UName, { loc: WebGLUniformLocation | null; v: Float64Array }>;

    const legCanvas = document.createElement("canvas");
    legCanvas.width = PRINT_TEX;
    legCanvas.height = PRINT_TEX;
    const legCtx = legCanvas.getContext("2d");

    try {
      const compile = (type: number, src: string) => {
        const s = gl.createShader(type)!;
        gl.shaderSource(s, src);
        gl.compileShader(s);
        if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) {
          const log = gl.getShaderInfoLog(s);
          gl.deleteShader(s);
          throw new Error("shader: " + log);
        }
        return s;
      };
      const vs = compile(gl.VERTEX_SHADER, VERT);
      const fs = compile(gl.FRAGMENT_SHADER, FRAG);
      program = gl.createProgram()!;
      gl.attachShader(program, vs);
      gl.attachShader(program, fs);
      gl.linkProgram(program);
      gl.deleteShader(vs);
      gl.deleteShader(fs);
      if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error("link: " + gl.getProgramInfoLog(program));
      gl.useProgram(program);
      for (const n of NAMES) slots[n] = { loc: gl.getUniformLocation(program, n), v: new Float64Array(4).fill(NaN) };
      vao = gl.createVertexArray();
      gl.bindVertexArray(vao);
      tex = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([0, 0, 0, 0]));
      gl.uniform1i(slots.uLegend.loc, 0);
    } catch (err) {
      console.error("GlassKey:", err);
      onFailRef.current?.();
      return;
    }

    const f1 = (n: UName, a: number) => {
      const s = slots[n];
      if (s.v[0] !== a) {
        s.v[0] = a;
        gl.uniform1f(s.loc, a);
      }
    };
    const f2 = (n: UName, a: number, b: number) => {
      const s = slots[n];
      if (s.v[0] !== a || s.v[1] !== b) {
        s.v[0] = a;
        s.v[1] = b;
        gl.uniform2f(s.loc, a, b);
      }
    };
    const f3 = (n: UName, a: number, b: number, c: number) => {
      const s = slots[n];
      if (s.v[0] !== a || s.v[1] !== b || s.v[2] !== c) {
        s.v[0] = a;
        s.v[1] = b;
        s.v[2] = c;
        gl.uniform3f(s.loc, a, b, c);
      }
    };
    const f4 = (n: UName, a: number, b: number, c: number, d: number) => {
      const s = slots[n];
      if (s.v[0] !== a || s.v[1] !== b || s.v[2] !== c || s.v[3] !== d) {
        s.v[0] = a;
        s.v[1] = b;
        s.v[2] = c;
        s.v[3] = d;
        gl.uniform4f(s.loc, a, b, c, d);
      }
    };
    const c3 = (n: UName, v: string, fb: number[]) => {
      const c = toRgb(v, fb);
      f3(n, c[0], c[1], c[2]);
    };

    let cssW = Math.max(1, root.offsetWidth);
    let cssH = Math.max(1, root.offsetHeight);
    let quality = 1;
    let scale = 1;
    const applySize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const budget = Math.min(1, Math.sqrt(PIXEL_BUDGET / Math.max(1, cssW * cssH * dpr * dpr)));
      scale = dpr * budget * quality;
      const w = Math.max(1, Math.round(cssW * scale));
      const h = Math.max(1, Math.round(cssH * scale));
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
    };
    applySize();
    const ro = new ResizeObserver((entries) => {
      const r = entries[0].contentRect;
      cssW = Math.max(1, r.width);
      cssH = Math.max(1, r.height);
      applySize();
      wake();
    });
    ro.observe(root);

    const ptr = { cx: 0, cy: 0, x: 0, y: 0, over: false, down: false, moved: false };
    const onMove = (e: PointerEvent) => {
      ptr.cx = e.clientX;
      ptr.cy = e.clientY;
      ptr.over = true;
      ptr.moved = true;
      wake();
    };
    const onLeave = () => {
      ptr.over = false;
      ptr.down = false;
      wake();
    };
    const onDown = (e: PointerEvent) => {
      ptr.down = true;
      onMove(e);
    };
    const onUp = (e: PointerEvent) => {
      ptr.down = false;
      if (e.pointerType !== "mouse") ptr.over = false;
      wake();
    };
    const onScroll = () => {
      if (ptr.over) ptr.moved = true;
    };
    root.addEventListener("pointerenter", onMove);
    root.addEventListener("pointermove", onMove);
    root.addEventListener("pointerleave", onLeave);
    root.addEventListener("pointerdown", onDown);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onLeave);
    window.addEventListener("scroll", onScroll, { passive: true, capture: true });

    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    let reduced = mq.matches;
    const onMq = () => {
      reduced = mq.matches;
      wake();
    };
    mq.addEventListener("change", onMq);

    let visible = true;
    const io = new IntersectionObserver((es) => {
      visible = es[es.length - 1].isIntersecting;
      wake();
    });
    io.observe(root);
    const onVis = () => wake();
    document.addEventListener("visibilitychange", onVis);

    const onLost = (e: Event) => {
      e.preventDefault();
      disposed = true;
      cancelAnimationFrame(raf);
    };
    const onRestored = () => setGeneration((g) => g + 1);
    canvas.addEventListener("webglcontextlost", onLost);
    canvas.addEventListener("webglcontextrestored", onRestored);

    const inv = new Float32Array(9);
    const st = { t: 0, press: 0, pv: 0, over: 0, rest: 0, lx: 0, ly: 0, lvx: 0, lvy: 0, gx: 0, gy: 0 };
    let lastDraw = -1;
    let due = 0;
    let frameEma = 16.7;
    let drawn = 0;
    let slowFrames = 0;
    let fastFrames = 0;
    let scheduled = false;
    let frameNo = 0;
    let printImg: HTMLImageElement | null = null;

    function wake() {
      if (disposed || scheduled) return;
      scheduled = true;
      raf = requestAnimationFrame(loop);
    }
    wakeRef.current = wake;

    function loop(now: number) {
      scheduled = false;
      if (disposed || !visible || document.hidden) {
        lastDraw = -1;
        return;
      }
      if (lastDraw >= 0 && now < due - 3) {
        wake();
        return;
      }
      due = lastDraw < 0 || now - due > 50 ? now + 1000 / 60 : due + 1000 / 60;
      const dt = lastDraw < 0 ? 0 : Math.min((now - lastDraw) / 1000, 1 / 20);
      if (lastDraw >= 0 && ++drawn > 30) {
        frameEma += (now - lastDraw - frameEma) * 0.1;
        if (frameEma > 24) slowFrames++;
        else slowFrames = 0;
        if (frameEma < 18) fastFrames++;
        else fastFrames = 0;
        if (slowFrames > 20 && quality > 0.55) {
          quality = Math.max(0.55, quality * 0.88);
          slowFrames = 0;
          applySize();
        } else if (fastFrames > 180 && quality < 1) {
          quality = Math.min(1, quality * 1.08);
          fastFrames = 0;
          applySize();
        }
      }
      lastDraw = now;
      if (gl.isContextLost()) return;

      const L = liveRef.current;
      const A = ADV;

      if (ptr.moved) {
        ptr.moved = false;
        const r = root.getBoundingClientRect();
        ptr.x = clampN(((ptr.cx - r.left) / Math.max(1, r.width)) * 2 - 1, -1, 1);
        ptr.y = clampN(1 - ((ptr.cy - r.top) / Math.max(1, r.height)) * 2, -1, 1);
      }

      const rate = reduced ? 0 : Math.max(0, L.speed) / 50;
      const sdt = dt * rate;
      if (reduced) st.t = 0;
      else st.t += sdt;

      const hv = Math.max(0, A.hover) / 50;
      const on = ptr.over && hv > 0;

      const e = clampN(A.elevation, 5, 85) * D2R;
      const ce = Math.cos(e);
      const se = Math.sin(e);
      const bw = 1;
      const tw = clampN(A.topRatio, 30, 100) / 100;
      const hh = (2 * clampN(A.capHeight, 10, 150)) / 100;
      const hU = hh * ce + (tw + bw) * Math.SQRT2 * se;
      const wU = 2 * bw * Math.SQRT2;
      const ty0 = (hh * ce + (tw - bw) * Math.SQRT2 * se) / (2 * ce);
      const sizePx = Math.max(20, Math.min(L.size, cssH * 0.9, (cssW * 0.9 * hU) / wU));
      const pxU = (sizePx * scale) / hU;

      const keyR = Math.max(10, sizePx * 0.5);
      const kx = ((ptr.x * 0.5 + 0.5) * cssW - cssW * 0.5) / keyR;
      const ky = ((ptr.y * 0.5 + 0.5) * cssH - cssH * 0.5) / keyR;
      const dist = Math.hypot(kx, ky);
      const near = on ? Math.exp(-Math.pow(Math.max(0, dist - 1) / 1.6, 2)) : 0;
      const restOn = on && dist < 1.05 ? 1 : 0;
      const tx = on ? clampN(kx / 1.3, -1, 1) * near : 0;
      const ty = on ? clampN(ky / 1.3, -1, 1) * near : 0;
      const ks = 1 - Math.exp(-dt * 6);
      st.over += (near - st.over) * ks;
      st.rest += (restOn - st.rest) * (1 - Math.exp(-dt * 9));
      const w0 = 7;
      st.lvx += (w0 * w0 * (tx - st.lx) - 2 * w0 * st.lvx) * dt;
      st.lvy += (w0 * w0 * (ty - st.ly) - 2 * w0 * st.lvy) * dt;
      st.lx += st.lvx * dt;
      st.ly += st.lvy * dt;
      const gx0 = on ? ptr.x : 0;
      const gy0 = on ? ptr.y : 0;
      const kf = 1 - Math.exp(-dt * 14);
      st.gx += (gx0 - st.gx) * kf;
      st.gy += (gy0 - st.gy) * kf;

      const interval = Math.max(2, A.pressInterval);
      const ph = st.t % interval;
      let drive = -1;
      if (!reduced && rate > 0 && ph < 0.2) drive = ph < 0.12 ? bezier(0.55, 0, 1, 0.45, ph / 0.12) : 1;
      const target = reduced || hv <= 0 ? 0 : ptr.down ? 1 : st.rest * 0.32 * Math.min(hv, 1.5);
      if (reduced) {
        st.press = 0;
        st.pv = 0;
      } else if (drive >= 0 && drive >= st.press) {
        st.press = drive;
        st.pv = 0;
      } else {
        const k0 = 14;
        const z = clampN(A.pressDamping, 5, 200) / 100;
        const springDt = target > 0 || rate === 0 ? dt : sdt;
        const n = 4;
        const hs = springDt / n;
        for (let i = 0; i < n; i++) {
          const a = -k0 * k0 * (st.press - target) - 2 * z * k0 * st.pv;
          st.pv += a * hs;
          st.press += st.pv * hs;
        }
      }

      const settled =
        rate === 0 &&
        Math.abs(tx - st.lx) + Math.abs(ty - st.ly) + Math.abs(st.lvx) + Math.abs(st.lvy) < 1e-4 &&
        Math.abs(gx0 - st.gx) + Math.abs(gy0 - st.gy) < 1e-4 &&
        Math.abs(near - st.over) + Math.abs(restOn - st.rest) < 1e-3 &&
        Math.abs(st.press - target) + Math.abs(st.pv) < 1e-4;

      const Pd = Math.max(0.5, A.driftPeriod / 1000);
      const T = st.t;
      const lean = st.over * hv;
      const calm = 1 - 0.65 * clampN(st.over * Math.min(hv, 1), 0, 1);
      const yaw = A.turn + A.tiltRange * calm * Math.sin((2 * Math.PI * T) / Pd) + lean * 30 * st.lx;
      const nod = A.nodRange * calm * Math.sin((2 * Math.PI * T) / (Pd * 0.75)) - lean * 18 * st.ly + A.pressTilt * st.press;

      const bob = hU * (A.bobAmount / 100) * Math.sin((2 * Math.PI * T) / (Pd * 0.5)) * calm;
      const lift = hU * 0.05 * Math.max(0, st.over - st.rest) * hv;
      const pull = 0.1 * bw * st.lx * lean;
      const drop = hU * (A.pressDepth / 100) * st.press;

      const cy = Math.cos(yaw * D2R);
      const sy = Math.sin(yaw * D2R);
      const cx = Math.cos(nod * D2R);
      const sx = Math.sin(nod * D2R);
      inv[0] = cy;
      inv[1] = 0;
      inv[2] = sy;
      inv[3] = sx * sy;
      inv[4] = cx;
      inv[5] = -sx * cy;
      inv[6] = -cx * sy;
      inv[7] = sx;
      inv[8] = cx * cy;

      const face = 2 * tw;
      const mk = markRef.current;
      const img = mk.ok ? mk.img : null;
      if (legCtx && (printDirty.current || img !== printImg)) {
        printDirty.current = false;
        printImg = img;
        drawPrint(legCtx, img, L.printSize);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, tex);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, legCanvas);
        gl.generateMipmap(gl.TEXTURE_2D);
      }

      const ior = clampN(A.ior, 100, 250) / 100;
      const sp = (Math.max(0, L.dispersion) / 50) * 0.09 * (1 + 0.4 * clampN(st.press, 0, 1)) * (1 + 0.7 * st.over * hv);

      const W = canvas.width;
      const H = canvas.height;

      f3("uPtr", (st.gx * 0.5 + 0.5) * W, (st.gy * 0.5 + 0.5) * H, Math.max(8, sizePx * scale * 0.32));
      f1("uPtrGain", reduced ? 0 : st.over * hv);
      f4("uPL", st.lx * 0.7, st.ly * 0.35, reduced ? 0 : st.over * hv, 0);

      gl.viewport(0, 0, W, H);
      gl.useProgram(program);
      gl.bindVertexArray(vao);
      gl.activeTexture(gl.TEXTURE0);
      gl.bindTexture(gl.TEXTURE_2D, tex);

      f2("uRes", W, H);
      f2("uCentre", W * 0.5, H * 0.5);
      f1("uPx", pxU);
      f2("uRoll", 1, 0);
      gl.uniformMatrix3fv(slots.uInv.loc, false, inv);
      f3("uOff", pull, bob + lift - drop, 0);
      f3("uTarget", 0, ty0, 0);
      f1("uElev", e);
      f4("uShape", bw, tw, hh, (clampN(A.cornerRadius, 0, 40) / 100) * 2);
      const dish = (clampN(A.dishDepth, 0, 20) / 100) * 2;
      f3("uDish", 3.0, dish, TOP_ROUND);
      const wall = (clampN(A.wall, 0, 40) / 100) * bw;
      f2("uWall", wall, wall > 0 ? hh - dish - wall : 0);
      f2("uIor", ior, sp);
      f1("uEnvRot", LIGHT_SWAY * Math.sin((2 * Math.PI * T) / Math.max(1, A.lightPeriod / 1000)) + lean * 0.4 * st.lx);
      c3("uC0", A.light1Color, [0.48, 0.3, 1]);
      c3("uC1", A.light2Color, [1, 0.37, 0.72]);
      c3("uC2", A.light3Color, [0.3, 0.45, 1]);
      c3("uC3", A.light4Color, [0.85, 0.82, 1]);
      f4("uAz", A.light1Angle * D2R, A.light2Angle * D2R, A.light3Angle * D2R, A.light4Angle * D2R);
      c3("uKeyCol", A.keyColor, [0.96, 0.95, 1]);
      f2("uKeyDir", A.keyAngle * D2R, A.keyHeight * D2R);
      f1("uLight", (Math.max(0, A.lightIntensity) / 100) * 2.7 * (1 + 0.3 * st.over * hv));
      f1("uRim", (Math.max(0, A.rimStrength) / 100) * 0.8 * (1 + 0.3 * clampN(st.press, 0, 1)) * (1 + 0.35 * st.over * hv));
      f1("uRimPow", Math.max(0.5, A.rimPower / 10));
      f1("uGlow", (Math.max(0, A.glow) / 100) * 0.6 * (1 + 0.5 * st.over * hv));
      f3("uLegendCol", 1, 1, 1);
      f1("uLegendSize", face);
      f1("uLegLod", Math.max(0, Math.log2(((PRINT_TEX / face) * 0.75) / Math.max(1e-3, pxU))));
      // Logo dicetak dengan warna aslinya (ungu Zavora), bukan diwarnai putih.
      f1("uTint", 0);
      f1("uGrain", (clampN(A.grain, 0, 100) / 100) * 0.25);
      if (!settled) frameNo = (frameNo + 1) % 4096;
      f1("uSeed", frameNo);
      f1("uVig", (clampN(A.vignette, 0, 100) / 100) * 0.85);

      gl.clearColor(0, 0, 0, 0);
      gl.clear(gl.COLOR_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      if (!settled) wake();
    }
    wake();

    return () => {
      disposed = true;
      wakeRef.current = () => {};
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      root.removeEventListener("pointerenter", onMove);
      root.removeEventListener("pointermove", onMove);
      root.removeEventListener("pointerleave", onLeave);
      root.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onLeave);
      window.removeEventListener("scroll", onScroll, { capture: true });
      mq.removeEventListener("change", onMq);
      document.removeEventListener("visibilitychange", onVis);
      canvas.removeEventListener("webglcontextlost", onLost);
      canvas.removeEventListener("webglcontextrestored", onRestored);
      printDirty.current = true;
      if (gl.isContextLost()) return;
      if (tex) gl.deleteTexture(tex);
      if (vao) gl.deleteVertexArray(vao);
      if (program) gl.deleteProgram(program);
    };
  }, [generation]);

  return (
    <div ref={rootRef} className={className} style={{ position: "relative", width: "100%", height: "100%", touchAction: "pan-y", ...style }}>
      <canvas ref={canvasRef} aria-hidden style={{ position: "absolute", inset: 0, width: "100%", height: "100%", display: "block", pointerEvents: "none" }} />
    </div>
  );
}

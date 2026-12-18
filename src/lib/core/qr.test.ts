import { describe, expect, it } from "vitest";
import { qrMatrix, qrPath } from "./qr";

/** Baca 15 bit format salinan pertama (sekitar finder kiri atas). */
function formatBits(m: boolean[][]) {
  const at = (x: number, y: number) => (m[y][x] ? 1 : 0);
  const pos: [number, number][] = [
    ...[0, 1, 2, 3, 4, 5].map((i) => [8, i] as [number, number]),
    [8, 7],
    [8, 8],
    [7, 8],
    ...[9, 10, 11, 12, 13, 14].map((i) => [14 - i, 8] as [number, number]),
  ];
  return pos.reduce((v, [x, y], i) => v | (at(x, y) << i), 0);
}

function validFormat(bits: number) {
  const raw = bits ^ 0x5412;
  let rem = raw >>> 10;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return { ok: ((raw >>> 10) << 10 | (rem & 0x3ff)) === raw, level: raw >>> 13, mask: (raw >>> 10) & 7 };
}

describe("kode QR tanpa dependensi", () => {
  it("memilih versi terkecil yang muat", () => {
    expect(qrMatrix("https://zavora.id/@raka")).toHaveLength(25); // versi 2
    expect(qrMatrix("a")).toHaveLength(21); // versi 1
    expect(qrMatrix(`https://zavora.id/${"z".repeat(190)}`)).toHaveLength(57); // versi 10
  });

  it("menolak teks yang melebihi versi 10", () => {
    expect(() => qrMatrix("x".repeat(400))).toThrow();
  });

  it("pola pencari di tiga sudut dan pola waktu terpasang", () => {
    const m = qrMatrix("https://zavora.id/@dita/ep-senja");
    const n = m.length;
    for (const [x, y] of [[0, 0], [n - 7, 0], [0, n - 7]]) {
      expect(m[y][x]).toBe(true);
      expect(m[y + 1][x + 1]).toBe(false);
      expect(m[y + 3][x + 3]).toBe(true);
    }
    for (let i = 8; i < n - 8; i++) expect(m[6][i]).toBe(i % 2 === 0);
  });

  it("bit format sah (BCH) dengan tingkat koreksi M", () => {
    for (const text of ["a", "https://zavora.id/@raka", `https://zavora.id/${"y".repeat(120)}`]) {
      const f = validFormat(formatBits(qrMatrix(text)));
      expect(f.ok).toBe(true);
      expect(f.level).toBe(0);
    }
  });

  it("deterministik dan path SVG memakai zona tenang", () => {
    const a = qrMatrix("https://zavora.id/@sekar");
    expect(qrMatrix("https://zavora.id/@sekar")).toEqual(a);
    const { d, size } = qrPath(a, 4);
    expect(size).toBe(a.length + 8);
    expect(d.startsWith("M4 4")).toBe(true);
  });
});

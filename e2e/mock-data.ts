import { deflateSync } from "node:zlib";

/**
 * Mock data untuk E2E. Bentuknya sama persis dengan state zustand yang
 * disimpan di localStorage ("zavora-session", persist v1), jadi tes bisa
 * mulai dari kondisi tertentu tanpa melewati alur login.
 */

export interface MockUser {
  handle: string;
  name: string;
  role: "kreator" | "penikmat" | "keduanya" | "mulai";
  crafts: string[];
  goals: string[];
  rooms: string[];
  joinedAt: number;
}

export const MOCK_USER: MockUser = {
  handle: "zavora.demo",
  name: "Uji Coba",
  role: "kreator",
  crafts: ["ilustrasi", "musik"],
  goals: ["Pamer & dapat feedback"],
  rooms: ["ilustrasi-karakter"],
  joinedAt: 1_762_560_000_000,
};

export interface MockSessionState {
  user: MockUser | null;
  pendingIntent: null;
  appreciated: string[];
  following: string[];
  joinedRooms: string[];
  rak: string[];
  meToo: string[];
  jams: string[];
  applications: { crew: string; role: string; at: number }[];
  firstSteps: Record<string, boolean>;
  guestCrafts: string[];
}

export function mockSession(overrides: Partial<MockSessionState> = {}): string {
  const state: MockSessionState = {
    user: MOCK_USER,
    pendingIntent: null,
    appreciated: [],
    following: [],
    joinedRooms: ["ilustrasi-karakter"],
    rak: [],
    meToo: [],
    jams: [],
    applications: [],
    firstSteps: {},
    guestCrafts: [],
    ...overrides,
  };
  return JSON.stringify({ state, version: 2 });
}

/**
 * PNG valid buatan sendiri (gradien ungu→jingga) untuk uji unggah di composer,
 * supaya analisis piksel di browser punya data nyata tanpa file fixture biner.
 */
export function mockPng(w = 48, h = 64): Buffer {
  const crcTable = Array.from({ length: 256 }, (_, n) => {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    return c >>> 0;
  });
  const crc = (buf: Buffer) => {
    let c = 0xffffffff;
    for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
    return (c ^ 0xffffffff) >>> 0;
  };
  const chunk = (type: string, data: Buffer) => {
    const len = Buffer.alloc(4);
    len.writeUInt32BE(data.length);
    const td = Buffer.concat([Buffer.from(type, "ascii"), data]);
    const c = Buffer.alloc(4);
    c.writeUInt32BE(crc(td));
    return Buffer.concat([len, td, c]);
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 2; // RGB
  const raw = Buffer.alloc((w * 3 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 3 + 1)] = 0;
    for (let x = 0; x < w; x++) {
      const o = y * (w * 3 + 1) + 1 + x * 3;
      const t = y / (h - 1);
      raw[o] = Math.round(107 + (242 - 107) * t);
      raw[o + 1] = Math.round(53 + (184 - 53) * t);
      raw[o + 2] = Math.round(255 + (128 - 255) * t);
    }
  }
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk("IHDR", ihdr), chunk("IDAT", deflateSync(raw)), chunk("IEND", Buffer.alloc(0))]);
}

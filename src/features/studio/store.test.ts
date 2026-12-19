import { afterEach, describe, expect, it, vi } from "vitest";
import { useStudio } from "./store";

const MENIT = 60_000;

describe("store Studio Hours", () => {
  afterEach(() => vi.useRealTimers());

  it("datang saat tempat sedang istirahat tidak dihitung sebagai sesi; akhir fokus berikutnya dihitung", () => {
    vi.useFakeTimers();
    // kafe 25/5: menit ke-27 dalam siklus = istirahat
    vi.setSystemTime(1000 * 30 * MENIT + 27 * MENIT);
    useStudio.setState({ mode: "tempat", tempat: "kafe", room: "kafe", phase: "fokus", status: "jalan", sesi: 0 });
    useStudio.getState().tick();
    expect(useStudio.getState()).toMatchObject({ phase: "istirahat", sesi: 0 });

    vi.setSystemTime(1001 * 30 * MENIT + 24 * MENIT);
    useStudio.getState().tick();
    expect(useStudio.getState()).toMatchObject({ phase: "fokus", sesi: 0 });

    vi.setSystemTime(1001 * 30 * MENIT + 25 * MENIT + 1000);
    useStudio.getState().tick();
    expect(useStudio.getState()).toMatchObject({ phase: "istirahat", sesi: 1 });
  });

  it("perintah timer rumah (mulai/jeda) tidak dihitung sebagai sesi tuntas", () => {
    vi.useFakeTimers();
    vi.setSystemTime(10 * MENIT);
    useStudio.getState().masukRumah({ kode: "abcde23456", nama: "R", pemilik: { handle: "a.b", name: "A" }, kunci: true, tiket: "t", aku: { handle: "a.b", name: "A" } });
    const sesi = useStudio.getState().sesi;
    useStudio.getState().receive({ now: Date.now(), seq: 0, peers: [], events: [], rumah: { timer: { fokus: 25, istirahat: 5, mulai: Date.now() - 26 * MENIT, jeda: null, oleh: "A" }, hening: false, bebasTimer: false, pintu: [], peran: "tuan" } });
    useStudio.getState().tick();
    expect(useStudio.getState()).toMatchObject({ status: "jalan", phase: "istirahat", sesi });
  });
});

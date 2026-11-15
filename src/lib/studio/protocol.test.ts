import { describe, expect, it } from "vitest";
import { canChat, parseBeat, RoomState, sharedCycle, SHARED_FOCUS_MS, SHARED_BREAK_MS, type Beat, type ZoneId } from "./protocol";

const peer = (id: string, status: Beat["peer"]["status"] = "fokus", zone: ZoneId = "kerja") => ({ id: `peer-${id}0000`, name: id, task: "", status, sesi: 0, zone });
const beat = (id: string, extra: Partial<Beat> = {}, status?: Beat["peer"]["status"], zone?: ZoneId): Beat => ({ peer: peer(id, status, zone), since: 0, ...extra });

describe("ruang Studio Hours", () => {
  it("dua orang saling melihat, dan yang pergi hilang", () => {
    const room = new RoomState();
    room.beat(beat("a"), 1000);
    const reply = room.beat(beat("b"), 2000);
    expect(reply.peers.map((p) => p.name).sort()).toEqual(["a", "b"]);
    const after = room.beat(beat("a", { leave: true }), 3000);
    expect(after.peers.map((p) => p.name)).toEqual(["b"]);
  });

  it("meja yang tidak mengirim kabar lebih dari 75 detik dianggap kosong", () => {
    const room = new RoomState();
    room.beat(beat("a"), 0);
    expect(room.beat(beat("b"), 74_000).peers).toHaveLength(2);
    expect(room.beat(beat("b"), 76_000).peers).toHaveLength(1);
  });

  it("sapaan sampai ke orang lain, dan since hanya mengambil yang baru", () => {
    const room = new RoomState();
    room.beat(beat("b"), 0);
    room.beat(beat("a", { wave: peer("b").id }), 1000);
    const first = room.beat(beat("b"), 2000);
    expect(first.events).toHaveLength(1);
    expect(first.events[0]).toMatchObject({ kind: "sapa", to: peer("b").id, fromName: "a" });
    expect(room.beat(beat("b", { since: first.seq }), 3000).events).toHaveLength(0);
  });

  it("obrolan ditolak server selama fokus, diterima saat istirahat", () => {
    const room = new RoomState();
    expect(room.beat(beat("a", { say: "halo" }, "fokus"), 1000).events).toHaveLength(0);
    expect(room.beat(beat("a", { say: "halo" }, "istirahat"), 5000).events).toHaveLength(1);
  });

  it("zona menentukan aturan obrolan: diskusi bebas, perpustakaan hening", () => {
    const room = new RoomState();
    const diskusi = room.beat(beat("a", { say: "ada yang mau kritik?" }, "fokus", "diskusi"), 1000);
    expect(diskusi.events).toHaveLength(1);
    expect(diskusi.events[0]).toMatchObject({ kind: "obrol", zone: "diskusi" });
    const library = room.beat(beat("b", { say: "psst" }, "istirahat", "perpustakaan"), 2000);
    expect(library.events.filter((e) => e.from === peer("b").id)).toHaveLength(0);
    expect(canChat("perpustakaan", "istirahat")).toBe(false);
    expect(canChat("pantry", "fokus")).toBe(true);
    expect(canChat("kerja", "fokus")).toBe(false);
  });

  it("zona yang tidak dikenal kembali ke Ruang Kerja", () => {
    const p = parseBeat(JSON.stringify({ peer: { id: "abcdefgh12", zone: "atap" } }))!;
    expect(p.peer.zone).toBe("kerja");
    expect(parseBeat(JSON.stringify({ peer: { id: "abcdefgh12", zone: "meeting" } }))!.peer.zone).toBe("meeting");
  });

  it("aksi beruntun dari satu orang dibatasi", () => {
    const room = new RoomState();
    room.beat(beat("b"), 0);
    room.beat(beat("a", { wave: peer("b").id }), 1000);
    expect(room.beat(beat("a", { wave: peer("b").id }), 1200).events).toHaveLength(1);
  });

  it("masukan rusak ditolak dan isi dibatasi panjangnya", () => {
    expect(parseBeat("bukan json")).toBeNull();
    expect(parseBeat(JSON.stringify({ peer: { id: "<script>" } }))).toBeNull();
    expect(parseBeat("x".repeat(3000))).toBeNull();
    const p = parseBeat(JSON.stringify({ peer: { id: "abcdefgh12", name: "n".repeat(99), task: "t".repeat(200), status: "hack", sesi: 500 } }))!;
    expect(p.peer.name).toHaveLength(32);
    expect(p.peer.task).toHaveLength(80);
    expect(p.peer.status).toBe("siap");
    expect(p.peer.sesi).toBe(99);
  });
});

describe("siklus bersama", () => {
  it("semua orang melihat fase yang sama pada waktu yang sama", () => {
    expect(sharedCycle(0)).toMatchObject({ phase: "fokus", left: 1500 });
    expect(sharedCycle(SHARED_FOCUS_MS)).toMatchObject({ phase: "istirahat", left: 300 });
    expect(sharedCycle(SHARED_FOCUS_MS + SHARED_BREAK_MS)).toMatchObject({ phase: "fokus", left: 1500 });
  });
});

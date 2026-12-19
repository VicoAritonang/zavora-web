import { describe, expect, it } from "vitest";
import { canChat, isRoomId, jadwalTempat, parseBeat, parseIdent, RoomState, rumahRoom, sharedCycle, timerRumah, type Beat, type Ident, type ZoneId } from "./protocol";
import { bacaTiket, buatTiket } from "./tiket";

const peer = (id: string, status: Beat["peer"]["status"] = "fokus", zone: ZoneId = "umum") => ({ id: `peer-${id}0000`, name: id, task: "", status, sesi: 0, zone });
const beat = (id: string, extra: Partial<Beat> = {}, status?: Beat["peer"]["status"], zone?: ZoneId): Beat => ({ peer: peer(id, status, zone), since: 0, ...extra });

const RUMAH = rumahRoom("abcde12345");
const tuan: Ident = { handle: "raka", name: "Raka", peran: "tuan" };
const teman: Ident = { handle: "dita", name: "Dita", peran: "anggota" };
const tamu: Ident = { handle: "bima", name: "Bima", peran: "ketuk" };

describe("tempat umum", () => {
  it("dua orang saling melihat, dan yang pergi hilang", () => {
    const room = new RoomState("kafe");
    room.beat(beat("a"), 1000);
    const reply = room.beat(beat("b"), 2000);
    expect(reply.peers.map((p) => p.name).sort()).toEqual(["a", "b"]);
    const after = room.beat(beat("a", { leave: true }), 3000);
    expect(after.peers.map((p) => p.name)).toEqual(["b"]);
  });

  it("meja yang tidak mengirim kabar lebih dari 75 detik dianggap kosong", () => {
    const room = new RoomState("perpustakaan");
    room.beat(beat("a"), 0);
    expect(room.beat(beat("b"), 74_000).peers).toHaveLength(2);
    expect(room.beat(beat("b"), 76_000).peers).toHaveLength(1);
  });

  it("anggukan sampai ke orang lain, dan since hanya mengambil yang baru", () => {
    const room = new RoomState("taman");
    room.beat(beat("b"), 0);
    room.beat(beat("a", { wave: peer("b").id }), 1000);
    const first = room.beat(beat("b"), 2000);
    expect(first.events).toHaveLength(1);
    expect(first.events[0]).toMatchObject({ kind: "sapa", to: peer("b").id, fromName: "a" });
    expect(room.beat(beat("b", { since: first.seq }), 3000).events).toHaveLength(0);
  });

  it("tidak ada obrolan di tempat umum, ditegakkan server, fokus maupun istirahat", () => {
    for (const id of ["perpustakaan", "kafe", "taman", "kereta"] as const) {
      const room = new RoomState(id);
      expect(room.beat(beat("a", { say: "halo" }, "istirahat"), 1000).events).toHaveLength(0);
      expect(canChat(id, "istirahat")).toBe(false);
    }
  });

  it("perintah rumah diabaikan di tempat umum (tidak ada yang bisa mengubah jadwal)", () => {
    const room = new RoomState("kafe");
    room.beat(beat("a", { timer: { aksi: "atur", fokus: 90, istirahat: 1 } }), 1000);
    expect(room.reply(0, 2000, null).rumah).toBeUndefined();
  });

  it("jadwal tempat mengikuti jam dinding: semua orang melihat fase yang sama", () => {
    expect(jadwalTempat("kafe", 0)).toMatchObject({ phase: "fokus", left: 25 * 60 });
    expect(jadwalTempat("kafe", 25 * 60_000)).toMatchObject({ phase: "istirahat", left: 5 * 60 });
    expect(jadwalTempat("perpustakaan", 50 * 60_000)).toMatchObject({ phase: "istirahat", left: 10 * 60 });
    expect(jadwalTempat("perpustakaan", 60 * 60_000)).toMatchObject({ phase: "fokus", left: 50 * 60 });
    expect(jadwalTempat("kereta", 100 * 60_000 + 1000)).toMatchObject({ phase: "istirahat", left: 20 * 60 - 1 });
    expect(sharedCycle(25 * 60_000)).toMatchObject({ phase: "istirahat" });
  });

  it("zona yang tidak dikenal kembali ke umum; ruang dikenali dari namanya", () => {
    expect(parseBeat(JSON.stringify({ peer: { id: "abcdefgh12", zone: "atap" } }))!.peer.zone).toBe("umum");
    expect(isRoomId("kafe")).toBe(true);
    expect(isRoomId(RUMAH)).toBe(true);
    expect(isRoomId("rumah-../../x")).toBe(false);
    expect(isRoomId("kamar-kos")).toBe(false);
  });

  it("aksi beruntun dari satu orang dibatasi", () => {
    const room = new RoomState("kafe");
    room.beat(beat("b"), 0);
    room.beat(beat("a", { wave: peer("b").id }), 1000);
    expect(room.beat(beat("a", { wave: peer("b").id }), 1200).events).toHaveLength(1);
  });

  it("masukan rusak ditolak dan isi dibatasi panjangnya", () => {
    expect(parseBeat("bukan json")).toBeNull();
    expect(parseBeat(JSON.stringify({ peer: { id: "<script>" } }))).toBeNull();
    expect(parseBeat("x".repeat(3000))).toBeNull();
    const p = parseBeat(JSON.stringify({ peer: { id: "abcdefgh12", name: "n".repeat(99), task: "t".repeat(200), status: "hack", sesi: 500 }, timer: { aksi: "atur", fokus: 9999, istirahat: -4 } }))!;
    expect(p.peer.name).toHaveLength(32);
    expect(p.peer.task).toHaveLength(80);
    expect(p.peer.status).toBe("siap");
    expect(p.peer.sesi).toBe(99);
    expect(p.timer).toEqual({ aksi: "atur", fokus: 180, istirahat: 1 });
    expect(parseBeat(JSON.stringify({ peer: { id: "abcdefgh12" }, timer: { aksi: "hapus" } }))!.timer).toBeUndefined();
  });
});

describe("rumah", () => {
  it("tanpa tiket tidak ada yang masuk", async () => {
    const { respondToBeat } = await import("./protocol");
    const room = new RoomState(RUMAH);
    expect(respondToBeat(room, JSON.stringify(beat("a")), 1000, null).status).toBe(401);
  });

  it("nama dan handle selalu dari tiket, bukan dari klien", () => {
    const room = new RoomState(RUMAH);
    const r = room.beat({ ...beat("a"), peer: { ...peer("a"), name: "Ngaku Tuan" } }, 1000, teman);
    expect(r.peers[0]).toMatchObject({ name: "Dita", handle: "dita", peran: "anggota", zone: "belajar" });
  });

  it("obrolan ada di rumah; tuan rumah bisa menguncinya selama fokus", () => {
    const room = new RoomState(RUMAH);
    room.beat(beat("t"), 0, tuan);
    expect(room.beat(beat("a", { say: "halo semua" }, "fokus"), 1000, teman).events.filter((e) => e.kind === "obrol")).toHaveLength(1);
    room.beat(beat("t", { atur: { hening: true } }), 2000, tuan);
    room.beat(beat("a", { say: "psst" }, "fokus"), 3000, teman);
    const r = room.beat(beat("a", { say: "boleh" }, "istirahat"), 5000, teman);
    expect(r.events.filter((e) => e.kind === "obrol").map((e) => e.text)).toEqual(["halo semua", "boleh"]);
    expect(r.rumah?.hening).toBe(true);
  });

  it("anggota tidak bisa mengatur rumah; timer hanya tuan rumah kecuali dibebaskan", () => {
    const room = new RoomState(RUMAH);
    room.beat(beat("t"), 0, tuan);
    room.beat(beat("a", { atur: { hening: true }, timer: { aksi: "mulai" } }), 1000, teman);
    expect(room.rumah.hening).toBe(false);
    expect(room.rumah.timer.mulai).toBeNull();
    room.beat(beat("t", { atur: { bebasTimer: true } }), 2000, tuan);
    room.beat(beat("a", { timer: { aksi: "mulai" } }), 3000, teman);
    expect(room.rumah.timer.mulai).toBe(3000);
  });

  it("timer rumah: mulai, jeda, lanjut, atur durasi", () => {
    const room = new RoomState(RUMAH);
    room.beat(beat("t", { timer: { aksi: "atur", fokus: 50, istirahat: 10 } }), 1000, tuan);
    expect(timerRumah(room.rumah.timer, 1500)).toMatchObject({ status: "siap", phase: "fokus", left: 3000 });
    room.beat(beat("t", { timer: { aksi: "mulai" } }), 2000, tuan);
    room.beat(beat("t", { timer: { aksi: "jeda" } }), 62_000, tuan);
    expect(timerRumah(room.rumah.timer, 999_999)).toMatchObject({ status: "jeda", left: 2940 });
    room.beat(beat("t", { timer: { aksi: "mulai" } }), 100_000, tuan);
    expect(timerRumah(room.rumah.timer, 100_000 + 2940_000)).toMatchObject({ status: "jalan", phase: "istirahat", left: 600 });
    const r = room.reply(0, 0, { ...peer("t"), handle: "raka", peran: "tuan" });
    expect(r.events.filter((e) => e.kind === "info").map((e) => e.text)).toEqual(["mengatur timer 50/10", "memulai timer", "menjeda timer", "memulai timer"]);
  });

  it("tamu mengetuk: hanya tuan rumah yang melihat pintu; tamu tidak melihat isi rumah", () => {
    const room = new RoomState(RUMAH);
    room.beat(beat("t"), 0, tuan);
    room.beat(beat("a", { say: "rahasia rumah" }, "istirahat"), 500, teman);
    const diPintu = room.beat(beat("k", { say: "boleh masuk?" }, "istirahat"), 1000, tamu);
    expect(diPintu.peers).toEqual([]);
    expect(diPintu.events).toEqual([]);
    expect(diPintu.rumah).toMatchObject({ menunggu: true, peran: "ketuk" });
    expect(room.beat(beat("a"), 1500, teman).rumah?.pintu).toEqual([]);
    const lihatTuan = room.beat(beat("t"), 2000, tuan);
    expect(lihatTuan.rumah?.pintu.map((p) => p.handle)).toEqual(["bima"]);
    expect(lihatTuan.peers.map((p) => p.handle).sort()).toEqual(["dita", "raka"]);
    expect(lihatTuan.events.some((e) => e.text === "boleh masuk?")).toBe(false);
  });

  it("tuan rumah menerima ketukan: tamu langsung masuk tanpa tiket baru", () => {
    const room = new RoomState(RUMAH);
    room.beat(beat("t"), 0, tuan);
    room.beat(beat("k"), 1000, tamu);
    room.beat(beat("t", { terima: "bima" }), 2000, tuan);
    const masuk = room.beat(beat("k", { say: "makasih!" }, "istirahat"), 3000, tamu);
    expect(masuk.rumah?.peran).toBe("anggota");
    expect(masuk.peers.map((p) => p.handle).sort()).toEqual(["bima", "raka"]);
    expect(masuk.events.map((e) => e.text)).toEqual(["mempersilakan Bima masuk", "makasih!"]);
  });

  it("tuan rumah menolak atau mengeluarkan: tamu ditolak dan hilang dari daftar", () => {
    const room = new RoomState(RUMAH);
    room.beat(beat("t"), 0, tuan);
    room.beat(beat("a"), 500, teman);
    room.beat(beat("t", { tolak: "dita" }), 1000, tuan);
    const r = room.beat(beat("a", { say: "hei" }, "istirahat"), 2000, teman);
    expect(r.rumah).toMatchObject({ ditolak: true });
    expect(room.reply(0, 3000, { ...peer("t"), handle: "raka", peran: "tuan" }).peers.map((p) => p.handle)).toEqual(["raka"]);
    room.beat(beat("t", { tolak: "raka" }), 4000, tuan);
    expect(room.beat(beat("t"), 5000, tuan).rumah?.peran).toBe("tuan");
  });

  it("setelan, obrolan, dan keputusan pintu bertahan lewat snapshot/restore (DO bangun dari tidur)", () => {
    const a = new RoomState(RUMAH);
    a.beat(beat("t", { atur: { hening: true }, timer: { aksi: "mulai" } }), 1000, tuan);
    a.beat(beat("t", { terima: "bima" }), 2000, tuan);
    const b = new RoomState(RUMAH);
    b.restore(JSON.parse(JSON.stringify(a.snapshot())));
    expect(b.rumah.hening).toBe(true);
    expect(b.rumah.timer.mulai).toBe(1000);
    expect(b.beat(beat("k"), 3000, tamu).rumah?.peran).toBe("anggota");
  });

  it("identitas dari header internal divalidasi", () => {
    expect(parseIdent(JSON.stringify({ handle: "raka", name: "Raka", peran: "tuan" }))).toEqual(tuan);
    expect(parseIdent(JSON.stringify({ handle: "raka", peran: "raja" }))).toBeNull();
    expect(parseIdent("{")).toBeNull();
  });
});

describe("tiket rumah", () => {
  it("tiket sah hanya untuk ruangnya, tidak bisa dipalsukan, dan kedaluwarsa", async () => {
    const t = await buatTiket("rahasia", RUMAH, teman, 0);
    expect(await bacaTiket("rahasia", t, RUMAH, 1000)).toEqual(teman);
    expect(await bacaTiket("rahasia", t, rumahRoom("zzzzz12345"), 1000)).toBeNull();
    expect(await bacaTiket("kunci-lain", t, RUMAH, 1000)).toBeNull();
    expect(await bacaTiket("rahasia", t, RUMAH, 7 * 3_600_000)).toBeNull();
    const [body, sig] = t.split(".");
    const palsu = Buffer.from(JSON.stringify({ ...JSON.parse(Buffer.from(body, "base64url").toString()), p: "tuan" })).toString("base64url");
    expect(await bacaTiket("rahasia", `${palsu}.${sig}`, RUMAH, 1000)).toBeNull();
  });
});

describe("WebSocket", () => {
  it("peserta WebSocket (di luar RoomState) ikut terlihat, tanpa duplikat", () => {
    const ws = [peer("w")];
    const room = new RoomState("kafe", () => ws);
    const reply = room.beat(beat("a"), 1000);
    expect(reply.peers.map((p) => p.name).sort()).toEqual(["a", "w"]);
    expect(room.beat(beat("w"), 2000).peers.filter((p) => p.name === "w")).toHaveLength(1);
  });

  it("version hanya naik saat ada yang perlu disiarkan", () => {
    const room = new RoomState("kafe");
    room.beat(beat("a"), 0);
    const v = room.version;
    room.beat(beat("a"), 4000);
    expect(room.version).toBe(v);
    room.beat(beat("a", {}, "istirahat"), 8000);
    expect(room.version).toBe(v + 1);
    room.act(peer("a", "istirahat"), { wave: peer("b").id }, 9000, 0);
    expect(room.version).toBe(v + 2);
  });

  it("jeda minimum antar-aksi berlaku untuk jalur WebSocket juga", () => {
    const room = new RoomState(RUMAH);
    const p = room.stamp(peer("a", "istirahat"), teman);
    const t = room.act(p, { say: "satu" }, 1000, 0);
    expect(room.act(p, { say: "dua" }, 1200, t)).toBe(t);
    expect(room.snapshot().events).toHaveLength(1);
  });
});

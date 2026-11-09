import { describe, expect, it } from "vitest";
import { validatePlan, type JevContext } from "./actions";
import { fastPath } from "./parser";

const buku: JevContext = { kind: "buku", chapters: 3, pages: 24, title: "Kos Angker", karyaId: "b-kos-angker" };
const actions = (input: string, ctx: JevContext | null = null, route?: string) => fastPath(input, ctx, route)?.steps.map((s) => s.action);

describe("Zavai: kendali pemutar tanpa LLM", () => {
  it("mengenali perintah transport sehari-hari", () => {
    expect(fastPath("lagu berikutnya dong", null)?.steps[0]).toEqual({ action: "player.control", command: "next" });
    expect(fastPath("jeda musiknya", null)?.steps[0]).toEqual({ action: "player.control", command: "pause" });
    expect(fastPath("lanjutin musiknya", null)?.steps[0]).toEqual({ action: "player.control", command: "resume" });
  });

  it("solo dan mute stem", () => {
    expect(fastPath("solo vokalnya", null)?.steps[0]).toEqual({ action: "player.stems", solo: "Vokal" });
    expect(fastPath("matiin drum sama bass", null)?.steps[0]).toEqual({ action: "player.stems", mute: ["Drum", "Bass"] });
  });

  it("'matikan musik' menjeda, bukan dianggap mute stem", () => {
    expect(fastPath("matikan musik", null)?.steps[0]).toEqual({ action: "player.control", command: "pause" });
  });

  it("iringan memakai buku yang sedang dibaca", () => {
    expect(fastPath("iringi bacaanku", buku)?.steps[0]).toEqual({ action: "player.soundtrack", karyaId: "b-kos-angker" });
  });

  it("iringan memakai karya dari rute /k/<id>", () => {
    expect(fastPath("putar lagu yang cocok buat gambar ini", null, "/k/k-gadis-payung")?.steps[0]).toEqual({ action: "player.soundtrack", karyaId: "k-gadis-payung" });
  });

  it("antrean dari tag lagu lalu membuka Ruang Dengar", () => {
    const plan = fastPath("antrekan lagu keroncong", null)!;
    expect(plan.steps[0]).toEqual({ action: "player.queue", karyaIds: ["m-keroncong-pagi"], where: "end" });
    expect(plan.steps[1]).toEqual({ action: "player.panel", open: true });
  });

  it("temani kerja: Studio Hours + lagu tenang", () => {
    expect(actions("temenin aku kerja dong")).toEqual(["nav.go", "player.play", "player.queue"]);
  });

  it("tempo mirip", () => {
    expect(actions("cariin yang temponya mirip")).toContain("player.matchTempo");
  });
});

describe("Zavai: konteks buku", () => {
  it.each([
    ["tandai halaman ini", "buku.bookmark"],
    ["terakhir sampai mana ya", "buku.resume"],
    ["halaman yang paling ramai dikomentari", "buku.mostDiscussed"],
    ["buka komentarnya", "buku.openComments"],
    ["zoom", "buku.zoom"],
  ])("%s → %s", (input, action) => {
    expect(actions(input, buku)).toEqual([action]);
  });

  it("aksi konteks buku lolos validasi schema", () => {
    expect(validatePlan(fastPath("tandai halaman ini", buku), buku).ok).toBe(true);
  });

  it("aksi konteks buku ditolak di luar buku", () => {
    expect(validatePlan({ say: "x", steps: [{ action: "buku.bookmark" }], suggestions: [] }, null).ok).toBe(false);
  });
});

describe("Zavai: perintah lama tetap jalan", () => {
  it("'putar lagu santai' tetap memutar", () => {
    expect(actions("putar lagu santai")).toEqual(["player.play"]);
  });

  it("'mode malam' tetap mengganti tema", () => {
    expect(actions("mode malam")).toEqual(["ui.theme"]);
  });
});

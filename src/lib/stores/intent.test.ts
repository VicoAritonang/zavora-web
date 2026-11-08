import { beforeEach, describe, expect, it } from "vitest";
import { executeIntent, gateCopy, intentDoneCopy, isOn } from "./intent";
import { useSession, type Intent } from "./session";
import { useUI } from "./ui";

const INTENTS: Intent[] = [
  { type: "apresiasi", karyaId: "k-1", to: "Raka" },
  { type: "komentar", karyaId: "k-1", to: "Raka", body: "Bagus tangannya" },
  { type: "kritik", karyaId: "k-1", to: "Raka" },
  { type: "ikuti", handle: "dita", to: "Dita" },
  { type: "gabung-ruang", slug: "lofi-jogja", name: "Lo-fi Jogja" },
  { type: "lamar-crew", crew: "ep-senja", crewTitle: "EP Senja", role: "Cover Artist" },
  { type: "ikut-jam", slug: "jam-47-hujan", label: "Jam #47" },
  { type: "simpan-rak", karyaId: "k-1", title: "Gadis Payung" },
  { type: "aku-juga-mau", id: "lr1", title: "Shader toon" },
];

const initial = useSession.getState();

beforeEach(() => {
  useSession.setState({ ...initial, user: null, appreciated: [], following: [], joinedRooms: [], rak: [], meToo: [], jams: [], applications: [], guestCrafts: [] }, true);
  useUI.setState({ toasts: [], gate: null });
});

describe("copy soft-gate menyesuaikan niat (plan/05 §2)", () => {
  it.each(INTENTS)("$type punya judul & isi", (i) => {
    const c = gateCopy(i);
    expect(c.title.length).toBeGreaterThan(5);
    expect(c.body.length).toBeGreaterThan(5);
  });

  it("menyebut nama kreator yang diapresiasi", () => {
    expect(gateCopy(INTENTS[0]).title).toContain("Raka");
  });

  it.each(INTENTS)("$type punya konfirmasi selesai", (i) => {
    expect(intentDoneCopy(i)).toMatch(/✓|siap/);
  });
});

describe("executeIntent menjalankan niat tersimpan", () => {
  it("apresiasi tersimpan dan toast sukses muncul", () => {
    executeIntent(INTENTS[0]);
    expect(useSession.getState().appreciated).toContain("k-1");
    expect(useUI.getState().toasts.at(-1)?.title).toBe("Apresiasi terkirim ke Raka ✓");
  });

  it("gabung ruang menambah Ruang-mu", () => {
    executeIntent(INTENTS[4]);
    expect(useSession.getState().joinedRooms).toEqual(["lofi-jogja"]);
  });

  it("lamaran crew tercatat dengan peran", () => {
    executeIntent(INTENTS[5]);
    expect(useSession.getState().applications).toMatchObject([{ crew: "ep-senja", role: "Cover Artist" }]);
  });

  it("idempoten: menjalankan dua kali tidak menggandakan data", () => {
    executeIntent(INTENTS[0]);
    executeIntent(INTENTS[0]);
    expect(useSession.getState().appreciated).toEqual(["k-1"]);
  });

  it("isOn membaca status dari daftar yang tepat", () => {
    executeIntent(INTENTS[7]);
    expect(isOn(useSession.getState().rak, INTENTS[7])).toBe(true);
  });
});

describe("sesi", () => {
  it("masuk memakai craft yang dipilih saat masih tamu", () => {
    useSession.getState().setGuestCrafts(["musik"]);
    useSession.getState().signIn("google");
    expect(useSession.getState().user?.crafts).toEqual(["musik"]);
  });

  it("onboarding menggabungkan Ruang pilihan ke Ruang-mu tanpa duplikat", () => {
    useSession.getState().toggle("joinedRooms", "lofi-jogja", true);
    useSession.getState().completeOnboarding({ name: "Sari", role: "penikmat", crafts: ["ilustrasi"], goals: [], rooms: ["lofi-jogja", "ilustrasi-karakter"] });
    const s = useSession.getState();
    expect(s.user?.name).toBe("Sari");
    expect(s.joinedRooms.sort()).toEqual(["ilustrasi-karakter", "lofi-jogja"]);
  });

  it("toggle dengan nilai eksplisit tidak membalik status", () => {
    const { toggle } = useSession.getState();
    toggle("following", "dita", true);
    toggle("following", "dita", true);
    expect(useSession.getState().following).toEqual(["dita"]);
    toggle("following", "dita");
    expect(useSession.getState().following).toEqual([]);
  });

  it("keluar membersihkan semua data pribadi", () => {
    executeIntent(INTENTS[0]);
    useSession.getState().signIn("google");
    useSession.getState().signOut();
    const s = useSession.getState();
    expect(s.user).toBeNull();
    expect(s.appreciated).toEqual([]);
  });
});

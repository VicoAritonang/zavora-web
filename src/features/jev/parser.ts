import { karya } from "@/lib/data/karya";
import { moodRank, titikSilang } from "@/lib/core/rasa";
import type { AnyStep, JevContext, Plan } from "./actions";

/**
 * Jalur cepat Jev (plan/17 §4.4 langkah 1): pencocok pola lokal untuk
 * perintah umum dalam Bahasa Indonesia sehari-hari, gaul, dan campur Inggris.
 * Tanpa LLM, tanpa biaya, < 5 ms. Hasilnya tetap divalidasi Zod sebelum
 * dijalankan. Ucapan yang tidak cocok diteruskan ke /api/jev (OpenRouter).
 */

const norm = (s: string) =>
  s
    .toLowerCase()
    .replace(/\b(dong|deh|ya|yah|nih|sih|aja|banget|tolong|please|pls|coba)\b/g, " ")
    .replace(/2\b/g, "") // "rumah2" → "rumah"
    .replace(/[^\p{L}\p{N}\s:.-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

const has = (s: string, ...words: (string | RegExp)[]) => words.some((w) => (typeof w === "string" ? s.includes(w) : w.test(s)));

const NUM: Record<string, number> = { satu: 1, dua: 2, tiga: 3, empat: 4, lima: 5, enam: 6, tujuh: 7, delapan: 8, sembilan: 9, sepuluh: 10, sebelas: 11, "dua belas": 12 };

function parseHour(s: string): number | null {
  const m = s.match(/jam\s*(\d{1,2})(?:[.:](\d{2}))?/) ?? s.match(/(\d{1,2})[.:](\d{2})/);
  let h: number | null = null;
  if (m) h = parseInt(m[1], 10);
  else {
    for (const [w, n] of Object.entries(NUM)) if (s.includes(`jam ${w}`)) h = n;
  }
  if (h == null) {
    if (has(s, "senja", "magrib", "maghrib")) return 18;
    if (has(s, "sore")) return 16;
    if (has(s, "siang")) return 12;
    if (has(s, "pagi")) return 7;
    return null;
  }
  if (has(s, "sore", "malam", "petang") && h < 12) h += 12;
  return Math.max(5, Math.min(19, h));
}

function contextPlan(s: string, ctx: JevContext): Plan | null {
  if (ctx.kind === "dunia") {
    const steps: AnyStep[] = [];
    const room = ctx.manifest.rooms.find((r) => r.aliases.some((a) => s.includes(a)));
    if (room) steps.push({ action: "dunia.goToRoom", roomId: room.id });
    const hour = parseHour(s);
    const month = Object.entries({ januari: 1, februari: 2, maret: 3, april: 4, mei: 5, juni: 6, juli: 7, agustus: 8, september: 9, oktober: 10, november: 11, desember: 12 }).find(([m]) => s.includes(m))?.[1];
    if (hour != null || month) steps.push({ action: "dunia.setSun", hour: hour ?? 12, month });
    if (has(s, "dari atas", "dollhouse", "maket", "seluruh rumah", "lihat semua")) steps.push({ action: "dunia.setMode", mode: "dollhouse" });
    if (has(s, "denah", "peta", "luas")) steps.push({ action: "dunia.setMode", mode: "denah" });
    if (has(s, "jalan kaki", "mode jalan", "first person", "masuk lagi")) steps.push({ action: "dunia.setMode", mode: "jalan" });
    if (has(s, "tur", "tour", "pandu")) steps.push({ action: "dunia.startTour" });
    if (has(s, "catatan", "hotspot", "penjelasan arsitek")) steps.push({ action: "dunia.showHotspots" });
    for (const v of ctx.manifest.variants) {
      const opt = v.options.find((o) => o.toLowerCase().split(" ").some((w) => w.length > 3 && s.includes(w)));
      if (opt && has(s, v.label.toLowerCase(), "ganti", "jadi", "pakai")) steps.push({ action: "dunia.setVariant", set: v.id, option: opt });
    }
    if (has(s, "kolam", "garasi", "rooftop", "basement", "lift")) {
      const thing = ["kolam", "garasi", "rooftop", "basement", "lift"].find((t) => s.includes(t));
      return {
        say: `Rumah ini tidak punya ${thing}. Ada ${ctx.manifest.rooms.length} ruangan yang bisa kamu datangi.`,
        steps: [{ action: "dunia.setMode", mode: "denah" }],
        suggestions: ctx.manifest.rooms.slice(0, 3).map((r) => ({ label: r.label, utterance: `bawa aku ke ${r.label.toLowerCase()}` })),
      };
    }
    if (!steps.length) return null;
    const parts: string[] = [];
    if (room) parts.push(`Berjalan ke ${room.label.toLowerCase()}`);
    if (hour != null) parts.push(`matahari jam ${String(hour).padStart(2, "0")}.00`);
    return {
      say: parts.length ? `${parts.join(", ")}.` : "Siap.",
      steps,
      suggestions: [
        { label: "Lihat dari atas", utterance: "lihat dari atas" },
        { label: "Jam 5 sore", utterance: "lihat jam 5 sore" },
        { label: "Mulai tur", utterance: "mulai tur" },
      ],
    };
  }
  if (ctx.kind === "buku") {
    const bab = s.match(/bab\s*(\d+)/);
    if (bab) return { say: `Membuka bab ${bab[1]}.`, steps: [{ action: "buku.goToChapter", chapter: Math.min(ctx.chapters, parseInt(bab[1], 10)) }], suggestions: [] };
    const hal = s.match(/(?:halaman|hal)\s*(\d+)/);
    if (hal) return { say: `Ke halaman ${hal[1]}.`, steps: [{ action: "buku.goToPage", page: Math.min(ctx.pages, parseInt(hal[1], 10)) }], suggestions: [] };
    if (has(s, "vertikal", "webtoon", "scroll")) return { say: "Mode vertikal.", steps: [{ action: "buku.setMode", mode: "vertikal" }], suggestions: [] };
    if (has(s, "satu halaman", "tunggal")) return { say: "Satu halaman.", steps: [{ action: "buku.setMode", mode: "tunggal" }], suggestions: [] };
    if (has(s, "spread", "dua halaman")) return { say: "Dua halaman.", steps: [{ action: "buku.setMode", mode: "spread" }], suggestions: [] };
  }
  return null;
}

export function fastPath(input: string, ctx: JevContext | null): Plan | null {
  const s = norm(input);
  if (!s) return null;

  if (ctx) {
    const p = contextPlan(s, ctx);
    if (p) return p;
  }

  // Tema
  if (has(s, "mode malam", "mode gelap", "dark", "biar fokus", "gelapin")) {
    return { say: "Mode malam. Biar karya yang bersinar.", steps: [{ action: "ui.theme", theme: "dark" }], suggestions: [{ label: "Mode terang", utterance: "mode terang" }] };
  }
  if (has(s, "mode terang", "light", "terangin", "mode siang")) {
    return { say: "Kembali terang.", steps: [{ action: "ui.theme", theme: "light" }], suggestions: [] };
  }

  // Tur Zavora (visitor baru)
  if (has(s, "tempat apa", "apa itu zavora", "zavora itu apa", "ini apa", "tur zavora", "jelasin zavora", "cara kerja")) {
    return { say: "Tur 30 detik. Sentuh apa saja untuk berhenti.", steps: [{ action: "tour.zavora" }], suggestions: [{ label: "Gabung", utterance: "aku mau gabung" }] };
  }

  if (has(s, "jam itu apa", "apa itu jam", "jam apa")) {
    return {
      say: "Jam: tantangan bertema mingguan, semua craft boleh ikut.",
      steps: [{ action: "nav.go", to: "/jam" }, { action: "ui.spotlight", elementId: "jam-timer", caption: "Sisa waktu Jam minggu ini" }],
      suggestions: [{ label: "Lihat entri", utterance: "lihat entri jam hujan" }],
    };
  }

  // Masuk ke rumah
  if (has(s, "masuk ke rumah", "masuk rumah", "paling banyak dikunjungi", "paling ramai", "jalan di rumah")) {
    return {
      say: "Masuk ke Rumah Tropis Dago karya Nadia Rahmawati.",
      steps: [{ action: "karya.open", karyaId: "w-rumah-dago", immersive: true }],
      suggestions: [
        { label: "Ke dapur, jam 5 sore", utterance: "bawa aku ke dapur, jam 5 sore" },
        { label: "Lihat dari atas", utterance: "lihat dari atas" },
      ],
    };
  }

  // Galaksi
  if (has(s, "galaksi", "jelajah bebas", "beda-beda", "rasi", "bintang", "peta komunitas")) {
    const mood = ["melankolis", "hangat", "tenang", "riuh", "ceria", "sunyi"].find((m) => s.includes(m));
    return {
      say: mood ? `Terbang ke rasi yang paling ${mood}.` : "Seluruh komunitas, disusun berdasarkan rasa.",
      steps: [{ action: "galaksi.flyTo", mood }],
      suggestions: [{ label: "Yang paling melankolis", utterance: "terbang ke yang paling melankolis" }],
    };
  }

  // Jalan-jalan Jev
  if (has(s, "jalan-jalan", "jalan jalan", "ajak aku lihat", "slideshow", "pamerin")) {
    const pool = has(s, "pixel") ? karya.filter((k) => k.tags.includes("pixel") || k.art.scene === "pixel") : karya.filter((k) => ["kanvas", "cetak", "lookbook"].includes(k.format));
    const ids = (pool.length >= 2 ? pool : karya.filter((k) => k.format === "kanvas")).slice(0, 8).map((k) => k.id);
    return {
      say: `Jalan-jalan ${ids.length} karya. Ketuk untuk jeda.`,
      steps: [{ action: "tour.walk", karyaIds: ids, secondsEach: 5 }],
      suggestions: [],
    };
  }

  // Putar lagu
  if (has(s, "putar", "mainkan", "puterin", "play")) {
    const songs = karya.filter((k) => k.format === "gelombang");
    let pick = songs[0];
    if (has(s, "cocok", "gambar ini", "buat gambar")) {
      const src = karya.find((k) => k.id === "k-gadis-payung")!;
      pick = titikSilang(src, songs, 1)[0]?.karya ?? pick;
    } else if (has(s, "santai", "tenang", "kerja", "fokus")) pick = moodRank(songs, 0.2, -0.8)[0];
    else if (has(s, "semangat", "riuh", "kota", "malam")) pick = moodRank(songs, -0.3, 0.8)[0];
    else if (has(s, "keroncong", "pagi", "ceria")) pick = songs.find((k) => k.id === "m-keroncong-pagi") ?? pick;
    return { say: `Memutar "${pick.title}".`, steps: [{ action: "player.play", karyaId: pick.id }], suggestions: [{ label: "Daftar putar santai", utterance: "lagu santai buat kerja" }] };
  }

  // Mood
  const moods: [string[], number, number, string][] = [
    [["lebih gelap", "dingin", "sendu", "melankolis", "sedih"], -0.6, -0.4, "melankolis–dingin"],
    [["hangat", "nyaman", "cozy"], 0.75, -0.2, "hangat"],
    [["tenang", "kalem", "adem"], 0.2, -0.85, "tenang"],
    [["ramai", "riuh", "semangat", "energik"], 0.1, 0.85, "bergairah"],
  ];
  for (const [words, x, y, name] of moods) {
    if (has(s, ...words) && !has(s, "lagu", "musik")) {
      return {
        say: `Menggeser Mood Pad ke ${name}.`,
        steps: [{ action: "moodPad.set", x, y }],
        suggestions: [{ label: "Dengarkan yang cocok", utterance: "putar lagu yang tenang" }],
      };
    }
  }

  // Crew draft
  if (has(s, "bikin crew", "buat crew", "bentuk crew", "cari tim", "bikin tim")) {
    const roles: string[] = [];
    const roleWords: [string, string][] = [
      ["pixel", "Pixel artist"],
      ["musik", "Komposer"],
      ["musisi", "Komposer"],
      ["programmer", "Programmer"],
      ["godot", "Programmer Godot"],
      ["ilustrator", "Ilustrator"],
      ["penulis", "Penulis"],
      ["vokal", "Vokalis"],
      ["sound", "Sound designer"],
      ["animator", "Animator"],
    ];
    for (const [w, r] of roleWords) if (s.includes(w) && !roles.includes(r)) roles.push(r);
    const title = (input.match(/(?:buat|bikin|bentuk)\s+crew\s+(?:buat|untuk)?\s*([^,]+)/i)?.[1] ?? "Proyek baru").trim();
    return {
      say: "Draf Crew siap. Periksa dulu sebelum dipublikasikan.",
      steps: [{ action: "draft.crew", title: title.charAt(0).toUpperCase() + title.slice(1), roles: roles.length ? roles : ["Kolaborator"] }],
      suggestions: [],
    };
  }

  // Jelajah dengan layout
  const explore = (say: string, filters: Extract<AnyStep, { action: "explore.open" }>["filters"], layout: Extract<AnyStep, { action: "explore.open" }>["layout"], suggestions: Plan["suggestions"]): Plan => ({
    say,
    steps: [{ action: "explore.open", filters, layout }],
    suggestions,
  });

  if (has(s, "rumah", "arsitek", "interior", "bangunan", "denah", "properti")) {
    return explore("Menampilkan rumah & arsitektur · terbaru dulu.", { formats: ["dunia"], crafts: ["arsitektur"], sort: "terbaru" }, "etalase-maket", [
      { label: "Rumah tropis", utterance: "rumah tropis" },
      { label: "Masuk yang paling ramai", utterance: "masuk ke rumah yang paling banyak dikunjungi" },
    ]);
  }
  if (has(s, "komik", "manga", "webtoon", "buku", "zine", "baca")) {
    const q = input.match(/komik\s+([a-z0-9 ]+?)(?:\s+fanmade|$)/i)?.[1];
    return explore("Rak buku dan komik dari kreator lokal.", { formats: ["buku", "panel", "halaman"], query: q && q.length < 30 && !["yang", "lokal"].includes(q) ? q : undefined, sort: "terbaru" }, "rak-buku", [
      { label: "Kos Angker", utterance: "buka komik kos angker" },
    ]);
  }
  if (has(s, "lagu", "musik", "playlist", "dengar", "beat")) {
    return explore("Daftar putar dari komunitas. Tekan ▶ untuk mulai.", { formats: ["gelombang"], sort: has(s, "santai", "tenang") ? "rasa" : "terbaru" }, "daftar-putar", [
      { label: "Putar yang tenang", utterance: "putar lagu santai" },
    ]);
  }
  if (has(s, "foto", "street", "fotografi", "potret")) {
    return explore("Lembar kontak fotografi.", { formats: ["cetak"], sort: "terbaru" }, "contact-sheet", []);
  }
  if (has(s, "ilustrasi", "gambar", "lukisan", "artwork", "galeri")) {
    return explore("Dinding galeri: ilustrasi besar-besar.", { formats: ["kanvas"], sort: "terbaru" }, "dinding-galeri", [
      { label: "Yang lebih gelap", utterance: "yang lebih gelap" },
      { label: "Jalan-jalan", utterance: "ajak aku jalan-jalan lihat ilustrasi" },
    ]);
  }
  if (has(s, "game", "gim", "main")) return explore("Game dari komunitas, bisa dimainkan di browser.", { formats: ["cartridge"], sort: "terbaru" }, "aliran", []);
  if (has(s, "bandingkan", "banding", "compare")) return explore("Mode banding.", { formats: ["kanvas"], sort: "terbaru" }, "banding", []);

  // Navigasi sederhana
  const navs: [string[], Extract<AnyStep, { action: "nav.go" }>["to"], string][] = [
    [["studio hours", "kerja bareng", "pomodoro"], "/studio-hours", "Studio Hours. Mode fokus."],
    [["peluang", "kerjaan", "lowongan", "komisi"], "/peluang", "Papan Peluang."],
    [["belajar", "ajarin", "mentor"], "/belajar", "Belajar bareng."],
    [["ruang", "komunitas"], "/ruang", "Direktori Ruang."],
    [["crew", "kolaborasi"], "/crew", "Crew yang sedang mencari anggota."],
    [["jam", "tantangan"], "/jam", "Jam yang sedang berjalan."],
    [["upload", "posting", "unggah", "buat karya"], "/buat", "Composer siap."],
    [["piagam", "privasi ai", "data latih"], "/piagam-ai", "Piagam AI Zavora."],
    [["beranda", "home", "feed"], "/beranda", "Beranda."],
  ];
  for (const [words, to, say] of navs) if (has(s, ...words)) return { say, steps: [{ action: "nav.go", to }], suggestions: [] };

  return null;
}

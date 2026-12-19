/**
 * Protokol ruang Studio Hours: siapa yang sedang duduk dan apa yang mereka
 * kirim. Tanpa dependensi, karena dipakai route Next (lokal) dan Durable
 * Object (Cloudflare) dengan logika yang sama.
 *
 * Dua jenis ruang:
 *  - Tempat umum (perpustakaan, kafe, taman, kereta malam): belajar bareng
 *    orang asing. Pomodoro mengikuti jadwal tempat (jam dinding server, tidak
 *    bisa diubah pengguna) dan TIDAK ADA obrolan; hanya anggukan tanpa kata.
 *  - Rumah (`rumah-<kode>`): belajar bareng teman. Masuk dengan tiket
 *    bertanda tangan (lihat tiket.ts), tamu yang belum diundang mengetuk
 *    pintu dulu, ada obrolan, dan timer diatur tuan rumah.
 */

export const TEMPAT = [
  { id: "perpustakaan", name: "Perpustakaan", note: "Hening total. Rak tinggi, lampu baca hijau.", base: 84, fokus: 50, istirahat: 10 },
  { id: "kafe", name: "Kafe", note: "Riuh pelan, wangi kopi, kerja ringan.", base: 63, fokus: 25, istirahat: 5 },
  { id: "taman", name: "Taman", note: "Bangku kayu, angin, dan daun yang jatuh.", base: 31, fokus: 45, istirahat: 15 },
  { id: "kereta", name: "Kereta Malam", note: "Perjalanan panjang untuk kerja dalam.", base: 22, fokus: 100, istirahat: 20 },
] as const;

export type TempatId = (typeof TEMPAT)[number]["id"];
export type RumahRoomId = `rumah-${string}`;
export type RoomId = TempatId | RumahRoomId;
export type PeerStatus = "fokus" | "istirahat" | "siap" | "jeda";

/** Meja di rumah. Di tempat umum semua orang ada di "umum". */
export const STUDIO_ZONES = ["umum", "belajar", "kerja"] as const;
export type ZoneId = (typeof STUDIO_ZONES)[number];
export const isZoneId = (v: unknown): v is ZoneId => STUDIO_ZONES.includes(v as ZoneId);

export type Peran = "tuan" | "anggota" | "ketuk";
const PERAN: Peran[] = ["tuan", "anggota", "ketuk"];

export const KODE_RE = /^[a-z0-9]{10}$/;
export const isTempatId = (v: unknown): v is TempatId => TEMPAT.some((t) => t.id === v);
export const isRumahRoom = (v: unknown): v is RumahRoomId => typeof v === "string" && v.startsWith("rumah-") && KODE_RE.test(v.slice(6));
export const isRoomId = (v: unknown): v is RoomId => isTempatId(v) || isRumahRoom(v);
export const rumahRoom = (kode: string): RumahRoomId => `rumah-${kode}`;
export const tempatOf = (id: TempatId) => TEMPAT.find((t) => t.id === id)!;

/** Identitas yang sudah diverifikasi server dari tiket (hanya di rumah). */
export interface Ident {
  handle: string;
  name: string;
  peran: Peran;
}

/** Setelan rumah yang dibagi ke semua penghuni. */
export interface RumahTimer {
  /** menit */
  fokus: number;
  istirahat: number;
  /** epoch ms saat siklus berjalan dimulai (dikurangi waktu yang sudah lewat); null bila tidak berjalan */
  mulai: number | null;
  /** waktu yang sudah lewat (ms) saat dijeda; null bila tidak dijeda */
  jeda: number | null;
  /** siapa yang terakhir mengatur */
  oleh: string;
}

export interface RumahState {
  timer: RumahTimer;
  /** obrolan dikunci selama fase fokus */
  hening: boolean;
  /** semua anggota boleh mengatur timer, bukan hanya tuan rumah */
  bebasTimer: boolean;
}

export const RUMAH_AWAL: RumahState = { timer: { fokus: 25, istirahat: 5, mulai: null, jeda: null, oleh: "" }, hening: false, bebasTimer: false };

/** Satu aturan untuk klien dan server: bolehkah orang ini mengirim obrolan sekarang? */
export function canChat(room: RoomId, status: PeerStatus, rumah?: Pick<RumahState, "hening"> | null, peran?: Peran) {
  if (!isRumahRoom(room)) return false;
  if (peran === "ketuk") return false;
  return !(rumah?.hening && status === "fokus");
}

export interface Peer {
  id: string;
  name: string;
  task: string;
  status: PeerStatus;
  sesi: number;
  zone: ZoneId;
  /** hanya di rumah: handle terverifikasi dan peran */
  handle?: string;
  peran?: Peran;
}

export interface RoomEvent {
  seq: number;
  at: number;
  kind: "sapa" | "obrol" | "info";
  from: string;
  fromName: string;
  to?: string;
  text?: string;
}

export type TimerCmd = { aksi: "mulai" } | { aksi: "jeda" } | { aksi: "ulang" } | { aksi: "atur"; fokus: number; istirahat: number };
export interface AturCmd {
  hening?: boolean;
  bebasTimer?: boolean;
}

export interface Beat {
  peer: Peer;
  since: number;
  wave?: string;
  say?: string;
  leave?: boolean;
  /** perintah rumah */
  timer?: TimerCmd;
  atur?: AturCmd;
  terima?: string;
  tolak?: string;
}

export interface BeatReply {
  now: number;
  seq: number;
  peers: Peer[];
  events: RoomEvent[];
  rumah?: RumahState & {
    /** yang sedang mengetuk (hanya dikirim ke tuan rumah) */
    pintu: Peer[];
    /** kamu sendiri masih di depan pintu */
    menunggu?: boolean;
    /** kamu tidak diizinkan masuk / dikeluarkan */
    ditolak?: boolean;
    peran?: Peran;
  };
}

export const BEAT_MS = 4000;
/** WebSocket: ping teks ini dijawab "pong" otomatis oleh runtime tanpa membangunkan Durable Object. */
export const WS_PING = "ping";
export const WS_PONG = "pong";
export const WS_PING_MS = 30_000;
/** Lebih panjang dari throttling tab tersembunyi (1 menit), supaya meja tidak berkedip. */
const PEER_TTL_MS = 75_000;
export const MAX_PEERS = 300;
/** Rumah itu kecil: tuan rumah + teman-teman, ditambah yang menunggu di pintu. */
export const MAX_RUMAH = 16;
const MAX_EVENTS = 40;
const MAX_EVENTS_RUMAH = 120;
const MIN_ACTION_GAP_MS = 700;
const MAX_BODY = 2048;
const MAX_SAY = 280;

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "");
const STATUSES: PeerStatus[] = ["fokus", "istirahat", "siap", "jeda"];
const int = (v: unknown, lo: number, hi: number) => {
  const n = Math.round(Number(v));
  return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : null;
};

function parseTimer(v: unknown): TimerCmd | undefined {
  const t = v as Record<string, unknown> | undefined;
  if (!t || typeof t !== "object") return undefined;
  if (t.aksi === "mulai" || t.aksi === "jeda" || t.aksi === "ulang") return { aksi: t.aksi };
  if (t.aksi === "atur") {
    const fokus = int(t.fokus, 5, 180);
    const istirahat = int(t.istirahat, 1, 60);
    if (fokus != null && istirahat != null) return { aksi: "atur", fokus, istirahat };
  }
  return undefined;
}

/** Masukan datang dari klien anonim: semua field dibatasi di sini, bukan dipercaya. */
export function parseBeat(raw: string): Beat | null {
  if (raw.length > MAX_BODY) return null;
  let v: Record<string, unknown>;
  try {
    v = JSON.parse(raw);
  } catch {
    return null;
  }
  const p = v?.peer as Record<string, unknown> | undefined;
  const id = text(p?.id, 40);
  if (!/^[\w-]{8,40}$/.test(id)) return null;
  const a = v.atur as Record<string, unknown> | undefined;
  return {
    peer: {
      id,
      name: text(p?.name, 32) || "Kreator",
      task: text(p?.task, 80),
      status: STATUSES.includes(p?.status as PeerStatus) ? (p?.status as PeerStatus) : "siap",
      sesi: Math.max(0, Math.min(99, Number(p?.sesi) || 0)),
      zone: isZoneId(p?.zone) ? p.zone : "umum",
    },
    since: Math.max(0, Number(v.since) || 0),
    wave: text(v.wave, 40) || undefined,
    say: text(v.say, MAX_SAY) || undefined,
    leave: v.leave === true,
    timer: parseTimer(v.timer),
    atur: a && typeof a === "object" ? { hening: typeof a.hening === "boolean" ? a.hening : undefined, bebasTimer: typeof a.bebasTimer === "boolean" ? a.bebasTimer : undefined } : undefined,
    terima: text(v.terima, 40) || undefined,
    tolak: text(v.tolak, 40) || undefined,
  };
}

/** Identitas dari header internal Worker → Durable Object (dibuat server, bukan klien). */
export function parseIdent(raw: string | null): Ident | null {
  if (!raw) return null;
  try {
    const v = JSON.parse(raw) as Record<string, unknown>;
    const handle = text(v.handle, 40);
    if (!handle || !PERAN.includes(v.peran as Peran)) return null;
    return { handle, name: text(v.name, 40) || handle, peran: v.peran as Peran };
  } catch {
    return null;
  }
}

interface Seat extends Peer {
  seen: number;
  lastAction: number;
}

export const samePeer = (a: Peer | undefined, b: Peer) =>
  !!a && a.name === b.name && a.task === b.task && a.status === b.status && a.sesi === b.sesi && a.zone === b.zone && a.peran === b.peran && a.handle === b.handle;

/** Siklus fokus/istirahat dari jangkar waktu (ms). Dipakai tempat umum (jangkar 0) dan rumah. */
export function siklus(fokusMin: number, istirahatMin: number, elapsedMs: number) {
  const f = fokusMin * 60_000;
  const r = istirahatMin * 60_000;
  const t = ((elapsedMs % (f + r)) + f + r) % (f + r);
  if (t < f) return { phase: "fokus" as const, left: Math.ceil((f - t) / 1000), total: f / 1000, cycle: Math.floor(elapsedMs / (f + r)) };
  return { phase: "istirahat" as const, left: Math.ceil((f + r - t) / 1000), total: r / 1000, cycle: Math.floor(elapsedMs / (f + r)) };
}

/** Jadwal tempat umum: jam dinding server, sama untuk semua orang, tidak bisa diubah pengguna. */
export function jadwalTempat(id: TempatId, now: number) {
  const t = tempatOf(id);
  return siklus(t.fokus, t.istirahat, now);
}

/** Jadwal bersama lama (25/5 serempak), dipakai pratinjau di luar Studio Hours. */
export function sharedCycle(now: number) {
  const { phase, left, total } = siklus(25, 5, now);
  return { phase, left, total };
}

/** Keadaan timer rumah pada saat `now` (dengan jam server). */
export function timerRumah(t: RumahTimer, now: number) {
  const status: "jalan" | "jeda" | "siap" = t.mulai != null ? "jalan" : t.jeda != null ? "jeda" : "siap";
  const elapsed = t.mulai != null ? now - t.mulai : (t.jeda ?? 0);
  return { status, ...siklus(t.fokus, t.istirahat, elapsed) };
}

function applyTimer(t: RumahTimer, cmd: TimerCmd, by: string, now: number): RumahTimer {
  switch (cmd.aksi) {
    case "mulai":
      return t.mulai != null ? t : { ...t, mulai: now - (t.jeda ?? 0), jeda: null, oleh: by };
    case "jeda":
      return t.mulai == null ? t : { ...t, mulai: null, jeda: now - t.mulai, oleh: by };
    case "ulang":
      return { ...t, mulai: null, jeda: null, oleh: by };
    case "atur":
      return { fokus: cmd.fokus, istirahat: cmd.istirahat, mulai: null, jeda: null, oleh: by };
  }
}

export interface RoomSnapshot {
  seq: number;
  events: RoomEvent[];
  rumah?: RumahState;
  diterima?: string[];
  ditolak?: string[];
}

/**
 * State satu ruang. Kursi peserta polling HTTP disimpan di sini (dengan TTL);
 * kursi peserta WebSocket dijaga Durable Object (attachment per socket) dan
 * digabung lewat `externalPeers`, jadi kedua jalur melihat daftar yang sama.
 */
export class RoomState {
  private seats = new Map<string, Seat>();
  private events: RoomEvent[] = [];
  private seq = 0;
  readonly isRumah: boolean;
  rumah: RumahState = structuredClone(RUMAH_AWAL);
  /** handle yang diterima/ditolak tuan rumah selama ruang ini hidup (DB tetap sumber utama untuk tiket berikutnya) */
  private diterima = new Set<string>();
  private ditolak = new Set<string>();
  /** Naik setiap ada perubahan yang perlu disiarkan (kursi, kejadian, atau setelan rumah). */
  version = 0;

  constructor(
    readonly room: RoomId,
    private externalPeers: () => Peer[] = () => [],
  ) {
    this.isRumah = isRumahRoom(room);
  }

  private prune(now: number) {
    for (const [id, s] of this.seats)
      if (now - s.seen > PEER_TTL_MS) {
        this.seats.delete(id);
        this.version++;
      }
  }

  private push(now: number, e: Omit<RoomEvent, "seq" | "at">) {
    this.events.push({ ...e, seq: ++this.seq, at: now });
    const max = this.isRumah ? MAX_EVENTS_RUMAH : MAX_EVENTS;
    if (this.events.length > max) this.events.shift();
    this.version++;
  }

  /**
   * Peran efektif seseorang di rumah: tiket memberi peran awal, keputusan
   * tuan rumah di ruang ini (terima/tolak) berlaku langsung tanpa tiket baru.
   */
  efektif(p: Pick<Peer, "handle" | "peran">): Peran | "ditolak" {
    if (p.peran === "tuan") return "tuan";
    if (p.handle && this.ditolak.has(p.handle)) return "ditolak";
    if (p.peran === "ketuk" && p.handle && this.diterima.has(p.handle)) return "anggota";
    return p.peran ?? "ketuk";
  }

  /** Bentuk peer yang disimpan: di rumah, nama dan handle selalu dari tiket. */
  stamp(peer: Peer, ident: Ident | null): Peer {
    if (!this.isRumah) return { ...peer, zone: "umum", handle: undefined, peran: undefined };
    return { ...peer, name: ident?.name ?? peer.name, handle: ident?.handle, peran: ident?.peran ?? "ketuk", zone: peer.zone === "umum" ? "belajar" : peer.zone };
  }

  /**
   * Sapaan/obrolan/perintah dari satu peserta, dengan jeda minimum antar-aksi.
   * Mengembalikan waktu aksi terakhir (disimpan pemanggil).
   */
  act(peer: Peer, b: Omit<Beat, "peer" | "since">, now: number, lastAction: number) {
    const any = b.wave || b.say || b.timer || b.atur || b.terima || b.tolak;
    if (!any || now - lastAction < MIN_ACTION_GAP_MS) return lastAction;
    const peran = this.isRumah ? this.efektif(peer) : undefined;
    if (peran === "ketuk" || peran === "ditolak") return now;
    if (b.wave && b.wave !== peer.id) this.push(now, { kind: "sapa", from: peer.id, fromName: peer.name, to: b.wave });
    if (!this.isRumah) return now;
    // Aturan suara berlaku di server juga, bukan hanya di tampilan.
    if (b.say && canChat(this.room, peer.status, this.rumah, peran)) this.push(now, { kind: "obrol", from: peer.id, fromName: peer.name, text: b.say });
    const tuan = peran === "tuan";
    if (b.timer && (tuan || this.rumah.bebasTimer)) {
      const before = JSON.stringify(this.rumah.timer);
      this.rumah.timer = applyTimer(this.rumah.timer, b.timer, peer.name, now);
      if (JSON.stringify(this.rumah.timer) !== before) {
        const msg = { mulai: "memulai timer", jeda: "menjeda timer", ulang: "mengulang timer", atur: `mengatur timer ${this.rumah.timer.fokus}/${this.rumah.timer.istirahat}` }[b.timer.aksi];
        this.push(now, { kind: "info", from: peer.id, fromName: peer.name, text: msg });
      }
    }
    if (b.atur && tuan) {
      const next = { ...this.rumah, ...(b.atur.hening != null && { hening: b.atur.hening }), ...(b.atur.bebasTimer != null && { bebasTimer: b.atur.bebasTimer }) };
      if (next.hening !== this.rumah.hening || next.bebasTimer !== this.rumah.bebasTimer) {
        if (next.hening !== this.rumah.hening) this.push(now, { kind: "info", from: peer.id, fromName: peer.name, text: next.hening ? "mengunci obrolan selama fokus" : "membuka obrolan selama fokus" });
        this.rumah = next;
        this.version++;
      }
    }
    if (tuan && b.terima) {
      this.ditolak.delete(b.terima);
      if (!this.diterima.has(b.terima)) {
        this.diterima.add(b.terima);
        const who = this.allPeers().find((p) => p.handle === b.terima);
        this.version++;
        this.push(now, { kind: "info", from: peer.id, fromName: peer.name, text: `mempersilakan ${who?.name ?? b.terima} masuk` });
      }
    }
    if (tuan && b.tolak && b.tolak !== peer.handle) {
      this.diterima.delete(b.tolak);
      this.ditolak.add(b.tolak);
      for (const [id, s] of this.seats) if (s.handle === b.tolak) this.seats.delete(id);
      this.version++;
    }
    return now;
  }

  /** Kejadian dan setelan rumah bertahan walau Durable Object tidur (disimpan di storage-nya). */
  snapshot(): RoomSnapshot {
    return this.isRumah ? { seq: this.seq, events: this.events, rumah: this.rumah, diterima: [...this.diterima], ditolak: [...this.ditolak] } : { seq: this.seq, events: this.events };
  }
  restore(s: RoomSnapshot) {
    this.seq = s.seq;
    this.events = s.events.slice(-(this.isRumah ? MAX_EVENTS_RUMAH : MAX_EVENTS));
    if (s.rumah) this.rumah = { ...RUMAH_AWAL, ...s.rumah, timer: { ...RUMAH_AWAL.timer, ...s.rumah.timer } };
    this.diterima = new Set(s.diterima ?? []);
    this.ditolak = new Set(s.ditolak ?? []);
  }
  get size() {
    return this.seats.size;
  }

  beat(b: Beat, now: number, ident: Ident | null = null): BeatReply {
    this.prune(now);
    if (b.leave) {
      if (this.seats.delete(b.peer.id)) this.version++;
      return this.reply(b.since, now, null);
    }
    const peer = this.stamp(b.peer, ident);
    if (this.isRumah && this.efektif(peer) === "ditolak") {
      if (this.seats.delete(peer.id)) this.version++;
      return this.reply(b.since, now, peer);
    }
    const prev = this.seats.get(peer.id);
    const cap = this.isRumah ? MAX_RUMAH : MAX_PEERS;
    if (prev || this.seats.size < cap) {
      if (!samePeer(prev, peer)) this.version++;
      const seat: Seat = { ...peer, seen: now, lastAction: prev?.lastAction ?? 0 };
      this.seats.set(peer.id, seat);
      seat.lastAction = this.act(peer, b, now, seat.lastAction);
    }
    return this.reply(b.since, now, peer);
  }

  private allPeers() {
    const peers = new Map<string, Peer>();
    for (const { id, name, task, status, sesi, zone, handle, peran } of this.seats.values()) peers.set(id, { id, name, task, status, sesi, zone, handle, peran });
    for (const p of this.externalPeers()) peers.set(p.id, p);
    return [...peers.values()];
  }

  /** Jawaban untuk satu penonton: tamu di pintu hanya tahu ia menunggu; daftar pintu hanya untuk tuan rumah. */
  reply(since: number, now: number, viewer: Peer | null): BeatReply {
    const all = this.allPeers();
    if (!this.isRumah) return { now, seq: this.seq, peers: all, events: this.events.filter((e) => e.seq > since) };
    const mine = viewer ? this.efektif(viewer) : "ketuk";
    if (mine === "ditolak") return { now, seq: this.seq, peers: [], events: [], rumah: { ...this.rumah, pintu: [], ditolak: true, peran: "ketuk" } };
    if (mine === "ketuk") return { now, seq: this.seq, peers: [], events: [], rumah: { ...this.rumah, pintu: [], menunggu: true, peran: "ketuk" } };
    const people = all.map((p) => ({ ...p, peran: this.efektif(p) }));
    const inside = people.filter((p): p is Peer & { peran: Peran } => p.peran === "tuan" || p.peran === "anggota");
    const pintu = mine === "tuan" ? people.filter((p): p is Peer & { peran: Peran } => p.peran === "ketuk") : [];
    return { now, seq: this.seq, peers: inside, events: this.events.filter((e) => e.seq > since), rumah: { ...this.rumah, pintu, peran: mine } };
  }
}

/** Dipakai kedua backend. */
export function respondToBeat(room: RoomState, raw: string, now: number, ident: Ident | null = null): Response {
  const beat = parseBeat(raw);
  if (!beat) return new Response(null, { status: 400 });
  if (room.isRumah && !ident) return new Response(null, { status: 401 });
  return Response.json(room.beat(beat, now, ident), { headers: { "cache-control": "no-store" } });
}

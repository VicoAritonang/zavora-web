/**
 * Protokol ruang Studio Hours: siapa yang sedang duduk dan apa yang mereka
 * kirim. Tanpa dependensi, karena dipakai route Next (lokal) dan Durable
 * Object (Cloudflare) dengan logika yang sama.
 */

export const STUDIO_ROOMS = [
  { id: "meja-bersama", name: "Meja Bersama", note: "Semua craft, satu ruangan.", base: 128 },
  { id: "kamar-kos", name: "Kamar Kos", note: "Lampu kuning, kerja sampai larut.", base: 61 },
  { id: "bengkel", name: "Bengkel", note: "Game, kode, dan 3D.", base: 25 },
] as const;

export type RoomId = (typeof STUDIO_ROOMS)[number]["id"];
export type PeerStatus = "fokus" | "istirahat" | "siap" | "jeda";

/**
 * Zona di dalam satu studio. Tiap zona punya aturan suaranya sendiri, dan
 * aturan itu ditegakkan di server juga (lihat RoomState.beat):
 * - kerja: obrolan terbuka hanya di luar fokus
 * - perpustakaan: hening total, tidak ada obrolan sama sekali
 * - diskusi, meeting, pantry: boleh ngobrol kapan saja
 */
export const STUDIO_ZONES = ["kerja", "perpustakaan", "diskusi", "meeting", "pantry"] as const;
export type ZoneId = (typeof STUDIO_ZONES)[number];
export const TALK_ZONES: readonly ZoneId[] = ["diskusi", "meeting", "pantry"];
export const isZoneId = (v: unknown): v is ZoneId => STUDIO_ZONES.includes(v as ZoneId);

/** Satu aturan untuk klien dan server: bolehkah orang ini mengirim obrolan sekarang? */
export function canChat(zone: ZoneId, status: PeerStatus) {
  if (zone === "perpustakaan") return false;
  if (TALK_ZONES.includes(zone)) return true;
  return status !== "fokus";
}

export interface Peer {
  id: string;
  name: string;
  task: string;
  status: PeerStatus;
  sesi: number;
  zone: ZoneId;
}

export interface RoomEvent {
  seq: number;
  at: number;
  kind: "sapa" | "obrol";
  from: string;
  fromName: string;
  to?: string;
  text?: string;
  /** Obrolan hanya terlihat di zona tempat ia diucapkan. */
  zone?: ZoneId;
}

export interface Beat {
  peer: Peer;
  since: number;
  wave?: string;
  say?: string;
  leave?: boolean;
}

export interface BeatReply {
  now: number;
  seq: number;
  peers: Peer[];
  events: RoomEvent[];
}

export const BEAT_MS = 4000;
/** WebSocket: ping teks ini dijawab "pong" otomatis oleh runtime tanpa membangunkan Durable Object. */
export const WS_PING = "ping";
export const WS_PONG = "pong";
export const WS_PING_MS = 30_000;
/** Lebih panjang dari throttling tab tersembunyi (1 menit), supaya meja tidak berkedip. */
const PEER_TTL_MS = 75_000;
export const MAX_PEERS = 300;
const MAX_EVENTS = 40;
const MIN_ACTION_GAP_MS = 700;
const MAX_BODY = 2048;

export const isRoomId = (v: string | null): v is RoomId => STUDIO_ROOMS.some((r) => r.id === v);

const text = (v: unknown, max: number) => (typeof v === "string" ? v.replace(/[\u0000-\u001f\u007f]/g, " ").trim().slice(0, max) : "");
const STATUSES: PeerStatus[] = ["fokus", "istirahat", "siap", "jeda"];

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
  return {
    peer: {
      id,
      name: text(p?.name, 32) || "Kreator",
      task: text(p?.task, 80),
      status: STATUSES.includes(p?.status as PeerStatus) ? (p?.status as PeerStatus) : "siap",
      sesi: Math.max(0, Math.min(99, Number(p?.sesi) || 0)),
      zone: isZoneId(p?.zone) ? p.zone : "kerja",
    },
    since: Math.max(0, Number(v.since) || 0),
    wave: text(v.wave, 40) || undefined,
    say: text(v.say, 140) || undefined,
    leave: v.leave === true,
  };
}

interface Seat extends Peer {
  seen: number;
  lastAction: number;
}

export const samePeer = (a: Peer | undefined, b: Peer) => !!a && a.name === b.name && a.task === b.task && a.status === b.status && a.sesi === b.sesi && a.zone === b.zone;

/**
 * State satu ruang. Kursi peserta polling HTTP disimpan di sini (dengan TTL);
 * kursi peserta WebSocket dijaga Durable Object (attachment per socket) dan
 * digabung lewat `externalPeers`, jadi kedua jalur melihat daftar yang sama.
 */
export class RoomState {
  private seats = new Map<string, Seat>();
  private events: RoomEvent[] = [];
  private seq = 0;
  /** Naik setiap ada perubahan yang perlu disiarkan (kursi atau kejadian). */
  version = 0;

  constructor(private externalPeers: () => Peer[] = () => []) {}

  private prune(now: number) {
    for (const [id, s] of this.seats)
      if (now - s.seen > PEER_TTL_MS) {
        this.seats.delete(id);
        this.version++;
      }
  }

  private push(now: number, e: Omit<RoomEvent, "seq" | "at">) {
    this.events.push({ ...e, seq: ++this.seq, at: now });
    if (this.events.length > MAX_EVENTS) this.events.shift();
    this.version++;
  }

  /**
   * Sapaan/obrolan dari satu peserta, dengan jeda minimum antar-aksi.
   * Mengembalikan waktu aksi terakhir (disimpan pemanggil).
   */
  act(peer: Peer, b: Pick<Beat, "wave" | "say">, now: number, lastAction: number) {
    if (!(b.wave || b.say) || now - lastAction < MIN_ACTION_GAP_MS) return lastAction;
    if (b.wave && b.wave !== peer.id) this.push(now, { kind: "sapa", from: peer.id, fromName: peer.name, to: b.wave });
    // Aturan suara zona berlaku di server juga, bukan hanya di tampilan.
    if (b.say && canChat(peer.zone, peer.status)) this.push(now, { kind: "obrol", from: peer.id, fromName: peer.name, text: b.say, zone: peer.zone });
    return now;
  }

  /** Kejadian bertahan walau Durable Object tidur (disimpan di storage-nya). */
  snapshot() {
    return { seq: this.seq, events: this.events };
  }
  restore(s: { seq: number; events: RoomEvent[] }) {
    this.seq = s.seq;
    this.events = s.events.slice(-MAX_EVENTS);
  }
  get size() {
    return this.seats.size;
  }

  beat(b: Beat, now: number): BeatReply {
    this.prune(now);
    if (b.leave) {
      if (this.seats.delete(b.peer.id)) this.version++;
      return this.reply(b.since, now);
    }
    const prev = this.seats.get(b.peer.id);
    if (prev || this.seats.size < MAX_PEERS) {
      if (!samePeer(prev, b.peer)) this.version++;
      const seat: Seat = { ...b.peer, seen: now, lastAction: prev?.lastAction ?? 0 };
      this.seats.set(b.peer.id, seat);
      seat.lastAction = this.act(b.peer, b, now, seat.lastAction);
    }
    return this.reply(b.since, now);
  }

  reply(since: number, now: number): BeatReply {
    const peers = new Map<string, Peer>();
    for (const { id, name, task, status, sesi, zone } of this.seats.values()) peers.set(id, { id, name, task, status, sesi, zone });
    for (const p of this.externalPeers()) peers.set(p.id, p);
    return { now, seq: this.seq, peers: [...peers.values()], events: this.events.filter((e) => e.seq > since) };
  }
}

/** Dipakai kedua backend. */
export function respondToBeat(room: RoomState, raw: string, now: number): Response {
  const beat = parseBeat(raw);
  if (!beat) return new Response(null, { status: 400 });
  return Response.json(room.beat(beat, now), { headers: { "cache-control": "no-store" } });
}

/** Siklus bersama mengikuti jam dinding: siapa pun yang membuka halaman melihat fase yang sama. */
export const SHARED_FOCUS_MS = 25 * 60_000;
export const SHARED_BREAK_MS = 5 * 60_000;

export function sharedCycle(now: number): { phase: "fokus" | "istirahat"; left: number; total: number } {
  const t = now % (SHARED_FOCUS_MS + SHARED_BREAK_MS);
  if (t < SHARED_FOCUS_MS) return { phase: "fokus", left: Math.ceil((SHARED_FOCUS_MS - t) / 1000), total: SHARED_FOCUS_MS / 1000 };
  return { phase: "istirahat", left: Math.ceil((SHARED_FOCUS_MS + SHARED_BREAK_MS - t) / 1000), total: SHARED_BREAK_MS / 1000 };
}

/**
 * Titik masuk Worker: ruang Studio Hours dijawab Durable Object, sisanya OpenNext.
 * Satu objek per ruang, sehingga semua orang di ruang yang sama melihat state yang sama.
 *
 * Studio memakai WebSocket Hibernation (rencana P1-1):
 *  - ping/pong dijawab otomatis oleh runtime: tidak membangunkan DO, tidak ditagih
 *  - DO hanya bangun saat ada perubahan (masuk, keluar, status, sapa, obrol) dan menyiarkannya
 *  - kursi peserta disimpan di attachment socket, jadi tetap utuh saat DO tidur
 * Polling HTTP (POST /api/studio/room) tetap ada sebagai cadangan klien lama/jaringan ketat.
 *
 * Rumah (`rumah-<kode>`): Worker memverifikasi tiket bertanda tangan (?t=) lalu
 * meneruskan identitasnya ke DO lewat header internal. DO menyimpan obrolan,
 * timer, dan keputusan pintu di storage-nya, jadi tetap ada setelah tidur.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore modul bawaan runtime Workers
import { DurableObject } from "cloudflare:workers";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore dibuat oleh `opennextjs-cloudflare build`
import handler from "../.open-next/worker.js";
import { invokeJobs, type JobsLambdaEnv } from "../src/lib/aws/lambda";
import { isRoomId, isRumahRoom, MAX_PEERS, MAX_RUMAH, parseBeat, parseIdent, respondToBeat, RoomState, samePeer, WS_PING, WS_PONG, type Ident, type Peer, type RoomId, type RoomSnapshot } from "../src/lib/studio/protocol";
import { bacaTiket, rahasiaTiket } from "../src/lib/studio/tiket";

interface RoomStub {
  fetch(req: Request): Promise<Response>;
}
interface Env extends JobsLambdaEnv {
  STUDIO_ROOM: { idFromName(name: string): unknown; get(id: unknown): RoomStub };
  NEON_DB_URL?: string;
  AUTH_SECRET?: string;
  GOOGLE_CLIENT_SECRET?: string;
}

/** Tipe minimal API WebSocket Hibernation (tanpa @cloudflare/workers-types). */
interface HibernatableSocket {
  send(data: string): void;
  close(code?: number, reason?: string): void;
  serializeAttachment(v: unknown): void;
  deserializeAttachment(): unknown;
}
interface DoState {
  acceptWebSocket(ws: unknown): void;
  getWebSockets(): HibernatableSocket[];
  setWebSocketAutoResponse(pair: unknown): void;
  blockConcurrencyWhile<T>(fn: () => Promise<T>): Promise<T>;
  storage: { get<T>(key: string): Promise<T | undefined>; put(key: string, value: unknown): Promise<void> };
}
interface Seat {
  peer?: Peer;
  lastAction?: number;
  /** identitas dari tiket (hanya rumah), ditetapkan Worker saat socket dibuka */
  ident?: Ident | null;
}
declare const WebSocketPair: new () => Record<0 | 1, unknown>;
declare const WebSocketRequestResponsePair: new (req: string, res: string) => unknown;

/** Header internal Worker -> Durable Object. Klien tidak bisa mengisinya: Worker selalu menimpanya. */
const H_ROOM = "x-zv-room";
const H_IDENT = "x-zv-ident";

// Durable Object cache Next (tag cache & antrean revalidasi) dari OpenNext.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore dibuat oleh `opennextjs-cloudflare build`
export { DOQueueHandler, DOShardedTagCache } from "../.open-next/worker.js";

export class StudioRoom extends DurableObject {
  private room: RoomState | null = null;
  private state: DoState;
  private saved: RoomSnapshot | undefined;

  constructor(ctx: DoState, env: Env) {
    super(ctx, env);
    this.state = ctx;
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(WS_PING, WS_PONG));
    void ctx.blockConcurrencyWhile(async () => {
      const id = await ctx.storage.get<RoomId>("room");
      this.saved = await ctx.storage.get<RoomSnapshot>("events");
      if (id) this.init(id);
    });
  }

  /** Satu objek = satu ruang. Nama ruang diingat di storage supaya objek yang bangun dari tidur tahu siapa dirinya. */
  private init(id: RoomId) {
    if (this.room) return this.room;
    this.room = new RoomState(id, () => this.socketPeers());
    if (this.saved) this.room.restore(this.saved);
    return this.room;
  }

  private seat(ws: HibernatableSocket): Seat {
    return (ws.deserializeAttachment() as Seat | null) ?? {};
  }

  private socketPeers(except?: HibernatableSocket): Peer[] {
    const out: Peer[] = [];
    for (const ws of this.state.getWebSockets()) {
      if (ws === except) continue;
      const peer = this.seat(ws).peer;
      if (peer) out.push(peer);
    }
    return out;
  }

  /** Kirim state terkini ke semua socket. Di rumah jawabannya per penonton (tamu di pintu, tuan rumah). */
  private broadcast(room: RoomState, since: number, except?: HibernatableSocket) {
    const now = Date.now();
    const gone = except ? this.seat(except).peer?.id : undefined;
    const strip = (r: ReturnType<RoomState["reply"]>) => (gone ? { ...r, peers: r.peers.filter((p) => p.id !== gone), rumah: r.rumah && { ...r.rumah, pintu: r.rumah.pintu.filter((p) => p.id !== gone) } } : r);
    const shared = room.isRumah ? null : JSON.stringify(strip(room.reply(since, now, null)));
    for (const ws of this.state.getWebSockets()) {
      if (ws === except) continue;
      const peer = this.seat(ws).peer;
      if (!peer && room.isRumah) continue;
      try {
        ws.send(shared ?? JSON.stringify(strip(room.reply(since, now, peer ?? null))));
      } catch {}
    }
  }

  private async persist(room: RoomState, seqBefore: number, versionBefore: number) {
    const snap = room.snapshot();
    if (snap.seq !== seqBefore || (room.isRumah && room.version !== versionBefore)) await this.state.storage.put("events", snap);
  }

  async fetch(req: Request) {
    const id = req.headers.get(H_ROOM);
    if (!isRoomId(id)) return new Response(null, { status: 400 });
    if (!this.room) await this.state.storage.put("room", id);
    const room = this.init(id);
    const ident = parseIdent(req.headers.get(H_IDENT));
    if (room.isRumah && !ident) return new Response(null, { status: 401 });
    if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
      if (this.state.getWebSockets().length + room.size >= (room.isRumah ? MAX_RUMAH : MAX_PEERS)) return new Response("Ruang penuh", { status: 503 });
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      (pair[1] as HibernatableSocket).serializeAttachment({ ident } satisfies Seat);
      return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
    }
    const before = room.version;
    const seqBefore = room.snapshot().seq;
    const res = respondToBeat(room, await req.text(), Date.now(), ident);
    if (room.version !== before) this.broadcast(room, seqBefore);
    await this.persist(room, seqBefore, before);
    return res;
  }

  async webSocketMessage(ws: HibernatableSocket, message: string | ArrayBuffer) {
    const room = this.room;
    if (typeof message !== "string" || !room) return;
    const beat = parseBeat(message);
    if (!beat) return;
    if (beat.leave) {
      this.webSocketClose(ws);
      return;
    }
    const seat = this.seat(ws);
    const now = Date.now();
    const seqBefore = room.snapshot().seq;
    const versionBefore = room.version;
    const peer = room.stamp(beat.peer, seat.ident ?? null);
    if (room.isRumah && room.efektif(peer) === "ditolak") {
      ws.send(JSON.stringify(room.reply(0, now, peer)));
      ws.close(4003, "ditolak");
      return;
    }
    const lastAction = room.act(peer, beat, now, seat.lastAction ?? 0);
    const changed = !samePeer(seat.peer, peer);
    ws.serializeAttachment({ ...seat, peer, lastAction } satisfies Seat);
    // Tamu yang dikeluarkan tuan rumah: kabari lalu tutup socket-nya.
    if (beat.tolak && room.isRumah)
      for (const other of this.state.getWebSockets()) {
        const p = this.seat(other).peer;
        if (other !== ws && p?.handle === beat.tolak && room.efektif(p) === "ditolak") {
          try {
            other.send(JSON.stringify(room.reply(0, now, p)));
            other.close(4003, "ditolak");
          } catch {}
        }
      }
    // Pengirim selalu mendapat jawaban (kejadian sejak `since`-nya); yang lain hanya bila ada perubahan.
    ws.send(JSON.stringify(room.reply(beat.since, now, peer)));
    if (changed || room.snapshot().seq !== seqBefore || room.version !== versionBefore) this.broadcast(room, seqBefore);
    await this.persist(room, seqBefore, versionBefore);
  }

  webSocketClose(ws: HibernatableSocket) {
    if (this.room) this.broadcast(this.room, this.room.snapshot().seq, ws);
    try {
      ws.close(1000, "bye");
    } catch {}
  }

  webSocketError(ws: HibernatableSocket) {
    this.webSocketClose(ws);
  }
}

/** Teruskan ke Durable Object ruang ini dengan header internal yang ditetapkan Worker. */
async function toRoom(req: Request, env: Env, url: URL) {
  const room = url.searchParams.get("room");
  if (!isRoomId(room)) return new Response(null, { status: 404 });
  const headers = new Headers(req.headers);
  headers.delete(H_IDENT);
  headers.set(H_ROOM, room);
  if (isRumahRoom(room)) {
    const secret = rahasiaTiket({ AUTH_SECRET: env.AUTH_SECRET, GOOGLE_CLIENT_SECRET: env.GOOGLE_CLIENT_SECRET, NODE_ENV: "production" });
    const ident = secret ? await bacaTiket(secret, url.searchParams.get("t"), room) : null;
    if (!ident) return new Response(null, { status: 401 });
    headers.set(H_IDENT, JSON.stringify(ident));
  }
  return env.STUDIO_ROOM.get(env.STUDIO_ROOM.idFromName(room)).fetch(new Request(req, { headers }));
}

const worker = {
  async fetch(req: Request, env: Env, ctx: unknown): Promise<Response> {
    const url = new URL(req.url);
    if ((url.pathname === "/api/studio/room" && req.method === "POST") || (url.pathname === "/api/studio/ws" && req.headers.get("upgrade")?.toLowerCase() === "websocket")) {
      return toRoom(req, env, url);
    }
    return handler.fetch(req, env, ctx);
  },

  /**
   * Cron tiap jam (`0 * * * *`), satu-satunya jam untuk pekerjaan latar
   * (tanpa EventBridge):
   *  - setiap tick: bangunkan Lambda zavora-jobs `{ source: "cron" }` untuk
   *    tugas harian (backup 04.00, rekap 19.00 WIB) dan menguras antrean
   *    bila ada panggilan dari Worker yang sempat hilang;
   *  - 03.00 WIB: purge_expired() (sesi, kode masuk, job lama, unggahan basi).
   */
  async scheduled(event: { scheduledTime?: number }, env: Env) {
    const at = new Date(event?.scheduledTime ?? Date.now());
    await invokeJobs(env, { source: "cron", at: at.toISOString() }, 5000);
    if (!env.NEON_DB_URL || at.getUTCHours() !== 20) return;
    const { neon } = await import("@neondatabase/serverless");
    await neon(env.NEON_DB_URL)`select purge_expired()`;
  },
};

export default worker;

/**
 * Titik masuk Worker: ruang Studio Hours dijawab Durable Object, sisanya OpenNext.
 * Satu objek per ruang, sehingga semua orang di ruang yang sama melihat state yang sama.
 *
 * Studio memakai WebSocket Hibernation (rencana P1-1):
 *  - ping/pong dijawab otomatis oleh runtime: tidak membangunkan DO, tidak ditagih
 *  - DO hanya bangun saat ada perubahan (masuk, keluar, status, sapa, obrol) dan menyiarkannya
 *  - kursi peserta disimpan di attachment socket, jadi tetap utuh saat DO tidur
 * Polling HTTP (POST /api/studio/room) tetap ada sebagai cadangan klien lama/jaringan ketat.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore modul bawaan runtime Workers
import { DurableObject } from "cloudflare:workers";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore dibuat oleh `opennextjs-cloudflare build`
import handler from "../.open-next/worker.js";
import { invokeJobs, type JobsLambdaEnv } from "../src/lib/aws/lambda";
import { isRoomId, MAX_PEERS, parseBeat, respondToBeat, RoomState, samePeer, WS_PING, WS_PONG, type Peer } from "../src/lib/studio/protocol";

interface RoomStub {
  fetch(req: Request): Promise<Response>;
}
interface Env extends JobsLambdaEnv {
  STUDIO_ROOM: { idFromName(name: string): unknown; get(id: unknown): RoomStub };
  NEON_DB_URL?: string;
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
}
declare const WebSocketPair: new () => Record<0 | 1, unknown>;
declare const WebSocketRequestResponsePair: new (req: string, res: string) => unknown;

// Durable Object cache Next (tag cache & antrean revalidasi) dari OpenNext.
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore dibuat oleh `opennextjs-cloudflare build`
export { DOQueueHandler, DOShardedTagCache } from "../.open-next/worker.js";

export class StudioRoom extends DurableObject {
  private room: RoomState;
  private state: DoState;

  constructor(ctx: DoState, env: Env) {
    super(ctx, env);
    this.state = ctx;
    this.room = new RoomState(() => this.socketPeers());
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(WS_PING, WS_PONG));
    void ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<ReturnType<RoomState["snapshot"]>>("events");
      if (saved) this.room.restore(saved);
    });
  }

  private socketPeers(except?: HibernatableSocket): Peer[] {
    const out: Peer[] = [];
    for (const ws of this.state.getWebSockets()) {
      if (ws === except) continue;
      const peer = (ws.deserializeAttachment() as Seat | null)?.peer;
      if (peer) out.push(peer);
    }
    return out;
  }

  /** Kirim state terkini ke semua socket (kecuali yang sedang ditutup). */
  private broadcast(since: number, except?: HibernatableSocket) {
    const reply = this.room.reply(since, Date.now());
    if (except) reply.peers = reply.peers.filter((p) => p.id !== (except.deserializeAttachment() as Seat | null)?.peer?.id);
    const msg = JSON.stringify(reply);
    for (const ws of this.state.getWebSockets()) {
      if (ws === except) continue;
      try {
        ws.send(msg);
      } catch {}
    }
  }

  private async persist(seqBefore: number) {
    const snap = this.room.snapshot();
    if (snap.seq !== seqBefore) await this.state.storage.put("events", snap);
  }

  async fetch(req: Request) {
    if (req.headers.get("upgrade")?.toLowerCase() === "websocket") {
      if (this.state.getWebSockets().length + this.room.size >= MAX_PEERS) return new Response("Ruang penuh", { status: 503 });
      const pair = new WebSocketPair();
      this.state.acceptWebSocket(pair[1]);
      (pair[1] as HibernatableSocket).serializeAttachment({} satisfies Seat);
      return new Response(null, { status: 101, webSocket: pair[0] } as ResponseInit);
    }
    const before = this.room.version;
    const seqBefore = this.room.snapshot().seq;
    const res = respondToBeat(this.room, await req.text(), Date.now());
    if (this.room.version !== before) this.broadcast(seqBefore);
    await this.persist(seqBefore);
    return res;
  }

  async webSocketMessage(ws: HibernatableSocket, message: string | ArrayBuffer) {
    if (typeof message !== "string") return;
    const beat = parseBeat(message);
    if (!beat) return;
    if (beat.leave) {
      this.webSocketClose(ws);
      return;
    }
    const seat = (ws.deserializeAttachment() as Seat | null) ?? {};
    const now = Date.now();
    const seqBefore = this.room.snapshot().seq;
    const lastAction = this.room.act(beat.peer, beat, now, seat.lastAction ?? 0);
    const changed = !samePeer(seat.peer, beat.peer);
    ws.serializeAttachment({ peer: beat.peer, lastAction } satisfies Seat);
    // Pengirim selalu mendapat jawaban (kejadian sejak `since`-nya); yang lain hanya bila ada perubahan.
    ws.send(JSON.stringify(this.room.reply(beat.since, now)));
    if (changed || this.room.snapshot().seq !== seqBefore) this.broadcast(seqBefore);
    await this.persist(seqBefore);
  }

  webSocketClose(ws: HibernatableSocket) {
    this.broadcast(this.room.snapshot().seq, ws);
    try {
      ws.close(1000, "bye");
    } catch {}
  }

  webSocketError(ws: HibernatableSocket) {
    this.webSocketClose(ws);
  }
}

const worker = {
  async fetch(req: Request, env: Env, ctx: unknown): Promise<Response> {
    const url = new URL(req.url);
    if ((url.pathname === "/api/studio/room" && req.method === "POST") || (url.pathname === "/api/studio/ws" && req.headers.get("upgrade")?.toLowerCase() === "websocket")) {
      const room = url.searchParams.get("room");
      if (!isRoomId(room)) return new Response(null, { status: 404 });
      return env.STUDIO_ROOM.get(env.STUDIO_ROOM.idFromName(room)).fetch(req);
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

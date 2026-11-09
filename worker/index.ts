/**
 * Titik masuk Worker: ruang Studio Hours dijawab Durable Object, sisanya OpenNext.
 * Satu objek per ruang, sehingga semua orang di ruang yang sama melihat state yang sama.
 */
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore modul bawaan runtime Workers
import { DurableObject } from "cloudflare:workers";
// eslint-disable-next-line @typescript-eslint/ban-ts-comment
// @ts-ignore dibuat oleh `opennextjs-cloudflare build`
import handler from "../.open-next/worker.js";
import { isRoomId, respondToBeat, RoomState } from "../src/lib/studio/protocol";

interface RoomStub {
  fetch(req: Request): Promise<Response>;
}
interface Env {
  STUDIO_ROOM: { idFromName(name: string): unknown; get(id: unknown): RoomStub };
}

export class StudioRoom extends DurableObject {
  private room = new RoomState();

  async fetch(req: Request) {
    return respondToBeat(this.room, await req.text(), Date.now());
  }
}

const worker = {
  async fetch(req: Request, env: Env, ctx: unknown): Promise<Response> {
    const url = new URL(req.url);
    if (url.pathname === "/api/studio/room" && req.method === "POST") {
      const room = url.searchParams.get("room");
      if (!isRoomId(room)) return new Response(null, { status: 404 });
      return env.STUDIO_ROOM.get(env.STUDIO_ROOM.idFromName(room)).fetch(req);
    }
    return handler.fetch(req, env, ctx);
  },
};

export default worker;

import { isRoomId, isRumahRoom, respondToBeat, RoomState, type RoomId } from "@/lib/studio/protocol";
import { bacaTiket, rahasiaTiket } from "@/lib/studio/tiket";

/**
 * Ruang Studio Hours untuk `next dev` dan `next start`: satu proses, satu Map.
 * Di Cloudflare, worker/index.ts menjawab path ini lewat Durable Object karena
 * memori tiap isolate tidak dibagi. Rumah butuh tiket (?t=) yang sama.
 */
const g = globalThis as unknown as { __zvRooms?: Map<RoomId, RoomState> };
const rooms = (g.__zvRooms ??= new Map());

export async function POST(req: Request) {
  const url = new URL(req.url);
  const room = url.searchParams.get("room");
  if (!isRoomId(room)) return new Response(null, { status: 404 });
  let ident = null;
  if (isRumahRoom(room)) {
    const secret = rahasiaTiket(process.env as Record<string, string | undefined>);
    ident = secret ? await bacaTiket(secret, url.searchParams.get("t"), room) : null;
    if (!ident) return new Response(null, { status: 401 });
  }
  let state = rooms.get(room);
  if (!state) rooms.set(room, (state = new RoomState(room)));
  return respondToBeat(state, await req.text(), Date.now(), ident);
}

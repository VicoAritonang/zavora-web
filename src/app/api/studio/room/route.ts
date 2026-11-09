import { isRoomId, respondToBeat, RoomState, type RoomId } from "@/lib/studio/protocol";

/**
 * Ruang Studio Hours untuk `next dev` dan `next start`: satu proses, satu Map.
 * Di Cloudflare, worker/index.ts menjawab path ini lewat Durable Object karena
 * memori tiap isolate tidak dibagi.
 */
const rooms = new Map<RoomId, RoomState>();

export async function POST(req: Request) {
  const room = new URL(req.url).searchParams.get("room");
  if (!isRoomId(room)) return new Response(null, { status: 404 });
  let state = rooms.get(room);
  if (!state) rooms.set(room, (state = new RoomState()));
  return respondToBeat(state, await req.text(), Date.now());
}

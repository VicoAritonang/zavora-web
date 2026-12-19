"use client";

import { useEffect, useRef } from "react";
import { BEAT_MS, isRumahRoom, WS_PING, WS_PING_MS, WS_PONG, type Beat, type BeatReply, type RoomId } from "@/lib/studio/protocol";
import { useSession } from "@/lib/stores/session";
import { connectStudioChannel, leadership, onStudioMessage, peerStatusOf, postStudio, umumkanPergi, useStudio, type Aksi } from "./store";

function browserId() {
  try {
    let id = localStorage.getItem("zavora-studio-id");
    if (!id) {
      id = `p-${crypto.randomUUID().replace(/-/g, "").slice(0, 16)}`;
      localStorage.setItem("zavora-studio-id", id);
    }
    return id;
  } catch {
    return `p-${Math.random().toString(36).slice(2, 12)}00`;
  }
}

/** Aksi menunggu detak berikutnya; dikirim langsung tanpa menunggu interval. */
const outbox: Aksi[] = [];
let flush: (() => void) | null = null;

/** Kirim aksi ke ruang (sapa, obrolan, perintah timer/pintu). Jendela bukan pemimpin menitip ke pemimpin. */
export function kirim(a: Aksi) {
  if (flush) {
    outbox.push(a);
    flush();
  } else postStudio({ type: "action", action: a });
}

export const sendWave = (to: string) => kirim({ wave: to });
export const sendChat = (text: string) => kirim({ say: text });

/** Satu id per peramban: monitor kedua tidak dihitung sebagai orang lain. */
export const myPeerId = () => browserId();

/**
 * Jarak antar-aksi yang dikirim. Server menolak aksi kedua dalam 700 ms
 * (anti-spam), jadi klien mengantre: obrolan lalu langsung "Mulai" tetap
 * sampai dua-duanya, hanya bergeser sedikit.
 */
const ACTION_GAP_MS = 900;

/** Setelah sekian kali gagal tersambung ulang, pakai polling sampai halaman dibuka ulang. */
const WS_MAX_FAILS = 4;
const WS_CONNECT_MS = 3000;

/** Query ruang: rumah membawa tiket bertanda tangan. */
function roomQuery(room: RoomId) {
  const tiket = useStudio.getState().sesiRumah?.tiket;
  return `room=${encodeURIComponent(room)}${isRumahRoom(room) && tiket ? `&t=${encodeURIComponent(tiket)}` : ""}`;
}
/** Rumah tanpa tiket (mis. monitor kedua yang mengambil alih) tidak tersambung sendiri. */
const canJoin = (room: RoomId) => !isRumahRoom(room) || !!useStudio.getState().sesiRumah?.tiket;

/**
 * Menjaga kehadiran di ruang. Hanya satu jendela (pemegang Web Lock) yang
 * berbicara ke server; jendela lain menerima hasilnya lewat BroadcastChannel.
 *
 * Jalur utama WebSocket (Durable Object dengan Hibernation): pesan hanya
 * dikirim saat ada perubahan, ping tiap 30 dtk dijawab runtime tanpa biaya.
 * Cadangan polling HTTP tiap 4 dtk: dipakai bila WebSocket tidak tersedia
 * (next dev / next start, jaringan yang memblokir) atau terus gagal.
 */
export function useStudioRoom() {
  const userName = useSession((s) => s.user?.name);
  const name = useRef(userName);
  useEffect(() => {
    name.current = userName;
  }, [userName]);

  useEffect(() => {
    const disconnect = connectStudioChannel();
    useStudio.setState({ hadir: true });
    const id = browserId();
    let stopped = false;
    let timer = 0;
    let since = 0;
    let room = useStudio.getState().room;
    let tiket = useStudio.getState().sesiRumah?.tiket;
    let ws: WebSocket | null = null;
    let wsFails = 0;
    let everOpened = false;
    let ping = 0;
    let lastAction = 0;
    let pacer = 0;
    let transport: "ws" | "http" = typeof WebSocket === "undefined" ? "http" : "ws";

    const peer = () => {
      const s = useStudio.getState();
      return { id, name: name.current || `Tamu ${id.slice(-3).toUpperCase()}`, task: s.task, status: peerStatusOf(s), sesi: s.sesi, zone: s.zone };
    };

    const receive = (reply: BeatReply) => {
      if (reply.seq < since) since = 0;
      since = Math.max(since, reply.seq);
      useStudio.getState().receive(reply);
      postStudio({ type: "room", reply });
    };

    // ── WebSocket ──────────────────────────────────────────────────────────
    const openSocket = () => {
      if (stopped || !canJoin(room)) return;
      const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/studio/ws?${roomQuery(room)}`;
      const sock = new WebSocket(url);
      ws = sock;
      // Server tanpa endpoint WebSocket (next start) bisa menggantungkan upgrade tanpa menutupnya.
      const giveUp = window.setTimeout(() => sock.readyState === WebSocket.CONNECTING && sock.close(), WS_CONNECT_MS);
      sock.onopen = () => {
        window.clearTimeout(giveUp);
        everOpened = true;
        wsFails = 0;
        since = 0;
        sendSocket();
        ping = window.setInterval(() => sock.readyState === WebSocket.OPEN && sock.send(WS_PING), WS_PING_MS);
      };
      sock.onmessage = (e) => {
        if (typeof e.data !== "string" || e.data === WS_PONG) return;
        try {
          receive(JSON.parse(e.data) as BeatReply);
        } catch {}
      };
      sock.onclose = (e) => {
        window.clearTimeout(giveUp);
        window.clearInterval(ping);
        if (ws === sock) ws = null;
        if (stopped || (ws && sock !== ws)) return;
        useStudio.setState({ online: false });
        // Dikeluarkan tuan rumah: jangan menyambung ulang.
        if (e.code === 4003) return;
        wsFails++;
        if (!everOpened || wsFails >= WS_MAX_FAILS) {
          // Tidak ada endpoint WebSocket (next dev/start) atau terus terputus: polling.
          transport = "http";
          void sendHttp();
          return;
        }
        timer = window.setTimeout(openSocket, Math.min(30_000, 1000 * 2 ** wsFails));
      };
    };

    const sendSocket = () => {
      if (!ws || ws.readyState !== WebSocket.OPEN) return;
      window.clearTimeout(pacer);
      const wait = lastAction + ACTION_GAP_MS - Date.now();
      // Ada aksi tapi terlalu dekat dengan aksi sebelumnya: kirim status saja sekarang, aksinya nanti.
      const action = outbox.length && wait <= 0 ? outbox.shift() : undefined;
      ws.send(JSON.stringify({ peer: peer(), since, ...action }));
      if (action) lastAction = Date.now();
      if (outbox.length) pacer = window.setTimeout(sendSocket, action ? ACTION_GAP_MS : wait);
    };

    // ── Polling HTTP (cadangan) ────────────────────────────────────────────
    const sendHttp = async () => {
      if (stopped) return;
      window.clearTimeout(timer);
      if (!canJoin(room)) {
        timer = window.setTimeout(sendHttp, BEAT_MS);
        return;
      }
      const action = outbox.length && Date.now() - lastAction >= ACTION_GAP_MS ? outbox.shift() : undefined;
      if (action) lastAction = Date.now();
      try {
        const res = await fetch(`/api/studio/room?${roomQuery(room)}`, { method: "POST", body: JSON.stringify({ peer: peer(), since, ...action }) });
        if (!res.ok) throw new Error(String(res.status));
        receive((await res.json()) as BeatReply);
      } catch {
        useStudio.setState({ online: false });
      }
      if (!stopped && !useStudio.getState().rumah?.ditolak) timer = window.setTimeout(sendHttp, outbox.length ? Math.max(150, lastAction + ACTION_GAP_MS - Date.now()) : BEAT_MS);
    };

    const leave = (r: RoomId) => {
      const body: Beat = { peer: peer(), since: 0, leave: true };
      if (transport === "ws") {
        const old = ws;
        ws = null;
        try {
          old?.send(JSON.stringify(body));
        } catch {}
        old?.close(1000, "pindah");
      } else if (canJoin(r)) void fetch(`/api/studio/room?${roomQuery(r)}`, { method: "POST", body: JSON.stringify(body), keepalive: true }).catch(() => {});
    };

    const send = () => {
      const s = useStudio.getState();
      if (s.room !== room || s.sesiRumah?.tiket !== tiket) {
        // Pindah ruang (atau tiket rumah baru): lepaskan kursi lama lebih dulu.
        leave(room);
        room = s.room;
        tiket = s.sesiRumah?.tiket;
        since = 0;
        if (transport === "ws") return openSocket();
      }
      if (transport === "ws") {
        if (!ws) openSocket();
        else sendSocket();
      } else void sendHttp();
    };

    const bye = () => {
      const body = JSON.stringify({ peer: peer(), since: 0, leave: true });
      if (transport === "ws") ws?.close(1000, "bye");
      else if (canJoin(room)) navigator.sendBeacon?.(`/api/studio/room?${roomQuery(room)}`, body);
    };

    const offMessages = onStudioMessage((m) => {
      if (m.type === "room") useStudio.getState().receive(m.reply);
      if (m.type === "action" && leadership.isLeader) {
        outbox.push(m.action);
        flush?.();
      }
    });

    const becomeLeader = () => {
      leadership.isLeader = true;
      flush = send;
      room = useStudio.getState().room;
      tiket = useStudio.getState().sesiRumah?.tiket;
      if (transport === "ws") openSocket();
      else void sendHttp();
      window.addEventListener("pagehide", bye);
    };

    // Berubah status harus terlihat orang lain sekarang, bukan di detak berikutnya.
    const unsub = useStudio.subscribe((s, p) => {
      if (leadership.isLeader && (s.task !== p.task || s.room !== p.room || s.zone !== p.zone || s.sesiRumah?.tiket !== p.sesiRumah?.tiket || peerStatusOf(s) !== peerStatusOf(p))) {
        window.clearTimeout(timer);
        timer = window.setTimeout(send, 250);
      }
    });

    let releaseLock: (() => void) | null = null;
    if ("locks" in navigator) {
      void navigator.locks.request("zavora-studio-leader", () => {
        if (stopped) return;
        becomeLeader();
        return new Promise<void>((resolve) => (releaseLock = resolve));
      });
    } else becomeLeader();

    useStudio.getState().tick();
    const ticker = window.setInterval(() => useStudio.getState().tick(), 500);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
      window.clearTimeout(pacer);
      window.clearInterval(ticker);
      window.clearInterval(ping);
      if (leadership.isLeader) {
        bye();
        window.removeEventListener("pagehide", bye);
      }
      ws = null;
      leadership.isLeader = false;
      flush = null;
      releaseLock?.();
      unsub();
      offMessages();
      useStudio.setState({ hadir: false });
      umumkanPergi();
      disconnect();
    };
  }, []);
}

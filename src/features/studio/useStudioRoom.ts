"use client";

import { useEffect, useRef } from "react";
import { BEAT_MS, WS_PING, WS_PING_MS, WS_PONG, type Beat, type BeatReply } from "@/lib/studio/protocol";
import { useSession } from "@/lib/stores/session";
import { connectStudioChannel, leadership, onStudioMessage, peerStatusOf, postStudio, useStudio } from "./store";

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

/** Sapaan dan obrolan menunggu detak berikutnya; dikirim langsung tanpa menunggu interval. */
const outbox: { wave?: string; say?: string }[] = [];
let flush: (() => void) | null = null;

export function sendWave(to: string) {
  if (flush) {
    outbox.push({ wave: to });
    flush();
  } else postStudio({ type: "action", wave: to });
}

export function sendChat(text: string) {
  if (flush) {
    outbox.push({ say: text });
    flush();
  } else postStudio({ type: "action", say: text });
}

/** Satu id per peramban: monitor kedua tidak dihitung sebagai orang lain. */
export const myPeerId = () => browserId();

/** Setelah sekian kali gagal tersambung ulang, pakai polling sampai halaman dibuka ulang. */
const WS_MAX_FAILS = 4;
const WS_CONNECT_MS = 3000;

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
    const id = browserId();
    let stopped = false;
    let timer = 0;
    let since = 0;
    let room = useStudio.getState().room;
    let ws: WebSocket | null = null;
    let wsFails = 0;
    let everOpened = false;
    let ping = 0;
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
      if (stopped) return;
      const url = `${location.protocol === "https:" ? "wss" : "ws"}://${location.host}/api/studio/ws?room=${room}`;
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
      sock.onclose = () => {
        window.clearTimeout(giveUp);
        window.clearInterval(ping);
        if (ws === sock) ws = null;
        if (stopped || (ws && sock !== ws)) return;
        useStudio.setState({ online: false });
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
      do {
        const action = outbox.shift();
        ws.send(JSON.stringify({ peer: peer(), since, ...action }));
      } while (outbox.length);
    };

    // ── Polling HTTP (cadangan) ────────────────────────────────────────────
    const sendHttp = async () => {
      if (stopped) return;
      window.clearTimeout(timer);
      const action = outbox.shift();
      try {
        const res = await fetch(`/api/studio/room?room=${room}`, { method: "POST", body: JSON.stringify({ peer: peer(), since, ...action }) });
        if (!res.ok) throw new Error(String(res.status));
        receive((await res.json()) as BeatReply);
      } catch {
        useStudio.setState({ online: false });
      }
      if (!stopped) timer = window.setTimeout(sendHttp, outbox.length ? 150 : BEAT_MS);
    };

    const send = () => {
      const current = useStudio.getState().room;
      if (current !== room) {
        // Pindah ruang: lepaskan meja lama lebih dulu.
        const leave: Beat = { peer: peer(), since: 0, leave: true };
        if (transport === "ws") {
          const old = ws;
          ws = null;
          try {
            old?.send(JSON.stringify(leave));
          } catch {}
          old?.close(1000, "pindah");
        } else void fetch(`/api/studio/room?room=${room}`, { method: "POST", body: JSON.stringify(leave), keepalive: true }).catch(() => {});
        room = current;
        since = 0;
        if (transport === "ws") return openSocket();
      }
      if (transport === "ws") sendSocket();
      else void sendHttp();
    };

    const bye = () => {
      const body = JSON.stringify({ peer: peer(), since: 0, leave: true });
      if (transport === "ws") ws?.close(1000, "bye");
      else navigator.sendBeacon?.(`/api/studio/room?room=${room}`, body);
    };

    const offMessages = onStudioMessage((m) => {
      if (m.type === "room") useStudio.getState().receive(m.reply);
      if (m.type === "action" && leadership.isLeader) {
        outbox.push({ wave: m.wave, say: m.say });
        flush?.();
      }
    });

    const becomeLeader = () => {
      leadership.isLeader = true;
      flush = send;
      if (transport === "ws") openSocket();
      else void sendHttp();
      window.addEventListener("pagehide", bye);
    };

    // Berubah status harus terlihat orang lain sekarang, bukan di detak berikutnya.
    const unsub = useStudio.subscribe((s, p) => {
      if (leadership.isLeader && (s.task !== p.task || s.room !== p.room || s.zone !== p.zone || peerStatusOf(s) !== peerStatusOf(p))) {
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

    const ticker = window.setInterval(() => useStudio.getState().tick(), 500);

    return () => {
      stopped = true;
      window.clearTimeout(timer);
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
      disconnect();
    };
  }, []);
}

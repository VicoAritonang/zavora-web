"use client";

import { useEffect, useRef } from "react";
import { BEAT_MS, type Beat, type BeatReply } from "@/lib/studio/protocol";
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

/**
 * Menjaga kehadiran di ruang. Hanya satu jendela (pemegang Web Lock) yang
 * berbicara ke server; jendela lain menerima hasilnya lewat BroadcastChannel.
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

    const peer = () => {
      const s = useStudio.getState();
      return { id, name: name.current || `Tamu ${id.slice(-3).toUpperCase()}`, task: s.task, status: peerStatusOf(s), sesi: s.sesi, zone: s.zone };
    };

    const send = async () => {
      if (stopped) return;
      window.clearTimeout(timer);
      const current = useStudio.getState().room;
      if (current !== room) {
        // Pindah ruang: lepaskan meja lama lebih dulu.
        const leave: Beat = { peer: peer(), since: 0, leave: true };
        void fetch(`/api/studio/room?room=${room}`, { method: "POST", body: JSON.stringify(leave), keepalive: true }).catch(() => {});
        room = current;
        since = 0;
      }
      const action = outbox.shift();
      try {
        const res = await fetch(`/api/studio/room?room=${room}`, { method: "POST", body: JSON.stringify({ peer: peer(), since, ...action }) });
        if (!res.ok) throw new Error(String(res.status));
        const reply = (await res.json()) as BeatReply;
        if (reply.seq < since) since = 0;
        since = Math.max(since, reply.seq);
        useStudio.getState().receive(reply);
        postStudio({ type: "room", reply });
      } catch {
        useStudio.setState({ online: false });
      }
      if (!stopped) timer = window.setTimeout(send, outbox.length ? 150 : BEAT_MS);
    };

    const bye = () => {
      const body = JSON.stringify({ peer: peer(), since: 0, leave: true });
      navigator.sendBeacon?.(`/api/studio/room?room=${room}`, body);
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
      flush = () => void send();
      void send();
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
      if (leadership.isLeader) {
        bye();
        window.removeEventListener("pagehide", bye);
      }
      leadership.isLeader = false;
      flush = null;
      releaseLock?.();
      unsub();
      offMessages();
      disconnect();
    };
  }, []);
}

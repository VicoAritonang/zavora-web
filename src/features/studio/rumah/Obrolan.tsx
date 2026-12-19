"use client";

import { AnimatePresence, motion } from "motion/react";
import { useEffect, useMemo, useRef, useState } from "react";
import { Lock, Send } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { canChat } from "@/lib/studio/protocol";
import { cn } from "@/lib/utils";
import { peerStatusOf, useStudio } from "../store";
import { JudulKartu, Kartu } from "../suasana/Panggung";
import { myPeerId, sendChat } from "../useStudioRoom";

const REAKSI = ["👏", "🔥", "💡", "😂", "🙏", "☕"];
const jam = (ms: number) => new Date(ms).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });

/**
 * Obrolan rumah. Hanya ada di rumah (tempat umum tanpa obrolan), disimpan di
 * Durable Object rumah sehingga tetap ada saat kamu kembali. Tuan rumah bisa
 * menguncinya selama fase fokus; server menegakkan aturan yang sama.
 */
export function Obrolan({ i = 0 }: { i?: number }) {
  const events = useStudio((s) => s.events);
  const peers = useStudio((s) => s.peers);
  const room = useStudio((s) => s.room);
  const rumah = useStudio((s) => s.rumah);
  const status = useStudio((s) => peerStatusOf(s));
  const online = useStudio((s) => s.online);
  const [text, setText] = useState("");
  const list = useRef<HTMLUListElement>(null);
  const me = typeof window === "undefined" ? "" : myPeerId();
  const aku = useStudio((s) => s.sesiRumah?.aku.handle);
  const handleOf = useMemo(() => new Map(peers.map((p) => [p.id, p.handle ?? p.name])), [peers]);
  const items = useMemo(() => events.filter((e) => e.kind === "obrol" || e.kind === "info" || (e.kind === "sapa" && e.to === me)).slice(-80), [events, me]);
  const open = canChat(room, status, rumah, rumah?.peran);
  useEffect(() => {
    list.current?.scrollTo({ top: list.current.scrollHeight, behavior: "smooth" });
  }, [items.length]);
  return (
    <Kartu i={i} className="flex min-h-[360px] flex-col" label="Obrolan rumah">
      <JudulKartu aside={rumah?.hening ? "hening saat fokus" : undefined}>Obrolan rumah</JudulKartu>
      <ul ref={list} className="mt-3 max-h-[380px] min-h-[200px] flex-1 space-y-2.5 overflow-y-auto pr-1 text-[13px]" aria-live="polite">
        <AnimatePresence initial={false}>
          {items.map((e) => {
            // pesan dari akunmu di perangkat lain juga pesanmu
            const mine = e.from === me || (!!aku && handleOf.get(e.from) === aku);
            if (e.kind === "info")
              return (
                <motion.li key={e.seq} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-[11px] text-white/40">
                  {mine ? "Kamu" : e.fromName} {e.text} · {jam(e.at)}
                </motion.li>
              );
            if (e.kind === "sapa")
              return (
                <motion.li key={e.seq} initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-[12px] sh-aksen">
                  {e.fromName} menyapamu 👋
                </motion.li>
              );
            const emoji = /^\p{Extended_Pictographic}$/u.test(e.text ?? "");
            return (
              <motion.li key={e.seq} initial={{ opacity: 0, y: 8, scale: 0.98 }} animate={{ opacity: 1, y: 0, scale: 1 }} transition={{ type: "spring", stiffness: 300, damping: 26 }} className={cn("flex items-end gap-2", mine && "flex-row-reverse")}>
                {!mine && <Avatar handle={handleOf.get(e.from) ?? e.fromName} size={24} />}
                <span className={cn("max-w-[78%]", mine && "text-right")}>
                  {!mine && <span className="mb-0.5 block text-[11px] font-semibold text-white/55">{e.fromName}</span>}
                  <span className={cn("inline-block break-words rounded-2xl px-3 py-2 leading-snug", emoji ? "bg-transparent px-0 text-[26px]" : mine ? "rounded-br-md sh-tombol" : "rounded-bl-md bg-white/10 text-white/90")}>{e.text}</span>
                  <span className="mt-0.5 block text-[10px] text-white/30">{jam(e.at)}</span>
                </span>
              </motion.li>
            );
          })}
        </AnimatePresence>
        {!items.length && <li className="py-6 text-center text-white/40">Belum ada obrolan. Sapa teman serumahmu.</li>}
      </ul>
      {open ? (
        <>
          <div className="mt-3 flex items-center gap-0.5" role="group" aria-label="Reaksi cepat">
            {REAKSI.map((r) => (
              <button key={r} type="button" onClick={() => sendChat(r)} aria-label={`Kirim ${r}`} className="h-8 w-8 rounded-full text-[17px] transition-transform hover:scale-125 hover:bg-white/5 active:scale-95">
                {r}
              </button>
            ))}
          </div>
          <form
            className="mt-2 flex items-center gap-2 rounded-full border border-white/15 bg-black/20 p-1 pl-4 focus-within:border-[color:var(--sh-accent)]"
            onSubmit={(e) => {
              e.preventDefault();
              const t = text.trim();
              if (!t) return;
              sendChat(t);
              setText("");
            }}
          >
            <label htmlFor="obrol-rumah" className="sr-only">
              Tulis pesan untuk rumah
            </label>
            <input id="obrol-rumah" value={text} onChange={(e) => setText(e.target.value)} maxLength={280} placeholder={online ? "Tulis pesan…" : "Menyambung ke rumah…"} className="h-9 min-w-0 flex-1 bg-transparent text-[13px] outline-none placeholder:text-white/35" />
            <button type="submit" aria-label="Kirim pesan" disabled={!text.trim()} className="inline-flex h-9 w-9 items-center justify-center rounded-full sh-tombol disabled:opacity-30">
              <Send className="h-4 w-4" />
            </button>
          </form>
        </>
      ) : (
        <p className="mt-3 flex items-center gap-2 rounded-xl bg-black/25 px-3 py-2.5 text-[12px] text-white/55">
          <Lock className="h-3.5 w-3.5 shrink-0" /> Obrolan dikunci selama fokus. Terbuka lagi saat istirahat.
        </p>
      )}
    </Kartu>
  );
}

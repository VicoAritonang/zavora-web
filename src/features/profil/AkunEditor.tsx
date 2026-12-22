"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { CRAFT_LABEL } from "@/lib/core/labels";
import type { Craft } from "@/lib/core/types";
import { findCreator } from "@/lib/data/creators";
import { registerCreator } from "@/lib/data/registry";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

const MAKS_CRAFT = 3;

/** Nama, bio, kota, dan craft: data akun yang tampil di seluruh Zavora, bukan hanya di papan profil. */
export function AkunEditor() {
  const user = useSession((s) => s.user);
  const live = useSession((s) => s.mode === "live");
  const toast = useUI((s) => s.toast);
  const c = user ? findCreator(user.handle) : undefined;
  const [nama, setNama] = useState(c?.name ?? user?.name ?? "");
  const [bio, setBio] = useState(c?.bio ?? "");
  const [kota, setKota] = useState(c?.city ?? "");
  const [crafts, setCrafts] = useState<Craft[]>(c?.crafts ?? user?.crafts ?? []);
  const [sibuk, setSibuk] = useState(false);
  if (!user) return null;

  const simpan = async () => {
    if (!nama.trim()) return toast({ title: "Nama tidak boleh kosong." });
    setSibuk(true);
    try {
      const isi = { name: nama.trim(), bio: bio.trim(), city: kota.trim(), crafts };
      if (live) {
        const res = await fetch("/api/auth/me", { method: "PATCH", credentials: "same-origin", headers: { "content-type": "application/json" }, body: JSON.stringify(isi) });
        if (!res.ok) throw new Error(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Gagal menyimpan. Coba lagi.");
      }
      if (c) registerCreator({ ...c, ...isi });
      useSession.setState((s) => ({ user: s.user && { ...s.user, name: isi.name, crafts } }));
      toast(live ? { title: "Data dirimu tersimpan", tone: "success" } : { title: "Akun demo tidak menyimpan data diri", body: "Masuk dengan akunmu sendiri untuk mengubahnya." });
    } catch (e) {
      toast({ title: e instanceof Error ? e.message : "Gagal menyimpan. Coba lagi." });
    } finally {
      setSibuk(false);
    }
  };

  const cls = "mt-1.5 w-full rounded-md border border-line bg-bg px-3 text-[14px] outline-none focus:border-accent";
  return (
    <div className="space-y-3">
      <label className="block text-[13px] font-semibold">Nama<input value={nama} maxLength={80} onChange={(e) => setNama(e.target.value)} className={cn(cls, "h-10 font-normal")} /></label>
      <label className="block text-[13px] font-semibold">
        <span className="flex justify-between">Bio <span className="tabular font-normal text-faint">{bio.length}/280</span></span>
        <textarea value={bio} maxLength={280} rows={3} onChange={(e) => setBio(e.target.value)} placeholder="Apa yang kamu buat, dan untuk siapa?" className={cn(cls, "resize-y py-2 font-normal")} />
      </label>
      <label className="block text-[13px] font-semibold">Kota<input value={kota} maxLength={60} onChange={(e) => setKota(e.target.value)} className={cn(cls, "h-10 font-normal")} /></label>
      <fieldset>
        <legend className="text-[13px] font-semibold">Craft <span className="font-normal text-muted">(maksimal {MAKS_CRAFT}, yang pertama menjadi utama)</span></legend>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {(Object.keys(CRAFT_LABEL) as Craft[]).map((k) => {
            const on = crafts.includes(k);
            return (
              <button key={k} type="button" aria-pressed={on} disabled={!on && crafts.length >= MAKS_CRAFT} onClick={() => setCrafts(on ? crafts.filter((x) => x !== k) : [...crafts, k])} className={cn("h-8 rounded-full border px-3 text-[12px] font-semibold transition-colors disabled:opacity-40", on ? "border-accent bg-tint text-accent-soft-fg" : "border-line hover:border-line-strong")}>
                {CRAFT_LABEL[k]}
              </button>
            );
          })}
        </div>
      </fieldset>
      <Button size="sm" disabled={sibuk} onClick={() => void simpan()}>{sibuk ? "Menyimpan…" : "Simpan data diri"}</Button>
    </div>
  );
}

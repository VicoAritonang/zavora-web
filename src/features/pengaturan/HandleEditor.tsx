"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { AtSign, Check, Clock, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { HANDLE_CHANGES_PER_WINDOW, HANDLE_HOLD_DAYS, HANDLE_MAX, HANDLE_MESSAGE, handleProblem, normalizeHandle } from "@/lib/core/handle";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

type Reason = keyof typeof HANDLE_MESSAGE;

interface Check {
  handle: string;
  ok: boolean;
  reason?: Reason;
  suggestions?: string[];
  reclaim?: boolean;
  demo?: boolean;
  quota?: { used: number; limit: number; nextAt: string | null } | null;
}

const tanggal = (iso: string) => new Date(iso).toLocaleDateString("id-ID", { day: "numeric", month: "long" });

/**
 * Ganti @. Bentuk diperiksa langsung saat mengetik (lib/core/handle.ts),
 * ketersediaan ditanyakan ke server setelah jeda singkat.
 */
export function HandleEditor() {
  const user = useSession((s) => s.user);
  const live = useSession((s) => s.mode === "live");
  const toast = useUI((s) => s.toast);
  const router = useRouter();
  const current = user?.handle ?? "";
  const [value, setValue] = useState(current);
  const [check, setCheck] = useState<Check | null>(null);
  const [quota, setQuota] = useState<Check["quota"]>(null);
  const [saving, setSaving] = useState(false);

  const h = normalizeHandle(value);
  const local = h && h !== current ? handleProblem(h) : null;

  useEffect(() => {
    // Jatah ganti ditampilkan sejak awal.
    if (!live || !current) return;
    const ctrl = new AbortController();
    fetch(`/api/v1/handle?h=${encodeURIComponent(current)}`, { signal: ctrl.signal, credentials: "same-origin" })
      .then((r) => r.json())
      .then((d: Check) => setQuota(d.quota ?? null))
      .catch(() => {});
    return () => ctrl.abort();
  }, [live, current]);

  useEffect(() => {
    if (!h || h === current || local) return;
    const ctrl = new AbortController();
    const t = window.setTimeout(() => {
      fetch(`/api/v1/handle?h=${encodeURIComponent(h)}`, { signal: ctrl.signal, credentials: "same-origin" })
        .then((r) => r.json())
        .then((d: Check) => {
          setCheck(d);
          if (d.quota !== undefined) setQuota(d.quota);
        })
        .catch(() => {});
    }, 350);
    return () => {
      window.clearTimeout(t);
      ctrl.abort();
    };
  }, [h, current, local]);

  // Jawaban server hanya berlaku untuk teks yang sedang diketik.
  const busy = !!h && h !== current && !local && check?.handle !== h;
  const limitHit = !!quota && quota.used >= quota.limit;
  const canSave = live && !!check?.ok && check.handle === h && !limitHit && !saving;

  const save = async () => {
    setSaving(true);
    try {
      const r = await fetch("/api/v1/handle", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ handle: h }), credentials: "same-origin" });
      const d = (await r.json()) as { ok: boolean; handle?: string; old?: string; error?: string; quota?: Check["quota"] };
      if (!r.ok || !d.ok || !d.handle) throw new Error(d.error ?? "Gagal mengganti @.");
      useSession.setState((s) => (s.user ? { user: { ...s.user, handle: d.handle! } } : s));
      setQuota(d.quota ?? null);
      toast({ title: `Sekarang kamu @${d.handle}`, body: `@${d.old} ditahan untukmu ${HANDLE_HOLD_DAYS} hari; tautan lama otomatis dialihkan.`, tone: "success" });
      router.refresh();
    } catch (e) {
      toast({ title: "@ belum diganti", body: (e as Error).message });
    } finally {
      setSaving(false);
    }
  };

  const problem: Reason | undefined = local ?? (check && !check.ok && check.handle === h ? check.reason : undefined);

  return (
    <div>
      <label className="block">
        <span className="text-[13px] font-semibold">Nama pengguna</span>
        <span className={cn("mt-1.5 flex h-12 items-center rounded-sm border bg-bg pl-3 pr-2 transition-colors focus-within:border-accent", problem ? "border-danger" : "border-line")}>
          <AtSign className="h-4 w-4 shrink-0 text-faint" />
          <input
            value={value}
            onChange={(e) => setValue(e.target.value.replace(/\s/g, "").slice(0, HANDLE_MAX + 1))}
            onKeyDown={(e) => e.key === "Enter" && canSave && save()}
            spellCheck={false}
            autoCapitalize="none"
            autoComplete="username"
            aria-invalid={!!problem}
            aria-describedby="handle-status"
            className="h-full min-w-0 flex-1 bg-transparent px-1.5 text-[15px] outline-none focus-visible:outline-none"
          />
          <span aria-hidden className="flex w-6 justify-center">
            {busy ? <Loader2 className="h-4 w-4 animate-spin text-faint" /> : problem ? <X className="h-4 w-4 text-danger" /> : check?.ok && check.handle === h ? <Check className="h-4 w-4 text-success" /> : null}
          </span>
        </span>
      </label>
      <div id="handle-status" aria-live="polite" className="mt-2 min-h-5 text-[13px]">
        {problem ? (
          <p className="text-danger">{HANDLE_MESSAGE[problem]}</p>
        ) : check?.ok && check.handle === h ? (
          <p className="text-success">{check.reclaim ? `@${h} masih ditahan untukmu. Bisa diambil kembali.` : `@${h} tersedia.`}</p>
        ) : (
          <p className="text-muted">zavora.id/@{h || current}</p>
        )}
        {check?.suggestions && check.suggestions.length > 0 && check.handle === h && (
          <p className="mt-1.5 flex flex-wrap items-center gap-1.5 text-muted">
            Coba:
            {check.suggestions.map((s) => (
              <button key={s} type="button" onClick={() => setValue(s)} className="rounded-full bg-sunken px-2.5 py-0.5 font-semibold text-ink hover:bg-tint">@{s}</button>
            ))}
          </p>
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Button onClick={save} disabled={!canSave}>{saving ? "Menyimpan…" : "Simpan @"}</Button>
        {quota && (
          <span className="inline-flex items-center gap-1.5 text-[12px] text-muted">
            <Clock className="h-3.5 w-3.5" />
            {limitHit && quota.nextAt ? `Jatah ganti habis. Bisa lagi ${tanggal(quota.nextAt)}.` : `${quota.limit - quota.used} dari ${quota.limit} kali ganti tersisa dalam ${HANDLE_HOLD_DAYS} hari.`}
          </span>
        )}
      </div>
      {!live && <p className="mt-3 rounded-md bg-sunken p-3 text-[13px] text-muted">Mode demo: ketersediaan diperiksa terhadap katalog contoh, tetapi @ akun demo tidak bisa diganti.</p>}

      <ul className="mt-5 space-y-1.5 text-[13px] text-muted">
        <li>• Pengikut, karya, Ruang, dan galaksimu tetap utuh: semuanya terikat ke ID akun, bukan ke @.</li>
        <li>• @ lama ditahan {HANDLE_HOLD_DAYS} hari khusus untukmu, dan tautan lama dialihkan ke @ baru. Setelah itu @ lama bisa dipakai orang lain.</li>
        <li>• Maksimal {HANDLE_CHANGES_PER_WINDOW} kali ganti dalam {HANDLE_HOLD_DAYS} hari.</li>
      </ul>
    </div>
  );
}

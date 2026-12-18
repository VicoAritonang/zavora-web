"use client";

import { useRouter } from "next/navigation";
import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ArrowLeft, Loader2, Mail, Smartphone } from "lucide-react";
import { Sheet } from "@/components/ui/Sheet";
import { Turnstile, turnstileOn } from "./Turnstile";
import { ZavoraSymbol } from "@/components/brand/Brand";
import { DEMO_NAME } from "@/lib/data/creators";
import { executeIntent, gateCopy } from "@/lib/stores/intent";
import { useSession, type ServerMe } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";
import { cn } from "@/lib/utils";

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="h-[18px] w-[18px]" aria-hidden>
      <path fill="#4285F4" d="M22.6 12.2c0-.8-.1-1.5-.2-2.2H12v4.2h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-8Z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23Z" />
      <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9l3.7-2.8Z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4Z" />
    </svg>
  );
}

const btn = "flex h-11 w-full items-center justify-center gap-2.5 rounded-full text-[14px] font-semibold transition-[background-color,opacity] duration-200 disabled:opacity-50";

/**
 * Soft-gate kontekstual (plan/04 M1.4, plan/05 §2). Copy menyesuaikan niat.
 *
 * Live: Google (OAuth), kode 6 digit ke email, atau OTP nomor HP (bila penyedia
 * OTP aktif). Kirim kode dijaga Turnstile. Niat yang tertunda
 * disimpan di sessionStorage, jadi tetap dijalankan setelah kembali dari Google.
 * Demo: semua pilihan langsung masuk sebagai akun demo.
 */
export function SoftGate() {
  const gate = useUI((s) => s.gate);
  const close = useUI((s) => s.closeGate);
  const mode = useSession((s) => s.mode);
  const copy = gate ? gateCopy(gate) : null;

  return (
    <Sheet open={!!gate} onClose={close} label="Gabung ke Zavora">
      {copy && (
        <div className="relative px-6 pb-6 pt-7 sm:px-7 sm:pt-8">
          <div aria-hidden className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-[radial-gradient(circle,var(--orb-b),transparent_65%)] blur-2xl" />
          <ZavoraSymbol className="relative h-9 w-9" />
          <h2 className="relative mt-4 text-[1.375rem] font-medium leading-tight tracking-[-0.025em] text-balance">{copy.title}</h2>
          <p className="relative mt-1.5 text-[14px] text-muted">{copy.body}</p>
          {mode === "live" ? <LiveOptions /> : <DemoOptions />}
        </div>
      )}
    </Sheet>
  );
}

/** Setelah sesi tercipta: segarkan store, jalankan niat, lanjutkan. */
async function afterSignIn(isNew: boolean, router: ReturnType<typeof useRouter>) {
  const me = (await fetch("/api/auth/me", { credentials: "same-origin" }).then((r) => r.json())) as ServerMe;
  useSession.getState().hydrate(me);
  useUI.getState().closeGate();
  const { pendingIntent, setPendingIntent } = useSession.getState();
  const here = window.location.pathname === "/" ? "/beranda" : window.location.pathname;
  if (isNew) {
    router.push(`/kenalan?next=${encodeURIComponent(here)}`);
    return;
  }
  try {
    sessionStorage.removeItem("zavora-intent");
  } catch {}
  if (pendingIntent) {
    executeIntent(pendingIntent);
    setPendingIntent(null);
  }
  useUI.getState().toast({ title: `Masuk sebagai ${me.user?.name ?? "kamu"}`, tone: "success" });
  if (window.location.pathname === "/") router.push("/beranda");
}

function LiveOptions() {
  const router = useRouter();
  const signIn = useSession((s) => s.signIn);
  const otp = useSession((s) => !!s.providers.otp);
  const [step, setStep] = useState<"pilih" | "email" | "hp" | "kode">("pilih");
  const [via, setVia] = useState<"email" | "hp">("email");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [channel, setChannel] = useState<"whatsapp" | "sms">("whatsapp");
  const [requestId, setRequestId] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [devCode, setDevCode] = useState<string | null>(null);
  const [wait, setWait] = useState(0);
  // Token Turnstile sekali pakai: widget dipasang ulang (key) setelah setiap kirim.
  const [token, setToken] = useState<string | null>(null);
  const [tsKey, setTsKey] = useState(0);
  const codeRef = useRef<HTMLInputElement>(null);
  const needToken = turnstileOn && !token;

  useEffect(() => {
    if (!wait) return;
    const t = window.setTimeout(() => setWait((w) => w - 1), 1000);
    return () => window.clearTimeout(t);
  }, [wait]);

  const call = async (url: string, body: Record<string, string | undefined>) => {
    setBusy(true);
    setError(null);
    try {
      const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body) });
      const data = (await r.json()) as { error?: string; devCode?: string; isNew?: boolean; ok?: boolean; requestId?: string };
      if (!r.ok) throw new Error(data.error ?? "Gagal. Coba lagi.");
      return data;
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal. Coba lagi.");
      return null;
    } finally {
      setBusy(false);
    }
  };

  const sendCode = async (e?: FormEvent) => {
    e?.preventDefault();
    const res = via === "email" ? await call("/api/auth/email", { email, turnstile: token ?? undefined }) : await call("/api/auth/otp", { action: "send", phone, channel, turnstile: token ?? undefined });
    setToken(null);
    setTsKey((k) => k + 1);
    if (!res) return;
    setRequestId(res.requestId ?? null);
    setDevCode(res.devCode ?? null);
    setCode("");
    setStep("kode");
    setWait(45);
    window.setTimeout(() => codeRef.current?.focus(), 50);
  };

  const verify = async (value = code) => {
    if (value.length !== 6) return;
    const res = via === "email" ? await call("/api/auth/email", { email, code: value }) : await call("/api/auth/otp", { action: "verify", requestId: requestId ?? "", code: value });
    if (res?.ok) await afterSignIn(!!res.isNew, router);
  };

  const field = "mt-1 h-11 w-full rounded-sm border border-line bg-surface px-3.5 text-[14px] outline-none transition-colors focus:border-accent";
  const back = (
    <button type="button" onClick={() => setStep("pilih")} className="mx-auto flex items-center gap-1 pt-1 text-[12px] font-semibold text-muted hover:text-ink">
      <ArrowLeft className="h-3.5 w-3.5" /> Cara lain
    </button>
  );

  return (
    <div className="relative mt-6">
      <AnimatePresence mode="wait" initial={false}>
        {step === "pilih" && (
          <motion.div key="pilih" initial={{ opacity: 0, x: -12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="space-y-2">
            <button type="button" data-autofocus onClick={signIn} className={cn(btn, "border border-line-strong bg-surface hover:bg-sunken")}>
              <GoogleMark /> Lanjut dengan Google
            </button>
            <button type="button" onClick={() => { setVia("email"); setStep("email"); }} className={cn(btn, "bg-ink text-bg hover:opacity-90")}>
              <Mail className="h-4 w-4" /> Lanjut dengan email
            </button>
            {otp && (
              <button type="button" onClick={() => { setVia("hp"); setStep("hp"); }} className={cn(btn, "border border-line hover:bg-sunken")}>
                <Smartphone className="h-4 w-4" /> Lanjut dengan nomor HP
              </button>
            )}
            <p className="pt-3 text-center text-[12px] text-muted">Gmail atau email apa pun. Tanpa kata sandi: kami kirim kode 6 digit.</p>
          </motion.div>
        )}

        {step === "email" && (
          <motion.form key="email" onSubmit={sendCode} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="space-y-2">
            <label className="block">
              <span className="text-[12px] font-semibold text-muted">Email</span>
              <input type="email" required autoFocus autoComplete="email" inputMode="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@gmail.com" className={field} />
            </label>
            <Turnstile key={tsKey} onToken={setToken} />
            <button type="submit" disabled={busy || !email.includes("@") || needToken} className={cn(btn, "bg-accent text-on-accent hover:bg-accent-hover")}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Kirim kode"}
            </button>
            {back}
          </motion.form>
        )}

        {step === "hp" && (
          <motion.form key="hp" onSubmit={sendCode} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="space-y-2">
            <label className="block">
              <span className="text-[12px] font-semibold text-muted">Nomor HP</span>
              <input type="tel" required autoFocus autoComplete="tel" inputMode="tel" value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="0812 3456 7890" className={field} />
            </label>
            <div role="radiogroup" aria-label="Kirim lewat" className="grid grid-cols-2 gap-2">
              {(["whatsapp", "sms"] as const).map((c) => (
                <button key={c} type="button" role="radio" aria-checked={channel === c} onClick={() => setChannel(c)} className={cn("h-9 rounded-full border text-[13px] font-semibold", channel === c ? "border-accent bg-tint text-accent-soft-fg" : "border-line text-muted hover:bg-sunken")}>
                  {c === "whatsapp" ? "WhatsApp" : "SMS"}
                </button>
              ))}
            </div>
            <Turnstile key={tsKey} onToken={setToken} />
            <button type="submit" disabled={busy || phone.replace(/\D/g, "").length < 9 || needToken} className={cn(btn, "bg-accent text-on-accent hover:bg-accent-hover")}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Kirim kode"}
            </button>
            {back}
          </motion.form>
        )}

        {step === "kode" && (
          <motion.div key="kode" initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.18 }} className="space-y-2">
            <p className="text-[13px] text-muted">
              {via === "email" ? (
                <>Kode dikirim ke <b className="text-ink">{email}</b>. Cek juga folder Promosi/Spam.</>
              ) : (
                <>Kode dikirim lewat {channel === "whatsapp" ? "WhatsApp" : "SMS"} ke <b className="text-ink">{phone}</b>.</>
              )}
            </p>
            <input
              ref={codeRef}
              value={code}
              onChange={(e) => {
                const v = e.target.value.replace(/\D/g, "").slice(0, 6);
                setCode(v);
                if (v.length === 6) void verify(v);
              }}
              inputMode="numeric"
              autoComplete="one-time-code"
              aria-label="Kode 6 digit"
              placeholder="••••••"
              className="tabular h-12 w-full rounded-sm border border-line bg-surface text-center text-[22px] font-semibold tracking-[0.5em] outline-none transition-colors focus:border-accent"
            />
            {devCode && <p className="text-center text-[12px] text-faint">Mode pengembangan · kodenya {devCode}</p>}
            <button type="button" onClick={() => verify()} disabled={busy || code.length !== 6} className={cn(btn, "bg-accent text-on-accent hover:bg-accent-hover")}>
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : "Masuk"}
            </button>
            {/* Kirim ulang butuh token Turnstile baru. */}
            {wait === 0 && <Turnstile key={tsKey} onToken={setToken} />}
            <div className="flex items-center justify-between pt-1 text-[12px] font-semibold">
              <button type="button" onClick={() => setStep(via)} className="flex items-center gap-1 text-muted hover:text-ink">
                <ArrowLeft className="h-3.5 w-3.5" /> {via === "email" ? "Ganti email" : "Ganti nomor"}
              </button>
              <button type="button" disabled={wait > 0 || busy || needToken} onClick={() => sendCode()} className="tabular text-accent disabled:text-faint">
                {wait > 0 ? `Kirim ulang (${wait})` : "Kirim ulang"}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      <AnimatePresence>
        {error && (
          <motion.p role="alert" initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-3 rounded-sm bg-danger/10 px-3 py-2 text-[12px] font-medium text-danger">
            {error}
          </motion.p>
        )}
      </AnimatePresence>
      <p className="mt-5 border-t border-line pt-4 text-center text-[11px] leading-relaxed text-faint">
        Dengan masuk, kamu setuju karyamu tetap milikmu. Zavora tidak memakai karyamu untuk melatih AI.
      </p>
    </div>
  );
}

function DemoOptions() {
  const close = useUI((s) => s.closeGate);
  const signIn = useSession((s) => s.signIn);
  const toast = useUI((s) => s.toast);
  const router = useRouter();

  const go = () => {
    signIn();
    close();
    const { pendingIntent, setPendingIntent } = useSession.getState();
    try {
      sessionStorage.removeItem("zavora-intent");
    } catch {}
    if (pendingIntent) {
      executeIntent(pendingIntent);
      setPendingIntent(null);
    }
    toast({ title: `Masuk sebagai ${DEMO_NAME}`, tone: "success" });
    // Masuk dari landing: langsung ke rumahmu. Dari halaman lain: tetap di tempat.
    if (window.location.pathname === "/") router.push("/beranda");
  };

  return (
    <>
      <div className="relative mt-6 space-y-2">
        <button type="button" data-autofocus onClick={go} className={cn(btn, "border border-line-strong bg-surface hover:bg-sunken")}>
          <GoogleMark /> Lanjut dengan Google
        </button>
        <button type="button" onClick={go} className={cn(btn, "bg-ink text-bg hover:opacity-90")}>
          <svg viewBox="0 0 24 24" className="h-[18px] w-[18px] fill-current" aria-hidden>
            <path d="M16.4 12.6c0-2.6 2.1-3.8 2.2-3.9a4.8 4.8 0 0 0-3.8-2c-1.6-.2-3.1.9-3.9.9-.8 0-2-.9-3.4-.9a5 5 0 0 0-4.2 2.6c-1.8 3.1-.5 7.7 1.3 10.2.8 1.2 1.8 2.6 3.1 2.6 1.3-.1 1.7-.8 3.3-.8 1.5 0 2 .8 3.3.8 1.4 0 2.2-1.3 3-2.5a10 10 0 0 0 1.4-2.8 4.4 4.4 0 0 1-2.3-4.2ZM13.9 5.1a4.4 4.4 0 0 0 1-3.2 4.5 4.5 0 0 0-2.9 1.5 4.2 4.2 0 0 0-1 3.1 3.7 3.7 0 0 0 2.9-1.4Z" />
          </svg>
          Lanjut dengan Apple
        </button>
        <div className="grid grid-cols-2 gap-2">
          <button type="button" onClick={go} className={cn(btn, "border border-line hover:bg-sunken")}>
            <Mail className="h-4 w-4" /> Email
          </button>
          <button type="button" onClick={go} className={cn(btn, "border border-line hover:bg-sunken")}>
            <Smartphone className="h-4 w-4" /> Nomor HP
          </button>
        </div>
      </div>
      <p className="relative mt-4 text-center text-[13px] text-muted">
        Sudah punya akun?{" "}
        <button type="button" onClick={go} className="quiet-link font-semibold text-accent">
          Masuk
        </button>
      </p>
      <div className="relative mt-5 border-t border-line pt-4 text-center text-[12px] text-muted">Mode demo: pilih cara apa saja, kamu langsung masuk sebagai {DEMO_NAME}.</div>
    </>
  );
}

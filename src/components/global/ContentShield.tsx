"use client";

import { useEffect } from "react";
import { useSession } from "@/lib/stores/session";
import { useUI } from "@/lib/stores/ui";

/**
 * Lapisan efek-jera di browser (docs/PERLINDUNGAN-KONTEN.md §3).
 *
 * Browser TIDAK menyediakan API untuk memblokir screenshot. Yang dilakukan di
 * sini hanya membuat pengambilan karya tidak semudah klik kanan:
 *  • klik kanan / tahan lama / seret pada media karya dimatikan
 *  • tombol pintasan screenshot (PrintScreen, ⌘⇧3/4/5, Win+Shift+S) dan
 *    Ctrl/⌘+P mengaburkan media sesaat (CSS: html[data-shield])
 *  • saat jendela kehilangan fokus (alat potong layar, ganti aplikasi),
 *    media dikaburkan sampai fokus kembali
 *  • menyalin teks karya tulisan menambahkan atribusi
 * Yang benar-benar melindungi ada di server: original tidak pernah dikirim,
 * URL bertanda tangan, tanda air penonton (ViewerMark), deteksi unggah ulang.
 */

const MEDIA = "[data-protected], [data-protect-zone] img, [data-protect-zone] video, [data-protect-zone] canvas";

export function ContentShield() {
  useEffect(() => {
    const root = document.documentElement;
    let timer = 0;
    let warned = false;
    const shield = (ms?: number) => {
      root.dataset.shield = "on";
      window.clearTimeout(timer);
      if (ms) timer = window.setTimeout(() => delete root.dataset.shield, ms);
    };
    const unshield = () => {
      window.clearTimeout(timer);
      delete root.dataset.shield;
    };
    const warn = () => {
      if (warned) return;
      warned = true;
      useUI.getState().toast({ title: "Karya ini dilindungi kreatornya", body: "Simpan ke Rak untuk menyimpannya di Zavora." });
    };
    const isMedia = (t: EventTarget | null) => t instanceof Element && !!t.closest(`${MEDIA}, [data-protect-zone]`);

    const onKeyDown = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase();
      const macShot = e.metaKey && e.shiftKey; // ⌘⇧3/4/5 (dikaburkan sebelum angka ditekan)
      const winSnip = e.shiftKey && (e.metaKey || k === "meta" || k === "os"); // Win+Shift+S
      const print = (e.ctrlKey || e.metaKey) && k === "p";
      if (k === "printscreen" || macShot || winSnip) shield(1500);
      if (print) shield(4000);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key !== "PrintScreen") return;
      shield(1500);
      // Windows menyalin screenshot ke clipboard sebelum event ini; ganti isinya.
      navigator.clipboard?.writeText("Karya di Zavora dilindungi kreatornya.").catch(() => {});
      warn();
    };
    const onBlur = () => {
      // Fokus pindah ke iframe karya web bukan tanda screenshot.
      if (document.activeElement?.tagName === "IFRAME") return;
      shield();
    };
    const onVisibility = () => (document.hidden ? shield() : unshield());
    const onContext = (e: MouseEvent) => {
      if (!isMedia(e.target)) return;
      e.preventDefault();
      warn();
    };
    const onDrag = (e: DragEvent) => {
      if (isMedia(e.target)) e.preventDefault();
    };
    const onCopy = (e: ClipboardEvent) => {
      const zone = (e.target instanceof Element ? e.target : null)?.closest<HTMLElement>("[data-protect-text]");
      const text = window.getSelection()?.toString() ?? "";
      if (!zone || !text) return;
      e.preventDefault();
      const cut = text.length > 400 ? `${text.slice(0, 400)}…` : text;
      e.clipboardData?.setData("text/plain", `${cut}\n\n— ${zone.dataset.protectText} · ${location.origin}${location.pathname}`);
    };

    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("keyup", onKeyUp, true);
    window.addEventListener("blur", onBlur);
    window.addEventListener("focus", unshield);
    document.addEventListener("visibilitychange", onVisibility);
    document.addEventListener("contextmenu", onContext);
    document.addEventListener("dragstart", onDrag);
    document.addEventListener("copy", onCopy);
    const onBeforePrint = () => shield();
    window.addEventListener("beforeprint", onBeforePrint);
    window.addEventListener("afterprint", unshield);
    return () => {
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("keyup", onKeyUp, true);
      window.removeEventListener("blur", onBlur);
      window.removeEventListener("focus", unshield);
      document.removeEventListener("visibilitychange", onVisibility);
      document.removeEventListener("contextmenu", onContext);
      document.removeEventListener("dragstart", onDrag);
      document.removeEventListener("copy", onCopy);
      window.removeEventListener("beforeprint", onBeforePrint);
      window.removeEventListener("afterprint", unshield);
    };
  }, []);
  return null;
}

/**
 * Tanda air PENONTON di atas tampilan penuh: handle orang yang sedang melihat,
 * sangat tipis dan berpola. Screenshot yang bocor menunjukkan siapa yang
 * mengambilnya, jadi orang berpikir dua kali (forensic/visible watermark).
 * Tidak dipakai di feed supaya tetap bersih.
 */
export function ViewerMark({ owner, enabled = true }: { owner: string; enabled?: boolean }) {
  const viewer = useSession((s) => s.user?.handle);
  if (!enabled) return null;
  const label = `${viewer ? `dilihat @${viewer}` : "zavora.id"} · karya @${owner}`;
  const svg = `<svg xmlns='http://www.w3.org/2000/svg' width='360' height='180'><text x='0' y='90' transform='rotate(-24 180 90)' font-family='system-ui,sans-serif' font-size='13' font-weight='600' fill='white' fill-opacity='0.5'>${label.replace(/[<&>'"]/g, "")}</text></svg>`;
  return (
    <span
      aria-hidden
      data-viewer-mark=""
      className="pointer-events-none absolute inset-0 z-[1] mix-blend-overlay"
      style={{ backgroundImage: `url("data:image/svg+xml;utf8,${encodeURIComponent(svg)}")`, opacity: 0.16 }}
    />
  );
}

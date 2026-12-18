import "server-only";
import { db } from "@/lib/db/client";
import { button, codeDigits, featureCards, handlePill, layout, note, para, quote, siteUrl, small } from "@/lib/email/layout";

/**
 * Email ke pengguna: kode masuk dan sambutan akun baru.
 *
 * Produksi: Resend (RESEND_API_KEY + EMAIL_FROM, domain sudah diverifikasi).
 * Tanpa kunci: kode ditulis ke log server, dan di luar produksi juga
 * dikembalikan ke klien supaya alurnya bisa diuji di localhost.
 */

export function emailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

async function send(to: string, subject: string, text: string, html: string) {
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Zavora <masuk@zavora.id>", to, subject, text, html }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
}

/** `isNew`: belum ada akun dengan email ini, jadi kode ini sekaligus pendaftaran. */
export function loginCodeEmail(code: string, isNew: boolean) {
  const subject = isNew ? `${code} adalah kode daftar Zavora` : `${code} adalah kode masuk Zavora`;
  const lead = isNew
    ? "Satu langkah lagi sebelum panggungmu siap. Masukkan kode ini di halaman pendaftaran Zavora:"
    : "Masukkan kode ini di halaman masuk Zavora untuk melanjutkan:";
  const html = layout({
    preheader: `${code} · berlaku 10 menit, sekali pakai`,
    eyebrow: isNew ? "Kode daftar" : "Kode masuk",
    heading: isNew ? "Selamat datang di Zavora" : "Kode masukmu sudah siap",
    body:
      para(lead) +
      codeDigits(code) +
      note("shield-check", `<strong>Jaga kode ini untuk dirimu sendiri.</strong> Tim Zavora tidak pernah meminta kode masuk lewat chat, telepon, atau DM. Bila kamu tidak sedang ${isNew ? "mendaftar" : "masuk"}, abaikan email ini; akunmu tetap aman.`) +
      "<div style=\"height:16px\"></div>",
    reason: "Kamu menerima email ini karena ada permintaan kode masuk dengan alamat ini.",
  });
  const text = `${lead}\n\n${code}\n\nBerlaku 10 menit dan hanya sekali pakai. Tim Zavora tidak pernah meminta kode ini. Abaikan email ini bila kamu tidak sedang ${isNew ? "mendaftar" : "masuk"} ke Zavora.`;
  return { subject, text, html };
}

export function welcomeEmail(name: string, handle: string, hue = 262) {
  const site = siteUrl();
  const first = name.trim().split(/\s+/)[0] || "kreator";
  const items = [
    { icon: "user-round-pen", title: "Lengkapi profilmu", text: "Foto, bidang karya, dan kota, supaya kreator lain mudah mengenalmu.", url: `${site}/pengaturan` },
    { icon: "image-plus", title: "Pamerkan karya pertama", text: "Unggah karya beserta prosesnya. Cerita di balik karya sering lebih memikat daripada hasil akhirnya.", url: `${site}/buat` },
    { icon: "compass", title: "Temukan ruang dan Crew", text: "Gabung ruang sesuai bidangmu dan cari teman kolaborasi lintas disiplin.", url: `${site}/ruang` },
  ];
  const html = layout({
    preheader: "Akunmu sudah jadi. Ini tiga langkah pertama untuk mulai berkarya di Zavora.",
    eyebrow: "Selamat datang",
    heading: `Halo, ${first}! Panggungmu sudah siap.`,
    hero: "hero",
    body:
      para("Akunmu sudah jadi. Mulai sekarang, ini rumah untuk karya, proses, dan orang-orang yang berkarya bersamamu.") +
      handlePill(name, handle, hue) +
      featureCards(items) +
      "<div style=\"height:14px\"></div>" +
      quote("Media sosial yang dibangun untuk kreator, bukan untuk algoritma.", "Prinsip Zavora") +
      button("Mulai berkarya", `${site}/beranda`) +
      "<div style=\"height:18px\"></div>" +
      small(`Ada pertanyaan atau masukan? Balas saja email ini; tim kami membacanya satu per satu.`),
    reason: "Kamu menerima email ini karena baru saja membuat akun Zavora. Email sambutan hanya dikirim sekali.",
  });
  const text = `Halo, ${first}! Panggungmu sudah siap.\n\nAkunmu: @${handle} (${site}/u/${handle})\n\n${items.map((s, i) => `${i + 1}. ${s.title}: ${s.text}\n   ${s.url}`).join("\n")}\n\nMulai berkarya: ${site}/beranda\n\nAda pertanyaan? Balas saja email ini.`;
  return { subject: `Selamat datang di Zavora, ${first}`, text, html };
}

export async function sendLoginCode(to: string, code: string, isNew = false): Promise<{ devCode?: string }> {
  if (!emailConfigured()) {
    console.info(`[auth/email] kode untuk ${to}: ${code}`);
    return process.env.NODE_ENV === "production" ? {} : { devCode: code };
  }
  const m = loginCodeEmail(code, isNew);
  await send(to, m.subject, m.text, m.html);
  return {};
}

/** Untuk after(): gagal kirim sambutan tidak boleh menggagalkan pendaftaran. Akun tanpa email (login HP) dilewati. */
export async function sendWelcome(userId: string) {
  if (!emailConfigured()) return;
  try {
    const rows = (await db().query(`select name, handle::text as handle, email::text as email, hue from users where id = $1`, [userId])) as { name: string; handle: string; email: string | null; hue: number }[];
    const u = rows[0];
    if (!u?.email) return;
    const m = welcomeEmail(u.name, u.handle, u.hue);
    await send(u.email, m.subject, m.text, m.html);
  } catch (e) {
    console.error("[auth/email] sambutan gagal", e instanceof Error ? e.message : e);
  }
}

import "server-only";
import { db } from "@/lib/db/client";
import { button, codeBox, esc, layout, para, siteUrl, steps } from "@/lib/email/layout";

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
  const heading = isNew ? "Selamat datang di Zavora" : "Kode masukmu";
  const lead = isNew
    ? "Satu langkah lagi untuk membuat akunmu. Masukkan kode ini di halaman pendaftaran:"
    : "Masukkan kode ini di halaman masuk Zavora:";
  const html = layout({
    preheader: `${code} · berlaku 10 menit`,
    heading,
    body:
      para(lead) +
      codeBox(code) +
      para(`Kode berlaku <strong>10 menit</strong> dan hanya bisa dipakai sekali. Jangan bagikan kode ini ke siapa pun, termasuk yang mengaku dari Zavora.`),
    reason: "Kamu menerima email ini karena ada yang meminta kode masuk dengan alamat ini. Bila itu bukan kamu, abaikan saja; akunmu tetap aman.",
  });
  const text = `${lead}\n\n${code}\n\nBerlaku 10 menit. Abaikan email ini bila kamu tidak sedang ${isNew ? "mendaftar" : "masuk"} ke Zavora.`;
  return { subject, text, html };
}

export function welcomeEmail(name: string, handle: string) {
  const site = siteUrl();
  const first = name.trim().split(/\s+/)[0] || "kreator";
  const items = [
    { title: "Lengkapi profilmu", text: "Foto, bidang karya, dan kota, supaya kreator lain mudah mengenalmu.", url: `${site}/pengaturan` },
    { title: "Pamerkan karya pertama", text: "Unggah karya beserta prosesnya. Cerita di balik karya sering lebih menarik daripada hasil akhirnya.", url: `${site}/buat` },
    { title: "Temukan ruang dan Crew", text: "Gabung ruang sesuai bidangmu dan cari teman kolaborasi lintas disiplin.", url: `${site}/ruang` },
  ];
  const html = layout({
    preheader: "Akunmu sudah jadi. Ini tiga langkah pertama di Zavora.",
    heading: `Halo, ${first}!`,
    body:
      para(`Akunmu sudah jadi dengan nama pengguna <strong>@${esc(handle)}</strong>. Zavora dibangun untuk kreator, bukan untuk algoritma: karyamu tampil karena dihargai, bukan karena dibayar.`) +
      para("Tiga hal yang bisa kamu lakukan sekarang:") +
      steps(items) +
      button("Buka Zavora", `${site}/beranda`) +
      para(`Ada pertanyaan atau masukan? Balas saja email ini, atau tulis ke <a href="mailto:halo@zavora.id" style="color:#6b35ff">halo@zavora.id</a>.`),
    reason: "Kamu menerima email ini karena baru saja membuat akun Zavora. Email sambutan hanya dikirim sekali.",
  });
  const text = `Halo, ${first}!\n\nAkunmu sudah jadi dengan nama pengguna @${handle}.\n\n${items.map((s, i) => `${i + 1}. ${s.title}: ${s.text}\n   ${s.url}`).join("\n")}\n\nBuka Zavora: ${site}/beranda\n\nAda pertanyaan? Balas email ini atau tulis ke halo@zavora.id.`;
  return { subject: "Selamat datang di Zavora", text, html };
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
    const rows = (await db().query(`select name, handle::text as handle, email::text as email from users where id = $1`, [userId])) as { name: string; handle: string; email: string | null }[];
    const u = rows[0];
    if (!u?.email) return;
    const m = welcomeEmail(u.name, u.handle);
    await send(u.email, m.subject, m.text, m.html);
  } catch (e) {
    console.error("[auth/email] sambutan gagal", e instanceof Error ? e.message : e);
  }
}

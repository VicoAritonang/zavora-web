import "server-only";

/**
 * Pengiriman kode masuk lewat email.
 *
 * Produksi: Resend (RESEND_API_KEY + EMAIL_FROM, domain sudah diverifikasi).
 * Tanpa kunci: kode ditulis ke log server, dan di luar produksi juga
 * dikembalikan ke klien supaya alurnya bisa diuji di localhost.
 */

export function emailConfigured() {
  return !!process.env.RESEND_API_KEY;
}

export async function sendLoginCode(to: string, code: string): Promise<{ devCode?: string }> {
  const subject = `${code} adalah kode masuk Zavora`;
  const text = `Kode masukmu: ${code}\n\nBerlaku 10 menit. Abaikan email ini bila kamu tidak sedang masuk ke Zavora.`;
  const html = `<div style="font-family:system-ui,sans-serif;max-width:420px;margin:auto;padding:24px">
  <p style="color:#71737d;font-size:13px;margin:0 0 8px">Zavora</p>
  <p style="font-size:15px;margin:0 0 16px">Kode masukmu:</p>
  <p style="font-size:32px;letter-spacing:8px;font-weight:700;margin:0 0 16px;color:#12131a">${code}</p>
  <p style="color:#71737d;font-size:13px;margin:0">Berlaku 10 menit. Abaikan email ini bila kamu tidak sedang masuk.</p></div>`;

  if (!emailConfigured()) {
    console.info(`[auth/email] kode untuk ${to}: ${code}`);
    return process.env.NODE_ENV === "production" ? {} : { devCode: code };
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { authorization: `Bearer ${process.env.RESEND_API_KEY}`, "content-type": "application/json" },
    body: JSON.stringify({ from: process.env.EMAIL_FROM ?? "Zavora <masuk@zavora.id>", to, subject, text, html }),
  });
  if (!res.ok) throw new Error(`Resend ${res.status}: ${(await res.text()).slice(0, 200)}`);
  return {};
}

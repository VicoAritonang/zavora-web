/**
 * Kerangka HTML email Zavora. Tabel + gaya inline supaya tampil sama di
 * Gmail, Outlook, dan Apple Mail. Fraunces/Manrope hanya dimuat oleh klien
 * yang mendukung web font; sisanya jatuh ke Georgia dan font sistem.
 *
 * Salinan untuk Lambda: aws-backend/jobs/src/email.mjs. Ubah keduanya bersamaan.
 */

export const BRAND = {
  purple: "#6b35ff",
  purpleDeep: "#4b1fd1",
  tint: "#eee8ff",
  paper: "#f4f2ee",
  card: "#ffffff",
  ink: "#12131a",
  body: "#3b3d46",
  muted: "#71737d",
  line: "#e8e5df",
};

const SERIF = "'Fraunces',Georgia,'Times New Roman',serif";
const SANS = "'Manrope',-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Menlo,Consolas,'Liberation Mono',monospace";

export const siteUrl = () => (process.env.APP_URL || "https://zavora.id").replace(/\/$/, "");

export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Paragraf isi. `html` sudah aman (pakai esc() untuk data pengguna). */
export const para = (html: string) => `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.65;color:${BRAND.body}">${html}</p>`;

/** Tombol "anti peluru": tetap tombol di Outlook. */
export function button(label: string, url: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px"><tr>
<td align="center" bgcolor="${BRAND.purple}" style="border-radius:999px;background:${BRAND.purple}">
<a href="${esc(url)}" target="_blank" style="display:inline-block;padding:14px 28px;font-family:${SANS};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${esc(label)}</a>
</td></tr></table>`;
}

/** Kode 6 digit, besar dan mudah disalin. */
export function codeBox(code: string) {
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 20px"><tr>
<td align="center" bgcolor="${BRAND.tint}" class="zv-tint" style="background:${BRAND.tint};border-radius:16px;padding:22px 12px">
<div style="font-family:${MONO};font-size:34px;font-weight:700;letter-spacing:10px;color:${BRAND.purpleDeep};padding-left:10px" class="zv-code">${esc(code)}</div>
</td></tr></table>`;
}

/** Daftar langkah bernomor (email sambutan). */
export function steps(items: { title: string; text: string; url: string }[]) {
  const rows = items
    .map(
      (s, i) => `<tr>
<td valign="top" width="40" style="padding:0 0 18px">
<div style="width:28px;height:28px;line-height:28px;border-radius:999px;background:${BRAND.tint};color:${BRAND.purpleDeep};font-family:${SANS};font-size:13px;font-weight:700;text-align:center" class="zv-tint">${i + 1}</div></td>
<td valign="top" style="padding:3px 0 18px;font-family:${SANS};font-size:15px;line-height:1.55;color:${BRAND.body}">
<a href="${esc(s.url)}" target="_blank" style="color:${BRAND.ink};font-weight:700;text-decoration:none" class="zv-ink">${esc(s.title)}</a><br>${esc(s.text)}</td></tr>`,
    )
    .join("");
  return `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 12px">${rows}</table>`;
}

/** Satu baris kabar (rekap notifikasi): avatar inisial berwarna + kalimat + waktu. */
export function feedItem(o: { initial: string; hue: number; html: string; when: string; url: string }) {
  return `<tr><td style="padding:12px 0;border-top:1px solid ${BRAND.line}" class="zv-line">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0"><tr>
<td valign="top" width="48"><div style="width:36px;height:36px;line-height:36px;border-radius:999px;background:hsl(${o.hue},70%,92%);color:hsl(${o.hue},55%,32%);font-family:${SANS};font-size:15px;font-weight:700;text-align:center">${esc(o.initial)}</div></td>
<td valign="top" style="font-family:${SANS};font-size:14px;line-height:1.5;color:${BRAND.body}"><a href="${esc(o.url)}" target="_blank" style="color:${BRAND.body};text-decoration:none">${o.html}</a>
<div style="font-size:12px;color:${BRAND.muted};padding-top:2px">${esc(o.when)}</div></td></tr></table></td></tr>`;
}

export interface LayoutInput {
  /** Teks pratinjau di daftar kotak masuk (tidak tampil di badan email). */
  preheader: string;
  heading: string;
  /** HTML badan: gabungan para()/button()/codeBox()/steps(). */
  body: string;
  /** Kalimat kecil di bawah kartu: alasan email ini dikirim. */
  reason: string;
}

export function layout({ preheader, heading, body, reason }: LayoutInput) {
  const site = siteUrl();
  return `<!doctype html>
<html lang="id" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(heading)}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Fraunces:opsz,wght@9..144,600&family=Manrope:wght@400;700&display=swap');
body{margin:0;padding:0;width:100%!important;-webkit-text-size-adjust:100%}
a{color:${BRAND.purple}}
@media (max-width:600px){.zv-pad{padding:28px 22px!important}.zv-h1{font-size:24px!important}}
@media (prefers-color-scheme:dark){
.zv-bg{background:#08060f!important}.zv-card{background:#0f0b1e!important;border-color:#251d3d!important}
.zv-h1,.zv-ink{color:#f3f0ff!important}.zv-tint{background:#1c1533!important}.zv-code{color:#c9b8ff!important}
.zv-line{border-color:#251d3d!important}.zv-word{color:#f3f0ff!important}
}
</style>
</head>
<body class="zv-bg" style="margin:0;padding:0;background:${BRAND.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="zv-bg" bgcolor="${BRAND.paper}" style="background:${BRAND.paper}">
<tr><td align="center" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td style="padding:0 8px 20px">
<a href="${site}" target="_blank" style="text-decoration:none">
<img src="${site}/brand/email-mark.png" width="40" height="40" alt="" style="display:inline-block;vertical-align:middle;border:0">
<span class="zv-word" style="display:inline-block;vertical-align:middle;padding-left:8px;font-family:${SERIF};font-size:22px;font-weight:600;color:${BRAND.ink};letter-spacing:-0.3px">Zavora</span></a>
</td></tr>
<tr><td class="zv-card" bgcolor="${BRAND.card}" style="background:${BRAND.card};border:1px solid ${BRAND.line};border-radius:24px;overflow:hidden">
<div style="height:4px;line-height:4px;font-size:0;background:${BRAND.purple};background-image:linear-gradient(90deg,#6b35ff,#c9b8ff)">&nbsp;</div>
<div class="zv-pad" style="padding:36px 40px 20px">
<h1 class="zv-h1" style="margin:0 0 16px;font-family:${SERIF};font-size:28px;line-height:1.2;font-weight:600;color:${BRAND.ink};letter-spacing:-0.4px">${esc(heading)}</h1>
${body}
</div></td></tr>
<tr><td style="padding:24px 16px 0;font-family:${SANS};font-size:12px;line-height:1.6;color:${BRAND.muted}">
${esc(reason)}<br>
<a href="${site}" target="_blank" style="color:${BRAND.muted}">zavora.id</a> &nbsp;·&nbsp; <a href="${site}/pengaturan" target="_blank" style="color:${BRAND.muted}">Pengaturan</a> &nbsp;·&nbsp; <a href="mailto:halo@zavora.id" style="color:${BRAND.muted}">halo@zavora.id</a><br>
Zavora: tempat kreator Indonesia berkarya, bertemu, dan tumbuh.
</td></tr>
</table></td></tr></table>
</body></html>`;
}

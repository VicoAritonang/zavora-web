/**
 * Kerangka HTML email Zavora. Tabel + gaya inline supaya tampil sama di
 * Gmail, Outlook, dan Apple Mail. Fraunces/Manrope hanya dimuat oleh klien
 * yang mendukung web font; sisanya jatuh ke Georgia dan font sistem.
 * Gambar (hero, ikon) di public/brand/email/, dibuat oleh scripts/email-assets.mjs.
 *
 * Salinan untuk Lambda: aws-backend/jobs/src/email.mjs. Ubah keduanya bersamaan.
 */

export const BRAND = {
  purple: "#6b35ff",
  purpleDeep: "#4b1fd1",
  lavender: "#c9b8ff",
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
const asset = (name: string) => `${siteUrl()}/brand/email/${name}.png`;

export function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

const table = (inner: string, style = "") =>
  `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="border-collapse:separate;${style}">${inner}</table>`;

/** Paragraf isi. `html` sudah aman (pakai esc() untuk data pengguna). */
export const para = (html: string, style = "") =>
  `<p style="margin:0 0 16px;font-family:${SANS};font-size:15px;line-height:1.7;color:${BRAND.body};${style}">${html}</p>`;

export const small = (html: string) => para(html, `font-size:13px;color:${BRAND.muted}`);

/** Tombol "anti peluru": tetap tombol di Outlook. */
export function button(label: string, url: string) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 8px"><tr>
<td align="center" bgcolor="${BRAND.purple}" style="border-radius:999px;background:${BRAND.purple};box-shadow:0 8px 24px rgba(107,53,255,.28)">
<a href="${esc(url)}" target="_blank" style="display:inline-block;padding:15px 30px;font-family:${SANS};font-size:15px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:999px">${esc(label)} &rarr;</a>
</td></tr></table>`;
}

/** Kode 6 digit, satu kotak per angka. Teks utuh ikut di bawahnya untuk disalin. */
export function codeDigits(code: string) {
  const cells = [...code]
    .map(
      (d, i) =>
        `${i ? `<td width="6" style="font-size:0">&nbsp;</td>` : ""}<td align="center" width="40" height="54" class="zv-tint" bgcolor="${BRAND.tint}" style="width:40px;height:54px;background:${BRAND.tint};border-radius:12px;border:1px solid #ddd2ff;font-family:${MONO};font-size:26px;font-weight:700;color:${BRAND.purpleDeep}"><span class="zv-code">${esc(d)}</span></td>`,
    )
    .join("");
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" align="center" style="margin:8px auto 12px"><tr>${cells}</tr></table>
<p style="margin:0 0 24px;text-align:center;font-family:${SANS};font-size:12px;color:${BRAND.muted}">Berlaku 10 menit &nbsp;·&nbsp; sekali pakai &nbsp;·&nbsp; <span style="font-family:${MONO};letter-spacing:2px;color:${BRAND.body}">${esc(code)}</span></p>`;
}

/** Kotak catatan berikon (keamanan, tips). */
export function note(icon: string, html: string) {
  return table(
    `<tr><td width="44" valign="top" style="padding:16px 0 16px 16px"><img src="${asset(icon)}" width="24" height="24" alt="" style="display:block;border:0"></td>
<td valign="top" style="padding:16px 16px 16px 4px;font-family:${SANS};font-size:13px;line-height:1.6;color:${BRAND.body}">${html}</td></tr>`,
    `margin:8px 0 8px;background:#f8f6ff;border:1px solid #e6defd;border-radius:16px`,
  ).replace("<table", `<table class="zv-tint"`);
}

/** Kartu fitur berikon (email sambutan). */
export function featureCards(items: { icon: string; title: string; text: string; url: string }[]) {
  return items
    .map((s) =>
      table(
        `<tr><td width="64" valign="top" style="padding:18px 0 18px 18px">
<div class="zv-tint" style="width:44px;height:44px;border-radius:14px;background:${BRAND.tint};text-align:center"><img src="${asset(s.icon)}" width="24" height="24" alt="" style="display:inline-block;margin-top:10px;border:0"></div></td>
<td valign="top" style="padding:18px 18px 18px 4px;font-family:${SANS}">
<a href="${esc(s.url)}" target="_blank" class="zv-ink" style="font-size:15px;font-weight:700;color:${BRAND.ink};text-decoration:none">${esc(s.title)} <span style="color:${BRAND.purple}">&rarr;</span></a>
<div style="font-size:14px;line-height:1.55;color:${BRAND.muted};padding-top:3px">${esc(s.text)}</div></td></tr>`,
        `margin:0 0 10px;border:1px solid ${BRAND.line};border-radius:18px`,
      ).replace("<table", `<table class="zv-line"`),
    )
    .join("");
}

/** Kutipan manifesto. */
export function quote(text: string, by: string) {
  return table(
    `<tr><td style="padding:4px 0 4px 18px;border-left:3px solid ${BRAND.purple}">
<div class="zv-ink" style="font-family:${SERIF};font-size:19px;line-height:1.45;font-style:italic;color:${BRAND.ink}">&ldquo;${esc(text)}&rdquo;</div>
<div style="font-family:${SANS};font-size:12px;color:${BRAND.muted};padding-top:6px;letter-spacing:.3px">${esc(by)}</div></td></tr>`,
    "margin:12px 0 28px",
  );
}

/** Pil identitas: avatar inisial + @handle. */
export function handlePill(name: string, handle: string, hue: number) {
  return `<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin:4px 0 24px"><tr>
<td class="zv-tint" style="background:${BRAND.tint};border-radius:999px;padding:6px 16px 6px 6px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr>
<td><div style="width:32px;height:32px;line-height:32px;border-radius:999px;background:hsl(${hue},70%,86%);color:hsl(${hue},55%,30%);font-family:${SANS};font-size:14px;font-weight:700;text-align:center">${esc(name.trim().charAt(0).toUpperCase() || "Z")}</div></td>
<td style="padding-left:10px;font-family:${SANS};font-size:14px;line-height:1.3"><a href="${siteUrl()}/u/${encodeURIComponent(handle)}" target="_blank" class="zv-ink" style="color:${BRAND.ink};font-weight:700;text-decoration:none">${esc(name)}</a><br><span style="color:${BRAND.purpleDeep}">@${esc(handle)}</span></td>
</tr></table></td></tr></table>`;
}

export interface LayoutInput {
  /** Teks pratinjau di daftar kotak masuk (tidak tampil di badan email). */
  preheader: string;
  /** Label kecil di atas judul, mis. "KODE MASUK". */
  eyebrow: string;
  heading: string;
  /** "hero" tinggi untuk sambutan/rekap, "band" pendek untuk email yang isinya harus cepat terlihat (kode). */
  hero?: "hero" | "band";
  /** HTML badan: gabungan komponen di atas. */
  body: string;
  /** Kalimat kecil di bawah kartu: alasan email ini dikirim. */
  reason: string;
}

export function layout({ preheader, eyebrow, heading, hero = "band", body, reason }: LayoutInput) {
  const site = siteUrl();
  const [w, h] = hero === "hero" ? [560, 200] : [560, 110];
  return `<!doctype html>
<html lang="id" xmlns="http://www.w3.org/1999/xhtml">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="supported-color-schemes" content="light dark">
<title>${esc(heading)}</title>
<style>
@import url('https://fonts.googleapis.com/css2?family=Fraunces:ital,opsz,wght@0,9..144,600;1,9..144,500&family=Manrope:wght@400;700;800&display=swap');
body{margin:0;padding:0;width:100%!important;-webkit-text-size-adjust:100%}
a{color:${BRAND.purple}}
@media (max-width:600px){.zv-pad{padding:28px 22px 8px!important}.zv-h1{font-size:26px!important}.zv-outer{padding:16px 8px!important}}
@media (prefers-color-scheme:dark){
.zv-bg{background:#08060f!important}.zv-card{background:#0f0b1e!important;border-color:#251d3d!important}
.zv-h1,.zv-ink{color:#f3f0ff!important}.zv-tint{background:#1c1533!important;border-color:#2c2252!important}.zv-code{color:#c9b8ff!important}
.zv-line{border-color:#251d3d!important}.zv-word{color:#f3f0ff!important}.zv-eyebrow{background:#1c1533!important;color:#c9b8ff!important}
}
</style>
</head>
<body class="zv-bg" style="margin:0;padding:0;background:${BRAND.paper}">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${esc(preheader)}&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;&#8199;&#65279;&#847;</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" class="zv-bg" bgcolor="${BRAND.paper}" style="background:${BRAND.paper}">
<tr><td align="center" class="zv-outer" style="padding:32px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:560px">
<tr><td class="zv-card" bgcolor="${BRAND.card}" style="background:${BRAND.card};border:1px solid ${BRAND.line};border-radius:28px;overflow:hidden;box-shadow:0 24px 64px -24px rgba(58,40,120,.25)">
<a href="${site}" target="_blank" style="display:block;text-decoration:none"><img src="${asset(hero)}" width="${w}" height="${h}" alt="Zavora" style="display:block;width:100%;max-width:${w}px;height:auto;border:0;border-radius:28px 28px 0 0;background:#0f0b1e;color:#c9b8ff;font-family:${SERIF};font-size:22px;text-align:center"></a>
<div class="zv-pad" style="padding:36px 40px 12px">
<div class="zv-eyebrow" style="display:inline-block;margin:0 0 14px;padding:5px 12px;border-radius:999px;background:${BRAND.tint};font-family:${SANS};font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:${BRAND.purpleDeep}">${esc(eyebrow)}</div>
<h1 class="zv-h1" style="margin:0 0 18px;font-family:${SERIF};font-size:30px;line-height:1.18;font-weight:600;color:${BRAND.ink};letter-spacing:-0.5px">${esc(heading)}</h1>
${body}
</div>
<div style="padding:0 40px 32px">${table(`<tr><td style="border-top:1px solid ${BRAND.line};font-size:0;line-height:0" class="zv-line">&nbsp;</td></tr>`)}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:20px"><tr>
<td><img src="${asset("mark")}" width="28" height="28" alt="" style="display:block;border:0"></td>
<td style="padding-left:10px;font-family:${SERIF};font-size:17px;font-weight:600;color:${BRAND.ink}" class="zv-word">Zavora</td>
<td style="padding-left:10px;font-family:${SANS};font-size:12px;color:${BRAND.muted}">Tempat kreator Indonesia berkarya, bertemu, dan tumbuh.</td>
</tr></table></div>
</td></tr>
<tr><td align="center" style="padding:24px 24px 0;font-family:${SANS};font-size:12px;line-height:1.7;color:${BRAND.muted}">
${esc(reason)}<br>
<a href="${site}/beranda" target="_blank" style="color:${BRAND.muted};text-decoration:underline">Beranda</a> &nbsp;·&nbsp; <a href="${site}/pengaturan" target="_blank" style="color:${BRAND.muted};text-decoration:underline">Pengaturan</a> &nbsp;·&nbsp; <a href="${site}/piagam-ai" target="_blank" style="color:${BRAND.muted};text-decoration:underline">Piagam AI</a> &nbsp;·&nbsp; <a href="mailto:halo@zavora.id" style="color:${BRAND.muted};text-decoration:underline">halo@zavora.id</a><br>
<span style="color:#a3a5ad">&copy; ${new Date().getFullYear()} Zavora &middot; zavora.id</span>
</td></tr>
</table></td></tr></table>
</body></html>`;
}

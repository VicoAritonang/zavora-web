import "server-only";

/**
 * OTP pihak ketiga (kontrak §6). Penyedia dipilih lewat OTP_PROVIDER, jadi
 * mengganti penyedia tidak butuh rilis kode selain menambah adaptor di sini.
 *
 *   off            nonaktif (bawaan)
 *   dev            kode ditulis ke log dan dikembalikan ke klien; hanya APP_URL localhost
 *   twilio-verify  Twilio Verify (SMS / WhatsApp). OTP_API_KEY = Account SID atau API Key SID,
 *                  OTP_API_SECRET = Auth Token / API Key Secret, OTP_SERVICE_ID = Verify Service SID (VA…),
 *                  OTP_ACCOUNT_SID bila memakai API Key.
 */

export type OtpChannel = "sms" | "whatsapp" | "email";
export type VerifyResult = "ok" | "salah" | "kedaluwarsa" | "terlalu-sering";

export interface OtpProvider {
  name: string;
  send(to: { channel: OtpChannel; address: string }, locale: "id"): Promise<{ requestId: string; devCode?: string }>;
  /** `address` ikut dikirim karena sebagian penyedia memverifikasi per nomor, bukan per id. */
  verify(requestId: string, code: string, address: string): Promise<VerifyResult>;
}

const dev: OtpProvider = {
  name: "dev",
  async send(to) {
    const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 1_000_000).padStart(6, "0");
    console.info(`[auth/otp] kode untuk ${to.address}: ${code}`);
    return { requestId: crypto.randomUUID(), devCode: code };
  },
  // Dicek oleh route terhadap hash yang disimpan di otp_requests.
  async verify() {
    return "salah";
  },
};

function twilioAuth() {
  const key = process.env.OTP_API_KEY ?? "";
  return { auth: `Basic ${btoa(`${key}:${process.env.OTP_API_SECRET ?? ""}`)}`, service: process.env.OTP_SERVICE_ID ?? "" };
}

const twilio: OtpProvider = {
  name: "twilio-verify",
  async send(to, locale) {
    const { auth, service } = twilioAuth();
    const res = await fetch(`https://verify.twilio.com/v2/Services/${service}/Verifications`, {
      method: "POST",
      headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: to.address, Channel: to.channel, Locale: locale }),
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) throw new Error(`Twilio ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const data = (await res.json()) as { sid: string };
    return { requestId: data.sid };
  },
  async verify(_requestId, code, address) {
    const { auth, service } = twilioAuth();
    const res = await fetch(`https://verify.twilio.com/v2/Services/${service}/VerificationCheck`, {
      method: "POST",
      headers: { authorization: auth, "content-type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ To: address, Code: code }),
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 404) return "kedaluwarsa";
    if (res.status === 429) return "terlalu-sering";
    if (!res.ok) throw new Error(`Twilio ${res.status}`);
    const data = (await res.json()) as { status: string };
    return data.status === "approved" ? "ok" : "salah";
  },
};

const PROVIDERS: Record<string, OtpProvider> = { dev, "twilio-verify": twilio };

export function otpProvider(): OtpProvider | null {
  const name = process.env.OTP_PROVIDER ?? "";
  if (!name || name === "off") return null;
  if (name === "dev" && !/^http:\/\/localhost[:/]/.test(process.env.APP_URL ?? "")) return null;
  return PROVIDERS[name] ?? null;
}

export const otpEnabled = () => !!otpProvider();

/** "0812-3456-7890" / "62812…" / "+62 812…" → "+62812…" (E.164 Indonesia). */
export function normalizePhone(input: string): string | null {
  const digits = input.replace(/[^\d+]/g, "");
  const local = digits.replace(/^\+?62/, "").replace(/^0/, "");
  if (!/^8\d{8,12}$/.test(local)) return null;
  return `+62${local}`;
}

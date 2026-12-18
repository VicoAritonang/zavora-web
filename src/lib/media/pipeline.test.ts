import { createHmac } from "node:crypto";
import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("next/cache", () => ({ revalidateTag: () => {}, unstable_cache: (fn: () => unknown) => fn }));
vi.mock("next/server", () => ({ after: () => {} }));

const { hexToB64url, isAssetId, newAssetId, normalizeMime, signPayload, verifySignature } = await import("./pipeline");
const { keysFrom } = await import("./attach");
const { presignPost } = await import("@/lib/aws/sigv4");

describe("pipeline media", () => {
  it("assetId: a_ + 20 karakter base32", () => {
    const ids = new Set(Array.from({ length: 200 }, newAssetId));
    expect(ids.size).toBe(200);
    for (const id of ids) expect(isAssetId(id)).toBe(true);
    expect(isAssetId("a_ABC")).toBe(false);
    expect(isAssetId("../../etc")).toBe(false);
  });

  it("tanda tangan webhook sama persis dengan versi Lambda (hex HMAC dari \"{t}.{body}\")", async () => {
    const body = '{"v":1}';
    const t = Math.floor(Date.now() / 1000);
    const lambda = `t=${t},v1=${createHmac("sha256", "rahasia").update(`${t}.${body}`).digest("hex")}`;
    expect(await signPayload("rahasia", body, t)).toBe(lambda);
    expect(await verifySignature(lambda, body, ["rahasia"])).toBe(true);
    expect(await verifySignature(lambda, body, ["salah"])).toBe(false);
    expect(await verifySignature(lambda, body + " ", ["rahasia"])).toBe(false);
    // rotasi: rahasia lama diterima lewat _NEXT
    expect(await verifySignature(lambda, body, ["baru", "rahasia"])).toBe(true);
    // kedaluwarsa > 300 detik
    expect(await verifySignature(lambda, body, ["rahasia"], (t + 301) * 1000)).toBe(false);
    expect(await verifySignature(null, body, ["rahasia"])).toBe(false);
  });

  it("sha256 hex Lambda → base64url (format browser)", () => {
    const hex = createHmac("sha256", "x").update("y").digest("hex");
    expect(hexToB64url(hex)).toBe(Buffer.from(hex, "hex").toString("base64url"));
  });

  it("MIME dari browser dinormalkan", () => {
    expect(normalizeMime("image/JPG")).toBe("image/jpeg");
    expect(normalizeMime("audio/x-m4a")).toBe("audio/mp4");
    expect(normalizeMime("video/mp4")).toBe("video/mp4");
  });

  it("kunci varian dari webhook → karya.media.keys", () => {
    const keys = keysFrom({
      variants: [
        { variant: "display", key: "pub/u/a/display.webp", mime: "image/webp" },
        { variant: "thumb", key: "pub/u/a/thumb.webp", mime: "image/webp" },
        { variant: "video", key: "pub/u/a/video.mp4", mime: "video/mp4" },
        { variant: "aneh", key: "pub/u/a/x.bin", mime: "x" },
      ],
      hls: { key: "pub/u/a/hls/video/index.m3u8", segments: 3 },
    });
    expect(keys).toEqual({ display: "pub/u/a/display.webp", thumb: "pub/u/a/thumb.webp", video: "pub/u/a/video.mp4", hls: "pub/u/a/hls/video/index.m3u8" });
  });

  it("presigned POST mengunci kunci, jenis, ukuran, dan metadata pemilik", async () => {
    const now = new Date("2026-11-25T10:00:00Z");
    const p = await presignPost(
      { accessKeyId: "AKIAEXAMPLE", secretAccessKey: "secret", region: "ap-southeast-1" },
      { url: "https://b.s3.ap-southeast-1.amazonaws.com/", bucket: "b", key: "incoming/u/a/source", contentType: "image/jpeg", maxBytes: 100, meta: { v: "1", user: "u" }, expiresSec: 600, now },
    );
    const policy = JSON.parse(Buffer.from(p.fields.policy, "base64").toString());
    expect(policy.expiration).toBe("2026-11-25T10:10:00.000Z");
    expect(policy.conditions).toContainEqual(["content-length-range", 1, 100]);
    expect(policy.conditions).toContainEqual({ key: "incoming/u/a/source" });
    expect(policy.conditions).toContainEqual({ "Content-Type": "image/jpeg" });
    expect(policy.conditions).toContainEqual({ "x-amz-meta-user": "u" });
    expect(p.fields["x-amz-credential"]).toBe("AKIAEXAMPLE/20261125/ap-southeast-1/s3/aws4_request");
    expect(p.fields["x-amz-signature"]).toMatch(/^[0-9a-f]{64}$/);
  });
});

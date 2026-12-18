import { describe, expect, it } from "vitest";
import { invokeUrl, jobsLambdaEnabled } from "./lambda";
import { signRequest } from "./sigv4";

/**
 * Nilai acuan dihasilkan oleh penanda tangan resmi AWS SDK (@smithy/signature-v4)
 * dengan input yang sama persis. Bila tes ini gagal, Lambda akan menolak (403).
 */
const creds = { accessKeyId: "AKIDEXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG+bPxRfiCYEXAMPLEKEY", region: "ap-southeast-1" };
const now = new Date("2026-11-26T05:00:00Z");
const sig = (h: Record<string, string>) => /Signature=([0-9a-f]+)/.exec(h.authorization)![1];

describe("SigV4 untuk API Invoke Lambda", () => {
  const body = JSON.stringify({ source: "cron", at: now.toISOString() });
  const headers = { "content-type": "application/json", "x-amz-invocation-type": "Event" };

  it("sama dengan AWS SDK, dengan alias", async () => {
    const h = await signRequest(creds, "https://lambda.ap-southeast-1.amazonaws.com/2015-03-31/functions/zavora-jobs/invocations?Qualifier=live", { method: "POST", service: "lambda", headers, body, now });
    expect(sig(h)).toBe("c66f714c09f71a6db79f3922398309291501cb7b76d80e4aaf0fbc83a9ad339c");
    expect(h.authorization).toContain("Credential=AKIDEXAMPLE/20261126/ap-southeast-1/lambda/aws4_request");
  });

  it("sama dengan AWS SDK, tanpa alias", async () => {
    const h = await signRequest(creds, "https://lambda.ap-southeast-1.amazonaws.com/2015-03-31/functions/zavora-jobs/invocations", { method: "POST", service: "lambda", headers, body, now });
    expect(sig(h)).toBe("d0488db28394735be86127cec30cf3df76fe25852f5d12273f2a014b2a3afda5");
  });

  it("body yang diubah setelah ditandatangani menghasilkan tanda tangan lain", async () => {
    const url = "https://lambda.ap-southeast-1.amazonaws.com/2015-03-31/functions/zavora-jobs/invocations";
    const a = await signRequest(creds, url, { method: "POST", service: "lambda", headers, body, now });
    const b = await signRequest(creds, url, { method: "POST", service: "lambda", headers, body: body + " ", now });
    expect(sig(a)).not.toBe(sig(b));
  });

  it("S3 GET tetap memakai UNSIGNED-PAYLOAD", async () => {
    const h = await signRequest(creds, "https://bucket.s3.ap-southeast-1.amazonaws.com/pub/a.webp", { now });
    expect(h["x-amz-content-sha256"]).toBe("UNSIGNED-PAYLOAD");
  });
});

describe("URL Invoke zavora-jobs", () => {
  it("alias menjadi ?Qualifier=, region dari env", () => {
    expect(invokeUrl({ JOBS_LAMBDA_NAME: "zavora-jobs:live", AWS_REGION: "ap-southeast-1" })).toBe("https://lambda.ap-southeast-1.amazonaws.com/2015-03-31/functions/zavora-jobs/invocations?Qualifier=live");
    expect(invokeUrl({ JOBS_LAMBDA_NAME: "zavora-jobs" })).toBe("https://lambda.ap-southeast-1.amazonaws.com/2015-03-31/functions/zavora-jobs/invocations");
  });

  it("stack lokal: Runtime Interface Emulator", () => {
    expect(invokeUrl({ JOBS_LAMBDA_NAME: "zavora-jobs:live", JOBS_LAMBDA_ENDPOINT: "http://localhost:9101/" })).toBe("http://localhost:9101/2015-03-31/functions/function/invocations");
  });

  it("mati bila nama atau kredensial kosong", () => {
    expect(jobsLambdaEnabled({})).toBe(false);
    expect(jobsLambdaEnabled({ JOBS_LAMBDA_NAME: "zavora-jobs:live" })).toBe(false);
    expect(jobsLambdaEnabled({ JOBS_LAMBDA_NAME: "zavora-jobs:live", AWS_UPLOAD_ACCESS_KEY_ID: "a", AWS_UPLOAD_SECRET_ACCESS_KEY: "b" })).toBe(true);
    expect(jobsLambdaEnabled({ JOBS_LAMBDA_NAME: "zavora-jobs:live", JOBS_LAMBDA_ENDPOINT: "http://localhost:9101" })).toBe(true);
  });
});

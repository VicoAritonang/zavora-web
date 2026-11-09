/**
 * Anggaran JS (plan/06 §13: JS awal landing < 170 KB gzip).
 * "Awal" = JS yang diminta sebelum event load. "Enhancement" = dimuat saat idle
 * (Logo Hidup 3D, Zavai), tidak memblok paint maupun interaksi pertama.
 */
import { chromium } from "playwright";
const BASE = process.env.BASE ?? "http://localhost:3200";
const pages = ["/", "/beranda", "/k/k-gadis-payung", "/jelajah"];
const b = await chromium.launch();
for (const path of pages) {
  const ctx = await b.newContext();
  const page = await ctx.newPage();
  const cdp = await ctx.newCDPSession(page);
  await cdp.send("Network.enable");
  const reqs = new Map();
  let loaded = false;
  cdp.on("Network.requestWillBeSent", (e) => /\.js(\?|$)/.test(e.request.url) && reqs.set(e.requestId, { early: !loaded, size: 0 }));
  cdp.on("Network.loadingFinished", (e) => reqs.has(e.requestId) && (reqs.get(e.requestId).size = e.encodedDataLength));
  page.on("load", () => (loaded = true));
  await page.goto(BASE + path, { waitUntil: "load" });
  await page.waitForTimeout(5000);
  const sum = (f) => [...reqs.values()].filter(f).reduce((a, r) => a + r.size, 0) / 1024;
  console.log(`${path.padEnd(20)} awal ${sum((r) => r.early).toFixed(0).padStart(4)} KB · enhancement idle ${sum((r) => !r.early).toFixed(0).padStart(4)} KB`);
  await ctx.close();
}
await b.close();

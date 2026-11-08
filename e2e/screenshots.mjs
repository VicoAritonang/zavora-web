import { chromium } from "playwright";
const OUT = process.env.OUT;
const base = process.env.BASE ?? "http://localhost:3100";
const pages = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
for (const spec of pages) {
  const [path, w = "1440", h = "900", wait = "2500", full = "0"] = spec.split("|");
  const ctx = await browser.newContext({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  const errs = [];
  page.on("pageerror", (e) => errs.push("PAGEERR " + e.message));
  page.on("console", (m) => m.type() === "error" && errs.push("CONSOLE " + m.text().slice(0, 200)));
  await page.goto(base + path, { waitUntil: "networkidle", timeout: 90000 }).catch((e) => errs.push("GOTO " + e.message));
  await page.waitForTimeout(+wait);
  const name = path.replace(/[\/?=&,|]/g, "_") + `_${w}`;
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: full === "1" });
  console.log(path, w, errs.length ? errs.join("\n   ") : "OK");
  await ctx.close();
}
await browser.close();

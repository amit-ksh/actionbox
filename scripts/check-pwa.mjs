import { chromium } from "playwright-core";
const b = await chromium.launch({ channel: "msedge", headless: true });
const p = await b.newPage();
await p.goto(process.argv[2] + "/demo", { waitUntil: "networkidle" });
const r = await p.evaluate(async () => {
  const reg = await Promise.race([navigator.serviceWorker.ready.then((r) => r.active?.state), new Promise((r) => setTimeout(() => r("timeout"), 8000))]);
  const link = document.querySelector('link[rel="manifest"]')?.getAttribute("href");
  const m = link ? await (await fetch(link)).json() : null;
  return { sw: reg, manifest: link, display: m?.display, icons: m?.icons?.map((i) => i.sizes + (i.purpose ? "/" + i.purpose : "")) };
});
console.log(JSON.stringify(r));
await b.close();

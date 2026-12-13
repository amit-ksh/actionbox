// Renders Instagram story (1080x1920) and post carousel (1080x1350) PNGs into docs/social/.
// Inputs: docs/social/src/*.png (screenshots of the live demo) and design/assets.
import { chromium } from "playwright-core";
import { mkdirSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

const root = resolve(import.meta.dirname, "..");
const out = resolve(root, "docs/social");
const pub = resolve(root, "public/social");
mkdirSync(pub, { recursive: true });
const img = (p) => "data:image/png;base64," + readFileSync(resolve(root, p)).toString("base64");
const svg = (p) => "data:image/svg+xml;base64," + readFileSync(resolve(root, p)).toString("base64");
const S = {
  inbox: img("docs/social/src/inbox.png"),
  card: img("docs/social/src/card-open.png"),
  mark: svg("design/assets/actionbox-mark.svg"),
  gmail: svg("design/assets/app-logos/gmail.svg"),
  github: svg("design/assets/app-logos/github.svg"),
  cal: svg("design/assets/app-logos/googlecalendar.svg"),
};

const css = `
@import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600&family=Inter+Tight:wght@600;700&family=JetBrains+Mono:wght@500;700&display=block');
*{box-sizing:border-box;margin:0;padding:0}
body{background:#ebe9e9;color:#0a0a0a;font-family:Inter,sans-serif}
.f{position:relative;overflow:hidden;display:flex;flex-direction:column;padding:96px 84px}
.dark{background:#0a0a0a;color:#ebe9e9}
.brand{display:flex;align-items:center;gap:22px;font:700 54px/1 'Inter Tight';letter-spacing:-.04em}
.brand img{width:76px;height:76px}
.label{font:500 30px/1.3 'JetBrains Mono';letter-spacing:.06em;text-transform:uppercase}
.h{font:700 132px/.92 'Inter Tight';letter-spacing:-.05em}
.h2{font:700 104px/.95 'Inter Tight';letter-spacing:-.045em}
.lime{background:#d0f500;color:#0a0a0a;padding:0 16px;box-shadow:10px 10px 0 #0a0a0a;display:inline-block}
.dark .lime{box-shadow:10px 10px 0 #a56cfe}
.strike{text-decoration:line-through;text-decoration-color:#c8161d;text-decoration-thickness:12px}
.lead{font:400 44px/1.35 Inter;color:#5e5b5e}
.dark .lead{color:#9a979a}
.apps{display:flex;gap:26px}
.apps span{width:150px;height:150px;background:#fff;border:5px solid #0a0a0a;border-radius:30px;box-shadow:8px 8px 0 #0a0a0a;display:grid;place-items:center}
.apps img{width:84px;height:84px}
.shot{border:6px solid #0a0a0a;border-radius:40px;box-shadow:16px 16px 0 #a56cfe;overflow:hidden;background:#ebe9e9}
.shot img{display:block;width:100%}
.btn{display:inline-block;background:#a56cfe;color:#0a0a0a;border:5px solid #0a0a0a;border-radius:22px;box-shadow:10px 10px 0 #0a0a0a;font:600 52px/1 'Inter Tight';padding:34px 46px;letter-spacing:-.02em}
.dark .btn{box-shadow:10px 10px 0 #ebe9e9}
.url{font:700 64px/1 'JetBrains Mono';letter-spacing:-.02em}
.pill{display:inline-flex;align-items:center;gap:16px;border:4px solid currentColor;border-radius:999px;padding:16px 30px}
.pill i{width:22px;height:22px;background:#d0f500;border:3px solid #0a0a0a;display:inline-block}
.sticker{border:5px dashed #9a979a;border-radius:28px;padding:40px;text-align:center;font:500 30px/1.3 'JetBrains Mono';color:#9a979a;letter-spacing:.06em}
.grow{flex:1}
.page{position:absolute;right:84px;bottom:70px;font:500 28px 'JetBrains Mono';color:#5e5b5e}
`;
const brand = `<div class="brand"><img src="${S.mark}">actionbox</div>`;
const apps = `<div class="apps"><span><img src="${S.gmail}"></span><span><img src="${S.github}"></span><span><img src="${S.cal}"></span><span style="font:700 80px/1 'Inter Tight'">+</span></div>`;
// crop helpers: show a vertical slice of a 1170px-wide screenshot
const crop = (src, top, h, w) => `<div class="shot" style="width:${w}px;height:${h}px"><img src="${src}" style="margin-top:-${top * (w - 12) / 1170}px"></div>`;

const story = [
  `<div class="f" style="gap:40px;padding:80px 84px">${brand}
   <div class="h2" style="font-size:80px">Your to-dos are <span class="lime">hiding</span>.<br>Actionbox turns them into one-tap cards.</div>
   <div style="display:flex;justify-content:center">${crop(S.card, 370, 900, 560)}</div>
   <div class="grow"></div>
   <div style="background:#0a0a0a;color:#ebe9e9;border-radius:36px;padding:44px 48px;display:flex;flex-direction:column;gap:26px;box-shadow:12px 12px 0 #a56cfe">
     <div class="label" style="color:#d0f500">● Burn The Chat buildathon</div>
     <div style="font:700 76px/1 'Inter Tight';letter-spacing:-.04em">Vote for Actionbox 🔥</div>
     <div style="display:flex;align-items:baseline;gap:22px;flex-wrap:wrap"><span class="label" style="color:#9a979a">Upvote →</span><span class="url" style="font-size:60px;color:#d0f500">actionbox.tech/vote</span></div>
   </div></div>`,
];

const post = [
  `<div class="f" style="gap:60px">${brand}<div class="grow"></div>
   <div class="h">Your to-dos<br>are <span class="lime">hiding</span><br>in all your<br>apps.</div>
   ${apps}<div class="grow"></div><div class="page">1/4 →</div></div>`,
  `<div class="f" style="gap:48px;padding-bottom:0">
   <div class="label" style="display:flex;justify-content:space-between">One inbox for every to-do<span>2/4 →</span></div>
   <div class="h2" style="font-size:88px">Actionbox pulls them<br>into one place.</div>
   ${crop(S.inbox, 1320, 900, 912)}</div>`,
  `<div class="f" style="gap:48px;padding-bottom:0">
   <div class="label" style="display:flex;justify-content:space-between">Reply · Approve · Accept<span>3/4 →</span></div>
   <div class="h2" style="font-size:88px">Each one is a card you<br>finish in <span class="lime">one&nbsp;tap.</span></div>
   ${crop(S.card, 1050, 900, 912)}</div>`,
  `<div class="f dark" style="gap:52px">${brand}<div class="grow"></div>
   <div class="label" style="color:#d0f500">● Burn The Chat buildathon</div>
   <div class="h2">Vote for<br><span class="lime">Actionbox</span> 🔥</div>
   <div class="lead" style="color:#ebe9e9">It takes 10 seconds and means a lot 🙏</div>
   <div class="url" style="color:#d0f500;font-size:68px">actionbox.tech/vote</div>
   <div style="border-top:3px solid #2e2e2e;padding-top:40px;display:flex;flex-direction:column;gap:20px">
     <div class="label" style="color:#9a979a">Try it first · no sign-up</div>
     <div class="url" style="font-size:56px">actionbox.tech/demo</div></div>
   <div class="grow"></div><div class="page" style="color:#9a979a">4/4</div></div>`,
];

const b = await chromium.launch({ channel: "msedge", headless: true });
async function render(list, w, h, name) {
  const p = await b.newPage({ viewport: { width: w, height: h }, deviceScaleFactor: 1 });
  for (let i = 0; i < list.length; i++) {
    await p.setContent(`<!doctype html><html><head><style>${css}.f{width:${w}px;height:${h}px}</style></head><body>${list[i]}</body></html>`, { waitUntil: "networkidle" });
    await p.evaluate(() => document.fonts.ready);
    await p.screenshot({ path: `${out}/${name}-${i + 1}.png` });
    // JPEG copy served from the site: Instagram's publishing API only takes public JPEG URLs.
    await p.screenshot({ path: `${pub}/${name}-${i + 1}.jpg`, type: "jpeg", quality: 92 });
    console.log(`${name}-${i + 1}.png`);
  }
  await p.close();
}
await render(story, 1080, 1920, "story");
await render(post, 1080, 1350, "post");
// Frame for the demo video (video is overlaid in the middle band, y 337..1012, by ffmpeg).
await render([`<div class="f" style="padding:64px 72px;gap:26px">${brand}
   <div class="h2" style="font-size:64px">Watch it burn the backlog ▶</div>
   <div class="grow"></div>
   <div style="display:flex;justify-content:space-between;align-items:baseline"><span class="label">Vote →</span><span class="url" style="font-size:56px">actionbox.tech/vote</span></div></div>`], 1080, 1350, "video-frame");
await b.close();

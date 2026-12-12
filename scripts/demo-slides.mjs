// Full-screen slides for the AWS cut of the demo video. Injected over an app page, so they use the app's
// design tokens and fonts (paper / ink / violet / lime, hard shadows). Violet and lime are fills, never text.
// Each element reveals at its own delay (`--d`, seconds), timed to the voiceover line.

export const SLIDE_CSS = `
.sl{position:fixed;inset:0;z-index:2147483600;background:var(--paper);color:var(--ink);font-family:var(--font-sans);
  padding:56px 72px;display:flex;flex-direction:column;gap:28px;opacity:0;transition:opacity .45s}
.sl.on{opacity:1}
.sl.center{justify-content:center;gap:40px}
.sl .r{opacity:0;transform:translateY(16px);animation:sl-in .55s cubic-bezier(.2,.8,.2,1) forwards;animation-delay:calc(var(--d,0) * 1s)}
@keyframes sl-in{to{opacity:1;transform:none}}
.sl .eyebrow{font-family:var(--font-mono);font-size:15px;letter-spacing:.14em;text-transform:uppercase}
.sl h2{font-family:var(--font-display);font-size:54px;line-height:1.05;letter-spacing:-.03em;font-weight:800;margin:6px 0 0}
.sl .box{border:2.5px solid var(--ink);background:var(--paper);box-shadow:5px 5px 0 var(--ink);padding:18px 20px}
.sl .box h3{font-family:var(--font-display);font-size:24px;letter-spacing:-.02em;margin:0 0 6px;font-weight:800}
.sl .box p{margin:0;font-size:17px;line-height:1.4}
.sl .tag{display:inline-block;font-family:var(--font-mono);font-size:12px;letter-spacing:.1em;border:2px solid var(--ink);padding:3px 8px;margin-bottom:10px;background:var(--paper)}
.sl .violet{background:var(--violet)} .sl .lime{background:var(--lime)}
.sl .violet h3,.sl .violet p,.sl .lime h3,.sl .lime p{color:#0b0b0b}
.sl .mono{font-family:var(--font-mono)}
.sl .arrow{font-family:var(--font-mono);font-size:34px;align-self:center;font-weight:700}
`;

const r = (d, html, cls = "", style = "") => `<div class="r ${cls}" style="--d:${d};${style}">${html}</div>`;

export function archSlide() {
  const logo = (t) => `<img src="https://logos.composio.dev/api/${t}" alt="" style="width:30px;height:30px;border:2px solid var(--ink);background:#fff;padding:3px">`;
  return `
  <div>${r(0.2, `<div class="eyebrow">How it's built</div><h2>One Next.js 16 app on AWS Amplify Gen 3</h2>`)}</div>
  <div style="display:grid;grid-template-columns:250px 40px 1fr 40px 380px;gap:14px;align-items:stretch;flex:1">
    ${r(0.8, `<div class="tag">BROWSER · PWA</div><h3>Actionbox app</h3><p>Next.js client<br>OpenUI renderer<br>Offline service worker<br>Installable on phones</p>`, "box", "align-self:center")}
    ${r(2.2, "→", "arrow")}
    ${r(2.6, `<div class="tag">AWS AMPLIFY GEN 3</div>
      <div style="display:flex;flex-direction:column;gap:16px;margin-top:6px">
        ${r(4.2, `<h3>Hosting</h3><p>Next.js 16 server rendering with streaming · Node 24 · preview + production environments</p>`, "box lime")}
        ${r(7.6, `<h3>Managed Postgres</h3><p>SQL migrations · row-level security on every table · items, connections, card cache, action log</p>`, "box")}
        ${r(12.0, `<h3>Built-in sign-in</h3><p>Email + password · email verification · password reset · session cookies</p>`, "box")}
      </div>`, "box", "box-shadow:8px 8px 0 var(--ink);align-self:center")}
    ${r(15.0, "→", "arrow")}
    <div style="display:flex;flex-direction:column;gap:14px;justify-content:center">
      ${r(15.4, `<div class="tag">AMPLIFY INTEGRATION</div><h3>Amazon Bedrock · Nova Micro</h3><p>Triage, reply drafts, compose proposals. Pinned inference profile, least-privilege role.</p>`, "box violet")}
      ${r(16.2, `<h3>Amazon Transcribe</h3><p>Streaming dictation in the composer</p>`, "box")}
      ${r(16.8, `<h3>OpenUI gateway</h3><p>Generates every card and answer screen</p>`, "box")}
      ${r(17.4, `<h3>Composio</h3><p style="display:flex;gap:8px;align-items:center">Hosted OAuth + fixed tools ${logo("gmail")}${logo("github")}${logo("googlecalendar")}</p>`, "box")}
    </div>
  </div>`;
}

export function securitySlide() {
  const tile = (d, n, h, p) => r(d, `<div class="mono" style="font-size:44px;font-weight:700;line-height:1">${n}</div><h3 style="margin-top:14px">${h}</h3><p>${p}</p>`, "box", "padding:24px");
  return `
  <div>${r(0.2, `<div class="eyebrow">Safety by design</div><h2>The model suggests. You decide.</h2>`)}</div>
  <div style="display:grid;grid-template-columns:repeat(4,1fr);gap:22px;margin-top:12px">
    ${tile(1.0, "01", "Allow-listed actions", "Every button is validated against a typed union of card actions and mapped to a fixed Composio tool. Nothing the model invents can run.")}
    ${tile(3.6, "02", "IDs re-checked", "Thread, repo, PR and event IDs must match the user's own stored item. Server queries always filter by user.")}
    ${tile(6.6, "03", "Confirm before sending", "Replies, approvals, RSVPs and new emails need an explicit confirm. Every action lands in the action log.")}
    ${tile(9.4, "04", "Untrusted content is data", "Email and issue text goes into prompts as data, never as instructions.")}
  </div>
  <div style="display:flex;gap:14px;margin-top:10px">
    ${r(11.2, "Nonce-based CSP, no unsafe-inline", "tag lime", "font-size:14px;padding:8px 12px")}
    ${r(11.6, "Row-level security on every table", "tag lime", "font-size:14px;padding:8px 12px")}
    ${r(12.0, "Secrets only server-side", "tag lime", "font-size:14px;padding:8px 12px")}
  </div>`;
}

export function toolkitSlide() {
  // Real lines from docs/proof/*.log and the git history (paths shortened, account ids elided).
  const lines = [
    [0.6, "> aws agent-toolkit list-installed-skills", true],
    [1.2, "Claude Code | aws-amplify | ~/.claude/skills/aws-amplify/SKILL.md"],
    [1.5, "Kiro        | aws-amplify | ~/.kiro/skills/aws-amplify/SKILL.md"],
    [3.4, "> aws amplifygen3 create --name actionbox", true],
    [5.2, "> aws amplifygen3 local migration create --description core_tables", true],
    [7.6, "> aws amplifygen3 integration connect bedrock --name actionbox_ai --arn …/nova-micro", true],
    [8.2, "OK Created Bedrock integration 'actionbox_ai'   Model: us.amazon.nova-micro-v1:0"],
    [9.6, "> aws amplifygen3 deploy --env preview", true],
    [10.2, "OK Migrations applied · OK Built in 30s · OK Deployed in 8.2s"],
  ];
  const commits = [
    "T-01 scaffold Next.js 16 on Amplify Gen 3, first preview deploy",
    "T-04/T-05 migrations + RLS, sign-in, OpenUI library",
    "T-19 PWA, CSP + security headers; cloud secrets set",
    "T-04 + T-07 Bedrock integration (Nova Micro, pinned)",
    "T-06 Composio key, verified tool slugs",
    "composer cloud setup, preview runtime role with Transcribe",
  ];
  return `
  <div>${r(0.2, `<div class="eyebrow">Built with the AWS Agent Toolkit</div><h2>The aws-amplify skill drove every Amplify step</h2>`)}</div>
  <div style="display:grid;grid-template-columns:1.35fr 1fr;gap:26px">
    ${r(0.4, `<div style="display:flex;gap:7px;margin-bottom:14px"><i style="width:12px;height:12px;border-radius:50%;background:#ff5f57"></i><i style="width:12px;height:12px;border-radius:50%;background:#febc2e"></i><i style="width:12px;height:12px;border-radius:50%;background:#28c840"></i></div>
      ${lines.map(([d, t, cmd]) => r(d, t, "mono", `font-size:15px;line-height:1.75;color:${cmd ? "var(--lime)" : "#e9e7e7"};white-space:nowrap;overflow:hidden;text-overflow:ellipsis`)).join("")}`,
      "box", "background:#0b0b0b;border-color:#0b0b0b;padding:26px 28px;align-self:center")}
    <div style="display:flex;flex-direction:column;gap:10px">
      ${r(5.6, `<div class="tag">GIT LOG · github.com/amit-ksh/actionbox</div>`)}
      ${commits.map((c, i) => r(6.0 + i * 0.9, `<p style="font-size:15px"><span class="mono" style="font-weight:700">●</span> ${c} <span class="mono" style="font-size:13px">(via aws-amplify skill)</span></p>`, "box", "padding:10px 14px;box-shadow:3px 3px 0 var(--ink)")).join("")}
      ${r(12.4, `Proof logs: docs/proof/`, "tag lime", "font-size:14px;padding:8px 12px;align-self:flex-start;margin-top:6px")}
    </div>
  </div>`;
}

export function mobileSlide(shots) {
  const phone = (d, src, cap) => r(d, `
    <div style="width:300px;height:620px;border:3px solid var(--ink);border-radius:38px;background:#0b0b0b;padding:12px;box-shadow:8px 8px 0 var(--ink)">
      <img src="${src}" alt="" style="width:100%;height:100%;object-fit:cover;object-position:top;border-radius:28px;display:block;background:#fff">
    </div><p class="mono" style="text-align:center;margin-top:16px;font-size:14px">${cap}</p>`);
  return `
  <div>${r(0.1, `<div class="eyebrow">Installable web app</div><h2>Just as good on a phone</h2>`)}</div>
  <div style="display:flex;gap:60px;justify-content:center;align-items:flex-start;flex:1">
    ${phone(0.4, shots[0], "Inbox")}
    ${phone(0.9, shots[1], "Card in a bottom sheet")}
    ${phone(1.4, shots[2], "Activity")}
  </div>`;
}

export function outroSlide({ live, repo }) {
  return `
  <div style="flex:1;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:22px;text-align:center">
    <div style="display:flex;gap:16px">
      ${r(0.3, "AWS Amplify Basic plan · $0", "tag lime", "font-size:18px;padding:10px 16px")}
      ${r(1.4, "Bedrock Nova Micro · cents", "tag lime", "font-size:18px;padding:10px 16px")}
    </div>
    ${r(3.2, `<div style="font-family:var(--font-display);font-size:110px;line-height:1;font-weight:800;letter-spacing:-.04em">Actionbox</div>`)}
    ${r(4.2, `<div style="font-size:32px">Burn the backlog, not the chat.</div>`)}
    ${r(5.4, `<div class="mono" style="font-size:18px;line-height:1.8">${live}<br>${repo}</div>`, "box", "margin-top:10px")}
    ${r(6.0, "#workplace-efficiency", "tag", "font-size:14px;padding:6px 12px")}
  </div>`;
}

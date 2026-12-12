// Generates the demo voiceover with ElevenLabs: one MP3 per scene plus video/vo/timings.json
// (scene lengths that scripts/record-demo.mjs uses, so the take lines up with the audio).
// Needs ELEVENLABS_API_KEY (or ELEVENLABS_KEY) in .env.local (a key with the "Text to Speech" permission). Never printed.
// Usage: node scripts/make-voiceover.mjs [--voice=<voice_id>] [--only=hook,pr]
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";

const env = Object.fromEntries(
  readFileSync(".env.local", "utf8").split(/\r?\n/).filter((l) => /^[A-Z0-9_]+=/.test(l)).map((l) => [l.slice(0, l.indexOf("=")), l.slice(l.indexOf("=") + 1).trim()]),
);
const key = process.env.ELEVENLABS_API_KEY ?? env.ELEVENLABS_API_KEY ?? env.ELEVENLABS_KEY;
if (!key) throw new Error("Set ELEVENLABS_API_KEY in .env.local (ElevenLabs > Developers > API keys, with Text to Speech access).");

const arg = (n) => process.argv.find((a) => a.startsWith(`--${n}=`))?.split("=")[1];
// --cut=aws: the AWS hackathon cut (video/aws/voiceover.json -> video/vo-aws/).
const cut = arg("cut");
const cfgPath = cut ? `video/${cut}/voiceover.json` : "video/voiceover.json";
const VO = cut ? `video/vo-${cut}` : "video/vo";
const cfg = JSON.parse(readFileSync(cfgPath, "utf8"));
const voice = arg("voice") ?? cfg.voice_id;
const only = arg("only")?.split(",");
const PAD = 0.6; // seconds of breathing room after each line

mkdirSync(VO, { recursive: true });
const timingsPath = `${VO}/timings.json`;
const timings = existsSync(timingsPath) ? JSON.parse(readFileSync(timingsPath, "utf8")) : {};

function duration(file, bytes) {
  try {
    const out = execFileSync("ffprobe", ["-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", file], { encoding: "utf8" });
    return Number(out.trim());
  } catch {
    return (bytes * 8) / 128_000; // mp3_44100_128 is constant bitrate
  }
}

for (const [i, s] of cfg.scenes.entries()) {
  if (only && !only.includes(s.id)) continue;
  const res = await fetch(`https://api.elevenlabs.io/v1/text-to-speech/${voice}?output_format=mp3_44100_128`, {
    method: "POST",
    headers: { "xi-api-key": key, "content-type": "application/json", accept: "audio/mpeg" },
    body: JSON.stringify({
      text: s.text,
      model_id: cfg.model_id,
      voice_settings: cfg.voice_settings,
      previous_text: cfg.scenes[i - 1]?.text,
      next_text: cfg.scenes[i + 1]?.text,
    }),
  });
  if (!res.ok) throw new Error(`ElevenLabs ${res.status} for "${s.id}": ${(await res.text()).slice(0, 300)}`);
  const buf = Buffer.from(await res.arrayBuffer());
  const file = `${VO}/${String(i + 1).padStart(2, "0")}-${s.id}.mp3`;
  writeFileSync(file, buf);
  const sec = duration(file, buf.length);
  timings[s.id] = Math.round((sec + PAD) * 10) / 10;
  console.log(`${file}  ${sec.toFixed(1)} s`);
}

writeFileSync(timingsPath, JSON.stringify(timings, null, 2) + "\n");
const total = Object.values(timings).reduce((a, b) => a + b, 0);
console.log(`timings -> ${timingsPath} (total ${total.toFixed(1)} s)`);

// One continuous track for the editor, when ffmpeg is installed.
try {
  const list = cfg.scenes.map((s, i) => `${VO}/${String(i + 1).padStart(2, "0")}-${s.id}.mp3`);
  const parts = [], filters = [];
  list.forEach((f, i) => {
    parts.push("-i", f);
    const pad = timings[cfg.scenes[i].id];
    filters.push(`[${i}:a]apad,atrim=0:${pad}[a${i}]`);
  });
  const fc = `${filters.join(";")};${list.map((_, i) => `[a${i}]`).join("")}concat=n=${list.length}:v=0:a=1[out]`;
  execFileSync("ffmpeg", ["-y", "-v", "error", ...parts, "-filter_complex", fc, "-map", "[out]", `${VO}/voiceover-full.mp3`]);
  console.log(`full track -> ${VO}/voiceover-full.mp3`, " (scene starts match the recording)");
} catch {
  console.log("ffmpeg not found: place the scene MP3s on the timeline at each scene's start.");
}

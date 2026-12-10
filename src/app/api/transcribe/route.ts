import { MAX_AUDIO_BYTES, MIN_AUDIO_BYTES, TRANSCRIBE_LANGS, TranscribeError, transcribePcm, type TranscribeLang } from "@/server/transcribe";
import { json, rateLimited, withUser } from "@/server/http";

export const dynamic = "force-dynamic";
export const maxDuration = 30;

const DEMO_TRANSCRIPT = "@gmail email Priya the Q1 deck link and ask her to review it by Friday";

/**
 * POST raw 16 kHz mono PCM16 (application/octet-stream, at most 60 s) ?lang=en-US|en-IN -> {text}.
 * Signed-in users only; 6 clips a minute. The transcript is only ever put in the command bar for review.
 */
export const POST = withUser(async (user, req) => {
  const url = new URL(req.url);
  const lang = (url.searchParams.get("lang") ?? "en-US") as TranscribeLang;
  if (!TRANSCRIBE_LANGS.includes(lang)) return json({ error: "Unsupported language." }, 400);
  if (!(req.headers.get("content-type") ?? "").startsWith("application/octet-stream")) return json({ error: "Send raw audio." }, 415);
  const declared = Number(req.headers.get("content-length") ?? "0");
  if (declared > MAX_AUDIO_BYTES) return json({ error: "That recording is longer than 60 seconds." }, 413);

  const wait = rateLimited(`transcribe:${user.id}`, 6, 60_000);
  if (wait) return json({ error: "Too many recordings in a short time. Wait a minute, then try again." }, 429, { "retry-after": String(wait) });

  const buf = new Uint8Array(await req.arrayBuffer());
  if (buf.byteLength > MAX_AUDIO_BYTES) return json({ error: "That recording is longer than 60 seconds." }, 413);
  if (buf.byteLength < MIN_AUDIO_BYTES || buf.byteLength % 2) return json({ error: "That recording is too short." }, 400);

  if (user.demo) {
    await new Promise((r) => setTimeout(r, 400));
    return json({ text: DEMO_TRANSCRIPT, simulated: true });
  }
  try {
    const text = await transcribePcm(buf, lang, { timeoutMs: 20_000 });
    return json({ text });
  } catch (err) {
    const e = err as TranscribeError;
    console.error("transcribe failed:", e.kind, String(e.message).slice(0, 200));
    if (e.kind === "timeout") return json({ error: "Transcription took too long. Try a shorter recording." }, 504);
    if (e.kind === "denied") return json({ error: "Speech to text isn't set up on this server yet." }, 503);
    return json({ error: "Couldn't transcribe that. Try again, or type it." }, 502);
  }
});

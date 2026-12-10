import "server-only";
import { StartStreamTranscriptionCommand, TranscribeStreamingClient, type AudioStream, type LanguageCode } from "@aws-sdk/client-transcribe-streaming";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { PCM_RATE } from "@/lib/audio";

// Speech to text with Amazon Transcribe Streaming. The browser uploads 16 kHz mono PCM16 (little endian);
// we stream it to Transcribe as AudioEvent chunks and keep only final results.
// Credentials: the deployment role (or the local AWS profile) via the default provider chain, never a key.

export const TRANSCRIBE_LANGS = ["en-US", "en-IN"] as const;
export type TranscribeLang = (typeof TRANSCRIBE_LANGS)[number];
export const MAX_AUDIO_SECONDS = 60;
export const MAX_AUDIO_BYTES = PCM_RATE * 2 * MAX_AUDIO_SECONDS;
export const MIN_AUDIO_BYTES = Math.round(PCM_RATE * 2 * 0.3);
/** 100 ms of audio per AudioEvent (Transcribe suggests 50-200 ms chunks). */
const CHUNK_BYTES = PCM_RATE * 2 * 0.1;

export const transcribeRegion = () => process.env.TRANSCRIBE_REGION || "us-east-1";

let _client: TranscribeStreamingClient | null = null;
function client() {
  if (!_client) _client = new TranscribeStreamingClient({ region: transcribeRegion(), credentials: fromNodeProviderChain() });
  return _client;
}

export class TranscribeError extends Error {
  constructor(message: string, public kind: "timeout" | "denied" | "upstream" = "upstream") {
    super(message);
  }
}

/** Splits PCM into AudioEvents. Sent as fast as Transcribe takes them (it accepts faster than real time). */
async function* audioEvents(pcm: Uint8Array, signal: AbortSignal): AsyncGenerator<AudioStream> {
  for (let i = 0; i < pcm.byteLength; i += CHUNK_BYTES) {
    if (signal.aborted) return;
    yield { AudioEvent: { AudioChunk: pcm.subarray(i, Math.min(i + CHUNK_BYTES, pcm.byteLength)) } };
  }
}

/** Transcribes one clip; resolves with the joined final transcript ("" for silence). Aborts after `timeoutMs`. */
export async function transcribePcm(pcm: Uint8Array, lang: TranscribeLang = "en-US", { timeoutMs = 20_000 } = {}): Promise<string> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await client().send(
      new StartStreamTranscriptionCommand({
        LanguageCode: lang as LanguageCode,
        MediaEncoding: "pcm",
        MediaSampleRateHertz: PCM_RATE,
        AudioStream: audioEvents(pcm, ctrl.signal),
      }),
      { abortSignal: ctrl.signal },
    );
    const finals: string[] = [];
    for await (const ev of res.TranscriptResultStream ?? []) {
      for (const r of ev.TranscriptEvent?.Transcript?.Results ?? []) {
        if (r.IsPartial) continue;
        const t = r.Alternatives?.[0]?.Transcript?.trim();
        if (t) finals.push(t);
      }
      if (ev.BadRequestException || ev.LimitExceededException || ev.InternalFailureException || ev.ServiceUnavailableException || ev.ConflictException) {
        throw new TranscribeError("Transcribe stream error");
      }
    }
    return finals.join(" ").replace(/\s+/g, " ").trim();
  } catch (err) {
    if (ctrl.signal.aborted) throw new TranscribeError("Transcription took too long", "timeout");
    if (err instanceof TranscribeError) throw err;
    const name = (err as { name?: string }).name ?? "";
    if (/AccessDenied|UnrecognizedClient|ExpiredToken|CredentialsProviderError/i.test(name)) throw new TranscribeError(`Transcribe access: ${name}`, "denied");
    throw new TranscribeError(`Transcribe failed: ${name || (err as Error).message}`.slice(0, 200));
  } finally {
    clearTimeout(timer);
  }
}

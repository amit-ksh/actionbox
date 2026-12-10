// Local check of Amazon Transcribe Streaming with a 16 kHz mono PCM16 WAV (prints the transcript only).
// Make a sample (PowerShell, Windows speech): see docs in the composer report, or record one.
// Usage (PowerShell):
//   $env:AWS_PROFILE="actionbox"; npx tsx --conditions=react-server scripts/check-transcribe.mts .shots/compose-sample.wav [en-US|en-IN]
import { readFileSync } from "node:fs";
import { transcribePcm, type TranscribeLang } from "../src/server/transcribe";

const file = process.argv[2] ?? ".shots/compose-sample.wav";
const lang = (process.argv[3] ?? "en-US") as TranscribeLang;
const wav = readFileSync(file);
// Find the "data" chunk of the RIFF file; check the format is 16 kHz, mono, 16-bit PCM.
const rate = wav.readUInt32LE(24), channels = wav.readUInt16LE(22), bits = wav.readUInt16LE(34);
if (rate !== 16000 || channels !== 1 || bits !== 16) throw new Error(`need 16 kHz mono 16-bit, got ${rate} Hz ${channels} ch ${bits}-bit`);
let off = 12;
while (off < wav.length - 8 && wav.toString("ascii", off, off + 4) !== "data") off += 8 + wav.readUInt32LE(off + 4);
const pcm = new Uint8Array(wav.subarray(off + 8, off + 8 + wav.readUInt32LE(off + 4)));
const t0 = Date.now();
const text = await transcribePcm(pcm, lang);
console.log(`audio ${(pcm.byteLength / 32000).toFixed(1)} s, ${lang}, transcribed in ${Date.now() - t0} ms`);
console.log(`transcript: ${JSON.stringify(text)}`);

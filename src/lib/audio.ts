// Browser microphone audio -> 16 kHz mono PCM16 (little endian), the format Amazon Transcribe Streaming takes.
// Pure code (no DOM), shared by the recorder and the unit tests.

export const PCM_RATE = 16_000;

/**
 * Streaming downsampler: feed Float32 frames at the device rate (44.1 or 48 kHz, sometimes 16 kHz),
 * get Int16 samples at 16 kHz. Each output sample averages the input samples it covers (a box filter,
 * enough to keep speech free of aliasing), and the fractional position carries over between chunks.
 */
export class Pcm16Downsampler {
  private readonly ratio: number;
  private t = 0; // input samples consumed so far
  private k = 0; // output samples produced so far
  private acc = 0; // sum and count of the input samples that make up the next output sample
  private accN = 0;

  constructor(public readonly inRate: number, public readonly outRate = PCM_RATE) {
    if (!(inRate > 0) || !(outRate > 0) || outRate > inRate) throw new Error(`Cannot resample ${inRate} Hz to ${outRate} Hz`);
    this.ratio = inRate / outRate;
  }

  push(input: Float32Array): Int16Array {
    const out = new Int16Array(Math.max(0, Math.floor((this.t + input.length) / this.ratio) - this.k + 1));
    let n = 0;
    let boundary = (this.k + 1) * this.ratio; // output k covers input samples up to this point
    for (let i = 0; i < input.length; i++) {
      this.acc += input[i];
      this.accN++;
      this.t++;
      if (this.t >= boundary - 1e-9) {
        out[n++] = toInt16(this.acc / this.accN);
        this.acc = 0;
        this.accN = 0;
        this.k++;
        boundary = (this.k + 1) * this.ratio;
      }
    }
    return out.subarray(0, n);
  }
}

export function toInt16(x: number) {
  const s = Math.max(-1, Math.min(1, Number.isFinite(x) ? x : 0));
  return s < 0 ? Math.round(s * 0x8000) : Math.round(s * 0x7fff);
}

/** One-shot helper: a whole Float32 buffer to 16 kHz PCM16. */
export function downsampleToPcm16(input: Float32Array, inRate: number, outRate = PCM_RATE): Int16Array {
  return new Pcm16Downsampler(inRate, outRate).push(input);
}

/** Root-mean-square level of a frame, 0..1, for the level meter. */
export function rms(frame: Float32Array) {
  let s = 0;
  for (let i = 0; i < frame.length; i++) s += frame[i] * frame[i];
  return frame.length ? Math.sqrt(s / frame.length) : 0;
}

/** Joins Int16 chunks into one little-endian byte buffer for upload. */
export function concatPcm(chunks: Int16Array[]): Uint8Array {
  const total = chunks.reduce((a, c) => a + c.length, 0);
  const out = new Int16Array(total);
  let o = 0;
  for (const c of chunks) { out.set(c, o); o += c.length; }
  // Int16Array uses the platform's byte order; every browser platform is little endian. Swap if not.
  const bytes = new Uint8Array(out.buffer);
  if (new Uint8Array(new Uint16Array([1]).buffer)[0] !== 1) for (let i = 0; i < bytes.length; i += 2) [bytes[i], bytes[i + 1]] = [bytes[i + 1], bytes[i]];
  return bytes;
}

export const pcmSeconds = (bytes: number) => bytes / (PCM_RATE * 2);

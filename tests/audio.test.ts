import { describe, expect, it } from "vitest";
import { concatPcm, downsampleToPcm16, Pcm16Downsampler, rms, toInt16 } from "@/lib/audio";

const sine = (hz: number, rate: number, seconds: number, amp = 0.5) => Float32Array.from({ length: Math.round(rate * seconds) }, (_, i) => amp * Math.sin((2 * Math.PI * hz * i) / rate));

describe("PCM downsampler", () => {
  it("produces 16 kHz from 48 kHz and 44.1 kHz", () => {
    expect(downsampleToPcm16(sine(440, 48_000, 1), 48_000).length).toBe(16_000);
    const n = downsampleToPcm16(sine(440, 44_100, 1), 44_100).length;
    expect(Math.abs(n - 16_000)).toBeLessThanOrEqual(1);
    expect(downsampleToPcm16(sine(440, 16_000, 0.5), 16_000).length).toBe(8_000);
  });
  it("gives the same output in chunks as in one go (state carries over)", () => {
    const input = sine(300, 44_100, 0.5);
    const whole = downsampleToPcm16(input, 44_100);
    const ds = new Pcm16Downsampler(44_100);
    const parts: Int16Array[] = [];
    for (let i = 0; i < input.length; i += 1000) parts.push(ds.push(input.subarray(i, i + 1000)));
    const joined = Int16Array.from(parts.flatMap((p) => [...p]));
    expect(joined).toEqual(whole);
  });
  it("keeps the signal: a 440 Hz tone keeps its level, and a 12 kHz tone above Nyquist is attenuated", () => {
    const level = (pcm: Int16Array) => Math.sqrt(pcm.reduce((a, s) => a + (s / 32768) ** 2, 0) / pcm.length);
    expect(level(downsampleToPcm16(sine(440, 48_000, 0.5), 48_000))).toBeGreaterThan(0.3);
    expect(level(downsampleToPcm16(sine(12_000, 48_000, 0.5), 48_000))).toBeLessThan(0.15);
  });
  it("clips and converts to int16, little endian bytes", () => {
    expect(toInt16(1.5)).toBe(32767);
    expect(toInt16(-2)).toBe(-32768);
    expect(toInt16(NaN)).toBe(0);
    const bytes = concatPcm([Int16Array.of(1, -2), Int16Array.of(256)]);
    expect([...bytes]).toEqual([1, 0, 254, 255, 0, 1]);
    expect(rms(Float32Array.of(0.5, -0.5))).toBeCloseTo(0.5);
  });
  it("refuses upsampling", () => {
    expect(() => new Pcm16Downsampler(8000)).toThrow();
  });
});

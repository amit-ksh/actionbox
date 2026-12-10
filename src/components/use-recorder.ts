"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { concatPcm, Pcm16Downsampler, PCM_RATE, rms } from "@/lib/audio";
import { onUnauthorized } from "@/lib/query";

export type RecStatus = "idle" | "starting" | "recording" | "uploading" | "denied" | "unsupported" | "nomic" | "error";
export type SpeechLang = "en-US" | "en-IN";
export const MAX_SECONDS = 60;

type Live = {
  stream: MediaStream;
  ctx: AudioContext;
  nodes: AudioNode[];
  ds: Pcm16Downsampler;
  chunks: Int16Array[];
  samples: number;
  level: number;
};

/** True when this browser can record and process microphone audio at all. */
export function canRecord() {
  if (typeof window === "undefined") return false;
  const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  return typeof navigator.mediaDevices?.getUserMedia === "function" && typeof AC === "function" && window.isSecureContext;
}

/**
 * Microphone -> 16 kHz mono PCM16 -> POST /api/transcribe -> onText(transcript).
 * Uses an AudioWorklet when it loads, else a ScriptProcessor. Stops by itself at 60 s.
 * Never sends anything but the audio, and the transcript only fills the command bar.
 */
export function useRecorder({ onText, lang }: { onText: (text: string) => void; lang: SpeechLang }) {
  const [status, setStatus] = useState<RecStatus>("idle");
  const [seconds, setSeconds] = useState(0);
  const [level, setLevel] = useState(0);
  const [message, setMessage] = useState<string | null>(null);
  const live = useRef<Live | null>(null);
  const tick = useRef<ReturnType<typeof setInterval> | null>(null);
  const onTextRef = useRef(onText);
  const langRef = useRef(lang);
  useEffect(() => {
    onTextRef.current = onText;
    langRef.current = lang;
  });

  const teardown = useCallback(() => {
    if (tick.current) clearInterval(tick.current);
    tick.current = null;
    const l = live.current;
    live.current = null;
    if (!l) return null;
    for (const n of l.nodes) {
      try { n.disconnect(); } catch { /* already disconnected */ }
      if ("port" in n) (n as AudioWorkletNode).port.onmessage = null;
      if ("onaudioprocess" in n) (n as ScriptProcessorNode).onaudioprocess = null;
    }
    for (const t of l.stream.getTracks()) t.stop();
    void l.ctx.close().catch(() => undefined);
    return l;
  }, []);

  useEffect(() => () => { teardown(); }, [teardown]);

  const upload = useCallback(async (l: Live) => {
    const bytes = concatPcm(l.chunks);
    if (bytes.byteLength < PCM_RATE * 2 * 0.3) {
      setStatus("error");
      setMessage("That was too short. Hold the mic a little longer, or type instead.");
      return;
    }
    setStatus("uploading");
    try {
      const res = await fetch(`/api/transcribe?lang=${encodeURIComponent(langRef.current)}`, {
        method: "POST",
        headers: { "content-type": "application/octet-stream" },
        body: bytes as unknown as BodyInit,
      });
      if (res.status === 401) { onUnauthorized(); return; }
      const j = (await res.json().catch(() => ({}))) as { text?: string; error?: string };
      if (!res.ok) throw new Error(j.error ?? "Couldn't transcribe that. Try again, or type it.");
      const text = (j.text ?? "").trim();
      if (!text) {
        setStatus("error");
        setMessage("I didn't catch any words. Try again, or type it.");
        return;
      }
      onTextRef.current(text);
      setStatus("idle");
      setMessage(null);
    } catch (e) {
      setStatus("error");
      setMessage(e instanceof TypeError ? "Couldn't reach Actionbox. Check your connection." : (e as Error).message);
    }
  }, []);

  const stop = useCallback(() => {
    const l = teardown();
    if (l) void upload(l);
  }, [teardown, upload]);

  const cancel = useCallback(() => {
    teardown();
    setStatus("idle");
    setMessage(null);
    setSeconds(0);
    setLevel(0);
  }, [teardown]);

  const start = useCallback(async () => {
    if (live.current) return;
    setMessage(null);
    setSeconds(0);
    setLevel(0);
    if (!canRecord()) {
      setStatus("unsupported");
      setMessage("This browser can't record audio here. Type your request instead.");
      return;
    }
    setStatus("starting");
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, echoCancellation: true, noiseSuppression: true, autoGainControl: true } });
    } catch (e) {
      const name = (e as DOMException).name;
      if (name === "NotAllowedError" || name === "SecurityError") {
        setStatus("denied");
        setMessage("Microphone access is blocked. Allow it in your browser's site settings, or type instead.");
      } else if (name === "NotFoundError" || name === "OverconstrainedError" || name === "NotReadableError") {
        setStatus("nomic");
        setMessage("No working microphone found. Type your request instead.");
      } else {
        setStatus("error");
        setMessage("Couldn't start the microphone. Type your request instead.");
      }
      return;
    }
    const AC = window.AudioContext ?? (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    const ctx = new AC();
    if (ctx.state === "suspended") await ctx.resume().catch(() => undefined);
    const l: Live = { stream, ctx, nodes: [], ds: new Pcm16Downsampler(ctx.sampleRate), chunks: [], samples: 0, level: 0 };
    live.current = l;
    const onFrame = (frame: Float32Array) => {
      if (live.current !== l) return;
      const out = l.ds.push(frame);
      l.chunks.push(out);
      l.samples += out.length;
      l.level = Math.min(1, rms(frame) * 4);
      if (l.samples >= MAX_SECONDS * PCM_RATE) stop();
    };
    const source = ctx.createMediaStreamSource(stream);
    const sink = ctx.createGain();
    sink.gain.value = 0; // keeps the graph pulling audio without playing anything back
    sink.connect(ctx.destination);
    l.nodes.push(source, sink);
    try {
      await ctx.audioWorklet.addModule("/pcm-worklet.js");
      const node = new AudioWorkletNode(ctx, "ab-pcm-tap", { numberOfInputs: 1, numberOfOutputs: 1, channelCount: 1 });
      node.port.onmessage = (ev: MessageEvent<Float32Array>) => onFrame(ev.data);
      source.connect(node).connect(sink);
      l.nodes.push(node);
    } catch {
      // No AudioWorklet (older browser, or blocked): the deprecated ScriptProcessor still works everywhere.
      const sp = ctx.createScriptProcessor(4096, 1, 1);
      sp.onaudioprocess = (ev) => onFrame(new Float32Array(ev.inputBuffer.getChannelData(0)));
      source.connect(sp).connect(sink);
      l.nodes.push(sp);
    }
    if (live.current !== l) return; // cancelled while the worklet loaded
    setStatus("recording");
    tick.current = setInterval(() => {
      setSeconds(Math.floor(l.samples / PCM_RATE));
      setLevel(l.level);
    }, 100);
  }, [stop]);

  return { status, seconds, level, message, start, stop, cancel, dismiss: () => { setMessage(null); setStatus("idle"); } };
}

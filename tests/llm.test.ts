import { afterEach, describe, expect, it, vi } from "vitest";
import { aiProvider, extractJson } from "@/server/llm";

describe("AI_PROVIDER switch", () => {
  afterEach(() => vi.unstubAllEnvs());
  const env = (v: Record<string, string>) => {
    for (const k of ["AI_PROVIDER", "THESYS_API_KEY", "BEDROCK_REGION"]) vi.stubEnv(k, v[k] ?? "");
  };

  it("defaults to the OpenUI gateway when THESYS_API_KEY is set, even with Bedrock connected", () => {
    env({ THESYS_API_KEY: "k", BEDROCK_REGION: "us-east-1" });
    expect(aiProvider()).toBe("openui");
  });
  it("falls back to Bedrock when only the integration is connected", () => {
    env({ BEDROCK_REGION: "us-east-1" });
    expect(aiProvider()).toBe("bedrock");
  });
  it("honours an explicit choice", () => {
    env({ AI_PROVIDER: "bedrock", THESYS_API_KEY: "k", BEDROCK_REGION: "us-east-1" });
    expect(aiProvider()).toBe("bedrock");
    env({ AI_PROVIDER: "openui", THESYS_API_KEY: "k", BEDROCK_REGION: "us-east-1" });
    expect(aiProvider()).toBe("openui");
  });
  it("returns null when nothing is configured", () => {
    env({});
    expect(aiProvider()).toBeNull();
  });
});

describe("extractJson", () => {
  it("reads bare, fenced and prefaced JSON", () => {
    expect(extractJson('{"a":1}')).toEqual({ a: 1 });
    expect(extractJson('```json\n{"a":[1,2]}\n```')).toEqual({ a: [1, 2] });
    expect(extractJson('Here you go:\n{"ok":true} hope that helps')).toEqual({ ok: true });
  });
  it("throws on prose without an object", () => {
    expect(() => extractJson("Index 0 is ok")).toThrow();
  });
});

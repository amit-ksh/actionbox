import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import type { LanguageModel } from "ai";

// Card rendering goes through the OpenUI gateway (it repairs streamed OpenUI Lang).
export const OPENUI_BASE_URL = "https://api.thesys.dev/v1";
export const openuiModelId = () => process.env.OPENUI_MODEL || "google/gemini-3.6-flash-free";

let _openui: ReturnType<typeof createOpenAI> | null = null;
export function openui() {
  if (!_openui) _openui = createOpenAI({ baseURL: OPENUI_BASE_URL, apiKey: process.env.THESYS_API_KEY ?? "" });
  return _openui;
}
export const openuiConfigured = () => Boolean(process.env.THESYS_API_KEY);
export const cardModel = (): LanguageModel => openui().chat(openuiModelId());

/**
 * Classification and drafts: Amazon Bedrock when the Amplify Bedrock integration is connected
 * (BEDROCK_REGION, credentials from the deployment's role), otherwise the OpenUI gateway's model.
 */
export function bedrockConfigured() {
  return Boolean(process.env.BEDROCK_REGION || process.env.AI_PROVIDER === "bedrock");
}

let _fast: { model: LanguageModel; provider: "bedrock" | "openui" } | null = null;
export function fastModel(): { model: LanguageModel; provider: "bedrock" | "openui" } | null {
  if (_fast) return _fast;
  if (bedrockConfigured()) {
    const bedrock = createAmazonBedrock({
      region: process.env.BEDROCK_REGION ?? process.env.AWS_REGION ?? "us-east-1",
      ...(process.env.BEDROCK_API_KEY && process.env.AI_PROVIDER === "bedrock"
        ? { apiKey: process.env.BEDROCK_API_KEY }
        : { credentialProvider: fromNodeProviderChain() }),
    });
    const id = process.env.BEDROCK_MODEL_ID || process.env.AI_MODEL_ID || "us.amazon.nova-micro-v1:0";
    return (_fast = { model: bedrock(id), provider: "bedrock" });
  }
  if (openuiConfigured()) return (_fast = { model: openui().chat(openuiModelId()), provider: "openui" });
  return null;
}

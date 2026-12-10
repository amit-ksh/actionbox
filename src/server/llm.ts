import "server-only";
import { createOpenAI } from "@ai-sdk/openai";
import { createAmazonBedrock } from "@ai-sdk/amazon-bedrock";
import { fromNodeProviderChain } from "@aws-sdk/credential-providers";
import { generateText, NoObjectGeneratedError, Output, type LanguageModel } from "ai";
import { z } from "zod";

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

export type AiProvider = "openui" | "bedrock";

/** Bedrock is usable when the Amplify Bedrock integration (actionbox_ai) injected BEDROCK_REGION. */
export const bedrockConfigured = () => Boolean(process.env.BEDROCK_REGION);

/**
 * Which provider runs classification and drafts. AI_PROVIDER=openui|bedrock picks explicitly;
 * unset, the OpenUI gateway wins when THESYS_API_KEY is set, else Bedrock if connected.
 * Bedrock uses the deployment's role credentials (or the local AWS profile), never an API key.
 */
export function aiProvider(): AiProvider | null {
  const want = process.env.AI_PROVIDER?.trim().toLowerCase();
  if (want === "openui") return openuiConfigured() ? "openui" : null;
  if (want === "bedrock") return "bedrock";
  if (openuiConfigured()) return "openui";
  if (bedrockConfigured()) return "bedrock";
  return null;
}

let _fast: { model: LanguageModel; provider: AiProvider } | null = null;
export function fastModel(): { model: LanguageModel; provider: AiProvider } | null {
  if (_fast) return _fast;
  const provider = aiProvider();
  if (provider === "bedrock") {
    const bedrock = createAmazonBedrock({
      region: process.env.BEDROCK_REGION ?? process.env.AWS_REGION ?? "us-east-1",
      credentialProvider: fromNodeProviderChain(),
    });
    const id = process.env.BEDROCK_MODEL_ID || process.env.AI_MODEL_ID || "us.amazon.nova-micro-v1:0";
    return (_fast = { model: bedrock(id), provider });
  }
  if (provider === "openui") return (_fast = { model: openui().chat(openuiModelId()), provider });
  return null;
}

let _composer: { model: LanguageModel; provider: AiProvider; id: string } | null = null;
/**
 * The composer (intent -> proposal) always runs on Amazon Bedrock, whatever AI_PROVIDER says, through the
 * Amplify Bedrock integration (BEDROCK_REGION, BEDROCK_MODEL_ID) and the role or local profile credentials.
 * Only when Bedrock is not connected does it fall back to the OpenUI gateway. Null when neither is configured.
 */
export function composerModel(): { model: LanguageModel; provider: AiProvider; id: string } | null {
  if (_composer) return _composer;
  if (bedrockConfigured()) {
    const bedrock = createAmazonBedrock({ region: process.env.BEDROCK_REGION, credentialProvider: fromNodeProviderChain() });
    const id = process.env.BEDROCK_MODEL_ID || process.env.AI_MODEL_ID || "us.amazon.nova-micro-v1:0";
    return (_composer = { model: bedrock(id), provider: "bedrock", id });
  }
  if (openuiConfigured()) return (_composer = { model: openui().chat(openuiModelId()), provider: "openui", id: openuiModelId() });
  return null;
}
/** Test hook: forget the cached composer model (env changes between tests). */
export const resetComposerModel = () => { _composer = null; };

/** Pulls the first JSON object out of model text (bare, fenced in ```json, or after a preamble). */
export function extractJson(text: string): unknown {
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const src = fenced ? fenced[1] : text;
  const start = src.indexOf("{");
  const end = src.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("no JSON object in model output");
  return JSON.parse(src.slice(start, end + 1));
}

/**
 * Structured output that works on both providers. Bedrock honours Output.object (tool mode).
 * The OpenUI gateway ignores OpenAI json_schema response_format and answers in prose, so there
 * the schema goes into the instructions and the reply is extracted and Zod-parsed.
 */
export async function generateObject<S extends z.ZodType>(args: {
  fm: { model: LanguageModel; provider: AiProvider };
  schema: S;
  instructions: string;
  prompt: string;
  maxOutputTokens: number;
  abortSignal: AbortSignal;
}): Promise<z.infer<S>> {
  const { fm, schema, instructions, prompt, maxOutputTokens, abortSignal } = args;
  if (fm.provider === "bedrock") {
    try {
      const { output } = await generateText({ model: fm.model, output: Output.object({ schema }), instructions, prompt, maxOutputTokens, abortSignal });
      return output as z.infer<S>;
    } catch (err) {
      if (NoObjectGeneratedError.isInstance(err) && err.text) return schema.parse(extractJson(err.text));
      throw err;
    }
  }
  const jsonSchema = JSON.stringify(z.toJSONSchema(schema));
  const { text } = await generateText({
    model: fm.model,
    instructions: `${instructions}\n\nRespond with ONLY one JSON object that matches this JSON Schema. No prose, no markdown fences.\n${jsonSchema}`,
    prompt,
    maxOutputTokens,
    abortSignal,
  });
  return schema.parse(extractJson(text));
}

import { generateText } from "ai";
import { fastModel, openuiModelId } from "@/server/llm";
import { json, withUser } from "@/server/http";

export const dynamic = "force-dynamic";

/** T-07 check: one tiny generateText(fastModel) call, reporting the provider AI_PROVIDER selected. Signed-in users only. */
export const GET = withUser(async () => {
  const fm = fastModel();
  if (!fm) return json({ ok: false, error: "No model configured" }, 503);
  const setting = process.env.AI_PROVIDER || "auto";
  const model = fm.provider === "openui" ? openuiModelId() : process.env.BEDROCK_MODEL_ID || process.env.AI_MODEL_ID || "us.amazon.nova-micro-v1:0";
  const t0 = Date.now();
  try {
    const { text } = await generateText({ model: fm.model, prompt: "Reply with exactly: ok", maxOutputTokens: 10, abortSignal: AbortSignal.timeout(15_000) });
    return json({ ok: true, provider: fm.provider, setting, model, text: text.trim().slice(0, 20), ms: Date.now() - t0 });
  } catch (err) {
    return json({ ok: false, provider: fm.provider, setting, model, error: (err as Error).message.slice(0, 300) }, 502);
  }
}, { allowDemo: false });

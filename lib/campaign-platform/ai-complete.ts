import { narrativeResponseFormat } from "./narrative-schema";
import type { Session } from "./store";
import type { CampaignRef } from "./access-model";
import type { ChatMsg } from "./assistant";
export async function complete(system: string, messages: ChatMsg[],actor:Session,ref?:CampaignRef, maxTokens = 700, factIds?: string[]): Promise<string | null> {
  const key = process.env.OPENAI_API_KEY;
  if (key) {
    const r = await fetch("https://api.openai.com/v1/chat/completions", { method: "POST", headers: { authorization: `Bearer ${key}`, "content-type": "application/json" },
      body: JSON.stringify({ model: process.env.OPENAI_MODEL || "gpt-4o-mini", temperature: 0.3, max_tokens: maxTokens, ...(maxTokens > 700 ? { response_format: narrativeResponseFormat(factIds ?? []) } : {}), messages: [{ role: "system", content: system }, ...messages] }) });
    const j = await r.json().catch(() => ({})); return r.ok ? (j.choices?.[0]?.message?.content ?? null) : null;
  }
  const secret = process.env.PORTAL_WRITE_SECRET; if (!secret) return null;
  const url = process.env.ENGAGE_CAMPAIGN_URL || "https://engage.catapultfr.com/api/campaign-platform";
  const r = await fetch(url, { method: "POST", cache: "no-store", headers: { authorization: `Bearer ${secret}`, "content-type": "application/json" }, body: JSON.stringify({ action: "assist", system, messages, actor, ref, purpose: maxTokens > 700 ? "draft" : undefined, factIds: maxTokens > 700 ? factIds : undefined }) });
  const j = await r.json().catch(() => ({})); if(maxTokens > 700)console.log(JSON.stringify({cpDraftTransport:{stage:"engage_response",status:r.status,hasText:typeof j.text==="string"&&!!j.text.trim()}})); return r.ok && typeof j.text === "string" ? j.text : null;
}


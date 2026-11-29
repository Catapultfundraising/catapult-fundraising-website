import "server-only";
import { NextRequest, NextResponse } from "next/server";
import type { PortalClient } from "@/lib/portal-v2/clients";
import { boundedJson, parseAssistantRequest, type AssistantRequest } from "./protocol";
import { answerDashboardQuestion } from "./service.server";

type Reply = { answer: string; limited: boolean };
export function dashboardAssistantRoute(
  client: PortalClient,
  authenticated: (req: NextRequest) => Promise<boolean>,
  answer: (client: PortalClient, body: AssistantRequest) => Promise<Reply> = answerDashboardQuestion,
) {
  const json = (body: object, status = 200) => NextResponse.json(body, { status, headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  return { POST: async (req: NextRequest) => {
    // Route-owned client and its existing validator; middleware alone is not authorization.
    if (!await authenticated(req)) return json({ error: "Sign in to this dashboard to Ask CAT." }, 401);
    if (req.headers.get("origin") !== new URL(req.url).origin ||
      req.headers.get("content-type")?.split(";")[0].trim().toLowerCase() !== "application/json") return json({ error: "Same-origin JSON required." }, 400);
    let body: AssistantRequest | null;
    try { body = parseAssistantRequest(await boundedJson(req)); } catch { return json({ error: "Send a question of at most 2,000 characters and a short chat history." }, 400); }
    if (!body) return json({ error: "Invalid CAT question. Clear chat and try again." }, 400);
    try {
      const reply = await answer(client, body);
      if (!await authenticated(req)) return json({ error: "Dashboard access expired. Reload and sign in." }, 401);
      return json(reply);
    } catch {
      // Never expose SQL/provider errors, record values or secrets.
      return json({ error: "The current complete dashboard view is unavailable. Reload the dashboard and try again. CAT has not changed anything." }, 503);
    }
  } };
}

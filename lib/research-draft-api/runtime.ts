import { NextRequest } from "next/server";
import { handle, type Dependencies } from "./handler";
import { draftBlobStore } from "./blob-store";
/** Read-only reuse of existing PDF owners. No HTTP call, no profile save, no mail. */
async function render(type: "individual" | "foundation", data: Record<string, any>) {
  const owner = type === "individual"
    ? await import("@/app/api/research-pdf/route")
    : await import("@/app/api/research-pdf-foundation/route");
  return owner.POST(new NextRequest("https://www.catapultfr.com/api/research-pdf", {
    method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data),
  }));
}
export function runtimeDependencies(): Dependencies {
  return {
    enabled: process.env.RESEARCH_DRAFT_API_ENABLED === "true",
    keys: process.env.RESEARCH_DRAFT_API_KEYS,
    render,
    // The API and opt-in human-owner bridge share this exact atomic ledger.
    ...(process.env.RESEARCH_DRAFT_API_ENABLED === "true" ? { store: draftBlobStore() } : {}),
  };
}
export { handle };

import "server-only";
import type { CampaignStore } from "./store";
import { createScreeningExecution, screeningRunnerAuthorized } from "./screening-runtime.server";
/** Dedicated machine endpoint: no caller-selected account, campaign, IDs,
 * configuration or retry loop. Each admitted invocation advances at most one. */
export async function screeningRunner(req: Request, store: () => Promise<Pick<CampaignStore,"screening">>, options: {
  secret?: () => string | undefined; execution?: typeof createScreeningExecution;
} = {}): Promise<Response> {
  const headers = { "cache-control": "no-store" };
  const reply = (status: number, body: object) => Response.json(body, { status, headers });
  if (!screeningRunnerAuthorized(req.headers.get("authorization"), (options.secret ?? (() => process.env.LAUNCH_SCREENING_RUNNER_SECRET))()))
    return reply(401, { error: "Unauthorized" });
  if (new URL(req.url).search || (await req.text()) !== "") return reply(400, { error: "No screening input is accepted." });
  try {
    const { activation, coordinator } = (options.execution ?? createScreeningExecution)(await store());
    if (!activation || !activation.allowSearch) return reply(503, { state: "disabled" });
    const result = await coordinator.tick(activation.actor, activation.ref) as { state?: string; status?: string };
    const state = result.state ?? result.status;
    return reply(200, { state: typeof state === "string" && ["paused","busy","complete","running","review-required","no-match","stale","recovery-required"].includes(state) ? state : "settled" });
  } catch {
    // No provider messages, credential-bearing URLs or prospect data in output.
    // A conflict can be a winning concurrent claim: never pause it here.
    return reply(503, { state: "unconfirmed", notice: "Reload saved progress. Reconcile uncertain original requests; do not resubmit." });
  }
}

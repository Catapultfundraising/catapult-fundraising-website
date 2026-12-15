import "server-only";
import { createHash, timingSafeEqual } from "node:crypto";
import { AccessError, validCampaignId, type Principal, type CampaignRef } from "./access-model";
import type { CampaignStore } from "./store";
import { ScreeningCoordinator } from "./screening-coordinator.server";
import { createScreeningTransport } from "./screening-transport.server";
import { EngageStore } from "./engage-store";

export const SCREENING_PACKAGE_SETTING = "LAUNCH_SCREENING_RUNTIME_PACKAGE";
export const SCREENING_ORIGIN = "https://catapult-fundraising-website-git-campai-5c33c6-wwwcatapultfrcom.vercel.app";
export const SCREENING_BACKEND_ORIGIN = "https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app";
type Runtime = { environment?: string; branch?: string; release?: string; origin?: string; backendUrl?: string; durable?: boolean };
export type ScreeningActivation = {
  kind: "launch-screening-runtime-v1"; actor: Principal; ref: CampaignRef;
  websiteRelease: string; backendRelease: string; websiteOrigin: string; backendOrigin: string;
  issuedAt: number; expiresAt: number; batchId: string; requestCount: number; requestSetDigest: string;
  allowSearch: boolean; allowRead: boolean;
};
const obj = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: object, keys: string[]) => Object.keys(v).sort().join("|") === keys.slice().sort().join("|");
const match = (v: unknown, re: RegExp): v is string => typeof v === "string" && re.test(v);
const epoch = (v: unknown): v is number => Number.isSafeInteger(v) && Number(v) > 0 && Number(v) <= 8640000000000000;
const id = (v: unknown) => match(v, /^[0-9a-f]{20}$/);
export function validScreeningActivation(v: unknown): v is ScreeningActivation {
  return obj(v) && exact(v, ["kind","actor","ref","websiteRelease","backendRelease","websiteOrigin","backendOrigin",
    "issuedAt","expiresAt","batchId","requestCount","requestSetDigest","allowSearch","allowRead"]) &&
    v.kind === "launch-screening-runtime-v1" &&
    obj(v.actor) && exact(v.actor, ["email","tenantId"]) &&
    match(v.actor.email, /^[^\s@<>\x00-\x1f\x7f]+@[^\s@<>\x00-\x1f\x7f]+\.[^\s@<>\x00-\x1f\x7f]+$/) &&
    v.actor.email.length <= 254 && v.actor.email === v.actor.email.toLowerCase() &&
    match(v.actor.tenantId, /^[a-z0-9-]{2,64}$/) &&
    obj(v.ref) && exact(v.ref, ["tenantId","id"]) && match(v.ref.tenantId, /^[a-z0-9-]{2,64}$/) &&
    typeof v.ref.id === "string" && validCampaignId(v.ref.id) &&
    match(v.websiteRelease, /^[0-9a-f]{40}$/) && match(v.backendRelease, /^[0-9a-f]{40}$/) &&
    v.websiteOrigin === SCREENING_ORIGIN && v.backendOrigin === SCREENING_BACKEND_ORIGIN &&
    epoch(v.issuedAt) && epoch(v.expiresAt) && v.expiresAt > v.issuedAt && v.expiresAt - v.issuedAt <= 3600000 &&
    id(v.batchId) && Number.isSafeInteger(v.requestCount) && Number(v.requestCount) > 0 && Number(v.requestCount) <= 5000 &&
    match(v.requestSetDigest, /^[0-9a-f]{64}$/) &&
    typeof v.allowSearch === "boolean" && typeof v.allowRead === "boolean" && (v.allowSearch || v.allowRead);
}
function canonical(v: unknown): string {
  if (Array.isArray(v)) return `[${v.map(canonical).join(",")}]`;
  if (!obj(v)) return JSON.stringify(v);
  return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
}
/** Offline artifact authoring, not a signature or permission installer. */
export function sealScreeningActivation(v: unknown): string {
  if (!validScreeningActivation(v)) throw Error("invalid-screening-activation");
  return canonical(v);
}
/** Binds the complete immutable request inventory without oversized env values.
 * Include all non-null request IDs in the saved batch, not just visible rows. */
export function screeningRequestSet(ids: string[]) {
  if (!ids.length || ids.length > 5000 || !ids.every(id) || new Set(ids).size !== ids.length) throw Error("invalid-screening-request-set");
  return { requestCount: ids.length, requestSetDigest: createHash("sha256").update(JSON.stringify(ids.slice().sort())).digest("hex") };
}
export function readScreeningActivation(raw: unknown, runtime: Runtime, now: number): ScreeningActivation | null {
  try {
    if (typeof raw !== "string" || Buffer.byteLength(raw) > 4096) return null;
    const a: unknown = JSON.parse(raw);
    if (!validScreeningActivation(a) || raw !== canonical(a) || !epoch(now) || now < a.issuedAt || now >= a.expiresAt ||
      runtime.environment !== "preview" || runtime.branch !== "campaign-platform-slice" || runtime.release !== a.websiteRelease ||
      runtime.origin !== a.websiteOrigin || runtime.backendUrl !== `${a.backendOrigin}/api/campaign-platform` || runtime.durable !== true) return null;
    return a;
  } catch { return null; }
}
export function screeningServerRuntime(): Runtime {
  return { environment: process.env.VERCEL_ENV, branch: process.env.VERCEL_GIT_COMMIT_REF, release: process.env.VERCEL_GIT_COMMIT_SHA,
    origin: process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
    backendUrl: process.env.ENGAGE_CAMPAIGN_URL, durable: !!process.env.PORTAL_WRITE_SECRET && process.env.CP_STORE !== "memory" };
}
export function screeningRunnerAuthorized(header: string | null, secret: string | undefined): boolean {
  if (!secret || secret.length < 32 || secret.length > 256 || !header || header.length > 300) return false;
  const hash = (s: string) => createHash("sha256").update(s).digest();
  return timingSafeEqual(hash(header), hash(`Bearer ${secret}`));
}
/** No defaults grant runtime permission. The package is installed independently
 * in server-only branch-scoped Preview settings, never from a browser/campaign.
 * Existing backend entitlement/ACL/transaction owners are unchanged.
 * Expiry/release checks run again after awaited validation at the wire edge. */
export function createScreeningExecution(store: Pick<CampaignStore,"screening">, options: {
  raw?: () => unknown; runtime?: () => Runtime; now?: () => number; key?: () => string | undefined; fetcher?: typeof fetch;
  pinnedStore?: (backendRelease: string) => Pick<CampaignStore,"screening">;
} = {}) {
  const raw = options.raw ?? (() => process.env.LAUNCH_SCREENING_RUNTIME_PACKAGE);
  const runtime = options.runtime ?? screeningServerRuntime, now = options.now ?? Date.now;
  const activation = readScreeningActivation(raw(), runtime(), now());
  const off = new ScreeningCoordinator(store);
  if (!activation) return { activation: null, coordinator: off };
  const original = sealScreeningActivation(activation);
  const check = () => {
    const current = readScreeningActivation(raw(), runtime(), now());
    if (!current || sealScreeningActivation(current) !== original)
      throw new AccessError("unavailable","Screening approval ended or changed. Any existing reservation is retained; reconcile its original ID before continuing.");
  };
  // Secret lookup is server-only and occurs only after complete package checks.
  const key = (options.key ?? (() => process.env.LAUNCH_DS_PREVIEW_API_KEY))();
  if (!key || key.length > 200) return { activation: null, coordinator: off };
  const executionStore = options.pinnedStore ? options.pinnedStore(activation.backendRelease) : new EngageStore(activation.backendRelease);
  const transport = createScreeningTransport({ enabled: true, allowPaidSubmission: activation.allowSearch, apiKey: key, fetcher: options.fetcher });
  let approvedIds = new Set<string>();
  const allowed = (actor: Principal, ref: CampaignRef) => {
    check();
    if (actor.email !== activation.actor.email || actor.tenantId !== activation.actor.tenantId ||
      ref.tenantId !== activation.ref.tenantId || ref.id !== activation.ref.id)
      throw new AccessError("denied","This account or campaign is not approved for this screening run.");
  };
  const providerCheck = (id: string, paid: boolean) => {
    check();
    if (!approvedIds.has(id) || (paid ? !activation.allowSearch : !activation.allowRead))
      throw new AccessError("denied","This original screening request or provider operation is not approved.");
  };
  // Finish is exempt from local-window checks so an in-flight result or
  // ambiguous wire-edge refusal can retain its consumed durable reservation.
  const scoped: Pick<CampaignStore,"screening"> = { screening: async (actor, command) => {
    if (command.op !== "finish") allowed(actor, command.ref);
    else if (actor.email !== activation.actor.email || actor.tenantId !== activation.actor.tenantId ||
      command.ref.tenantId !== activation.ref.tenantId || command.ref.id !== activation.ref.id)
      throw new AccessError("denied","Screening receipt scope changed.");
    if (["bulkResume","bulkNext","claim","validate"].includes(command.op)) {
      const view = await executionStore.screening(actor, { op: "bulkList", ref: command.ref }) as { batch: { id: string; items: { requestId: string | null }[] } | null };
      allowed(actor, command.ref);
      if (view.batch?.id !== activation.batchId) throw new AccessError("conflict","The approved screening plan changed. Pause and review it before continuing.");
      const ids = view.batch.items.flatMap(i => i.requestId ? [i.requestId] : []);
      const inventory = screeningRequestSet(ids);
      if (inventory.requestCount !== activation.requestCount || inventory.requestSetDigest !== activation.requestSetDigest)
        throw new AccessError("conflict","The approved screening request inventory changed.");
      approvedIds = new Set(ids);
    }
    if ((command.op === "claim" || command.op === "validate") && !approvedIds.has(command.id ?? ""))
      throw new AccessError("denied","This screening request is outside the approved saved plan.");
    return executionStore.screening(actor, command);
  }};
  return { activation, coordinator: new ScreeningCoordinator(scoped, {
    enabled: true, allowPaidSubmission: activation.allowSearch, allowStoredRead: activation.allowRead,
    provider: { submit: async (id, input) => { providerCheck(id, true); return transport.submit(id, input); },
      readStored: async id => { providerCheck(id, false); return transport.readStored(id); } },
  }) };
}

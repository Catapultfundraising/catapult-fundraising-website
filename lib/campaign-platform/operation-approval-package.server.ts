import "server-only";
import { createHash } from "node:crypto";
import type { OperationApproval, OperationRuntime } from "./operation-policy";
import type { SurveyDeliveryApproval } from "./survey-delivery-policy.server";
import type { CheckoutApproval } from "./checkout-policy.server";

export const OPERATION_PACKAGE_SETTING = "LAUNCH_PREVIEW_OPERATION_PACKAGE";
export const WEBSITE_OPERATION_ORIGIN = "https://catapult-fundraising-website-git-campai-5c33c6-wwwcatapultfrcom.vercel.app";
export const BACKEND_OPERATION_ORIGIN = "https://catapult-calling-git-feat-campaign-plat-4954ab-wwwcatapultfrcom.vercel.app";
const KIND = "catapult-launch-preview-operation-v1";
type Approval = SurveyDeliveryApproval | CheckoutApproval;
type Envelope = { kind: typeof KIND; approval: Approval; digest: string };
const object = (v: unknown): v is Record<string, unknown> => !!v && typeof v === "object" && !Array.isArray(v);
const exact = (v: object, keys: string[]) => Object.keys(v).sort().join("|") === keys.slice().sort().join("|");
const match = (v: unknown, pattern: RegExp): v is string => typeof v === "string" && pattern.test(v);
const hex = (v: unknown, length: number) => match(v, new RegExp(`^[a-f0-9]{${length}}$`));
const identity = (v: unknown) => match(v, /^[A-Za-z0-9_-]{1,120}$/);
const epoch = (v: unknown): v is number => typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v <= 8640000000000000;
/** Deliberately one exact, finite purpose. No arrays, coercion, caller prices,
 * provider endpoints, extra recipients, recurring billing or hosting authority. */
function validApproval(v: unknown): v is Approval {
  if (!object(v)) return false;
  const shared = ["purpose", "actor", "ref", "issuedAt", "expiresAt", "websiteRelease", "backendRelease", "websiteOrigin", "backendOrigin", "requestId"];
  if (!exact(v, [...shared, ...(v.purpose === "survey-test-send" ? ["mailKey"] : ["account", "setupPrice", "remoteTrainingPrice", "commands", "remoteTraining"])]) ||
    !object(v.actor) || !exact(v.actor, ["email", "tenantId"]) ||
    !match(v.actor.email, /^[^\s@<>\x00-\x1f\x7f]{1,200}@[^\s@<>\x00-\x1f\x7f]{1,100}\.[^\s@<>\x00-\x1f\x7f]{1,60}$/) ||
    v.actor.email.length > 254 || v.actor.email !== v.actor.email.toLowerCase() || !identity(v.actor.tenantId) ||
    !object(v.ref) || !exact(v.ref, ["tenantId", "id"]) || !identity(v.ref.tenantId) || !identity(v.ref.id) ||
    !epoch(v.issuedAt) || !epoch(v.expiresAt) || v.expiresAt <= v.issuedAt || v.expiresAt - v.issuedAt > 600_000 ||
    !hex(v.websiteRelease, 40) || !hex(v.backendRelease, 40) ||
    v.websiteOrigin !== WEBSITE_OPERATION_ORIGIN || v.backendOrigin !== BACKEND_OPERATION_ORIGIN) return false;
  if (v.purpose === "survey-test-send") return hex(v.requestId, 20) && hex(v.mailKey, 64);
  return v.purpose === "checkout-test" && hex(v.requestId, 64) &&
    match(v.account, /^acct_[A-Za-z0-9]{1,96}$/) && match(v.setupPrice, /^price_[A-Za-z0-9]{1,96}$/) &&
    match(v.remoteTrainingPrice, /^price_[A-Za-z0-9]{1,96}$/) && v.setupPrice !== v.remoteTrainingPrice && v.remoteTraining === false &&
    Array.isArray(v.commands) && v.commands.length > 0 && v.commands.length <= 4 &&
    new Set(v.commands).size === v.commands.length &&
    v.commands.every(c => typeof c === "string" && ["history","create","status","confirm"].includes(c));
}
function canonical(v: unknown): string {
  if (!object(v)) return JSON.stringify(v);
  return `{${Object.keys(v).sort().map(k => `${JSON.stringify(k)}:${canonical(v[k])}`).join(",")}}`;
}
const digest = (approval: Approval) => createHash("sha256").update(canonical(approval)).digest("hex");

/** Offline authoring only: all pins/identities/window supplied independently.
 * This does NOT install permission, discover a session, read keys or send. */
export function sealOperationApproval(value: unknown): string {
  if (!validApproval(value)) throw Error("invalid-operation-approval");
  const envelope: Envelope = { kind: KIND, approval: value, digest: digest(value) };
  const raw = canonical(envelope);
  if (Buffer.byteLength(raw, "utf8") > 4096) throw Error("operation-package-too-large");
  return raw;
}

/** The digest is an artifact identity/corruption check, NOT a signature. Trust
 * comes only from separately approved installation in the exact project's
 * server-only Preview/branch environment via Vercel's secure settings.
 * Never accept this package from requests, cookies, campaigns or URL fields. */
export function readOperationApproval(raw: unknown, purpose: OperationApproval["purpose"], side: "website" | "backend",
  runtime: OperationRuntime, now: number): Approval | null {
  try {
    if (typeof raw !== "string" || !raw || Buffer.byteLength(raw, "utf8") > 4096) return null;
    const envelope: unknown = JSON.parse(raw);
    if (!object(envelope) || !exact(envelope, ["kind", "approval", "digest"]) || envelope.kind !== KIND ||
      !validApproval(envelope.approval) || !hex(envelope.digest, 64) ||
      envelope.digest !== digest(envelope.approval) || raw !== canonical(envelope)) return null;
    const a = envelope.approval;
    if (a.purpose !== purpose || !epoch(now) || now < a.issuedAt || now >= a.expiresAt ||
      runtime.environment !== "preview" ||
      runtime.branch !== (side === "website" ? "campaign-platform-slice" : "feat/campaign-platform-store") ||
      runtime.release !== (side === "website" ? a.websiteRelease : a.backendRelease) ||
      runtime.origin !== (side === "website" ? a.websiteOrigin : a.backendOrigin)) return null;
    // Fresh snapshot per read; consumers retain their pre/post-await comparisons.
    return structuredClone(a);
  } catch { return null; }
}

/** No fallback flag, alias-derived approval, default actor or future self-SHA.
 * Missing, malformed, foreign-runtime or expired authority is always null.
 * Env removal does NOT revoke old deployments: immediate disable is a separate
 * operational HOLD. The fixed deadline remains the guaranteed time bound. */
export function serverOperationApproval(purpose: OperationApproval["purpose"], side: "website" | "backend"): Approval | null {
  return readOperationApproval(process.env.LAUNCH_PREVIEW_OPERATION_PACKAGE, purpose, side, {
    environment: process.env.VERCEL_ENV, branch: process.env.VERCEL_GIT_COMMIT_REF,
    release: process.env.VERCEL_GIT_COMMIT_SHA,
    origin: process.env.VERCEL_BRANCH_URL ? `https://${process.env.VERCEL_BRANCH_URL}` : undefined,
  }, Date.now());
}

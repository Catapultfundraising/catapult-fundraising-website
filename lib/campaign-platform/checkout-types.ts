// Launch TEST ledger only. Never consulted for live paid access, screening, PIR or hosting.
import { LAUNCH_OFFER } from "./sales-catalog";
export const TEST_SETUP_CENTS = LAUNCH_OFFER.setup * 100;
export const TEST_REMOTE_CENTS = LAUNCH_OFFER.training.remote * 100;
export type TestCheckout = {
  id: string; key: string; by: string; at: number; remoteTraining: boolean; amountCents: number;
  account: string; setupPrice: string; trainingPrice: string | null;
  state: "creating" | "open" | "unconfirmed" | "confirmed";
  sessionId: string | null; url: string | null; confirmedAt: number | null;
  eventIds: string[];
  entitlement: null | { mode: "test"; guidedSetup: true; remoteTraining: boolean };
};
const exact = (v: object, keys: string[]) => Object.keys(v).sort().join("|") === keys.sort().join("|");
export function validTestCheckouts(v: unknown): v is TestCheckout[] {
  if (!Array.isArray(v) || v.length > 100) return false;
  const ids = new Set(), keys = new Set(), sessions = new Set(), events = new Set();
  return v.every(r => {
    if (!r || !exact(r, ["id","key","by","at","remoteTraining","amountCents","account","setupPrice","trainingPrice","state","sessionId","url","confirmedAt","eventIds","entitlement"]) ||
      typeof r.id !== "string" || !/^[a-f0-9]{64}$/.test(r.id) || ids.has(r.id) ||
      typeof r.key !== "string" || !/^[a-f0-9]{64}$/.test(r.key) || keys.has(r.key) ||
      typeof r.by !== "string" || r.by.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.by) ||
      !Number.isSafeInteger(r.at) || r.at <= 0 || typeof r.remoteTraining !== "boolean" ||
      r.amountCents !== TEST_SETUP_CENTS + (r.remoteTraining ? TEST_REMOTE_CENTS : 0) ||
      typeof r.account !== "string" || !/^acct_[A-Za-z0-9]+$/.test(r.account) ||
      typeof r.setupPrice !== "string" || !/^price_[A-Za-z0-9]+$/.test(r.setupPrice) ||
      (r.remoteTraining ? typeof r.trainingPrice !== "string" || !/^price_[A-Za-z0-9]+$/.test(r.trainingPrice) : r.trainingPrice !== null) ||
      !["creating","open","unconfirmed","confirmed"].includes(r.state) || !Array.isArray(r.eventIds) || r.eventIds.length > 100 ||
      !r.eventIds.every((e: unknown) => typeof e === "string" && /^evt_[A-Za-z0-9]+$/.test(e) && !events.has(e) && (events.add(e), true))) return false;
    if (r.sessionId !== null && (typeof r.sessionId !== "string" || !/^cs_test_[A-Za-z0-9]+$/.test(r.sessionId) || sessions.has(r.sessionId))) return false;
    if (r.url !== null) { try { if (typeof r.url !== "string") return false; const u = new URL(r.url); if (u.protocol !== "https:" || u.hostname !== "checkout.stripe.com" || u.username || u.password || u.port || r.url.length > 2048) return false; } catch { return false; } }
    if (r.state === "creating" && (r.sessionId !== null || r.url !== null) ||
      r.state === "open" && (!r.sessionId || !r.url) ||
      r.state === "confirmed" && (!r.sessionId || !Number.isSafeInteger(r.confirmedAt) || r.confirmedAt < r.at ||
        !r.entitlement || !exact(r.entitlement, ["mode","guidedSetup","remoteTraining"]) || r.entitlement.mode !== "test" ||
        r.entitlement.guidedSetup !== true || r.entitlement.remoteTraining !== r.remoteTraining) ||
      r.state !== "confirmed" && (r.confirmedAt !== null || r.entitlement !== null || r.eventIds.length !== 0)) return false;
    ids.add(r.id); keys.add(r.key); if (r.sessionId) sessions.add(r.sessionId); return true;
  });
}

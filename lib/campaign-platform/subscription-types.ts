// Launch subscription TEST source candidate. No live entitlement or runtime activation.
import { LAUNCH_OFFER } from "./sales-catalog";
export const SUBSCRIPTION_TERMS = Object.freeze({
  version: "2026-12-05-approved", discountPercent: 20, discountAppliesTo: "subscription-only",
  cancellation: "paid-period-end", unusedPrepaidRefund: false, downloadDays: 30,
  annualRenewal: "explicit-only", automaticMonthlyConversion: false,
});
export type Plan = "standard" | "hosted";
export type Cadence = "monthly" | "prepaid12";
export type Interval = { start: number; end: number };
export type SubscriptionSelection = { plan: Plan; cadence: Cadence };
export const subscriptionCents = (s: SubscriptionSelection) => {
  if (!s || !["standard", "hosted"].includes(s.plan) || !["monthly", "prepaid12"].includes(s.cadence))
    throw Error("invalid-subscription-offer");
  const monthly = LAUNCH_OFFER.monthly[s.plan] * 100;
  return s.cadence === "monthly" ? monthly : monthly * 12 * 80 / 100;
};
export type BillingSnapshot = {
  session: string; customer: string; subscription: string | null; settlement: string | null;
  status: "pending" | "active" | "past-due" | "ended" | "refund-dispute";
  coverage: Interval | null; cancelAt: number | null;
};
export type MonetaryFact = {
  resource:string; kind:"invoice"|"payment"|"charge"|"refund"|"dispute"; links:string[];
  status:string; amountCents:number; paidCents:number; discountCents:0; taxCents:0; refundedCents:number; disputedCents:number|null; currency:"usd"; created:number; coverage:Interval|null;
};
export function validMonetaryFact(f:unknown):f is MonetaryFact {
  if(!exactKeys(f,["resource","kind","links","status","amountCents","paidCents","discountCents","taxCents","refundedCents","disputedCents","currency","created","coverage"])||
    typeof f.kind!=="string"||!["invoice","payment","charge","refund","dispute"].includes(f.kind)||
    !providerId(f.resource,({invoice:"in",payment:"pi",charge:"ch",refund:"re",dispute:"dp"} as Record<string,string>)[f.kind])||
    !Array.isArray(f.links)||f.links.length<1||f.links.length>6||new Set(f.links).size!==f.links.length||
    !f.links.every((s:unknown)=>typeof s==="string"&&/^(?:cus|sub|in|pi|ch)_[A-Za-z0-9]+$/.test(s)&&s.length<=160)||
    typeof f.status!=="string"||!["draft","open","paid","uncollectible","void","succeeded","pending","failed","canceled",
      "captured","refunded","disputed","warning_needs_response","warning_under_review","warning_closed","needs_response","under_review","won","lost"].includes(f.status)||
    !Number.isSafeInteger(f.amountCents)||f.amountCents<0||f.amountCents>100000000||
    !Number.isSafeInteger(f.paidCents)||f.paidCents<0||f.paidCents>f.amountCents||f.discountCents!==0||f.taxCents!==0||
    f.disputedCents!==null&&(!Number.isSafeInteger(f.disputedCents)||f.disputedCents<0||f.disputedCents>f.amountCents)||
    !Number.isSafeInteger(f.refundedCents)||f.refundedCents<0||f.refundedCents>f.amountCents||
    f.currency!=="usd"||!positiveEpoch(f.created)||f.coverage!==null&&!validInterval(f.coverage))return false;
  return true;
}
export type SubscriptionRow = SubscriptionSelection & {
  id: string; key: string; by: string; createdAt: number; amountCents: number;
  terms: typeof SUBSCRIPTION_TERMS.version; account: string; price: string;
  activationRule: "settled-provider-invoice" | "explicit-prepaid-calendar";
  prepaidInterval: Interval | null;
  creation: "creating" | "open" | "unconfirmed"; session: string | null; url: string | null;
  cancel: "none" | "claim" | "unconfirmed" | "scheduled";
  observations: { at: number; snapshot: BillingSnapshot }[];
  events: { id: string; digest: string }[];
  money?: MonetaryFact[];
  receipts?: {at:number;eventId:string|null;facts:number[]}[];
  unresolved?: {id:string;digest:string;at:number;stage:"provider-reconciliation"}[];
};
export type SubscriptionHistory = { kind: "launch-subscriptions-test-v1"; version: 1; rows: SubscriptionRow[] };
export const exactKeys = (v: unknown, keys: string[]): v is Record<string, any> =>
  !!v && typeof v === "object" && !Array.isArray(v) && Object.keys(v).sort().join("|") === keys.slice().sort().join("|");
export const positiveEpoch = (v: unknown): v is number =>
  typeof v === "number" && Number.isSafeInteger(v) && v > 0 && v <= 8640000000000000;
export const providerId = (v: unknown, prefix: string): v is string =>
  typeof v === "string" && v.length <= 160 && new RegExp(`^${prefix}_[A-Za-z0-9]+$`).test(v);
export const hexId = (v: unknown): v is string => typeof v === "string" && /^[a-f0-9]{64}$/.test(v);
export const validInterval = (v: unknown): v is Interval =>
  exactKeys(v, ["start", "end"]) && positiveEpoch(v.start) && positiveEpoch(v.end) && v.end > v.start;
// No guessed February29 rollover. Such an anchor remains unavailable pending an explicit rule.
export function validPrepaidInterval(v: unknown): v is Interval {
  if (!validInterval(v)) return false;
  const a = new Date(v.start), b = new Date(v.end);
  return b.getUTCFullYear() === a.getUTCFullYear() + 1 &&
    a.toISOString().slice(4) === b.toISOString().slice(4);
}
export function validSnapshot(s: unknown, row: SubscriptionRow): s is BillingSnapshot {
  if (!exactKeys(s, ["session","customer","subscription","settlement","status","coverage","cancelAt"]) ||
    !providerId(s.session,"cs_test") || row.session !== null && s.session !== row.session ||
    !providerId(s.customer,"cus") || (row.cadence === "monthly" ? !providerId(s.subscription,"sub") : s.subscription !== null) ||
    !["pending","active","past-due","ended","refund-dispute"].includes(s.status) ||
    (s.coverage !== null && !validInterval(s.coverage)) ||
    (s.settlement !== null && !providerId(s.settlement, row.cadence === "monthly" ? "in" : "pi")) ||
    (s.cancelAt !== null && !positiveEpoch(s.cancelAt)) || (s.coverage === null) !== (s.settlement === null) ||
    s.status === "active" && s.coverage === null) return false;
  if (s.coverage && row.cadence === "prepaid12" && JSON.stringify(s.coverage) !== JSON.stringify(row.prepaidInterval)) return false;
  return true;
}
export function validSubscriptionHistory(v: unknown): v is SubscriptionHistory {
  if (!exactKeys(v, ["kind","version","rows"]) || v.kind !== "launch-subscriptions-test-v1" ||
    v.version !== 1 || !Array.isArray(v.rows) || v.rows.length < 1 || v.rows.length > 100) return false;
  const ids = new Set(), keys = new Set(), sessions = new Set(), events = new Set(), subscriptions = new Set();
  return v.rows.every((r: unknown) => {
    if (!exactKeys(r, ["id","key","by","createdAt","amountCents","terms","account","price","plan","cadence","activationRule",
      "prepaidInterval","creation","session","url","cancel","observations","events",...(Object.prototype.hasOwnProperty.call(r,"money")?["money"]:[]),...(Object.prototype.hasOwnProperty.call(r,"receipts")?["receipts"]:[]),...(Object.prototype.hasOwnProperty.call(r,"unresolved")?["unresolved"]:[])]) ||
      !hexId(r.id) || !hexId(r.key) || ids.has(r.id) || keys.has(r.key) ||
      typeof r.by !== "string" || r.by.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.by) ||
      !positiveEpoch(r.createdAt) || !["standard","hosted"].includes(r.plan) || !["monthly","prepaid12"].includes(r.cadence) ||
      r.amountCents !== subscriptionCents(r as SubscriptionRow) || r.terms !== SUBSCRIPTION_TERMS.version ||
      r.activationRule !== (r.cadence === "monthly" ? "settled-provider-invoice" : "explicit-prepaid-calendar") ||
      !providerId(r.account,"acct") || !providerId(r.price,"price") ||
      (r.cadence === "monthly" ? r.prepaidInterval !== null : !validPrepaidInterval(r.prepaidInterval)) ||
      !["creating","open","unconfirmed"].includes(r.creation) || !["none","claim","unconfirmed","scheduled"].includes(r.cancel) ||
      r.session !== null && (!providerId(r.session,"cs_test") || sessions.has(r.session)) ||
      r.creation === "open" && (!r.session || !r.url) ||
      r.creation !== "open" && (r.session !== null || r.url !== null) ||
      !Array.isArray(r.observations) || r.observations.length > 500 ||
      !Array.isArray(r.events) || r.events.length > 500 ||
      r.money!==undefined&&(!Array.isArray(r.money)||!r.money.length||r.money.length>5000||!r.money.every(validMonetaryFact)||
        new Set(r.money.map((f:MonetaryFact)=>JSON.stringify(f))).size!==r.money.length)) return false;
    if (r.url !== null) {
      try { const u = new URL(r.url); if (typeof r.url !== "string" || r.url.length > 2048 || u.origin !== "https://checkout.stripe.com" || u.username || u.password) return false; }
      catch { return false; }
    }
    let last = r.createdAt, subscription: string | null = null, customer: string | null = null;
    const settlements = new Map<string,string>();
    for (const o of r.observations) {
      if (!exactKeys(o, ["at","snapshot"]) || !positiveEpoch(o.at) || o.at < last ||
        !validSnapshot(o.snapshot, r as SubscriptionRow) || r.session !== o.snapshot.session ||
        customer !== null && customer !== o.snapshot.customer ||
        subscription !== null && subscription !== o.snapshot.subscription) return false;
      customer = o.snapshot.customer; subscription = o.snapshot.subscription; last = o.at;
      if (o.snapshot.settlement) {
        const interval = JSON.stringify(o.snapshot.coverage), old = settlements.get(o.snapshot.settlement);
        if (old && old !== interval) return false;
        settlements.set(o.snapshot.settlement, interval);
      }
    }
    if (subscription && subscriptions.has(subscription)) return false;
    if (subscription) subscriptions.add(subscription);
    for (const e of r.events) {
      if (!exactKeys(e, ["id","digest"]) || !providerId(e.id,"evt") || !hexId(e.digest) || events.has(e.id)) return false;
      events.add(e.id);
    }
    if(r.unresolved!==undefined&&(!Array.isArray(r.unresolved)||!r.unresolved.length||r.unresolved.length>500||
      new Set(r.unresolved.map((e:{id:string})=>e.id)).size!==r.unresolved.length||
      !r.unresolved.every((e:unknown)=>exactKeys(e,["id","digest","at","stage"])&&providerId(e.id,"evt")&&hexId(e.digest)&&
        positiveEpoch(e.at)&&e.at>=r.createdAt&&e.stage==="provider-reconciliation"&&
        !r.events.some((done:{id:string;digest:string})=>done.id===e.id&&done.digest!==e.digest))))return false;
    if(r.receipts!==undefined){
      if(!Array.isArray(r.receipts)||!r.receipts.length||r.receipts.length>1000)return false;
      let at=r.createdAt;
      for(const receipt of r.receipts){
        if(!exactKeys(receipt,["at","eventId","facts"])||!positiveEpoch(receipt.at)||receipt.at<at||
          receipt.eventId!==null&&(!providerId(receipt.eventId,"evt")||!r.events.some((e:{id:string})=>e.id===receipt.eventId))||
          !Array.isArray(receipt.facts)||receipt.facts.length>20||new Set(receipt.facts).size!==receipt.facts.length||
          !receipt.facts.every((n:unknown)=>typeof n==="number"&&Number.isSafeInteger(n)&&n>=0&&n<(r.money?.length??0)))return false;
        at=receipt.at;
      }
    }
    ids.add(r.id); keys.add(r.key); if (r.session) sessions.add(r.session); return true;
  });
}
export type SubscriptionProjection = {
  state: "pending" | "paid-active" | "cancellation-pending" | "ended" | "download-only" | "past-due" | "reconciliation";
  service: boolean; download: boolean; hostingEligible: boolean; serviceEnd: number | null; downloadUntil: number | null;
};
export function fundedIntervals(row:SubscriptionRow):Interval[]{
  return [...row.observations.flatMap(o=>o.snapshot.coverage?[o.snapshot.coverage]:[]),
    ...(row.money??[]).flatMap(f=>(f.kind==="invoice"&&f.status==="paid"||f.kind==="payment"&&f.status==="succeeded")&&f.coverage?[f.coverage]:[])];
}
export function projectSubscription(row: SubscriptionRow, now: number): SubscriptionProjection {
  const denied: SubscriptionProjection = {state:"pending",service:false,download:false,hostingEligible:false,serviceEnd:null,downloadUntil:null};
  const last = row.observations[row.observations.length - 1]?.snapshot;
  if (row.creation !== "open")
    return {...denied,state:"reconciliation"};
  if (!last) return denied;
  // Past-due/dispute/contradictory outcomes have no approved access policy in this slice.
  if ((row.money??[]).some(f=>f.kind==="refund"||f.kind==="dispute"||f.refundedCents>0)||row.observations.some(o=>o.snapshot.status === "refund-dispute")) return {...denied,state:"reconciliation"};
  if (last.status === "past-due") return {...denied,state:"past-due"};
  const intervals = fundedIntervals(row);
  const current = intervals.find(i => now >= i.start && now < i.end);
  const end = intervals.filter(i=>i.start<=now).reduce((n,i) => Math.max(n,i.end),0) || null;
  if (current && last.status !== "ended") return {state:row.cancel === "claim" || row.cancel === "unconfirmed" ? "reconciliation" :
    last.cancelAt !== null || row.cancel === "scheduled" ? "cancellation-pending" : "paid-active",
    service:true,download:true,hostingEligible:row.plan === "hosted",serviceEnd:current.end,downloadUntil:current.end + 30*86400000};
  if (current && last.status === "ended") return {...denied,state:"reconciliation"};
  const until = end === null ? null : end + 30*86400000;
  return {...denied,state:end !== null && now >= end && now < until! ? "download-only" : end !== null && now >= end ? "ended" : "pending",
    download:end !== null && now >= end && now < until!,serviceEnd:end,downloadUntil:until};
}
// Pure operation helper. The reviewed rollout getter remains default-disabled.
export function subscriptionAllows(p: SubscriptionProjection, operation: "service" | "download" | "hosting"): boolean {
  return operation === "download" ? p.download : operation === "hosting" ? p.service && p.hostingEligible : p.service;
}

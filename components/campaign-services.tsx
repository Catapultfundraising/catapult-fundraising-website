"use client";
import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import type { TenantRecord } from "@/lib/campaign-platform/tenant";
import type { ServiceRequest } from "@/lib/campaign-platform/services-model";
import { CampaignSubscription } from "@/components/campaign-subscription";
import { CampaignTestCheckout } from "@/components/campaign-test-checkout";
import { CampaignTraining } from "@/components/campaign-training";
type ListedRequest = Omit<ServiceRequest, "binding" | "dispatch" | "result" | "externalOrderId" | "eventIds" | "surveyEmail"> & {
  sourceCurrent: boolean; quoteDigest: string | null; binding: null | { service: string; verified: boolean };
  result: null | { summary: string; survey: NonNullable<ServiceRequest["result"]>["survey"]; reviewedAt: number; bytes: number };
  surveyEmail?: null | { status: "prepared" | "sending" | "unconfirmed" | "accepted"; preparedBy: string; preparedAt: number; acceptedAt: number | null;
    draft: { to: string; from: string; replyTo: string; subject: string; text: string } };
};
const button = "rounded border px-3 py-2 text-sm disabled:opacity-40";
const input = "mt-1 block w-full min-w-0 max-w-full rounded border p-2";
export type PirIntakeTarget = { tenantId: string; campaignId: string; cptid: number; recordKey: string; nonce: number };
type PirFields = Record<"city" | "state" | "relationship" | "address" | "employer" | "notes", string>;
/** Copy supplied facts only. Engagement labels preserve the original value, including "No". */
export function prospectPirDefaults(campaign: TenantRecord, person: NonNullable<TenantRecord["constituents"]>[number]): PirFields {
  const p = person.profile ?? {};
  const identityKey = person.recordKey ?? (p.id || person.name).trim().toLowerCase();
  const edit = campaign.edits?.[identityKey];
  const money = (value: number) => value.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: 2 });
  const labeled = (fields: [string, string][]) => fields.filter(([, value]) => value?.trim()).map(([label, value]) => `${label}: ${value}`).join("\n");
  return {
    city: p.city ?? "", state: person.state || p.state || "",
    address: [p.addr1, p.addr2, p.zip].filter(Boolean).join(", "),
    employer: [p.bizName, p.bizPos].filter(Boolean).join(" · "),
    relationship: labeled([["Special interest / involvement", p.interest], ["Board membership", p.board], ["Volunteer", p.volunteer], ["Membership", p.member], ["Event attendance", p.attendee]]),
    notes: [
      labeled([["Salutation", p.salutation], ["Primary name (as supplied)", [p.title,p.first,p.middle,p.last,p.suffix].filter(Boolean).join(" ")], ["Birthdate / age", p.birth], ["Spouse", [p.sTitle,p.sFirst,p.sMiddle,p.sLast,p.sSuffix].filter(Boolean).join(" ")],
        ["Personal email", p.email], ["Home phone", p.homePhone], ["Cell phone", p.cell], ["Business address", [p.bizAddr1,p.bizAddr2,p.bizCity,p.bizState,p.bizZip].filter(Boolean).join(", ")],
        ["Business email", p.bizEmail], ["Business phone", p.bizPhone], ["Contact preferences", p.dnc],
        ["Annual giving (as supplied)", p.annual], ["Lifetime gift count", p.count], ["First gift amount (as supplied)", p.firstAmt], ["First gift date", p.firstDate],
        ["Last gift amount (as supplied)", p.lastAmt], ["Last gift date", p.lastDate], ["Lifetime giving (as supplied)", p.lifetime], ["Largest gift amount (as supplied)", p.largestAmt], ["Largest gift date", p.largestDate]]),
      labeled([["Saved campaign stage", edit?.stage ?? ""], ["Primary solicitor", edit?.solicitor ?? ""], ["Secondary solicitor", edit?.solicitor2 ?? ""],
        ["Saved manual ask (not a commitment)", edit?.ask !== undefined ? money(edit.ask) : ""],
        ["Lifetime giving", person.lifetime !== undefined ? money(person.lifetime) : ""], ["Largest gift", person.largest !== undefined ? money(person.largest) : ""],
        ["Screening evidence", person.ds ? `${person.ds.source}; rating ${person.ds.rating}; capacity ${money(person.ds.capacity)}; match ${person.ds.confidence}. Capacity is not willingness; screening horizon may differ from this campaign.` : ""]]),
      ...campaign.gifts.filter(g => g.donor === person.name).map(g => `${g.kind === "gift" ? "Campaign cash received" : "Campaign outstanding pledge"}: ${money(g.amount)}${g.date ? ` (${g.date})` : ""}`),
      ...(campaign.notes?.[identityKey] ?? []).map(n => `${n.date} · ${n.kind}${n.by ? ` · ${n.by}` : ""}: ${n.note}`),
    ].filter(Boolean).join("\n\n"),
  };
}
/** Saved intake, not a service dispatch or payment screen. Live bridge is deliberately absent. */
export function CampaignServicesPanel({ campaign, onDenied, pirTarget }: { campaign: TenantRecord; onDenied: () => void; pirTarget?: PirIntakeTarget | null }) {
  const [requests, setRequests] = useState<ListedRequest[] | null>(null), [person, setPerson] = useState("");
  const [personKey, setPersonKey] = useState("");
  const [drawer, setDrawer] = useState<"pir" | "survey" | null>(null);
  const prospectSelect = useRef<HTMLSelectElement>(null);
  const pirEntry = useRef<HTMLButtonElement>(null), surveyEntry = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef<HTMLButtonElement | null>(null);
  const handledTarget = useRef<PirIntakeTarget | null>(null);
  const pirDrafts = useRef<Record<string, PirFields>>({});
  const [message, setMessage] = useState("No service request is sent and no credits or payment are spent here.");
  const [busy, setBusy] = useState(false), epoch = useRef(0);
  const writable = campaign.access?.role !== "viewer", administrator = campaign.access?.role === "administrator";
  useEffect(() => () => { epoch.current++; }, []);
  useEffect(() => {
    if (!pirTarget || handledTarget.current === pirTarget || !writable || pirTarget.tenantId !== campaign.access?.tenantId || pirTarget.campaignId !== campaign.id) return;
    const prospect = campaign.constituents?.find(p => p.cptid === pirTarget.cptid && p.recordKey === pirTarget.recordKey && !p.excluded);
    if (!prospect) return;
    handledTarget.current = pirTarget;
    setPerson(String(prospect.cptid)); setPersonKey(prospect.recordKey!);
    setMessage(`Prepare a PIR intake for ${prospect.name}. Saving is not an order and sends nothing.`);
    returnFocus.current = pirEntry.current;
    setDrawer("pir");
  }, [pirTarget, writable, campaign.id, campaign.access?.tenantId, campaign.constituents]);
  const ref = { tenantId: campaign.access?.tenantId, id: campaign.id };
  const selected = campaign.constituents?.find(p => p.cptid === Number(person) && p.recordKey === personKey && !p.excluded);
  const draftKey = `${campaign.access?.tenantId}/${campaign.id}/${person}/${personKey}`;
  const defaults = selected ? (pirDrafts.current[draftKey] ?? prospectPirDefaults(campaign, selected)) : null;
  const rememberDraft = (form: HTMLFormElement) => {
    const data = new FormData(form);
    pirDrafts.current[draftKey] = Object.fromEntries(["city","state","relationship","address","employer","notes"].map(key => [key, String(data.get(key) ?? "")])) as PirFields;
  };
  async function run(command: Record<string, unknown>, delivery = false) {
    const ticket = ++epoch.current, live = () => ticket === epoch.current; setBusy(true);
    async function call(c: Record<string, unknown>) {
      const r = await fetch(delivery && c.op === "send" ? "/api/campaign-platform/survey-delivery" : "/api/campaign-platform/services", { method: "POST", cache: "no-store",
        headers: { "content-type": "application/json" }, body: JSON.stringify(delivery && c.op === "send" ? { ref, id: c.id, confirmed: true } : { ...c, ref }) });
      const j = await r.json().catch(() => ({}));
      if (!live()) return null;
      if (r.status === 401 || r.status === 403) { setRequests(null); onDenied(); return null; }
      if (!r.ok) throw Error(typeof j.error === "string" ? j.error : "Service intake could not be confirmed. Reload history before retrying.");
      return j;
    }
    try {
      const response = await call(command); if (!live() || response === null) return;
      const list = command.op === "list" ? response : await call({ op: "list" }); if (!live() || list === null) return;
      setRequests(list.requests); setMessage(command.op === "list" ? "Saved service history loaded." :
        command.op === "send" ? "Provider acceptance recorded. Inbox delivery, a quote and service work are not confirmed." :
        command.op === "prepareSurveyEmail" ? "Email handoff prepared for info@catapultfr.com · NOT SENT. Review the saved message below. Delivery is not activated." :
        command.op === "authorize" ? "Exact scope and quote approved. No order, payment or credit spend was dispatched." :
        command.op === "cancel" ? "Prepared intake cancelled. No refund or external cancellation was assumed." :
        "Intake saved to your campaign account, not sent. No order, credits, payment or service work was dispatched.");
    } catch (error) { if (live()) { setRequests(null); setMessage((error as Error).message); } }
    finally { if (live()) setBusy(false); }
  }
  if (!campaign.access) return null;
  return <div className="mx-auto max-w-7xl px-6 py-3">
    <nav aria-label="Research and survey quotes" className="flex flex-wrap items-center gap-2 text-sm">
      <span className="mr-1 font-semibold">Research &amp; survey quotes</span>
      <button type="button" ref={pirEntry} className={button} onClick={() => { returnFocus.current = pirEntry.current; setMessage("No service request is sent and no credits or payment are spent here."); setDrawer("pir"); }}>{writable ? "Request PIR" : "PIR history"}</button>
      <button type="button" ref={surveyEntry} className={button} onClick={() => { returnFocus.current = surveyEntry.current; setMessage("Your survey quote request is saved only when you choose Save. Nothing is sent to Catapult from this preview."); setDrawer("survey"); }}>{writable ? "Request survey quote" : "Survey quote history"}</button>
      <span className="text-[rgb(var(--ink))]/60">Saved intake · not sent</span>
    </nav>
    {campaign.access.subscription?.managed&&!campaign.access.subscription.service&&<p role="status" className="my-3 border-l-2 border-[rgb(var(--brass))] p-3">
      {campaign.access.subscription.download?"This campaign is in its download-only window. Editing, CAT and hosting are unavailable.":"Billing-only view. Campaign data is not loaded because service and download access have ended or require billing review."} Administrators can still review billing below.</p>}
    <CampaignSubscription key={`subscription:${ref.tenantId}/${ref.id}`} campaign={campaign} onDenied={onDenied} />
    <CampaignTestCheckout key={`checkout:${ref.tenantId}/${ref.id}`} campaign={campaign} onDenied={onDenied} />
    <CampaignTraining key={`training:${ref.tenantId}/${ref.id}`} campaign={campaign} onDenied={onDenied} />
    <DialogPrimitive.Root open={drawer !== null} onOpenChange={open => { if (!open) setDrawer(null); }}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[85] bg-[rgb(var(--navy))]/40" />
        <DialogPrimitive.Content data-testid="campaign-service-drawer" data-side="left" aria-describedby={undefined}
          onOpenAutoFocus={event => { if (drawer === "pir" && writable && prospectSelect.current) { event.preventDefault(); prospectSelect.current.focus({ preventScroll: true }); } }}
          onCloseAutoFocus={event => { event.preventDefault(); returnFocus.current?.focus({ preventScroll: true }); }}
          className="fixed inset-y-0 left-0 z-[85] flex w-full max-w-full flex-col bg-[rgb(var(--paper))] shadow-2xl focus:outline-none data-[state=open]:animate-in data-[state=open]:slide-in-from-left motion-reduce:animate-none sm:w-[min(760px,100vw)]">
          <header className="flex items-center gap-3 bg-[rgb(var(--navy))] px-5 py-4 text-white">
            <DialogPrimitive.Title className="font-display min-w-0 flex-1 text-xl">{drawer === "pir" ? "Prospect Intelligence Reports" : "Catapult survey quote requests"}</DialogPrimitive.Title>
            <DialogPrimitive.Close aria-label="Close service drawer" className="shrink-0 rounded-md p-1.5 hover:bg-white/10"><X className="h-5 w-5" /></DialogPrimitive.Close>
          </header>
    <section className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain break-words p-5 text-sm">
      <p>{drawer === "pir" ? "Prepare a Prospect Intelligence Report (PIR) for this saved prospect." : "Prepare a request for a Catapult survey quote using your saved campaign questions."} These are private campaign records, not public campaign materials. Planning contacts do not grant access.</p>
      <p className="rounded border border-amber-200 bg-amber-50 p-3">{drawer === "pir" ? "PIR ordering is not activated in this preview. PIR pricing follows Prospect Intelligence; a current verified quote is required before any approval. Credit eligibility is not assumed." : "Saved only · NOT SENT. Delivery of quote requests to Catapult is not activated in this preview. No survey price, receipt or start date is implied. This is not a calling-service integration; results may be added later through a separately approved process."} Only campaign administrators may approve a priced scope; staff may prepare it. No automatic emails or service notifications are sent.</p>
      <p role="status">{message}</p>
      <button className={button} disabled={busy} onClick={() => void run({ op: "list" })}>Load / reload saved service history</button>
      {writable && <>
        {drawer === "pir" && <form className="min-w-0 space-y-3" onChange={e => rememberDraft(e.currentTarget)} onSubmit={e => {
          e.preventDefault(); const data = new FormData(e.currentTarget), get = (key: string) => String(data.get(key) ?? "");
          if (!selected) { setMessage("Select a current saved prospect before preparing this intake."); return; }
          rememberDraft(e.currentTarget);
          if (get("relationship").length > 1500 || get("notes").length > 3000 || get("address").length > 300 || get("employer").length > 300) { setMessage("Copied record details exceed this intake's field limits. Review and edit the text before saving; nothing has been truncated or sent."); return; }
          void run({ op: "preparePir", cptid: selected.cptid, details: { city: get("city"), state: get("state"), relationship: get("relationship"), address: get("address"), employer: get("employer"), notes: get("notes") } });
        }}>
          <h2 className="font-semibold">Prepare a PIR intake</h2>
          <p>Uses the last account-saved prospect identity. Required: saved name, city, state and relationship. Optional address/employer help the service team resolve identity. Nothing is screened or ordered by saving.</p>
          <p>Available saved identity, contact and involvement facts are filled in below. Relationship is not inferred. Review the copied notes and edit as needed; changes here do not change the prospect record. Your unsaved edits stay with each selected prospect while this campaign is open.</p>
          <label className="block">Saved prospect<select ref={prospectSelect} className={input} required value={selected ? person : ""} onChange={e => {
            const prospect = campaign.constituents?.find(p => p.cptid === Number(e.target.value) && !p.excluded);
            setPerson(e.target.value); setPersonKey(prospect?.recordKey ?? "");
          }}>
            <option value="">Choose a prospect</option>{campaign.constituents?.filter(p => !p.excluded && p.cptid && p.recordKey).map(p =>
              <option key={p.cptid} value={p.cptid}>{p.name}</option>)}
          </select></label>
          <div key={draftKey} className="space-y-3">
            <label className="block">City<input className={input} name="city" maxLength={150} required defaultValue={defaults?.city ?? ""} /></label>
            <label className="block">State (two letters)<input className={input} name="state" maxLength={2} minLength={2} pattern="[A-Za-z]{2}" required defaultValue={defaults?.state ?? ""} /></label>
            <label className="block">Relationship to your organization<textarea className={input} name="relationship" maxLength={1500} required defaultValue={defaults?.relationship ?? ""} /></label>
            <label className="block">Address (optional)<input className={input} name="address" maxLength={300} defaultValue={defaults?.address ?? ""} /></label>
            <label className="block">Employer / organization (optional)<input className={input} name="employer" maxLength={300} defaultValue={defaults?.employer ?? ""} /></label>
            <label className="block">Identity / research notes (optional, 3,000 characters)<textarea className={input} name="notes" maxLength={3000} rows={6} defaultValue={defaults?.notes ?? ""} /></label>
          </div>
          <button className={button} disabled={busy || !selected}>Save PIR intake · not an order</button>
        </form>}
        {drawer === "survey" && <form className="min-w-0 space-y-3" onSubmit={e => {
          e.preventDefault(); const data = new FormData(e.currentTarget), get = (key: string) => String(data.get(key) ?? "");
          void run({ op: "prepareSurvey", details: { purpose: get("purpose"), audience: get("audience"), targetResponses: Number(get("target")), contactName: get("contactName"), contactEmail: get("contactEmail"), notes: get("notes") } });
        }}>
          <h2 className="font-semibold">Prepare a survey quote request</h2>
          <p>First save the questions in Survey Call. This quote request retains that exact question set, campaign goal and requested scope for review. Saving does not contact Catapult, send the donor file, schedule work or treat existing manual tallies as service results.</p>
          <label className="block">Purpose / decisions to inform<textarea className={input} name="purpose" maxLength={3000} required /></label>
          <label className="block">Audience and selection criteria<textarea className={input} name="audience" maxLength={2000} required /></label>
          <label className="block">Requested completed responses<input className={input} name="target" type="number" min={1} max={100000} step={1} required /></label>
          <label className="block">Scope contact<input className={input} name="contactName" maxLength={200} required defaultValue={campaign.info?.contactName ?? ""} /></label>
          <label className="block">Scope contact email<input className={input} name="contactEmail" type="email" maxLength={254} required defaultValue={campaign.info?.contactEmail ?? ""} /></label>
          <label className="block">Timing / constraints / requested deliverables<textarea className={input} name="notes" maxLength={3000} /></label>
          <button className={button} disabled={busy}>Save survey quote request · NOT SENT</button>
        </form>}
      </>}
      {requests && !requests.some(q => q.intake.kind === drawer) && <p>No saved {drawer === "pir" ? "PIR intake" : "survey quote request"} for this campaign.</p>}
      {requests?.filter(q => q.intake.kind === drawer).map(q => <article key={q.id} className="space-y-2 border-t py-4">
        <h3 className="font-semibold">{q.intake.kind === "pir" ? `PIR: ${q.intake.person.name}` : "Survey quote request"} · {q.status === "prepared" ? q.surveyEmail && q.surveyEmail.status !== "prepared" ? "Saved quote inquiry" : "Saved intake · NOT SENT" : q.status}</h3>
        <p>Request {q.id} · prepared by {q.createdBy} · {new Date(q.createdAt).toLocaleDateString("en-US")}.</p>
        {!q.sourceCurrent && <p role="alert" className="text-amber-900">Source identity, campaign goal or questions changed. Original intake retained; prepare a fresh one before service approval or result attachment.</p>}
        <details><summary className="cursor-pointer underline">Review saved identity / scope snapshot</summary>
          <div className="mt-2 space-y-2 whitespace-pre-wrap">
            {q.intake.kind === "pir" ? <><p>{q.intake.person.name}, {q.intake.details.city}, {q.intake.details.state}</p>
              <p>Relationship: {q.intake.details.relationship}</p><p>Address: {q.intake.details.address || "Not supplied"} · Employer: {q.intake.details.employer || "Not supplied"}</p></> :
              <><p>{q.intake.campaignName} · goal ${q.intake.goal.toLocaleString("en-US")}</p><p>Purpose: {q.intake.details.purpose}</p><p>Audience: {q.intake.details.audience}</p>
                <p>Requested completions: {q.intake.details.targetResponses}. Contact: {q.intake.details.contactName}, {q.intake.details.contactEmail}.</p>
                <ol className="list-decimal pl-5">{q.intake.questions.map(question => <li key={question.id}>{question.text}{question.options.length ? ` (${question.options.join("; ")})` : ""}</li>)}</ol></>}
            <p>Notes: {q.intake.details.notes || "Not supplied"}</p>
          </div>
        </details>
        <p>{q.binding ? "Service organization mapping verified by the service team." : q.intake.kind === "pir" ? "No verified service organization mapping or current quote. No credit eligibility has been established." : "No survey quote or service start is implied. The quote inquiry recipient is info@catapultfr.com."}</p>
        {q.intake.kind === "survey" && <>
          {!q.surveyEmail && q.status === "prepared" && administrator && <button className={button} disabled={busy || !q.sourceCurrent} onClick={() => {
            if (window.confirm("Prepare an email handoff to info@catapultfr.com containing this exact saved survey scope, contact details, notes and questions? This only saves a reviewed email draft. It does not send email or authorize work."))
              void run({ op: "prepareSurveyEmail", id: q.id, scopeDigest: q.scopeDigest, confirmed: true });
          }}>Prepare email handoff · NOT SENT</button>}
          {q.surveyEmail && <section className="min-w-0 space-y-2 rounded border bg-white p-3">
            <h4 className="font-semibold">{q.surveyEmail.status === "prepared" ? "Email handoff ready for review · NOT SENT" :
              q.surveyEmail.status === "accepted" ? "Email provider accepted inquiry · inbox delivery unconfirmed" :
              "Email outcome unconfirmed · do not resend"}</h4>
            <p>Prepared by {q.surveyEmail.preparedBy}. This is not a survey quote, payment receipt or authorization to start calling.</p>
            <p>To: {q.surveyEmail.draft.to} · Reply to: {q.surveyEmail.draft.replyTo}</p>
            <details><summary className="cursor-pointer underline">Review exact email handoff</summary>
              <p className="my-2 font-semibold">{q.surveyEmail.draft.subject}</p>
              <div className="whitespace-pre-wrap break-words">{q.surveyEmail.draft.text}</div>
            </details>
            {q.surveyEmail.status === "prepared" && <p>Delivery is not activated. No email has been sent by Launch. Donor files, individual responses and supporting attachments are not included.</p>}
            {q.surveyEmail.status === "prepared" && administrator && <button className={button} disabled={busy || !q.sourceCurrent} onClick={() => {
              if (window.confirm("Request the separately approved, bounded TEST delivery of this exact reviewed message to info@catapultfr.com? The server currently refuses delivery unless this specific request and administrator have an active approval. Do not resend an unconfirmed inquiry."))
                void run({ op: "send", id: q.id }, true);
            }}>Request approved test delivery</button>}
          </section>}
        </>}
        {q.quote && <p>Verified quote: ${(q.quote.amountCents / 100).toLocaleString("en-US", { minimumFractionDigits: 2 })}{q.quote.credits !== null ? `, or ${q.quote.credits} eligible existing-service credit(s), subject to the service quote` : ""}. Expires {new Date(q.quote.expiresAt).toLocaleString("en-US")}. No payment has been collected here.</p>}
        {q.status === "quoted" && administrator && <button className={button} disabled={busy || !q.sourceCurrent || !q.quoteDigest} onClick={() => {
          if (window.confirm("Approve this exact saved scope and current quote? This records approval only; it does not send an order, payment or credit spend.")) void run({
            op: "authorize", id: q.id, quoteDigest: q.quoteDigest, scopeDigest: q.scopeDigest, confirmed: true,
          });
        }}>Approve exact scope and quote · no dispatch</button>}
        {q.approval && <p>Scope / quote approval recorded by {q.approval.by}. This is not a payment receipt or proof that service work has started.</p>}
        {q.result && <><p>Staff-reviewed service result attached to this saved {q.intake.kind === "pir" ? "prospect identity" : "survey scope"}.</p>
          <p className="whitespace-pre-wrap">{q.result.summary}</p>{q.result.survey && <><p>{q.result.survey.completed} completed responses. Multi-select totals may exceed the respondent count; unanswered questions may total less.</p>
            {q.result.survey.questions.map(row => <div key={row.id}><h4 className="font-medium">{q.intake.kind === "survey" ? q.intake.questions.find(question => question.id === row.id)?.text : row.id}</h4>
              {row.counts.length ? <dl className="mt-1 flex flex-wrap gap-x-5 gap-y-1">{row.counts.map(count => <div key={count.option}><dt className="inline">{count.option}: </dt><dd className="inline font-semibold">{count.count}</dd></div>)}</dl> : <p>Open-ended response themes are in the staff-reviewed report. Private respondent notes are not included here.</p>}
            </div>)}</>}
          <p>Private PDF retrieval requires the verified service bridge, which is not activated.</p></>}
        {writable && ["prepared", "quoted"].includes(q.status) && <button className={button} disabled={busy} onClick={() => void run({ op: "cancel", id: q.id })}>Cancel saved intake</button>}
      </article>)}
    </section>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  </div>;
}

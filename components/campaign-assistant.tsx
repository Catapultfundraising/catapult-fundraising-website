"use client";
// Campaign Studio "Ask" tab: a chat assistant for subscribers running their own campaign.
import { useEffect, useRef, useState } from "react";

type Msg = { role: "user" | "assistant"; content: string };
const STARTERS = [
  "How many gifts do we need at the top of our gift chart?",
  "How should we recruit a campaign chair?",
  "What should go in our case for support?",
  "How do we ask for a pledge over several years?",
  "What should we do before the public launch?",
];

function Answer({ text }: { text: string }) {
  return <div className="space-y-2">{text.split(/\n{2,}/).map((block, i) => {
    const lines = block.split("\n").filter(Boolean);
    if (lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l))) return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{l.replace(/^\s*([-*•]|\d+[.)])\s+/, "").replace(/\*\*/g, "")}</li>)}</ul>;
    return <p key={i}>{block.replace(/\*\*/g, "")}</p>;
  })}</div>;
}

export function CampaignAssistant({ campaignId, signedIn }: { campaignId?: string; signedIn: boolean }) {
  const [msgs, setMsgs] = useState<Msg[]>([]); const [q, setQ] = useState(""); const [busy, setBusy] = useState(false); const [err, setErr] = useState("");
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => { end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, busy]);
  async function ask(text: string) {
    const t = text.trim(); if (!t || busy) return;
    const next = [...msgs, { role: "user" as const, content: t }]; setMsgs(next); setQ(""); setBusy(true); setErr("");
    try {
      const r = await fetch("/api/campaign-platform/assistant", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ campaignId, messages: next }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) { setErr(j.error ?? "Something went wrong. Please try again."); setMsgs(msgs); setQ(t); return; }
      setMsgs([...next, { role: "assistant", content: j.answer }]);
    } catch { setErr("Could not reach the assistant. Please try again."); setMsgs(msgs); setQ(t); } finally { setBusy(false); }
  }
  return (
    <div className="rounded-xl border border-[rgb(var(--line))] bg-white p-5">
      <h2 className="text-lg font-semibold text-[rgb(var(--navy))]">Ask about your campaign</h2>
      <p className="mb-4 text-sm text-[rgb(var(--ink))]/65">Ask anything about running your capital campaign. Answers draw on Catapult Fundraising's campaign guidance and the details you have entered for your campaign. Check anything important with your team or advisor.</p>
      {!signedIn ? <p className="rounded-md bg-[rgb(var(--brass))]/10 px-3 py-2 text-sm">Sign in to use the assistant.</p> : (<>
        {!msgs.length && <div className="mb-4 flex flex-wrap gap-2">{STARTERS.map((s) => <button key={s} type="button" onClick={() => ask(s)} className="rounded-full border border-[rgb(var(--line))] px-3 py-1 text-xs text-[rgb(var(--navy))] hover:border-[rgb(var(--brass))]">{s}</button>)}</div>}
        <div className="max-h-[28rem] space-y-3 overflow-y-auto">
          {msgs.map((m, i) => <div key={i} className={m.role === "user" ? "ml-auto max-w-[85%] rounded-lg bg-[rgb(var(--navy))] px-3 py-2 text-sm text-white" : "max-w-[92%] rounded-lg bg-[rgb(var(--brass))]/10 px-3 py-2 text-sm text-[rgb(var(--ink))]"}>{m.role === "user" ? m.content : <Answer text={m.content} />}</div>)}
          {busy && <div className="max-w-[92%] rounded-lg bg-[rgb(var(--brass))]/10 px-3 py-2 text-sm text-[rgb(var(--ink))]/60">Thinking...</div>}
          <div ref={end} />
        </div>
        {err && <p className="mt-2 text-sm text-red-700">{err}</p>}
        <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
          <input className="flex-1 rounded-md border border-[rgb(var(--line))] px-3 py-2 text-sm" placeholder="Type your question" value={q} maxLength={2000} onChange={(e) => setQ(e.target.value)} />
          <button type="submit" disabled={busy || !q.trim()} className="rounded-md bg-[rgb(var(--navy))] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Ask</button>
        </form>
        {msgs.length > 0 && <button type="button" onClick={() => setMsgs([])} className="mt-2 text-xs text-[rgb(var(--ink))]/50 underline">Clear conversation</button>}
      </>)}
    </div>
  );
}

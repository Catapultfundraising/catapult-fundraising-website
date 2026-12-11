"use client";
import { packAssistantRequest } from "@/lib/campaign-platform/assistant-protocol";
import { launchMoneyText } from "@/lib/campaign-platform/us-currency";
// One Campaign Studio companion, mounted above screen/tab content. Conversation
// stays in memory while the drawer closes, and is discarded on account/campaign change.
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";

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

/** The prefix and tuple encoding avoid sibling-key and concatenation collisions.
 * No email/account identifier is sent to the assistant API; its session is authoritative.
 */
export function CampaignEdge({ accountKey, campaignId, ownerTenant, onDenied, onSignInRequested }: { accountKey: string | null; campaignId?: string; ownerTenant?: string; onDenied?:()=>void; onSignInRequested?:()=>void }) {
  return <EdgeConversation key={`edge:${JSON.stringify([accountKey, ownerTenant??null, campaignId ?? null])}`} signedIn={!!accountKey} campaignId={campaignId} ownerTenant={ownerTenant} onDenied={onDenied} onSignInRequested={onSignInRequested} />;
}

function EdgeConversation({ campaignId, signedIn, ownerTenant, onDenied, onSignInRequested }: { campaignId?: string; signedIn: boolean; ownerTenant?:string;onDenied?:()=>void;onSignInRequested?:()=>void }) {
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [limited, setLimited] = useState(false);
  const [contextToken, setContextToken] = useState<string>();
  const [proposalToken, setProposalToken] = useState<string>();
  const request = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const signInFocus = useRef(false);
  useEffect(() => {
    // Keep old bookmarked Ask links useful without a competing dashboard tab.
    if (new URLSearchParams(window.location.search).get("tab") === "Ask") setOpen(true);
    // Available even while a campaign record/help dialog owns keyboard focus.
    const shortcut = (event: KeyboardEvent) => {
      if (event.altKey && event.shiftKey && event.key.toLowerCase() === "e") {
        event.preventDefault(); setOpen(true);
      }
    };
    window.addEventListener("keydown", shortcut, true);
    return () => { window.removeEventListener("keydown", shortcut, true); request.current?.abort(); request.current = null; };
  }, []);
  useEffect(() => { if (open) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, busy, open]);

  function clear() {
    request.current?.abort(); request.current = null;
    setMsgs([]); setQ(""); setErr(""); setBusy(false); setLimited(false);
    setContextToken(undefined); setProposalToken(undefined);
  }
  async function ask(text: string) {
    const t = text.trim();
    if (!signedIn || !t || request.current) return;
    const body = packAssistantRequest({ campaignId, ownerTenant, contextToken, ...(t === "Confirm" ? {proposalToken} : {}), messages: [...msgs, { role: "user", content: t }] });
    if (!body) { setErr("Please ask a question of up to 2,000 characters."); return; }
    const controller = new AbortController(); request.current = controller;
    const next = [...msgs, { role: "user" as const, content: t }];
    setMsgs(next); setQ(""); setBusy(true); setErr("");
    try {
      const r = await fetch("/api/campaign-platform/assistant", {
        method: "POST", signal: controller.signal, headers: { "content-type": "application/json" },
        body,
      });
      const j = await r.json().catch(() => ({}));
      if (request.current !== controller || controller.signal.aborted) return;
      if(r.status===401||r.status===403||r.status===404){clear();onDenied?.();return;}
      if (!r.ok || typeof j.answer !== "string" || !j.answer.trim()) {
        setErr(typeof j.error === "string" ? j.error : "CAT could not answer. Please try again.");
        setMsgs(msgs); setQ(t); return;
      }
      setMsgs([...next, { role: "assistant", content: j.answer }]); setLimited(!!j.limited);
      setContextToken(typeof j.contextToken === "string" ? j.contextToken : undefined);
      setProposalToken(typeof j.proposalToken === "string" ? j.proposalToken : undefined);
    } catch {
      if (request.current !== controller || controller.signal.aborted) return;
      setErr("Could not reach CAT. Please try again."); setMsgs(msgs); setQ(t);
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }
  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger asChild>
        <button type="button" aria-keyshortcuts="Alt+Shift+E" title="Ask CAT (Alt+Shift+E)" className="pointer-events-auto fixed bottom-4 right-4 z-[80] inline-flex min-h-12 items-center gap-2 rounded-full bg-[rgb(var(--navy))] px-5 py-3 text-sm font-semibold text-white shadow-lg outline-offset-4 hover:bg-[rgb(var(--navy-deep))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--brass))] sm:bottom-6 sm:right-6">
          <img src="/brand/cat-approved.png" alt="" width={36} height={36} className="h-9 w-9 rounded-full bg-white object-contain" />Ask CAT
        </button>
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-[90] bg-[rgb(var(--navy))]/35" />
        <Dialog.Content
          className="fixed inset-x-0 bottom-0 z-[91] flex h-[min(44rem,100dvh)] max-h-[100dvh] flex-col bg-white text-[rgb(var(--ink))] shadow-2xl outline-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:top-6 sm:h-auto sm:w-[min(27rem,calc(100vw-3rem))]"
          onOpenAutoFocus={(e) => { if (signedIn) { e.preventDefault(); composer.current?.focus(); } }}
          onCloseAutoFocus={(e) => {
            if (signInFocus.current) {
              e.preventDefault(); signInFocus.current = false;
              const input = document.getElementById("campaign-account-email");
              input?.focus(); input?.scrollIntoView({ block: "center", behavior: "smooth" });
            }
          }}
        >
          <div className="border-b border-[rgb(var(--line))] px-5 py-4 pr-14">
            <div className="flex items-center gap-3"><img src="/brand/cat-approved.png" alt="" width={48} height={48} className="h-12 w-12 rounded-xl bg-white object-contain"/><div><Dialog.Title className="text-xl font-semibold text-[rgb(var(--navy))]">CAT</Dialog.Title><p className="text-xs text-[rgb(var(--ink))]/65">Campaign Assistance Tool</p></div></div>
            <Dialog.Description className="mt-1 text-xs leading-relaxed text-[rgb(var(--ink))]/65">
              Your Catapult Launch AI guide. Answers use Catapult guidance and your saved campaign details. Check important advice before acting.
            </Dialog.Description>
            <Dialog.Close asChild><button type="button" aria-label="Close Ask CAT" className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center text-[rgb(var(--ink))]/65 hover:bg-[rgb(var(--paper))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--brass))]"><X aria-hidden="true" className="h-5 w-5" /></button></Dialog.Close>
          </div>
          {!signedIn ? <div className="flex-1 space-y-4 p-5">
            <h3 className="font-semibold text-[rgb(var(--navy))]">A little guidance, wherever you are.</h3>
            <p className="text-sm leading-relaxed">Sign in to Ask CAT about campaign planning, your gift chart, or the next step. You can ask general questions before uploading a file.</p>
            <Dialog.Close asChild><button type="button" onClick={() => { signInFocus.current = true; onSignInRequested?.(); }} className="min-h-11 bg-[rgb(var(--navy))] px-4 py-2 text-sm font-semibold text-white">Sign in to Ask CAT</button></Dialog.Close>
          </div> : <>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
              {!msgs.length && <div className="mb-5 space-y-3">
                <p className="text-sm text-[rgb(var(--ink))]/70">{campaignId ? "What would help you move your campaign forward?" : "No saved campaign yet? Ask a planning question, or upload your file to add campaign context."}</p>
                <div className="flex flex-col items-start gap-2">{STARTERS.map((s) => <button key={s} type="button" disabled={busy} onClick={() => void ask(s)} className="min-h-10 border-l-2 border-[rgb(var(--brass))] bg-[rgb(var(--paper))] px-3 py-2 text-left text-xs leading-relaxed text-[rgb(var(--navy))] hover:bg-[rgb(var(--brass))]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--brass))]">{s}</button>)}</div>
              </div>}
              <div role="log" aria-label="Conversation with CAT" aria-live="polite" aria-relevant="additions text" className="space-y-4">
                {msgs.map((m, i) => <div key={i} className={m.role === "user" ? "ml-5 bg-[rgb(var(--navy))] px-3 py-3 text-sm leading-relaxed text-white" : "mr-2 border-l-2 border-[rgb(var(--brass))] bg-[rgb(var(--paper))] px-3 py-3 text-sm leading-relaxed"}>
                  <p className={`mb-1 text-xs font-semibold ${m.role === "user" ? "text-white/70" : "text-[rgb(var(--ink))]/55"}`}>{m.role === "user" ? "You" : "CAT"}</p>
                  {m.role === "user" ? <p className="whitespace-pre-wrap break-words">{m.content}</p> : <div className="break-words"><Answer text={launchMoneyText(m.content)} /></div>}
                </div>)}
              </div>
              {busy && <p role="status" className="mt-4 text-sm text-[rgb(var(--ink))]/65">CAT is thinking…</p>}
              {limited && !busy && <p className="mt-3 text-xs text-[rgb(var(--ink))]/60">CAT's AI is unavailable right now. Any guidance below is limited.</p>}
              <div ref={end} />
            </div>
            <div className="border-t border-[rgb(var(--line))] p-4">
              {err && <p role="alert" className="mb-3 text-sm text-red-700">{err}</p>}
              {proposalToken && <div className="mb-3 flex gap-3 text-sm">
                <button type="button" disabled={busy} onClick={() => void ask("Confirm")} className="min-h-11 bg-[rgb(var(--navy))] px-4 py-2 font-semibold text-white disabled:opacity-40">Confirm filter</button>
                <button type="button" disabled={busy} onClick={() => {setProposalToken(undefined);setContextToken(undefined);setQ("");}} className="min-h-11 px-3 underline">Cancel</button>
              </div>}
              <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
                <label className="min-w-0 flex-1"><span className="sr-only">Your question for CAT</span>
                  <textarea ref={composer} rows={2} className="w-full resize-none border border-[rgb(var(--line))] px-3 py-2 text-base outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--brass))]" placeholder="Ask CAT a question…" value={q} maxLength={2000} onChange={(e) => setQ(e.target.value)} />
                </label>
                <button type="submit" disabled={busy || !q.trim()} className="min-h-11 bg-[rgb(var(--navy))] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Ask CAT</button>
              </form>
              <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[rgb(var(--ink))]/60">
                <span>Questions and campaign context are processed by AI. Chat stays in this page until you leave or switch campaigns.</span>
                {(msgs.length > 0 || busy) && <button type="button" onClick={clear} className="shrink-0 underline">Clear chat</button>}
              </div>
            </div>
          </>}
          <p className="shrink-0 border-t border-[rgb(var(--line))] px-4 py-3 text-xs leading-relaxed text-[rgb(var(--ink))]/60">
            CAT derives its answers from Catapult’s extensive library of campaign and fundraising knowledge.
          </p>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

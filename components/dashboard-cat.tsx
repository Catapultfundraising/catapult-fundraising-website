"use client";
// One Campaign Studio companion, mounted above screen/tab content. Conversation
// stays in memory while the drawer closes, and is discarded on account/campaign change.
import { useEffect, useRef, useState } from "react";
import * as Dialog from "@radix-ui/react-dialog";
import { X } from "lucide-react";
import { useUrlParam, readUrlParam } from "@/lib/use-url-state";
import type { PortalClient } from "@/lib/portal-v2/clients";
import { packAssistantRequest, type CatRequest, type ReadProposal } from "@/lib/dashboard-cat/protocol";
import {sourceReferences,type SourceReference} from "@/lib/dashboard-cat/documents";

type Msg = { role: "user" | "assistant"; content: string; sources?:SourceReference[] };
const STARTERS = [
  "What is our campaign progress?",
  "Show gift-chart coverage",
  "Which prospects have assigned solicitors?",
  "How do I build and download a report?",
  "How should we recruit a campaign chair?",
];

function Answer({ text }: { text: string }) {
  return <div className="space-y-2">{text.split(/\n{2,}/).map((block, i) => {
    const lines = block.split("\n").filter(Boolean);
    if (lines.every((l) => /^\s*([-*•]|\d+[.)])\s+/.test(l))) return <ul key={i} className="list-disc space-y-1 pl-5">{lines.map((l, j) => <li key={j}>{l.replace(/^\s*([-*•]|\d+[.)])\s+/, "").replace(/\*\*/g, "")}</li>)}</ul>;
    return <p key={i}>{block.replace(/\*\*/g, "")}</p>;
  })}</div>;
}

function selectedRecordId(rec: string | null): number | undefined {
  return rec && /^[1-9]\d{0,9}$/.test(rec) && Number(rec) <= 2147483647 ? Number(rec) : undefined;
}

/** A scope change unmounts the conversation and aborts both fetch/JSON continuations. */
export function DashboardCat({ client }: { client: PortalClient }) {
  const recordId = selectedRecordId(useUrlParam("rec"));
  return <EdgeConversation key={`dashboard-cat:${JSON.stringify([client, recordId ?? null])}`} client={client} recordId={recordId} />;
}

function EdgeConversation({ client, recordId }: { client: PortalClient; recordId?: number }) {
  const [signedIn, setSignedIn] = useState(true);
  const [open, setOpen] = useState(false);
  const [msgs, setMsgs] = useState<Msg[]>([]);
  const [q, setQ] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const [limited, setLimited] = useState(false);
  const [contextToken,setContextToken]=useState<string|null>(null);
  const [proposal,setProposal]=useState<(ReadProposal&{question:string})|null>(null);
  const [expired,setExpired]=useState(false);
  const [carryUnavailable,setCarryUnavailable]=useState(false);
  const request = useRef<AbortController | null>(null);
  const end = useRef<HTMLDivElement>(null);
  const composer = useRef<HTMLTextAreaElement>(null);
  const reviewHeading=useRef<HTMLHeadingElement>(null);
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
  useEffect(() => { if (open&&!proposal) end.current?.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, [msgs, busy, open,proposal]);
  useEffect(()=>{
    setExpired(false);
    if(!proposal)return;
    reviewHeading.current?.focus();
    reviewHeading.current?.scrollIntoView({block:"start"});
    const timer=setTimeout(()=>setExpired(true),Math.max(0,proposal.expiresAt-Date.now()));
    return()=>clearTimeout(timer);
  },[proposal]);

  function stopPending(){
    request.current?.abort();request.current=null;
    setBusy(false);setProposal(null);setErr("");setLimited(false);
  }
  function newQuestion(){stopPending();setContextToken(null);setCarryUnavailable(false);setQ("");composer.current?.focus();}
  function editProposal(){const text=proposal?.question??"";stopPending();setQ(text);composer.current?.focus();}
  function cancelProposal(){stopPending();setQ("");composer.current?.focus();}

  function clear() {
    stopPending();setContextToken(null);setCarryUnavailable(false);
    setMsgs([]); setQ(""); setErr(""); setBusy(false); setLimited(false);
  }
  async function submit(payload:CatRequest,next:Msg[],restore:Msg[],text:string){
    if(!signedIn||request.current||selectedRecordId(readUrlParam("rec"))!==recordId)return;
    const controller = new AbortController(); request.current = controller;
    setMsgs(next); setQ(""); setBusy(true); setErr("");
    try {
      const raw="action" in payload?JSON.stringify(payload):packAssistantRequest(payload);
      if(!raw)throw Error("Question body exceeds bound");
      const r = await fetch(`/api/${client}-data-assistant`, {
        method: "POST", signal: controller.signal, headers: { "content-type": "application/json" },
        body: raw,
      });
      const j = await r.json().catch(() => ({}));
      if (request.current !== controller || controller.signal.aborted || selectedRecordId(readUrlParam("rec")) !== recordId) return;
      if(r.status===401||r.status===403||r.status===404){clear();setSignedIn(false);return;}
      if(j.clearContext){setContextToken(null);setProposal(null);}
      if (!r.ok || typeof j.answer !== "string" || !j.answer.trim()) {
        setErr(typeof j.error === "string" ? j.error : "CAT could not answer. Please try again.");
        setMsgs(restore); setQ(text); return;
      }
      if(j.proposal&&!(typeof j.proposal.token==="string"&&j.proposal.token.length<=6000&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(j.proposal.token)&&typeof j.proposal.review==="string"&&j.proposal.review.length<=7000&&Number.isSafeInteger(j.proposal.expiresAt)))throw Error("Invalid review");
      if(j.contextToken!==undefined&&j.contextToken!==null&&!(typeof j.contextToken==="string"&&j.contextToken.length<=6000&&/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(j.contextToken)))throw Error("Invalid context");
      if(j.sources!==undefined&&!sourceReferences(j.sources))throw Error("Invalid document sources");
      setContextToken(j.contextToken??null);
      setCarryUnavailable(j.carryUnavailable===true);
      setProposal(j.proposal?{...j.proposal,question:text}:null);
      setMsgs([...next, { role: "assistant", content: j.answer,...(j.sources?{sources:j.sources}:{}) }]); setLimited(!!j.limited);
    } catch {
      if (request.current !== controller || controller.signal.aborted || selectedRecordId(readUrlParam("rec")) !== recordId) return;
      setErr("Could not reach CAT. Please try again."); setMsgs(restore); setQ(text);
    } finally {
      if (request.current === controller) { request.current = null; setBusy(false); }
    }
  }
  async function confirmProposal(){
    if(!proposal||expired)return;
    await submit({action:"confirm",proposalToken:proposal.token,recordId},[...msgs,{role:"user",content:"Confirm this reviewed read-only query."}],msgs,"");
  }
  async function ask(text:string){
    const t=text.trim();if(!t)return;
    if(!signedIn||request.current||selectedRecordId(readUrlParam("rec"))!==recordId)return;
    if(t.length>2000){setErr("Keep the full question within 2,000 characters. CAT has not truncated or sent it.");return;}
    if(proposal&&/^(?:yes|correct|confirm|yes please)[.!]?$/i.test(t)){await confirmProposal();return;}
    const next=[...msgs,{role:"user" as const,content:t}];
    setProposal(null);
    await submit({recordId,messages:next.slice(-10).map(m=>({role:m.role,content:m.content.slice(0,2000)})),...(contextToken?{contextToken}:{})},next,msgs,t);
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
          className={`fixed inset-x-0 bottom-0 z-[91] flex ${proposal?"h-[100dvh]":"h-[min(44rem,100dvh)]"} max-h-[100dvh] flex-col bg-white text-[rgb(var(--ink))] shadow-2xl outline-none sm:inset-x-auto sm:bottom-6 sm:right-6 sm:top-6 sm:h-auto sm:w-[min(27rem,calc(100vw-3rem))]`}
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
              {client.toUpperCase()} · Read-only preview. Answers use Catapult guidance and this dashboard’s saved facts. Check important advice before acting.
            </Dialog.Description>
            <Dialog.Close asChild><button type="button" aria-label="Close Ask CAT" className="absolute right-3 top-3 inline-flex h-10 w-10 items-center justify-center text-[rgb(var(--ink))]/65 hover:bg-[rgb(var(--paper))] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--brass))]"><X aria-hidden="true" className="h-5 w-5" /></button></Dialog.Close>
          </div>
          {!signedIn ? <div className="flex-1 space-y-4 p-5">
            <h3 className="font-semibold text-[rgb(var(--navy))]">Your dashboard session needs attention.</h3>
            <p className="text-sm leading-relaxed">Your session has expired or access was denied. Reload this dashboard and sign in again. Chat has been cleared.</p>
            <Dialog.Close asChild><button type="button" onClick={() => window.location.reload()} className="min-h-11 bg-[rgb(var(--navy))] px-4 py-2 text-sm font-semibold text-white">Reload dashboard</button></Dialog.Close>
          </div> : <>
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-5">
              {!msgs.length && <div className="mb-5 space-y-3">
                <p className="text-sm text-[rgb(var(--ink))]/70">{recordId ? `Ask about the selected prospect (CPTID ${recordId}), or your campaign. Switching records clears chat.` : "Ask for prospect counts or lists by giving capacity, status or solicitor; saved notes by name or selected record; campaign progress, gift-chart coverage, report help or fundraising."}</p>
                <div className="flex flex-col items-start gap-2">{STARTERS.map((s) => <button key={s} type="button" disabled={busy} onClick={() => void ask(s)} className="min-h-10 border-l-2 border-[rgb(var(--brass))] bg-[rgb(var(--paper))] px-3 py-2 text-left text-xs leading-relaxed text-[rgb(var(--navy))] hover:bg-[rgb(var(--brass))]/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--brass))]">{s}</button>)}</div>
              </div>}
              <div role="log" aria-label="Conversation with CAT" aria-live="polite" aria-relevant="additions text" className="space-y-4">
                {msgs.map((m, i) => <div key={i} className={m.role === "user" ? "ml-5 bg-[rgb(var(--navy))] px-3 py-3 text-sm leading-relaxed text-white" : "mr-2 border-l-2 border-[rgb(var(--brass))] bg-[rgb(var(--paper))] px-3 py-3 text-sm leading-relaxed"}>
                  <p className={`mb-1 text-xs font-semibold ${m.role === "user" ? "text-white/70" : "text-[rgb(var(--ink))]/55"}`}>{m.role === "user" ? "You" : "CAT"}</p>
                  {m.role === "user" ? <p className="whitespace-pre-wrap break-words">{m.content}</p> : <div className="break-words"><Answer text={m.content} /></div>}
                  {!!m.sources?.length&&<aside aria-label="Document sources" className="mt-3 border-t border-[rgb(var(--line))] pt-2 text-xs text-[rgb(var(--ink))]/70">
                    <p className="font-semibold">Source snapshot · not a live source read</p>
                    {m.sources.map((s,j)=><p key={j} className="mt-1 break-words">{s.title} · {s.version} · {s.status.replace(/_/g," ")} · checked {s.checkedAt}</p>)}
                  </aside>}
                </div>)}
              </div>
              {busy && <p role="status" className="mt-4 text-sm text-[rgb(var(--ink))]/65">CAT is thinking…</p>}
              {proposal&&<section aria-labelledby="cat-read-review" className="mt-4 space-y-3 border-l-2 border-[rgb(var(--brass))] bg-[rgb(var(--paper))] p-4">
                <h3 id="cat-read-review" ref={reviewHeading} tabIndex={-1} className="font-semibold text-[rgb(var(--navy))] outline-offset-2">Confirm your read-only query</h3>
                <p className="whitespace-pre-wrap break-words text-sm leading-relaxed">{proposal.review}</p>
                {expired&&<p role="status" className="text-sm">This review expired. Edit or choose New question to prepare another review.</p>}
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy||expired} onClick={()=>void confirmProposal()} className="min-h-11 bg-[rgb(var(--navy))] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Confirm</button>
                  <button type="button" onClick={editProposal} className="min-h-11 border border-[rgb(var(--line))] bg-white px-4 py-2 text-sm font-semibold text-[rgb(var(--navy))]">Edit</button>
                  <button type="button" onClick={cancelProposal} className="min-h-11 px-4 py-2 text-sm font-semibold text-[rgb(var(--navy))] underline">Cancel</button>
                </div>
              </section>}
              {limited && !busy && <p className="mt-3 text-xs text-[rgb(var(--ink))]/60">CAT could not complete a verified response. Check the explanation above or use the dashboard directly.</p>}
              <div ref={end} />
            </div>
            <div className="border-t border-[rgb(var(--line))] p-4">
              {err && <p role="alert" className="mb-3 text-sm text-red-700">{err}</p>}
              <div className="mb-2 flex items-start justify-between gap-3 text-xs text-[rgb(var(--ink))]/65">
                <span>{contextToken?"Follow-up: change one numeric comparison or ask for names. Review before CAT queries data.":carryUnavailable?"Quick follow-ups are unavailable for this query. Use New question and restate all conditions.":"New question: previous data filters are not carried."}</span>
                {(contextToken||proposal||busy||carryUnavailable)&&<button type="button" onClick={newQuestion} className="shrink-0 font-semibold text-[rgb(var(--navy))] underline">New question</button>}
              </div>
              <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); void ask(q); }}>
                <label className="min-w-0 flex-1"><span className="sr-only">Your question for CAT</span>
                  <textarea ref={composer} rows={2} className="w-full resize-none border border-[rgb(var(--line))] px-3 py-2 text-base outline-offset-2 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[rgb(var(--brass))]" placeholder="Ask CAT a question…" value={q} maxLength={2000} onChange={(e) => setQ(e.target.value)} />
                </label>
                <button type="submit" disabled={busy || !q.trim()} className="min-h-11 bg-[rgb(var(--navy))] px-4 py-2 text-sm font-semibold text-white disabled:opacity-40">Ask CAT</button>
              </form>
              <div className="mt-2 flex items-center justify-between gap-3 text-xs text-[rgb(var(--ink))]/60">
                <span>{proposal?"Read-only. Confirm runs this reviewed query. Edit or Cancel won't change any records.":"Read-only: CAT cannot change records, gifts or assignments. Questions use the existing AI service. Saved data is queried only within this dashboard. Chat is kept only in this page."}</span>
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

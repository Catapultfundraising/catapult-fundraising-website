"use client";
import { recordKitVersion } from "@/lib/campaign-platform/campaign-kit";
import { launchDocument } from "@/lib/campaign-platform/us-currency";
import { useEffect, useRef, useState } from "react";
import type { CampaignInfo, CaseDoc } from "@/lib/campaign-platform/campaign-info";
import { generateCase } from "@/lib/campaign-platform/campaign-info";
import { narrativeSource, publicPhotos, safePhoto, MAX_PHOTO_CHARS, MAX_PHOTOS_CHARS, type DraftKind, type NarrativeDraft, type WebsitePhoto } from "@/lib/campaign-platform/narrative";
import { authorizeCampaignDownload } from "@/lib/campaign-platform/client-access";

type Props = { info: CampaignInfo; goal: number; onInfo: (info: CampaignInfo) => void; readOnly?: boolean; campaignId?: string; ownerTenant?: string };
const button = "rounded-md border border-[#0E1E31] bg-[#0E1E31] px-3 py-2 text-sm font-semibold text-white disabled:opacity-40";
const input = "w-full rounded-md border border-[#DCE1E7] bg-white p-2 text-sm";
export function NarrativeEditor({ kind, ...props }: Props & { kind: DraftKind }) {
  const { info, goal, readOnly, campaignId } = props;
  const key = kind === "case" ? "caseDraft" : "websiteDraft";
  const saved = info[key];
  const [busy, setBusy] = useState(false), [error, setError] = useState(""), [notice, setNotice] = useState("");
  const latest = useRef(props); latest.current = props;
  const alive = useRef(true), pending = useRef<AbortController | null>(null);
  useEffect(() => { alive.current = true; return () => { alive.current = false; pending.current?.abort(); }; }, []);
  const setDoc = (doc: CaseDoc) => {
    if (readOnly) return;
    const draft: NarrativeDraft = saved ? { ...saved, document: doc } : { document: doc, source: narrativeSource(info, goal, kind), generatedAt: "" };
    props.onInfo({ ...info, [key]: draft });
  };
  const generate = async () => {
    if (readOnly || !campaignId || busy) return;
    setBusy(true); setError(""); setNotice("");
    const snapshot = JSON.stringify(info), source = narrativeSource(info, goal, kind), controller = new AbortController(); pending.current = controller;
    const current = () => alive.current && !controller.signal.aborted && latest.current.campaignId === campaignId && latest.current.ownerTenant === props.ownerTenant && !latest.current.readOnly && latest.current.goal === goal && JSON.stringify(latest.current.info) === snapshot;
    try {
      const recheck = await authorizeCampaignDownload();
      if (!current()) return;
      const response = await fetch("/api/campaign-platform/drafts", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ campaignId, ownerTenant: props.ownerTenant, kind, source }), signal: controller.signal });
      const result = await response.json();
      if (!current()) { if (alive.current) setNotice("Campaign content changed while drafting. Your current work was kept; generate again when saved."); return; }
      await recheck();
      if (!current()) return;
      if (!response.ok || !result.ai || !result.draft?.document || result.draft.source !== source) throw new Error(result.error || "AI drafting did not complete. Your existing draft was kept.");
      const retained = kind === "case" ? recordKitVersion(latest.current.info, goal, "Before explicit AI case redraft", crypto.randomUUID(), new Date().toISOString()) : latest.current.info;
      props.onInfo({ ...retained, [key]: result.draft });
      setNotice("AI draft prepared from your saved campaign facts. Review and edit every paragraph before sharing.");
    } catch (e) {
      if (current()) setError(e instanceof Error ? e.message : "AI drafting failed. Your existing draft was kept.");
    } finally {
      if (alive.current) setBusy(false);
      if (pending.current === controller) pending.current = null;
    }
  };
  const doc = launchDocument(saved?.document ?? generateCase({ ...info, caseDraft: undefined }, goal));
  const stale = saved && saved.source !== narrativeSource(info, goal, kind);
  return <div className="my-4 space-y-3 rounded-md border border-[#DCE1E7] bg-[#F5F2EC] p-4">
    <div className="flex flex-wrap items-center gap-3"><button className={button} type="button" disabled={readOnly || !campaignId || busy} onClick={() => void generate()}>{busy ? "Drafting with AI…" : saved ? "Redraft with AI" : `Draft ${kind === "case" ? "case summary" : "website"} with AI`}</button>
      <span className="text-xs text-[#5A6675]">{saved?.generatedAt ? "AI-assisted draft · editable" : saved ? "Manually edited draft" : "Structured starting draft · not AI-generated"}</span></div>
    <p className="text-xs text-[#5A6675]">AI uses saved donor-facing campaign information and approved facts. It does not use prospect notes or private files.{kind === "website" ? " For selected public photos, AI reads your alt text and captions, not image content." : ""} Wait for your campaign to save before generating. Nothing is published automatically.</p>
    {stale && <p className="text-sm text-amber-800">Source facts have changed since this draft. Your edited draft is preserved; review it or redraft when ready.</p>}
    {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {notice && <p role="status" className="text-sm">{notice}</p>}
    <details><summary className="cursor-pointer text-sm font-semibold">Edit {kind === "case" ? "case summary" : "website narrative"} paragraphs</summary>
      <div className="mt-3 space-y-3"><label className="block text-sm">Report title<input disabled={readOnly || busy} className={input} value={doc.title} maxLength={180} onChange={e => setDoc({ ...doc, title: e.target.value })} /></label>
        {doc.sections.map((s, n) => <div key={n} className="space-y-2 border-t border-[#DCE1E7] pt-3"><label className="block text-sm">Section heading<input disabled={readOnly || busy} className={input} value={s.heading} maxLength={180} onChange={e => setDoc({ ...doc, sections: doc.sections.map((v, j) => j === n ? { ...v, heading: e.target.value } : v) })} /></label><label className="block text-sm">Paragraphs (blank line between paragraphs)<textarea disabled={readOnly || busy} className={input} rows={5} value={s.paras.join("\n\n")} maxLength={9600} onChange={e => setDoc({ ...doc, sections: doc.sections.map((v, j) => j === n ? { ...v, paras: e.target.value.split(/\n\s*\n/) } : v) })} /></label><button disabled={readOnly || busy} type="button" className="text-xs underline" onClick={() => setDoc({ ...doc, sections: doc.sections.filter((_, j) => j !== n) })}>Remove section</button></div>)}
        <button disabled={readOnly || busy || doc.sections.length >= 12} className="text-sm underline" type="button" onClick={() => setDoc({ ...doc, sections: [...doc.sections, { heading: "New section", paras: [""] }] })}>Add section</button>
      </div>
    </details>
  </div>;
}

/** Decode real PNG/JPEG bytes and persist a bounded normalized JPEG, never SVG or arbitrary uploaded HTML. */
export async function normalizeWebsitePhoto(file: File): Promise<string> {
  if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 5_000_000) throw new Error("Use a PNG or JPEG photograph up to 5MB.");
  const bytes = new Uint8Array(await file.slice(0, 8).arrayBuffer());
  if (!(bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) && !(bytes[0] === 137 && bytes[1] === 80 && bytes[2] === 78 && bytes[3] === 71 && bytes[4] === 13 && bytes[5] === 10 && bytes[6] === 26 && bytes[7] === 10)) throw new Error("This file is not a PNG or JPEG image.");
  const image = new Image(), url = URL.createObjectURL(file);
  try {
    await new Promise<void>((resolve, reject) => { image.onload = () => resolve(); image.onerror = () => reject(new Error("This photograph could not be opened.")); image.src = url; });
    if (!image.naturalWidth || image.naturalWidth * image.naturalHeight > 24_000_000) throw new Error("Use a photograph no larger than 24 megapixels.");
    const scale = Math.min(1, 1200 / image.naturalWidth, 900 / image.naturalHeight), canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale)); canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d"); if (!context) throw new Error("Image preparation is unavailable in this browser.");
    context.fillStyle = "#FFFFFF"; context.fillRect(0, 0, canvas.width, canvas.height); context.drawImage(image, 0, 0, canvas.width, canvas.height);
    for (const quality of [.82, .66, .5, .34]) { const data = canvas.toDataURL("image/jpeg", quality); if (data.length <= MAX_PHOTO_CHARS && safePhoto(data)) return data; }
    throw new Error("This photo is too complex to save safely. Resize or simplify it, then upload again.");
  } finally { URL.revokeObjectURL(url); }
}
export function WebsitePhotos(props: Props) {
  const { info, readOnly, onInfo } = props, photos = info.websitePhotos ?? [];
  const [busy, setBusy] = useState(false), [error, setError] = useState("");
  const latest = useRef(props); latest.current = props;
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const update = (id: string, patch: Partial<WebsitePhoto>) => onInfo({ ...info, websitePhotos: photos.map(p => p.id === id ? { ...p, ...patch } : p) });
  const upload = async (file: File) => {
    if (readOnly) return; setBusy(true); setError("");
    const snapshot = JSON.stringify(info);
    try {
      const recheck = await authorizeCampaignDownload(), data = await normalizeWebsitePhoto(file); await recheck();
      if (!alive.current || latest.current.readOnly || latest.current.campaignId !== props.campaignId || JSON.stringify(latest.current.info) !== snapshot) { if (alive.current) setError("Content changed while preparing the photo. Your current work was kept; upload again."); return; }
      if (photos.length >= 4 || photos.reduce((n, p) => n + p.data.length, 0) + data.length > MAX_PHOTOS_CHARS) throw new Error("Use up to four photos, with 600KB of encoded photo data combined. Remove a photo before adding another.");
      onInfo({ ...latest.current.info, websitePhotos: [...photos, { id: crypto.randomUUID(), data, alt: "", caption: "", public: false, placement: "story" }] });
    } catch (e) { if (alive.current) setError(e instanceof Error ? e.message : "Photo upload failed."); }
    finally { if (alive.current) setBusy(false); }
  };
  return <section className="my-5 space-y-3 rounded-md border border-[#DCE1E7] p-4"><h3 className="font-semibold">Website photographs</h3>
    <p className="text-sm text-[#5A6675]">Upload your own PNG/JPEG photographs (up to 5MB each). We resize them for the page. Choose which photos may appear publicly and write descriptive alt text. Uploads start private and are not selected automatically. Supporting files are never included. You are responsible for photo and subject permissions. Up to four photos.</p>
    <input className="block min-w-0 w-full max-w-full text-sm" aria-label="Upload website photograph" type="file" accept="image/png,image/jpeg" disabled={readOnly || busy || photos.length >= 4} onChange={e => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void upload(f); }} />
    {busy && <p role="status" className="text-sm">Preparing photograph…</p>}{error && <p role="alert" className="text-sm text-red-700">{error}</p>}
    {photos.map(p => <div key={p.id} className="grid gap-3 border-t pt-3 sm:grid-cols-[140px_1fr]">
      {safePhoto(p.data) && <img alt={p.alt || "Uploaded photograph awaiting description"} src={p.data} className="max-h-28 w-full object-contain" />}
      <div className="space-y-2"><label className="block text-sm">Alternative text (required for public use)<input className={input} maxLength={240} disabled={readOnly || busy} value={p.alt} onChange={e => update(p.id, { alt: e.target.value })} /></label>
        <label className="block text-sm">Caption<textarea className={input} maxLength={600} disabled={readOnly || busy} value={p.caption} onChange={e => update(p.id, { caption: e.target.value })} /></label>
        <label className="block text-sm">Placement<select className={input} disabled={readOnly || busy} value={p.placement} onChange={e => update(p.id, { placement: e.target.value as WebsitePhoto["placement"] })}><option value="hero">Below campaign header</option><option value="story">After campaign story</option></select></label>
        <label className="flex items-center gap-2 text-sm"><input type="checkbox" disabled={readOnly || busy || !p.alt.trim()} checked={p.public} onChange={e => update(p.id, { public: e.target.checked })} />Approved for this public campaign page</label>
        {p.public && !publicPhotos(info).some(x => x.id === p.id) && <p className="text-xs text-amber-800">Add alt text before this photograph can appear publicly.</p>}
        <button className="text-sm underline" type="button" disabled={readOnly || busy} onClick={() => onInfo({ ...info, websitePhotos: photos.filter(x => x.id !== p.id) })}>Remove photograph</button></div>
    </div>)}
  </section>;
}

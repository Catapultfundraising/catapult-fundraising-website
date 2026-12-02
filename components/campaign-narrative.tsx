import type { CaseDoc } from "@/lib/campaign-platform/campaign-info";
import { narrativeParagraphs } from "@/lib/campaign-platform/narrative-paragraphs";

/** Launch-only reading layout shared by current case, FAQ and saved kit versions. */
export function CampaignParagraphs({ paragraphs }: { paragraphs: string[] }) {
  return <div className="space-y-4">{paragraphs.flatMap(narrativeParagraphs).map((text, i) =>
    <p key={i} className={`whitespace-pre-line ${text.includes("[ADD:") ? "text-amber-800" : ""}`}>{text}</p>
  )}</div>;
}
export function CampaignNarrative({ sections }: Pick<CaseDoc, "sections">) {
  return <div data-campaign-narrative className="max-w-prose space-y-5 break-words text-left text-[15px] leading-[1.5]">
    {sections.map((section, i) => <section key={i} className="space-y-3">
      {section.heading && <h3 className="font-semibold leading-snug text-[rgb(var(--navy))]">{section.heading}</h3>}
      <CampaignParagraphs paragraphs={section.paras} />
    </section>)}
  </div>;
}

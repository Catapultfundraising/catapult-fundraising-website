import Link from "next/link";
import type { ReactNode } from "react";
import Image from "next/image";
import { Phone, Mail, MapPin } from "lucide-react";
import { FIRM_PHONE, FIRM_PHONE_HREF, FIRM_EMAIL, FIRM_ADDRESS_LINES, CLIENT_PORTAL_LINK } from "@/lib/constants";

export function SiteFooter({ privatePortal = false }: { privatePortal?: boolean } = {}) {
  // Launch stays inside its no-tracking route. Public resources open separately,
  // without prefetching marketing pages or sending campaign/referrer information.
  function FooterLink({ href, children, className }: { href: string; children: ReactNode; className?: string }) {
    return privatePortal
      ? <a href={`https://catapultfr.com${href}`} target="_blank" rel="noopener noreferrer" referrerPolicy="no-referrer" className={className}>{children}</a>
      : <Link href={href} className={className}>{children}</Link>;
  }
  return (
    <footer className="border-t border-[rgb(var(--line))] bg-[rgb(var(--navy))] text-[rgb(var(--paper))]">
      <div className="mx-auto grid max-w-7xl gap-10 px-6 py-16 lg:grid-cols-5 lg:px-10">
        <div className="lg:col-span-2">
          <Image
            src="https://galaxy-prod.tlcdn.com/gen/user_35qqBV71YqPhG02PJcVxttmFcLs/3b507e74-308f-4ba5-aaac-554b31247f7e.png"
            alt="Catapult Fundraising"
            referrerPolicy={privatePortal ? "no-referrer" : undefined}
            // Source file is actually 1536x1024 (3:2); 880x760 (~1.16:1)
            // didn't match, which is what HubSpot's SEO scan flagged as an
            // incorrect/distorted aspect ratio site-wide.
            width={900}
            height={600}
            className="h-64 w-auto"
          />
          <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between sm:gap-6">
            <p className="max-w-sm text-sm leading-relaxed text-[rgb(var(--paper))]/70">
              Full-service capital campaign counsel and donor engagement programs
              for nonprofits ready to catapult their giving to the next level,
              from feasibility study through the final pledge.
            </p>
            <FooterLink
              href="/apply"
              className="group inline-flex shrink-0 items-center gap-2 self-start rounded-full bg-[rgb(var(--brass))] px-6 py-3 text-sm font-semibold text-[rgb(var(--navy-deep))] transition-transform hover:scale-[1.02] hover:bg-[rgb(var(--brass-light))]"
            >
              Apply for a Job
            </FooterLink>
          </div>
        </div>

        <div>
          <h3 className="font-display text-base sm:text-lg uppercase tracking-widest text-[rgb(var(--brass-light))]">
            Services
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-[rgb(var(--paper))]/70">
            <li><FooterLink href="/services/capital-campaign" className="hover:text-[rgb(var(--paper))]">Capital Campaign Consulting</FooterLink></li>
            <li><FooterLink href="/services/capital-campaign/education" className="hover:text-[rgb(var(--paper))]">Schools and Universities</FooterLink></li>
            <li><FooterLink href="/services/capital-campaign/churches" className="hover:text-[rgb(var(--paper))]">Churches and Faith Communities</FooterLink></li>
            <li><FooterLink href="/services/capital-campaign/social-service" className="hover:text-[rgb(var(--paper))]">Social Service Organizations</FooterLink></li>
            <li><FooterLink href="/services/capital-campaign/healthcare" className="hover:text-[rgb(var(--paper))]">Healthcare Organizations</FooterLink></li>
            <li><FooterLink href="/services/feasibility-study" className="hover:text-[rgb(var(--paper))]">Feasibility Studies</FooterLink></li>
            <li><FooterLink href="/services/planned-giving" className="hover:text-[rgb(var(--paper))]">Legacy &amp; Planned Giving</FooterLink></li>
            <li><FooterLink href="/services/mid-level-donor-program" className="hover:text-[rgb(var(--paper))]">Mid-Level Donor Engagement</FooterLink></li>
            <li><FooterLink href="/services/telefundraising" className="hover:text-[rgb(var(--paper))]">Telefundraising &amp; Annual Fund</FooterLink></li>
            <li><FooterLink href="/services/board-development" className="hover:text-[rgb(var(--paper))]">Board Development</FooterLink></li>
            <li><FooterLink href="/about" className="hover:text-[rgb(var(--paper))]">About Catapult</FooterLink></li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-base sm:text-lg uppercase tracking-widest text-[rgb(var(--brass-light))]">
            Insights
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-[rgb(var(--paper))]/70">
            <li><FooterLink href="/insights" className="hover:text-[rgb(var(--paper))]">All Insights</FooterLink></li>
            {privatePortal && <li><FooterLink href="/webinars" className="hover:text-[rgb(var(--paper))]">2027 Webinars</FooterLink></li>}
            <li><FooterLink href="/blog" className="hover:text-[rgb(var(--paper))]">Articles</FooterLink></li>
            <li><FooterLink href="/answers" className="hover:text-[rgb(var(--paper))]">Fundraising Questions, Answered</FooterLink></li>
            <li><FooterLink href="/insights/case-studies" className="hover:text-[rgb(var(--paper))]">Case Studies</FooterLink></li>
            <li><FooterLink href="/results" className="hover:text-[rgb(var(--paper))]">Results Overview</FooterLink></li>
            <li><FooterLink href="/resources" className="hover:text-[rgb(var(--paper))]">Free Fundraising Tools</FooterLink></li>
            <li><FooterLink href="/resources/gift-chart-calculator" className="hover:text-[rgb(var(--paper))]">Gift Chart Calculator</FooterLink></li>
            <li><FooterLink href="/resources/campaign-readiness-assessment" className="hover:text-[rgb(var(--paper))]">Campaign Readiness Report Card</FooterLink></li>
            <li><FooterLink href="/resources/donor-loyalty-assessment" className="hover:text-[rgb(var(--paper))]">Donor Loyalty &amp; Legacy Report Card</FooterLink></li>
          </ul>
        </div>

        <div>
          <h3 className="font-display text-base sm:text-lg uppercase tracking-widest text-[rgb(var(--brass-light))]">
            Get in Touch
          </h3>
          <ul className="mt-4 space-y-3 text-sm text-[rgb(var(--paper))]/70">
            <li className="flex items-start gap-2">
              <Phone className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--brass-light))]" />
              <a href={`tel:${FIRM_PHONE_HREF}`} className="hover:text-[rgb(var(--paper))]">{FIRM_PHONE}</a>
            </li>
            <li className="flex items-start gap-2">
              <Mail className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--brass-light))]" />
              <a href={`mailto:${FIRM_EMAIL}`} className="hover:text-[rgb(var(--paper))]">{FIRM_EMAIL}</a>
            </li>
            <li className="flex items-start gap-2">
              <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[rgb(var(--brass-light))]" />
              <span>
                {FIRM_ADDRESS_LINES.map((line) => (
                  <span key={line} className="block">
                    {line}
                  </span>
                ))}
              </span>
            </li>
          </ul>
        </div>
      </div>

      <div className="border-t border-[rgb(var(--paper))]/10 px-6 py-6 lg:px-10">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-[rgb(var(--paper))]/50">
            &copy; {new Date().getFullYear()} Catapult Fundraising. All rights reserved.
          </p>
          <ul className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[rgb(var(--paper))]/50">
            <li>
              <a
                href={CLIENT_PORTAL_LINK}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-[rgb(var(--brass))] hover:text-[rgb(var(--paper))]"
              >
                Client Login
              </a>
            </li>
            <li><FooterLink href="/services/capital-campaign" className="hover:text-[rgb(var(--paper))]">Services</FooterLink></li>
            <li><FooterLink href="/insights" className="hover:text-[rgb(var(--paper))]">Insights</FooterLink></li>
            <li><FooterLink href="/cookie-policy" className="hover:text-[rgb(var(--paper))]">Cookie Policy</FooterLink></li>
            <li><FooterLink href="/data-privacy" className="hover:text-[rgb(var(--paper))]">Data Privacy</FooterLink></li>
            <li><FooterLink href="/data-privacy#addendum-3" className="hover:text-[rgb(var(--paper))]">Privacy Policy</FooterLink></li>
            <li><FooterLink href="/sms-terms" className="hover:text-[rgb(var(--paper))]">SMS Terms</FooterLink></li>
          </ul>
          <p className="text-xs text-[rgb(var(--paper))]/50">
            Offices in: Nevada &middot; New Jersey &middot; Texas
          </p>
        </div>
      </div>
    </footer>
  );
}

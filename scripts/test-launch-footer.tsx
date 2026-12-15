// Shared footer presentation only: no network/provider/account writes.
import React from "react";
import assert from "node:assert/strict";
import fs from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { SiteFooter } from "../components/site-footer";
(globalThis as unknown as {React:typeof React}).React=React;
const html=renderToStaticMarkup(<SiteFooter privatePortal/>);
const ordinary=renderToStaticMarkup(<SiteFooter/>);
for(const label of ["Catapult Fundraising","Services","Insights","Get in Touch","Client Login","Data Privacy","Privacy Policy","SMS Terms","Capital Campaign Consulting","Free Fundraising Tools","Apply for a Job"]){
 assert.ok(html.includes(label),label);assert.ok(ordinary.includes(label),label);
}
const links=[...html.matchAll(/<a\b[^>]*>/g)].map(m=>m[0]);
const publicLinks=links.filter(x=>x.includes('https://catapultfr.com/'));
assert.equal(publicLinks.length,28);
for(const link of publicLinks){assert.match(link,/target="_blank"/);assert.match(link,/rel="noopener noreferrer"/);assert.match(link,/referrerPolicy="no-referrer"/);}
assert.match(html,/href="https:\/\/catapultshares.com"[^>]*target="_blank"[^>]*rel="noopener noreferrer"/);
assert.match(html,/href="https:\/\/catapultfr.com\/webinars"/);
assert.ok(html.includes("2027 Webinars"));assert.ok(!ordinary.includes("2027 Webinars"));
assert.equal([...ordinary.matchAll(/<a\b[^>]*>/g)].filter(m=>/href="\//.test(m[0])).length,27);
assert.match(ordinary,/href="\/services\/capital-campaign"/);
assert.doesNotMatch(ordinary,/referrerPolicy="no-referrer"/);
assert.doesNotMatch(html,/<script|data-prefetch|googletagmanager|apollo\.io|hs-scripts/i);
const source=fs.readFileSync("components/site-footer.tsx","utf8");
assert.doesNotMatch(source,/CookieConsent|useEffect|analytics|connect\(/);
assert.ok(fs.readFileSync("components/campaign-platform-preview.tsx","utf8").includes("<SiteFooter privatePortal />"));
console.log("PASS full shared footer:28 public-page links; private safe anchors; contact/client login; default local links unchanged; no provider dependencies");

// Real React + Radix lifecycle checks in an isolated DOM; no app/network writes.
// Setup (outside repo): npm install --prefix /tmp/edge-ui-test --no-package-lock --no-save jsdom@26
// Run: NODE_PATH=/tmp/edge-ui-test/node_modules node scripts/test-campaign-edge-ui.cjs
const fs = require("node:fs"), assert = require("node:assert/strict"), ts = require("typescript");
const { JSDOM } = require("jsdom");
const dom = new JSDOM('<!doctype html><html><body><div id="app"></div></body></html>', { url: "https://fixture.invalid/campaign-platform-preview", pretendToBeVisual: true });
for (const key of ["window", "document", "HTMLElement", "HTMLInputElement", "HTMLTextAreaElement", "Node", "NodeFilter", "Element", "Event", "CustomEvent", "MutationObserver", "getComputedStyle"]) global[key] = dom.window[key];
global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window);
global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
global.IS_REACT_ACT_ENVIRONMENT = true;
dom.window.HTMLElement.prototype.scrollIntoView = () => {};
require.extensions[".tsx"] = (m, filename) => m._compile(ts.transpileModule(fs.readFileSync(filename, "utf8"), { fileName: filename, compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2017, jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true } }).outputText, filename);
const React = require("react"), { act } = React, { createRoot } = require("react-dom/client");
// The installed icon package has a CJS/ESM metadata mismatch in bare Node.
// Only decorative SVGs are stubbed; React, DOM events and Radix remain real.
const Module = require("node:module"), originalLoad = Module._load;
Module._load = function(name, parent, main) {
  if (name === "lucide-react") return { MessageCircle: props => React.createElement("span", props), X: props => React.createElement("span", props) };
  return originalLoad.call(this, name, parent, main);
};
const { CampaignEdge } = require("../components/campaign-assistant.tsx");
const root = createRoot(document.getElementById("app"));
const pending = [];
global.fetch = (_url, init) => new Promise(resolve => pending.push({ init, resolve }));
const tick = () => new Promise(resolve => setImmediate(resolve));
const button = label => [...document.querySelectorAll("button")].find(b => b.textContent.trim() === label);
const panel = () => document.querySelector('[role="dialog"]');
async function click(el) { assert.ok(el, "expected control"); await act(async () => { el.click(); await tick(); }); }
async function render(accountKey, campaignId, screen = "Overview") {
  await act(async () => { root.render(React.createElement("div", null,
    React.createElement("input", { id: "campaign-account-email" }),
    React.createElement("h1", null, screen), React.createElement(CampaignEdge, { accountKey, campaignId }))); await tick(); });
}
async function open() { await click(button("Ask CAT")); assert.ok(panel()); }
function answer(i, text) { pending[i].resolve({ ok: true, json: async () => ({ answer: text, limited: false }) }); }
(async () => {
  await render(null, undefined, "Upload and account");
  assert.equal(document.querySelectorAll('[data-state="closed"][aria-haspopup="dialog"]').length, 1);
  await open();
  assert.match(panel().textContent, /Sign in to Ask CAT/);
  assert.ok(panel().textContent.endsWith("CAT derives its answers from Catapult’s extensive library of campaign and fundraising knowledge."), "knowledge statement appears at panel bottom");
  assert.equal(panel().querySelector("form"), null);
  assert.equal(pending.length, 0, "signed-out controls cannot send questions");
  assert.ok(panel().querySelector('img[src="/brand/cat-approved.png"]'),"approved C icon in header");
  assert.match(panel().textContent,/Campaign Assistance Tool/);
  assert.ok(panel().getAttribute("aria-labelledby") && panel().getAttribute("aria-describedby"), "Radix title and description are associated");
  assert.match(panel().className, /100dvh/); assert.match(panel().className, /sm:w-/);
  await click(button("Sign in to Ask CAT"));
  assert.equal(panel(), null);
  assert.equal(document.activeElement.id, "campaign-account-email", "sign-in action moves focus to account email");

  await render("a@example.invalid", undefined, "Upload");
  await open();
  assert.match(panel().textContent, /No saved campaign yet/);
  assert.ok(panel().textContent.endsWith("CAT derives its answers from Catapult’s extensive library of campaign and fundraising knowledge."), "knowledge statement appears at panel bottom");
  assert.equal(document.activeElement.tagName, "TEXTAREA", "signed-in drawer focuses the composer");
  await click([...panel().querySelectorAll("button")].find(b => /recruit a campaign chair/.test(b.textContent)));
  assert.equal(pending.length, 1);
  assert.equal(JSON.parse(pending[0].init.body).campaignId, undefined, "pre-upload questions have no campaign payload");
  await act(async () => { answer(0, "Fictional planning answer"); await tick(); });
  assert.match(panel().textContent, /Fictional planning answer/);
  await click(document.querySelector('[aria-label="Close Ask CAT"]'));
  assert.equal(panel(), null);
  await open();
  assert.match(panel().textContent, /Fictional planning answer/, "close/reopen preserves chat");
  await render("a@example.invalid", undefined, "Field mapping");
  assert.match(panel().textContent, /Fictional planning answer/, "upload screen changes preserve chat");

  await render("a@example.invalid", "campaign-a", "Overview");
  assert.equal(panel(), null, "campaign change closes old scope");
  await open();
  assert.doesNotMatch(panel().textContent, /Fictional planning answer/);
  await click([...panel().querySelectorAll("button")].find(b => /recruit a campaign chair/.test(b.textContent)));
  assert.equal(JSON.parse(pending[1].init.body).campaignId, "campaign-a");
  await act(async () => { answer(1, "Only campaign A answer"); await tick(); });
  await render("a@example.invalid", "campaign-a", "Reports");
  assert.match(panel().textContent, /Only campaign A answer/, "dashboard tab changes preserve chat");
  assert.equal(document.querySelectorAll('[role="dialog"]').length, 1);
  await act(async () => { document.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "Escape", bubbles: true })); await tick(); });
  assert.equal(panel(), null, "Escape closes Radix drawer");
  await act(async () => { window.dispatchEvent(new dom.window.KeyboardEvent("keydown", { key: "E", altKey: true, shiftKey: true, bubbles: true })); await tick(); });
  assert.ok(panel(), "global shortcut remains available while another screen owns focus");
  assert.match(document.querySelector('[aria-keyshortcuts="Alt+Shift+E"]').className, /pointer-events-auto/, "launcher remains pointer-accessible over modal layers");
  assert.match(panel().textContent, /Only campaign A answer/);
  await click(button("Clear chat"));
  assert.doesNotMatch(panel().textContent, /Only campaign A answer/);

  await click([...panel().querySelectorAll("button")].find(b => /recruit a campaign chair/.test(b.textContent)));
  await render("b@example.invalid", "campaign-a", "Overview");
  assert.equal(pending[2].init.signal.aborted, true, "account switch aborts in-flight request");
  await act(async () => { answer(2, "Stale private response"); await tick(); });
  await open();
  assert.doesNotMatch(panel().textContent, /Stale private response|Only campaign A answer/);
  await click([...panel().querySelectorAll("button")].find(b => /recruit a campaign chair/.test(b.textContent)));
  await click(button("Clear chat"));
  assert.equal(pending[3].init.signal.aborted, true, "clear cancels pending answer");
  await act(async () => { answer(3, "Cleared response"); await tick(); });
  assert.doesNotMatch(panel().textContent, /Cleared response/);
  await render(null, undefined);
  await open();
  assert.match(panel().textContent, /Sign in to Ask CAT/);
  assert.doesNotMatch(panel().textContent, /Only campaign A answer|Stale private response/);

  await act(async () => { root.unmount(); await tick(); });
  dom.window.history.replaceState({}, "", "?tab=Ask");
  const legacyRoot = createRoot(document.getElementById("app"));
  await act(async () => { legacyRoot.render(React.createElement(CampaignEdge, { accountKey: null })); await tick(); });
  assert.ok(panel(), "legacy Ask deep link opens Edge");
  assert.equal(document.querySelectorAll('[role="dialog"]').length, 1);
  await act(async () => { legacyRoot.unmount(); await tick(); });
  const host = fs.readFileSync("components/campaign-platform-preview.tsx", "utf8");
  assert.equal((host.match(/<CampaignEdge /g) || []).length, 1, "exactly one host outside dashboard branches");
  assert.match(host, /\)\}\s*<CampaignEdge key=\{accessEpoch\} accountKey=\{who\} campaignId=\{tenant\?\.id\} ownerTenant=\{tenant\?\.access\?\.tenantId\}/);
  const dash = fs.readFileSync("components/demo-data-dashboard.tsx", "utf8");
  assert.doesNotMatch(dash, /CampaignAssistant|CampaignEdge|=== "Ask"|"Website", "Ask"/, "no duplicate/competing assistant tab");
  console.log("PASS Edge UI: signed-out/upload/dashboard availability, Radix accessibility/Escape/focus, close/tab persistence, account/campaign reset, abort/stale-response safety, clear, legacy links, single scoped host");
})().catch(e => { console.error(e); process.exitCode = 1; });

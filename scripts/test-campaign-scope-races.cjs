#!/usr/bin/env node
'use strict';
/*
 * Rendered, synthetic-only regressions for the real host and Team.
 * Run in the website worker:
 * NODE_PATH=/workspace/qa/node_modules node /path/test-campaign-scope-races.cjs /path/access-source
 * Requires the worker's typescript/react/react-dom and jsdom (NODE_PATH is OK).
 * No app internals are exported, rewritten, or called directly.
 */
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const {createRequire} = require('node:module');
const workerRequire = createRequire(path.join(process.cwd(), 'package.json'));
function dependency(name) {
  try { return workerRequire(name); } catch (e) {
    try { return require(name); } catch {
      throw new Error(`Missing ${name}: run from website checkout with NODE_PATH=/workspace/qa/node_modules. Original: ${e.message}`);
    }
  }
}
const ts = dependency('typescript');
const React = dependency('react');
const {JSDOM} = dependency('jsdom');
const source = path.resolve(process.argv[2] || process.env.CAMPAIGN_SCOPE_SOURCE || path.join(__dirname, '../access-source'));
const hostSource = fs.readFileSync(path.join(source, 'campaign-platform-preview.tsx'), 'utf8');
const teamSource = fs.readFileSync(path.join(source, 'campaign-team.tsx'), 'utf8');
for (const marker of ['captureScope', 'current(ticket)', 'authRequest', 'function showTenant', 'function clearActive']) {
  assert(hostSource.includes(marker), `Wrong/stale host source: missing ${marker}; copy corrected source first`);
}
assert(teamSource.includes('lifecycle.current++'), 'Wrong/stale Team source: missing unmount generation');
const dom = new JSDOM('<!doctype html><html><body></body></html>', {url: 'https://synthetic.invalid/campaign-platform-preview'});
for (const k of ['window', 'document', 'navigator', 'HTMLElement', 'HTMLInputElement', 'HTMLSelectElement', 'Event', 'MouseEvent', 'location', 'history', 'localStorage']) {
  Object.defineProperty(globalThis, k, {configurable: true, value: dom.window[k]});
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
// react-dom must initialize after the DOM globals, including for input events.
const {createRoot} = dependency('react-dom/client');
const act = React.act || dependency('react-dom/test-utils').act;
const h = React.createElement;
let requests = [], edges = [], dashboards = [], guard = null, root, container;
let enrichmentGate = null, enrichmentInputs = [];
let fileTables = [];
function deferred() {
  let resolve, reject;
  const promise = new Promise((yes, no) => { resolve = yes; reject = no; });
  return {promise, resolve, reject};
}
globalThis.fetch = (url, options = {}) => {
  const headers = deferred(), json = deferred();
  const req = {url: String(url), method: options.method || 'GET', body: options.body ? JSON.parse(options.body) : undefined,
    headers, json, claimed: false, jsonCalls: 0, status: 200};
  req.response = () => ({ok: req.status >= 200 && req.status < 300, status: req.status,
    json: () => { req.jsonCalls++; return json.promise; }});
  requests.push(req);
  return headers.promise;
};
// A deliberately small require-extensions loader: actual TSX component source,
// runtime transpilation only; all unrelated heavy UI/data dependencies are mocks.
const mocks = {
  '@/components/site-footer': {SiteFooter: () => h('footer', {'data-site-footer': ''})},
  'next/image': {__esModule: true, default: () => null},
  '@/lib/gift-chart': {formatDollars: String},
  '@/lib/campaign-platform/tenant': {
    GIFT_FIELDS: [], SAMPLE_GIFTS_CSV: '', TEMPLATE_CSV: '',
    buildDashboard: () => ({raised: 0}), autoMap: () => ({}),
    readTable: text => { fileTables.push(text); return {headers: ['Name'], rows: [[text]]}; },
  },
  '@/lib/campaign-platform/client-access': {
    installCampaignGuard: fn => { guard = fn; return () => { if (guard === fn) guard = null; }; },
    authorizeCampaignDownload: async () => async () => {},
  },
  '@/components/campaign-assistant': {CampaignEdge: props => { edges.push(props); return h('aside', {'data-edge': props.campaignId || ''}); }},
  '@/components/campaign-onboarding': {CampaignOnboarding: () => h('div', {'data-onboarding': ''})},
  '@/components/campaign-opportunities': {CampaignOpportunities: props => h('section', {'data-opportunities': props.campaign.id})},
  '@/components/campaign-screening': {CampaignScreeningPanel: props => h('section', {'data-screening': props.campaign.id})},
  '@/components/campaign-reconciliation': {CampaignReconciliation: () => null},
  '@/components/campaign-services': {CampaignServicesPanel: () => null},
  '@/components/campaign-import-data': {CampaignImportData: () => null, CampaignProfileReview: () => null},
  '@/lib/campaign-platform/import-data': {annualFields: () => [], captureImport: x => x},
  '@/lib/campaign-platform/onboarding': {campaignSizeError: () => null},
  '@/lib/campaign-platform/campaign-info': {withInfo: x => x},
  '@/components/demo-data-dashboard': {DemoDataDashboard: props => {
    dashboards.push(props); return h('div', {'data-dashboard': props.data.tenant.campaignId}, props.data.org);
  }},
  '@/lib/campaign-platform/adapter': {tenantToDonors: () => [], applyEdit: x => x, applyNotes: x => x, addPerson: x => x, addGift: x => x},
  '@/lib/campaign-platform/identity': {withIdentities: x => x},
  '@/lib/campaign-platform/screening-source': {preserveReviewedScreening: (_,body) => body},
  '@/lib/campaign-platform/refresh': {reviewRefresh: () => null},
  '@/lib/campaign-platform/enrich': {enrichTenant: async x => {
    enrichmentInputs.push(x);
    if (enrichmentGate) await enrichmentGate.promise;
    return x;
  }, enrichedCsv: () => '', sampleProvider: {}},
};
function loadActual(filename) {
  const Module = require('node:module');
  const absolute = path.join(source, filename);
  const instance = new Module(absolute, module);
  instance.filename = absolute;
  instance.paths = module.paths;
  instance.require = name => {
    if (Object.hasOwn(mocks, name)) return mocks[name];
    if (name === 'react' || name.startsWith('react/')) return dependency(name);
    throw new Error(`Unexpected actual component import ${name}; mock only unrelated dependencies explicitly`);
  };
  const old = require.extensions['.tsx'];
  require.extensions['.tsx'] = (mod, file) => {
    const out = ts.transpileModule(fs.readFileSync(file, 'utf8'), {
      fileName: file, compilerOptions: {module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2020,
        jsx: ts.JsxEmit.ReactJSX, esModuleInterop: true},
    });
    mod._compile(out.outputText, file);
  };
  try { require.extensions['.tsx'](instance, absolute); }
  finally { if (old) require.extensions['.tsx'] = old; else delete require.extensions['.tsx']; }
  return instance.exports;
}
const actualTeam = loadActual('campaign-team.tsx');
mocks['@/components/campaign-team'] = actualTeam;
const {CampaignPlatformPreview} = loadActual('campaign-platform-preview.tsx');
async function flush(fn = () => {}) { await act(async () => { await fn(); }); }
async function click(label) {
  const b = [...container.querySelectorAll('button')].find(x => x.textContent.trim() === label);
  assert(b, `Missing button: ${label}\n${container.textContent}`);
  assert(!b.disabled, `Disabled button: ${label}`);
  await flush(() => b.dispatchEvent(new MouseEvent('click', {bubbles: true})));
}
async function input(selector, value) {
  const node = container.querySelector(selector);
  assert(node, `Missing input ${selector}`);
  const proto = node.tagName === 'SELECT' ? HTMLSelectElement.prototype : HTMLInputElement.prototype;
  await flush(() => {
    Object.getOwnPropertyDescriptor(proto, 'value').set.call(node, value);
    node.dispatchEvent(new Event(node.tagName === 'SELECT' ? 'change' : 'input', {bubbles: true}));
  });
}
function take(suffix, method = 'GET', op) {
  const req = requests.find(r => !r.claimed && r.url.endsWith(suffix) && r.method === method && (op === undefined || r.body?.op === op));
  assert(req, `Missing request ${method} ${suffix} ${op || ''}. Seen: ${requests.map(r => `${r.claimed ? '*' : ''}${r.method} ${r.url} ${r.body?.op || ''}`).join(', ')}`);
  req.claimed = true;
  return req;
}
async function headers(req, status = 200) {
  req.status = status;
  await flush(() => req.headers.resolve(req.response()));
}
async function body(req, value) { await flush(() => req.json.resolve(value)); }
async function answer(req, value, status = 200) { await headers(req, status); await body(req, value); }
async function hold(req, stage, status = 200) {
  req.status = status;
  if (stage === 'json') { await headers(req, status); assert.equal(req.jsonCalls, 1, 'Response body await must actually be reached'); }
}
async function release(req, stage, value) {
  if (stage === 'fetch') await headers(req, req.status);
  await body(req, value);
}
const EMAIL_A = 'a@synthetic.invalid', EMAIL_B = 'b@synthetic.invalid';
function campaign(name, owner = `owner-${name}`, id = `campaign-${name}`, role = 'administrator') {
  return {id, name: `Campaign ${name}`, goal: 1000000, gifts: [], constituents: [], prospects: [],
    createdAt: '2026-01-01T00:00:00.000Z', info: {setup: {completed: true}},
    access: {tenantId: owner, role, owner: false}};
}
const A = campaign('A'), B = campaign('B');
function visible(t) {
  assert.equal(container.querySelector('[data-campaign-title]')?.textContent, t.name, 'Active campaign title');
  const ds = [...container.querySelectorAll('[data-dashboard]')];
  assert.equal(ds.length, 1, 'Exactly one dashboard, not just absence of stale rows');
  assert.equal(ds[0].getAttribute('data-dashboard'), t.id);
  assert.equal(container.querySelectorAll('[data-edge]').length, 1, 'Exactly one assistant boundary');
  assert.equal(container.querySelectorAll('[data-opportunities]').length, 1, 'Exactly one campaign opportunity boundary');
  assert.equal(container.querySelector('[data-opportunities]').getAttribute('data-opportunities'), t.id);
  assert.equal([...container.querySelectorAll('strong')].filter(x => x.textContent.startsWith('Campaign access:')).length, 1, 'Exactly one actual Team panel');
}
function signedOut() {
  assert(container.querySelector('[aria-label="Account email"]'), 'Must remain signed out');
  assert.equal(container.querySelectorAll('[data-dashboard]').length, 0, 'No stale dashboard after signout');
  assert(!container.textContent.includes('Signed in as'));
}
async function mount(component = h(CampaignPlatformPreview)) {
  localStorage.clear(); history.replaceState(null, '', '/campaign-platform-preview');
  requests = []; edges = []; dashboards = []; guard = null; enrichmentGate = null; enrichmentInputs = [];
  fileTables = [];
  delete window.__catapultLaunchInvite;
  container = document.createElement('div'); document.body.appendChild(container);
  root = createRoot(container); await flush(() => root.render(component));
}
async function cleanup() {
  if (root) await flush(() => root.unmount());
  root = null; container?.remove(); localStorage.clear(); delete window.__catapultLaunchInvite;
}
async function boot(list = [A, B], allowRefresh = false) {
  await mount(h(CampaignPlatformPreview, {allowRefresh}));
  await answer(take('/login'), {email: EMAIL_A});
  await answer(take('/campaigns'), {campaigns: list});
  visible(list[0]);
}
async function credentials(email) {
  await input('[aria-label="Account email"]', email);
  await input('input[type="password"]', 'synthetic-password-only');
  await click('Sign in');
}
async function logout() { await click('Sign out'); await answer(take('/login', 'DELETE'), {}); signedOut(); }
async function accountB() {
  if ([...container.querySelectorAll('button')].some(x => x.textContent === 'Sign out')) await logout();
  await credentials(EMAIL_B);
  await answer(take('/login', 'POST'), {email: EMAIL_B});
  await answer(take('/campaigns'), {campaigns: [B]}); visible(B);
}
async function switchB() {
  await input('[aria-label="Active campaign"]', JSON.stringify([B.access.tenantId, B.id]));
  await answer(take('/access', 'POST', 'check'), {role: B.access.role});
  visible(B);
}
const tests = [];
function test(name, fn) { tests.push([name, fn]); }
test('same saved campaign reselect refreshes live mutation callbacks but rejects prior scope callbacks', async()=>{
  await boot([A,B]);
  const before=dashboards.at(-1).data.tenant;
  const priorGuard=guard;
  await input('[aria-label="Active campaign"]',JSON.stringify([A.access.tenantId,A.id]));
  await answer(take('/access','POST','check'),{role:A.access.role});
  const current=dashboards.at(-1).data.tenant;
  assert.equal(await priorGuard(),false,'retained old download guard must deny after reset');
  const permission=guard();
  await answer(take('/access','POST','check'),{role:A.access.role});
  assert.equal(await permission,true,'new current download guard must revalidate after same-record reset');
  await flush(()=>before.onInfo({marker:'STALE_CALLBACK_MUST_NOT_APPLY'}));
  assert.notEqual(dashboards.at(-1).data.tenant.info.marker,'STALE_CALLBACK_MUST_NOT_APPLY');
  await flush(()=>current.onInfo({marker:'CURRENT_WEBSITE_EDIT'}));
  assert.equal(dashboards.at(-1).data.tenant.info.marker,'CURRENT_WEBSITE_EDIT','current reopened campaign callback must update state');
});
async function selectFile(promise) {
  const node=container.querySelector('input[type="file"]');
  assert(node, 'Refresh file control must exist');
  Object.defineProperty(node,'files',{configurable:true,value:[{text:()=>promise}]});
  await flush(()=>node.dispatchEvent(new Event('change',{bubbles:true})));
}
for(const mode of ['campaign-B','signout','viewer']){
  test(`refresh file read pending after ${mode} cannot apply old source or reconciliation`,async()=>{
    await boot([A,B],true);await click('Settings & account');await click('Refresh this campaign from a constituent file');
    const old=deferred();await selectFile(old.promise);
    if(mode==='campaign-B')await switchB();
    else if(mode==='signout')await logout();
    else{
      await flush(()=>window.dispatchEvent(new Event('focus')));
      await answer(take('/access','POST','check'),{role:'viewer'});
      await answer(take('/campaigns'),{campaigns:[{...A,access:{...A.access,role:'viewer'}}]});
    }
    await flush(()=>old.resolve('stale fictional source'));
    assert.deepEqual(fileTables,[],'Stale source must not even be parsed');
    if(mode==='signout')signedOut();else visible(mode==='campaign-B'?B:A);
  });
}
test('newer selected refresh file wins while earlier read is deferred',async()=>{
  await boot([A],true);await click('Settings & account');await click('Refresh this campaign from a constituent file');
  const old=deferred();await selectFile(old.promise);await selectFile(Promise.resolve('new fictional source'));
  await flush(()=>old.resolve('old fictional source'));
  assert.deepEqual(fileTables,['new fictional source']);
});
for (const stage of ['fetch', 'json']) {
  test(`initial session ${stage} after signing into B is ignored`, async () => {
    await mount(); const old = take('/login'); await hold(old, stage);
    await accountB();
    await release(old, stage, {email: EMAIL_A});
    visible(B); assert(container.textContent.includes(EMAIL_B));
    assert(!requests.some(r => !r.claimed), 'Late initial session must not start another list request');
  });
  for (const mode of ['signout', 'account-B']) {
    test(`initial list ${stage} after ${mode} cannot resurrect A`, async () => {
      await mount(); await answer(take('/login'), {email: EMAIL_A});
      const old = take('/campaigns'); await hold(old, stage);
      if (mode === 'signout') await logout(); else await accountB();
      await release(old, stage, {campaigns: [A]});
      if (mode === 'signout') signedOut(); else visible(B);
    });
    test(`signIn list ${stage} after ${mode} cannot restore campaign/account A`, async () => {
      await mount(); await answer(take('/login'), {email: null});
      await credentials(EMAIL_A); await answer(take('/login', 'POST'), {email: EMAIL_A});
      const old = take('/campaigns'); await hold(old, stage);
      if (mode === 'signout') await logout(); else await accountB();
      await release(old, stage, {campaigns: [A]});
      if (mode === 'signout') signedOut(); else visible(B);
      assert(!container.textContent.includes('No saved campaign on this account yet.'));
    });
  }
  for (const mode of ['signout', 'campaign-B']) {
  test(`redeem reload ${stage} after ${mode} is ignored`, async () => {
    await boot();
    window.__catapultLaunchInvite = 'fictional-invitation-token';
    await flush(() => window.dispatchEvent(new Event('catapult-launch-invite')));
    await click(`Accept campaign invitation as ${EMAIL_A}`);
    await answer(take('/access', 'POST', 'redeem'), {id: A.id, tenantId: A.access.tenantId});
    const old = take('/campaigns'); await hold(old, stage);
    if (mode === 'signout') await logout(); else await switchB();
    await release(old, stage, {campaigns: [A]});
    if (mode === 'signout') signedOut(); else visible(B);
    assert(!container.textContent.includes('Invitation accepted.'), 'Stale success message must not leak into B');
  });
  }
  for (const mode of ['signout', 'campaign-B']) {
    test(`checkAccess second list ${stage} after ${mode} is fenced`, async () => {
      await boot();
      await flush(() => window.dispatchEvent(new Event('focus')));
      await answer(take('/access', 'POST', 'check'), {role: 'viewer'});
      const old = take('/campaigns'); await hold(old, stage);
      if (mode === 'signout') await logout(); else await switchB();
      await release(old, stage, {campaigns: [{...A, access: {...A.access, role: 'viewer'}}]});
      if (mode === 'signout') signedOut(); else visible(B);
      assert(!container.textContent.includes('Campaign access changed'));
    });
  }
  test(`old actual Team denial ${stage} after switching B cannot clear B`, async () => {
    await boot(); await click('Manage campaign access');
    const old = take('/access', 'POST', 'team'); await hold(old, stage, 403);
    await switchB();
    await release(old, stage, {error: 'fictional old denial'});
    visible(B); assert(!container.textContent.includes('fictional old denial'));
  });
  test(`actual Team unmount while invite ${stage} pending never calls denied or refreshes`, async () => {
    let denied = 0;
    await mount(h(actualTeam.CampaignTeam, {campaign: {tenantId: A.access.tenantId, id: A.id},
      role: 'administrator', onDenied: () => denied++}));
    await click('Manage campaign access');
    await answer(take('/access', 'POST', 'team'), {owner: {email: EMAIL_A}, members: [], invitations: []});
    await input('[aria-label="Invite email"]', 'invitee@synthetic.invalid');
    await flush(() => container.querySelector('form').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true})));
    const old = take('/access', 'POST', 'invite'); await hold(old, stage, 403);
    await flush(() => root.render(h('div', null, 'Replacement scope B')));
    await release(old, stage, {error: 'fictional old denial'});
    assert.equal(denied, 0);
    assert.equal(container.textContent, 'Replacement scope B');
    assert(!requests.some(r => !r.claimed), 'Unmounted Team must not issue refresh');
  });
  test(`actual Team unmount while successful invite ${stage} pending suppresses link and followup refresh`, async () => {
    await mount(h(actualTeam.CampaignTeam, {campaign: {tenantId: A.access.tenantId, id: A.id},
      role: 'administrator', onDenied: () => assert.fail('Successful stale invitation cannot deny')}));
    await click('Manage campaign access');
    await answer(take('/access', 'POST', 'team'), {owner: {email: EMAIL_A}, members: [], invitations: []});
    await input('[aria-label="Invite email"]', 'invitee@synthetic.invalid');
    await flush(() => container.querySelector('form').dispatchEvent(new Event('submit', {bubbles: true, cancelable: true})));
    const old = take('/access', 'POST', 'invite'); await hold(old, stage);
    await flush(() => root.render(h('div', null, 'Replacement scope B')));
    await release(old, stage, {token: 'fictional-private-token'});
    assert.equal(container.textContent, 'Replacement scope B');
    assert(!requests.some(r => !r.claimed), 'Successful stale invitation must not start a team refresh');
  });
}
test('old rendered assistant callback cannot deny B, but current callback still denies', async () => {
  await boot(); const old = edges.at(-1).onDenied;
  await switchB();
  await flush(() => old()); visible(B);
  await flush(() => edges.at(-1).onDenied()); signedOutCampaignOnly();
});
function signedOutCampaignOnly() {
  assert.equal(container.querySelectorAll('[data-dashboard]').length, 0);
  assert(container.textContent.includes('Signed in as'));
  assert(container.textContent.includes('Campaign permission could not be confirmed'));
}
test('same-mounted hashchange ingests encoded invitation, scrubs URL and redeems exact token', async () => {
  await boot();
  const main = container.querySelector('main');
  const token = 'fictional+hash/token=one';
  await flush(() => {
    history.replaceState(null, '', `/campaign-platform-preview?synthetic=1#invite=${encodeURIComponent(token)}`);
    window.dispatchEvent(new Event('hashchange'));
  });
  assert.equal(container.querySelector('main'), main, 'Invitation intake must not require a remount');
  assert.equal(location.hash, '', 'Invitation hash must be scrubbed synchronously on intake');
  assert.equal(location.search, '?synthetic=1', 'Scrubbing must preserve query');
  visible(A);
  await click(`Accept campaign invitation as ${EMAIL_A}`);
  const redeem = take('/access', 'POST', 'redeem');
  assert.equal(redeem.body.token, token, 'Redeem must use decoded exact hash token');
  await answer(redeem, {id: A.id, tenantId: A.access.tenantId});
  await answer(take('/campaigns'), {campaigns: [A, B]});
  visible(A);
  assert(!container.textContent.includes('Private campaign invitation'));
});
test('same-mounted transient invitation is deleted on intake and cannot replay after dismissal', async () => {
  await boot();
  window.__catapultLaunchInvite = 'fictional-transient-one';
  await flush(() => window.dispatchEvent(new Event('catapult-launch-invite')));
  assert.equal(Object.hasOwn(window, '__catapultLaunchInvite'), false, 'Transient must be deleted, not retained or just ignored');
  assert(container.textContent.includes('Private campaign invitation'));
  await click('Dismiss invitation');
  for (const event of ['catapult-launch-invite', 'hashchange', 'popstate']) {
    await flush(() => window.dispatchEvent(new Event(event)));
    assert(!container.textContent.includes('Private campaign invitation'), `${event} must not replay consumed transient token`);
  }
  window.__catapultLaunchInvite = 'fictional-transient-two';
  await flush(() => window.dispatchEvent(new Event('catapult-launch-invite')));
  assert.equal(Object.hasOwn(window, '__catapultLaunchInvite'), false);
  await click(`Accept campaign invitation as ${EMAIL_A}`);
  const redeem = take('/access', 'POST', 'redeem');
  assert.equal(redeem.body.token, 'fictional-transient-two', 'Later transient must replace dismissed token without remount');
  await answer(redeem, {id: A.id, tenantId: A.access.tenantId});
  await answer(take('/campaigns'), {campaigns: [A, B]});
  visible(A);
});
test('deferred create enrichment after signout cannot restore campaign or send save mutation', async () => {
  await boot(); await click('New campaign');
  enrichmentGate = deferred();
  await click('Create campaign & start setup (no donor file yet)');
  assert.equal(enrichmentInputs.length, 1, 'Create must actually reach the deferred enrichment await');
  await logout();
  await flush(() => enrichmentGate.resolve());
  signedOut();
  assert.equal(container.querySelectorAll('[data-onboarding]').length, 0, 'Stale create cannot reopen onboarding');
  assert(!requests.some(r => r.url.endsWith('/campaigns') && r.method === 'POST'), 'Stale create cannot save under a changed account');
  assert.equal(localStorage.length, 0, 'Stale create cannot retain a browser campaign');
});
for (const stage of ['fetch', 'json']) {
  test(`register ${stage} after newer B signin intent cannot restore A or leak success`, async () => {
    await mount(); await answer(take('/login'), {email: null});
    await input('[aria-label="Account email"]', EMAIL_A);
    await input('input[type="password"]', 'synthetic-password-only');
    await click('Create account');
    const old = take('/register', 'POST'); await hold(old, stage);
    await credentials(EMAIL_B);
    assert(!requests.some(r => r.url.endsWith('/login') && r.method === 'POST'), 'B login must wait for register cookie response');
    await release(old, stage, {email: EMAIL_A});
    assert(!container.textContent.includes('Account created.'), 'Stale register success must not change current message');
    await answer(take('/login', 'POST'), {email: EMAIL_B});
    await answer(take('/campaigns'), {campaigns: [B]});
    visible(B); assert(container.textContent.includes(EMAIL_B));
    assert(!container.textContent.includes('Account created.'));
  });
  test(`auth ${stage} serialized: stale A response cannot overwrite newer B cookie/session`, async () => {
    await mount(); await answer(take('/login'), {email: null});
    await credentials(EMAIL_A);
    const a = take('/login', 'POST'); await hold(a, stage);
    await credentials(EMAIL_B);
    assert.equal(requests.filter(r => r.url.endsWith('/login') && r.method === 'POST').length, 1,
      'B auth fetch must not start while A auth request still owns the cookie response');
    // Simulate browser Set-Cookie at arrival of fetch response, not JSON parsing.
    let cookie = stage === 'json' ? EMAIL_A : null;
    if (stage === 'fetch') { cookie = EMAIL_A; await headers(a); }
    await body(a, {email: EMAIL_A});
    const b = take('/login', 'POST');
    assert.equal(b.body.email, EMAIL_B);
    assert.equal(requests.filter(r => r.url.endsWith('/campaigns')).length, 0, 'Stale A login must not start a campaign list');
    cookie = EMAIL_B; await answer(b, {email: EMAIL_B});
    await answer(take('/campaigns'), {campaigns: [B]});
    assert.equal(cookie, EMAIL_B); visible(B);
    assert(container.textContent.includes(EMAIL_B));
    assert(!container.textContent.includes(`Signed in as ${EMAIL_A}`));
  });
}
test('compact Launch settings stay collapsed without unmounting the actual dashboard; setup stays reachable',async()=>{
  await boot();
  const settings=container.querySelector('#launch-settings');assert.equal(settings.hidden,true);
  assert.equal(container.querySelector('[data-dashboard]').getAttribute('data-dashboard'),A.id);
  await click('Settings & account');assert.equal(settings.hidden,false);
  assert(container.textContent.includes('Manage campaign access'));assert(container.textContent.includes('Download enriched file'));
  await click('Close settings');assert.equal(settings.hidden,true);visible(A);
  await click('Edit campaign setup');assert(container.querySelector('[data-onboarding]'));assert.equal(container.querySelectorAll('[data-dashboard]').length,0);
  await click('Hide setup');visible(A);
});
test('viewer keeps dashboard and settings but no campaign setup mutation button',async()=>{
  const viewer=campaign('V','owner-V','campaign-V','viewer');await boot([viewer]);
  assert.equal(container.querySelector('#launch-settings').hidden,true);
  assert(![...container.querySelectorAll('button')].some(b=>/^(Edit|Complete) campaign setup$/.test(b.textContent)));
  await click('Settings & account');assert(container.textContent.includes('Read-only viewer'));visible(viewer);
});
(async () => {
  let failed = 0;
  const selected=process.env.CP_SCOPE_FILTER ? tests.filter(([name])=>new RegExp(process.env.CP_SCOPE_FILTER).test(name)) : tests;
  assert(selected.length>0,'Test filter must select at least one case');
  console.log(`Actual rendered source: ${source}`);
  console.log(`Running ${selected.length} narrow deferred-response regressions`);
  for (const [name, fn] of selected) {
    try { await fn(); console.log(`ok - ${name}`); }
    catch (error) { failed++; console.error(`not ok - ${name}\n${error.stack}`); }
    finally { await cleanup(); }
  }
  console.log(`${selected.length - failed}/${selected.length} passed`);
  dom.window.close();
  process.exitCode = failed ? 1 : 0;
})().catch(error => { console.error(error); process.exitCode = 1; });

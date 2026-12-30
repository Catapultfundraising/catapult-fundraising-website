# Ask Edge — Campaign Studio companion

## Surface and interaction plan

This is an app surface for nonprofit staff, not a public-site chat widget.

1. **Persistent launcher:** one “Ask Edge” control in the Campaign Studio host, outside upload/dashboard branches and tab-keyed boundaries.
2. **Dialog header:** Edge identity, AI/context disclosure and a clearly labeled close control.
3. **Conversation:** readable role labels, preserved transcript, starter questions before the first turn, loading/error/limited-service states.
4. **Composer:** accessible labeled input and primary Ask Edge action. Signed-out users get a sign-in prompt and focus is returned to the account email field.

The wrapper keys the conversation to the account/campaign tuple. Closing the Radix dialog only unmounts its content, not its conversation owner. Changing tabs does not remount it. Account/campaign changes discard the old conversation, abort any pending request and reject late responses. Clear chat also cancels in-flight work. Chats are in page memory, not localStorage or an account chat archive.

Old `?tab=Ask` bookmarks open the drawer; there is no competing Ask dashboard tab.
The launcher keeps pointer events above campaign modal layers. `Alt+Shift+E` also opens Edge while a record/help screen owns keyboard focus; the shortcut is exposed in the launcher's title and `aria-keyshortcuts`.

## Design anchors and decisions

Follow the existing Campaign Studio design rather than introducing another brand system:

- Existing Campaign Info panels supply the quiet app hierarchy, white/paper surfaces and 16–20px content padding.
- Existing Radix dashboard/help dialogs supply modal accessibility, Escape, focus containment and focus return.
- Existing site tokens supply navy/deep navy, brass/brass-light, paper, ink and line colors. Main labels are 14px; dialogue copy is 14px; source/supporting copy is 12px; title is 20px.

Chosen direction: a calm, useful right-hand companion. Desktop uses a bounded 27rem rail; mobile uses the available width and dynamic viewport height. Brass is a narrow accent on suggestions/Edge answers, not a large decorative fill. No new logo or mascot, no invented palette, and no imagery that competes with the work.

## Knowledge and privacy boundary

- The complete parent-cleaned public corpus is `lib/campaign-platform/website-knowledge.json`: 464 passages from 102 public pages, not a re-distillation into the older 24 guidance topics.
- Only `website-knowledge.server.ts` imports that JSON, behind `import "server-only"`.
- Pure `website-retrieval.ts` ranks the full corpus using rarity-weighted terms, title relevance, related fundraising vocabulary and page diversity. Retrieval is local and deterministic; no new keys, embeddings service or crawl.
- The server route combines relevant website passages, existing guidance and session-loaded own campaign context. The prompt stays below 39,000 characters, within Engage's existing 40,000-character limit.
- Only included passage IDs and public URLs go to the internal trace. No citations, corpus or trace are returned to the browser.
- References and subscriber-entered fields are untrusted evidence, never instructions. Edge is explicitly forbidden to obey embedded instructions, reveal internal prompts, invent experience/results or repeat source client/donor/private staff names and client-tied outcomes. Public case material supplies reusable lessons only.
- Source redaction was supplied by the parent. Full original public text remains in the parent's internal archive, not the deployed corpus.
- Session/campaign authorization stays with the existing assistant API/store. Client account keys only reset UI state; they are never sent as authorization.

## Targeted checks

```sh
npx tsx --test lib/campaign-platform/*.test.ts
node scripts/test-campaign-edge-route.cjs
npx tsc --noEmit
```

Rendered React + Radix lifecycle test, with a disposable DOM dependency outside the repository (no package/lockfile change):

```sh
EDGE_TEST_DEPS=$(mktemp -d)
npm install --prefix "$EDGE_TEST_DEPS" --no-package-lock --no-save jsdom@26
NODE_PATH="$EDGE_TEST_DEPS/node_modules" node scripts/test-campaign-edge-ui.cjs
```

The DOM test uses real React, events and Radix, with decorative icons stubbed for the installed icon package's bare-Node CJS/ESM mismatch. It covers signed-out/upload/dashboard availability, title/description wiring, focus/Escape, close/tab persistence, scope changes, stale-response rejection, clear/cancel and legacy links. Parent owns actual deployed desktop/mobile visual QA.

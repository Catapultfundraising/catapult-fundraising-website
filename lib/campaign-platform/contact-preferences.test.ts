import test from "node:test";
import assert from "node:assert/strict";
import { contactRestrictions, requireContactChannel } from "./contact-preferences";
import { tenantToDonors } from "./adapter";
import type { TenantRecord } from "./tenant";
test("channel restrictions, combinations and global suppression", () => {
  assert.deepEqual(contactRestrictions("Do Not Call; No Email").blocked, ["call", "email"]);
  assert.deepEqual(contactRestrictions("Do Not Mail").blocked, ["mail"]);
  for (const p of ["DNC", "Do Not Contact", "Do Not Solicit", "opted out", "unsubscribe"])
    assert.deepEqual(contactRestrictions(p).blocked, ["call", "email", "mail"]);
  assert.deepEqual(contactRestrictions("Ｎｏ Ｅｍａｉｌ").blocked, ["email"]);
  assert.throws(() => requireContactChannel("No Call", "call"));
  assert.doesNotThrow(() => requireContactChannel("No Call", "email"));
});
test("unknown/malformed instructions fail closed, including permissive text and mixed clauses", () => {
  for (const p of ["email only", "No Call and ask spouse", "do not call / email", ["No Call"], {}, "No SMS", "," , "x".repeat(1001)])
    assert.deepEqual(contactRestrictions(p), { blocked: ["call", "email", "mail"], review: true });
  assert.deepEqual(contactRestrictions(undefined).blocked, []);
  assert.equal(contactRestrictions("No Email", "Deceased").blocked.length, 3);
  assert.equal(contactRestrictions("", undefined, "YES").blocked.length, 3);
});
const fixture = (dnc: string): TenantRecord => ({
  id: "fictional", name: "Fictional campaign", goal: 10000, createdAt: "", gifts: [], prospects: [],
  constituents: [{ name: "Fictional Person", state: "", given: 0, profile: { dnc, email: "person@example.invalid", cell: "2025550100" } }],
});
test("real adapter suppresses destinations, preserves source and exposes restrictions in exported flags", () => {
  for (const [p, email, phone] of [
    ["No Call", "person@example.invalid", ""], ["No Email", "", "2025550100"],
    ["No Mail", "person@example.invalid", "2025550100"], ["Do Not Contact", "", ""], ["ask first", "", ""],
  ]) {
    const t = fixture(p), before = JSON.stringify(t), d = tenantToDonors(t)[0];
    assert.equal(d.email, email); assert.equal(d.phone, phone);
    assert.ok(d.flags.some(f => f.startsWith("Contact:")));
    assert.equal(JSON.stringify(t), before);
  }
  const t = fixture(""); t.constituents![0].profile!.deceased = "Y";
  assert.equal(tenantToDonors(t)[0].email, "");
});

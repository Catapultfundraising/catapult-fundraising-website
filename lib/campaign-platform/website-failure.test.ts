import test from "node:test";
import assert from "node:assert/strict";
import { AccessError } from "./access-model";
import { accessFailure } from "./access-http";
test("actual HTTP failure owner emits only for server failures, never the caught secret", async () => {
  const lines: string[] = [], original = console.error;
  console.error = (x: string) => lines.push(x);
  try {
    const unavailable = accessFailure(new Error("fictional-secret@example.invalid"));
    assert.equal(unavailable.status, 503);
    assert.equal((await unavailable.json()).error.includes("fictional-secret"), false);
    assert.equal(lines.length, 1);
    accessFailure(new AccessError("denied", "No access"));
    accessFailure(new AccessError("conflict", "Reload"));
    assert.equal(lines.length, 1);
    accessFailure(new AccessError("unavailable", "Unavailable"));
    assert.equal(lines.length, 2);
    assert.equal(lines.some(l => l.includes("fictional-secret")), false);
  } finally { console.error = original; }
});

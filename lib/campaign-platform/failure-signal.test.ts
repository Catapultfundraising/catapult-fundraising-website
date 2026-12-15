import test from "node:test";
import assert from "node:assert/strict";
import { launchFailureSignal } from "./failure-signal";
test("failure event is fixed and contains no payload", () => {
  const rows: string[] = [];
  launchFailureSignal("backend", x => rows.push(x));
  assert.deepEqual(JSON.parse(rows[0]), { event: "launch_operation_failure", version: 1, side: "backend", severity: "error" });
  assert.doesNotThrow(() => launchFailureSignal("website", () => { throw Error("unavailable"); }));
});

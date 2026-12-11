import "server-only";
import { createHash } from "node:crypto";

// Per-instance defense in depth, not a distributed provider-spend allowance.
// No credentials, identities or question text are retained in this bounded map.
const entries = new Map<string, { start: number; count: number; active: number }>();
const WINDOW = 60_000, MAX_KEYS = 512;
export function admitAssistant(identity: string, now = Date.now()): (() => void) | null {
  for (const [key, entry] of entries) if (!entry.active && now - entry.start >= WINDOW) entries.delete(key);
  const key = createHash("sha256").update(identity).digest("hex");
  let entry = entries.get(key);
  if (!entry) {
    if (entries.size >= MAX_KEYS) return null;
    entry = { start: now, count: 0, active: 0 }; entries.set(key, entry);
  }
  if (now - entry.start >= WINDOW) { entry.start = now; entry.count = 0; }
  if (entry.count >= 30 || entry.active >= 2) return null;
  entry.count++; entry.active++;
  let released = false;
  return () => { if (!released) { released = true; entry!.active--; } };
}

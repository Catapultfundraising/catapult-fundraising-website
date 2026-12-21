/** Inlined by next.config.js from checkout bytes at build, never a request field.
 * A missing/malformed build identity cannot authorize fingerprint-bound advice.
 */
export function catCodeFingerprint(): string | null {
  const value = process.env.CAT_CODE_FINGERPRINT;
  return typeof value === "string" && /^[a-f0-9]{64}$/.test(value) ? value : null;
}

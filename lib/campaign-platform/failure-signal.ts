/** Fixed operational signal only. Never pass messages, request bodies, tokens,
 * donor identifiers, email addresses or SQL/connection errors into telemetry. */
export function launchFailureSignal(side: "website" | "backend", write: (line: string) => void = console.error) {
  try { write(JSON.stringify({ event: "launch_operation_failure", version: 1, side, severity: "error" })); }
  catch { /* Observability must never replace the original response. */ }
}

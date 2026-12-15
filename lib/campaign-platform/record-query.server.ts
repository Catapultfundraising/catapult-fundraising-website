import "server-only";
import { parseRecordQuery } from "./record-query";

/** Call once at server request admission, never accept a browser-supplied clock. */
export function parseRecordQueryNow(question: string) {
  const now = new Date();
  return parseRecordQuery(question, now);
}

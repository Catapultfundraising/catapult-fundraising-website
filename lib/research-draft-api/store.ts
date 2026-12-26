import { ApiError, Fields, Kind } from "./model";
export interface Draft {
  id: string; type: Kind; status: "draft" | "sent_for_approval" | "approved";
  created_via: "api"; created_at: string; updated_at: string; revision: number;
  fields: Fields; data: Fields;
}
export interface State {
  version: 1;
  records: Record<string, Draft>;
  receipts: Record<string, { digest: string; response: Fields }>;
  rate: Record<string, { minute: number; count: number }>;
}
export const emptyState = (): State => ({ version: 1, records: {}, receipts: {}, rate: {} });
/** One CAS includes record, list/index, revisions, replay receipts and rate counters. */
export interface AtomicStore {
  transact<T>(change: (state: State) => T): Promise<T>;
}
export interface CasTransport {
  read(): Promise<{ token: string | null; state: State }>;
  replace(token: string | null, state: State): Promise<boolean>;
}
/** Only a changed canonical generation during a read is safe to reread.
 * Integrity failures, provider errors and ambiguous writes must never use this.
 */
export class ReadContentionError extends Error {}
/** Concrete transactional coordinator. change MUST be synchronous and side-effect free. */
export function atomicStore(transport: CasTransport): AtomicStore {
  return {
    async transact<T>(change: (state: State) => T): Promise<T> {
      for (let n = 0; n < 8; n++) {
        let snapshot;
        try { snapshot = await transport.read(); }
        catch (e) {
          if (e instanceof ReadContentionError) continue;
          throw e;
        }
        const { token, state } = snapshot;
        const next = structuredClone(state);
        const result = change(next);
        if (JSON.stringify(next) === JSON.stringify(state)) return result;
        if (await transport.replace(token, next)) return result;
      }
      throw new ApiError(503, "store_busy", "Draft store is busy. Read back before retrying a write.");
    },
  };
}

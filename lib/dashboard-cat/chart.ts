import * as jag from "@/lib/jag-gc2p";
import * as csnf from "@/lib/csnf-gc2p";
import * as pvas from "@/lib/pvas-gc2p";
import * as wcbhc from "@/lib/wcbhc-gc2p";
import * as baq from "@/lib/baq-gc2p";
import * as imas from "@/lib/imas-gc2p";
import type { PortalClient } from "@/lib/portal-v2/clients";

/** Preserve each dashboard's actual GC2P cutoff, curated/ask seating and exclusions.
 * A full gift chart can include levels which its GC2P owner intentionally omits.
 */
export function dashboardCoverage(client: PortalClient, goal: number, snapshot: unknown, index: unknown[], tracking: unknown) {
  const owner = { jag, csnf, pvas, wcbhc, baq, imas }[client];
  const pool = (snapshot as { pool: unknown[] }).pool;
  const result = owner.seatGc2p(goal, pool as never, tracking as never,
    owner.extrasFromIndex(index as never, tracking as never, pool as never) as never);
  return result.seated.map(s => ({ level: s.level, prospects: s.people.length }));
}

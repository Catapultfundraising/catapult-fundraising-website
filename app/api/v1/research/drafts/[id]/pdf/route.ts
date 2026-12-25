import { handle, runtimeDependencies } from "@/lib/research-draft-api/runtime";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function GET(req: Request, ctx: { params: Promise<{ id: string }> }) {
  return handle(req, { ...(await ctx.params), pdf: true }, runtimeDependencies());
}

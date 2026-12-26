import { handle, runtimeDependencies } from "@/lib/research-draft-api/runtime";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ id: string }> };
export async function GET(req: Request, ctx: Context) {
  return handle(req, await ctx.params, runtimeDependencies());
}
export async function PATCH(req: Request, ctx: Context) {
  return handle(req, await ctx.params, runtimeDependencies());
}

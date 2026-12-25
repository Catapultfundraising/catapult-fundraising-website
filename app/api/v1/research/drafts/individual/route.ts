import { handle, runtimeDependencies } from "@/lib/research-draft-api/runtime";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export async function POST(req: Request) {
  return handle(req, { create: "individual" }, runtimeDependencies());
}

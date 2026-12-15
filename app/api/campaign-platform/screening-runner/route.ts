import { getStore } from "@/lib/campaign-platform/server";
import { screeningRunner } from "@/lib/campaign-platform/screening-runner.server";
export const dynamic = "force-dynamic";
export const runtime = "nodejs";
export const maxDuration = 60;
export const POST = (req: Request) => screeningRunner(req, getStore);

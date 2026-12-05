import { isImasDataAuthed } from "@/lib/imas-data-auth";
import { dashboardAssistantRoute } from "@/lib/dashboard-cat/route.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export const { POST } = dashboardAssistantRoute("imas", isImasDataAuthed);

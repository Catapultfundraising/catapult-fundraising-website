import { isPvasDataAuthed } from "@/lib/pvas-data-auth";
import { dashboardAssistantRoute } from "@/lib/dashboard-cat/route.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 120;
export const { POST } = dashboardAssistantRoute("pvas", isPvasDataAuthed);

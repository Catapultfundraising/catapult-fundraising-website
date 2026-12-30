import { advicePublicationRoute, advicePublicationStatus } from "@/lib/shared-advice/publication-route.server";
export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;
export const POST = advicePublicationRoute();
export const GET = advicePublicationStatus();

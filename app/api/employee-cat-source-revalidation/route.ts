import {sourceRevalidationRoute} from "@/lib/dashboard-cat/source-revalidation-route.server";
export const runtime="nodejs";
export const maxDuration=60;
export const {GET,POST}=sourceRevalidationRoute();

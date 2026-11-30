import {productionDocumentImportRoute} from "@/lib/dashboard-cat/production-documents-import.server";
export const runtime="nodejs";
export const dynamic="force-dynamic";
export const maxDuration=60;
export const {POST}=productionDocumentImportRoute();

import {documentImportRoute} from "@/lib/dashboard-cat/documents-import.server";
export const runtime="nodejs";
export const maxDuration=120;
export const {POST}=documentImportRoute();

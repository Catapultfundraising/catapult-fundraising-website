type RoutingPolicy = { ordinaryHosts: string[]; clientHosts: string[] };
export function routingPolicy(value?: unknown): RoutingPolicy | null;
export function classifyHost(host: string | null, policy: RoutingPolicy | null): "off" | "ordinary" | "campaign" | "deny";
export function scopeRedirects<T>(redirects: T[], policy?: RoutingPolicy | null): T[];
export const INTERNAL: string;
export const MARKER: string;

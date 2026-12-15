// Edge/config-compatible routing only. This never grants hosting eligibility.
const installed = require("./hosting-hosts.json");
const SUFFIX = ".campaigns.catapultfr.com";
const INTERNAL = "/api/campaign-platform/hosted-page";
const MARKER = "x-launch-hosted-original-target";
const dns = value => typeof value === "string" && value.length <= 253 &&
 value === value.toLowerCase() && value.includes(".") &&
 value.split(".").every(p => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(p));
function routingPolicy(value = installed) {
 if (!value || value.enabled !== true) return null;
 if (Object.keys(value).sort().join("|") !== "clientHosts|enabled|ordinaryHosts|version" || value.version !== 1 ||
  !Array.isArray(value.ordinaryHosts) || !value.ordinaryHosts.length || !Array.isArray(value.clientHosts) ||
  [...value.ordinaryHosts,...value.clientHosts].some(h => !dns(h)) ||
  new Set([...value.ordinaryHosts,...value.clientHosts]).size !== value.ordinaryHosts.length + value.clientHosts.length ||
  value.ordinaryHosts.some(h => h.endsWith(SUFFIX) || h === SUFFIX.slice(1)))
  throw Error("invalid-hosting-routing-policy");
 return { ordinaryHosts: value.ordinaryHosts, clientHosts: value.clientHosts };
}
function classifyHost(host, policy) {
 if (!policy) return "off";
 if (!dns(host)) return "deny";
 if (policy.ordinaryHosts.includes(host)) return "ordinary";
 if (host.endsWith(SUFFIX) || policy.clientHosts.includes(host)) return "campaign";
 return "deny";
}
function scopeRedirects(redirects, policy = routingPolicy()) {
 if (!policy) return redirects;
 // Host condition is evaluated BEFORE middleware. Never a broad suffix match.
 const value = `(?:${policy.ordinaryHosts.map(h => h.replace(/\./g,"\\.")).join("|")})`;
 return redirects.map(rule => ({ ...rule, has: [...(rule.has ?? []), { type: "host", value }] }));
}
module.exports = { routingPolicy, classifyHost, scopeRedirects, INTERNAL, MARKER };

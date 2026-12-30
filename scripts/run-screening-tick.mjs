// Operator routine carrier. No automatic retries, redirects or response logging.
// Install a bounded schedule only after the activation checklist is approved.
const endpoint = "https://catapult-fundraising-website-git-campai-5c33c6-wwwcatapultfrcom.vercel.app/api/campaign-platform/screening-runner";
const secret = process.env.LAUNCH_SCREENING_RUNNER_SECRET;
if (!secret || secret.length < 32 || secret.length > 256) throw Error("screening-runner-credential-not-configured");
try {
  const response = await fetch(endpoint, { method: "POST", redirect: "manual", cache: "no-store",
    headers: { authorization: `Bearer ${secret}` }, signal: AbortSignal.timeout(65000) });
  console.log(JSON.stringify({ status: response.status, state: response.ok ? "tick-returned-check-saved-progress" : "held-check-saved-progress" }));
  if (!response.ok) process.exitCode = 1;
} catch {
  console.log(JSON.stringify({ state: "unconfirmed-check-saved-progress-no-retry" }));
  process.exitCode = 1;
}

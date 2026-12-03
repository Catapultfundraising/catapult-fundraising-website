import { createKnowledgePolicy } from "./approved-knowledge";

// Separate authorization envelope over the same approved reusable library.
// The withdrawn preview pilot namespace is intentionally not supported.
export const LAUNCH_ADVICE_CONTRACT = Object.freeze({
  policy: "launch-shared-advice-v1",
  audience: "catapult-launch",
  reviewKind: "launch-advice-review-v1",
  artifactKind: "launch-approved-advice-v1",
  manifestKind: "launch-advice-manifest-v1",
  prefix: "launch-advice/reviewed/v1/",
});
export const launchAdvicePolicy = createKnowledgePolicy(LAUNCH_ADVICE_CONTRACT);

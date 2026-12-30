// Compatibility facade: Launch and employee CAT use one policy-parameterized owner.
export { canonical, knowledgeHash, bytesHash, MAX_KNOWLEDGE_BYTES,
  type PublicationReview, type ApprovedPassage, type ApprovedArtifact,
  type KnowledgeManifest, type KnowledgeReader, type KnowledgeSelection } from "../shared-advice/approved-knowledge";
import { launchAdvicePolicy, LAUNCH_ADVICE_CONTRACT } from "../shared-advice/launch-policy";
export const REUSE_POLICY = LAUNCH_ADVICE_CONTRACT.policy;
export const REUSE_AUDIENCE = LAUNCH_ADVICE_CONTRACT.audience;
export const { approvePublication, publishPassages, publishLegacy, validateArtifact,
  validateManifest, createApprovedKnowledge } = launchAdvicePolicy;

import { createKnowledgePolicy } from "../shared-advice/approved-knowledge";

/** Employee review is NOT Launch publication approval (or vice versa).
 * The private original-source mapping stays outside this artifact and repository.
 */
export const EMPLOYEE_ADVICE_CONTRACT = Object.freeze({
  policy: "employee-shared-advice-v1",
  audience: "employee-dashboards",
  reviewKind: "employee-advice-review-v1",
  artifactKind: "employee-approved-advice-v1",
  manifestKind: "employee-advice-manifest-v1",
  prefix: "employee-advice/reviewed/v1/",
});
export const employeeAdvicePolicy = createKnowledgePolicy(EMPLOYEE_ADVICE_CONTRACT);

/** Additive v1 draft model. No imports from browser forms, mail, paid research or legacy saves. */
export type Kind = "individual" | "foundation";
export type Fields = Record<string, any>;
export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string,
    public details: { field: string; issue: string }[] = []) { super(message); }
}
export function invalid(field: string, issue: string): never {
  throw new ApiError(422, "validation_failed", "One or more fields are invalid.", [{ field, issue }]);
}
type Rule = (value: any, path: string) => any;
const text: Rule = (v, p) => {
  if (v === null) return "";
  if (typeof v !== "string") invalid(p, "must be a string");
  if (v.length > 200000) invalid(p, "text exceeds 200000 characters");
  if (/<\/?[a-z][^>]*>/i.test(v)) invalid(p, "HTML is not accepted");
  return v;
};
const narrative: Rule = (v, p) => {
  const s = text(v, p);
  if (/\b[1-8][A-D]\b/.test(s)) invalid(p, "keep raw rating tiers in rating.catapult_rating only");
  return s;
};
const enumeration = (values: string[]): Rule => (v, p) => {
  if (v === null || v === "") return "";
  if (typeof v !== "string" || !values.includes(v)) invalid(p, "unsupported value");
  return v;
};
const list = (rule: Rule): Rule => (v, p) => {
  if (!Array.isArray(v) || v.length > 5000) invalid(p, "must be an array of at most 5000 entries");
  return v.map((item, i) => rule(item, `${p}.${i}`));
};
function object(rules: Record<string, Rule>, v: any, p = ""): Fields {
  if (!v || typeof v !== "object" || Array.isArray(v)) invalid(p || "body", "must be an object");
  const unknown = Object.keys(v).filter(k => !Object.hasOwn(rules, k));
  if (unknown.length) throw new ApiError(422, "validation_failed", "One or more fields are invalid.",
    unknown.map(k => ({ field: p ? `${p}.${k}` : k, issue: "unknown or forbidden field" })));
  return Object.fromEntries(Object.entries(v).map(([k, value]) => [k, rules[k](value, p ? `${p}.${k}` : k)]));
}
const row = (rules: Record<string, Rule>): Rule => (v, p) => object(rules, v, p);
const strings: Rule = (v, p) => Array.isArray(v) ? list(text)(v, p) : text(v, p);
const star: Rule = (v, p) => {
  if (!Number.isInteger(v) || v < 1 || v > 5) invalid(p, "must be an integer from 1 to 5");
  return v;
};
const rating: Rule = (v, p) => {
  if (v === null) return null;
  const r = object({ stars: star, catapult_rating: (x, path) => {
    if (typeof x !== "string" || !/^[1-8][A-D]$/.test(x)) invalid(path, "must be a capacity tier and grade");
    return x;
  } }, v, p);
  if (!Object.hasOwn(r, "stars")) invalid(`${p}.stars`, "is required");
  return r;
};
export const MAX_IMAGE = 8 * 1024 * 1024;
const image: Rule = (v, p) => {
  if (v === null) return null;
  const r = object({ filename: text, content_type: text, data_base64: (x, path) => {
    if (typeof x !== "string") invalid(path, "must be a string");
    return x;
  }, url: text }, v, p);
  if (!["image/jpeg", "image/png", "image/webp"].includes(r.content_type))
    throw new ApiError(415, "unsupported_media_type", "Unsupported image type.");
  // Remote downloads intentionally held: no caller-controlled outbound requests/SSRF.
  if (Object.hasOwn(r, "url")) invalid(`${p}.url`, "remote image intake is held; supply data_base64");
  const b = r.data_base64;
  if (typeof b !== "string" || !b)
    invalid(`${p}.data_base64`, "must be canonical base64");
  if (b.length > Math.ceil(MAX_IMAGE / 3) * 4)
    throw new ApiError(413, "payload_too_large", "Image exceeds 8 MB.");
  const decoded = Buffer.from(b, "base64");
  if (decoded.length > MAX_IMAGE) throw new ApiError(413, "payload_too_large", "Image exceeds 8 MB.");
  // Roundtrip validates padding/alphabet without a repeated-group regex on megabytes.
  if (decoded.toString("base64") !== b) invalid(`${p}.data_base64`, "must be canonical base64");
  return r;
};
const date: Rule = (v, p) => {
  const s = text(v, p);
  if (s && (!/^\d{4}-\d{2}-\d{2}$/.test(s) || !Number.isFinite(Date.parse(s)) ||
    new Date(s).toISOString().slice(0, 10) !== s)) invalid(p, "must be a real YYYY-MM-DD date");
  return s;
};
const common: Record<string, Rule> = {
  client_code: text, date_created: date, cptid: text, client_id: text, rating,
  giving_capacity_5yr: text, other_pertinent_information: narrative, solicitation_tips: narrative,
};
const grant = row({ year: text, grantee_note: narrative, amount: text,
  status: enumeration(["paid", "approved_for_future_payment"]) });
const individual: Record<string, Rule> = {
  ...common, prospect_name: text, profile_photo: image, spouse_photo: image,
  wealth_rating_code: (v, p) => {
    if (v === null || v === "") return "";
    if (typeof v !== "string" || !/^1-[1-5]$/.test(v)) invalid(p, "must be 1-1 through 1-5");
    return v;
  },
  phones: list(row({ type: enumeration(["Mobile", "Home", "Work", "Fax", "Spouse", "Other"]), custom_label: text, number: text })),
  emails: list(row({ type: enumeration(["Personal", "Work", "Spouse", "Other"]), custom_label: text, address: text })),
  children: list(row({ name: text, age: text, other_info: narrative })),
  education: list(row({ institution: text, degree: enumeration(["High School Diploma", "Associate's", "Bachelor's", "Master's", "MBA", "JD", "MD", "PhD", "Honorary Degree", "Other", "Unknown"]), year: text })),
  giving_history_to_org: list(row({ year: text, amount: text, comments: narrative })),
  real_estate: list(row({ address: narrative, description: narrative, value: text, purchase_info: text, photo: image })),
  other_assets: list(row({ asset: narrative, type: text, value: text })),
  philanthropic_history: list(row({ recipient: narrative, category: enumeration(["Animal Welfare", "Arts & Culture", "Civic & Community", "Disaster Relief", "Education", "Environment & Conservation", "Faith-Based / Religious", "Foundation / Grantmaking", "Healthcare", "Higher Education", "Human Services", "International", "Other", "Political", "Public / Societal Benefit", "Social Service", "Sports & Recreation", "Unknown", "Veterans", "Youth Development"]), year: text, amount: text })),
  political_contributions: list(row({ organization: narrative, year: text, amount: text })),
  marital_status: enumeration(["Single", "Married", "Divorced", "Implied Divorced", "Widowed", "Dating", "Unknown"]),
  military_branch: enumeration(["None", "Army", "Navy", "Air Force", "Marine Corps", "Coast Guard", "Space Force", "National Guard", "Unknown"]),
  political_affiliation: enumeration(["Democrat", "Leans Democrat", "Republican", "Leans Republican", "Independent", "Supports Both Parties", "Unknown"]),
};
for (const k of ["estimated_income", "net_worth", "estimated_liquidity", "stock_value", "total_charitable_giving", "recommended_ask_amount", "spouse_name", "parents", "military_details", "religion"]) individual[k] = text;
for (const k of ["home_address", "born", "hobbies_interests", "relationship_to_org", "business_addresses", "family_foundation", "additional_information", "boards", "clubs_affiliations", "business_colleagues", "liquidity_notes"]) individual[k] = narrative;
const foundation: Record<string, Rule> = {
  ...common, foundation_name: text, logo: image, address: strings, star_rating: star,
  executives: list(row({ name: text, title: text, contact_info: text, phone: strings, email: strings, bio: narrative, headshot: image })),
  selected_grants: list(grant), grants_paid: list(grant), grants_approved_future: list(grant),
  required_attachments: list(narrative),
};
for (const k of ["ein", "phone", "website", "relationship_to_client", "due_date", "potential_grant_range"]) foundation[k] = text;
for (const k of ["giving_history_to_client", "mission_purpose", "mission_giving_priorities", "history", "officers_directors", "financial_data", "geographic_focus", "fields_of_interest", "program_areas", "types_of_support", "limitations", "application_information", "grant_commitments_summary"]) foundation[k] = narrative;
const calculated = ["realEstateValue", "realEstatePropertyCount", "nonPhilanthropicPoliticalGiving", "real_estate_value", "real_estate_property_count", "non_philanthropic_political_giving"];
export function validate(kind: Kind, input: unknown, create: boolean): { fields: Fields; warnings: string[] } {
  if (!input || typeof input !== "object" || Array.isArray(input)) invalid("body", "must be an object");
  const body = { ...input } as Fields;
  const warnings: string[] = [];
  if (kind === "individual") for (const k of calculated) if (Object.hasOwn(body, k)) {
    delete body[k]; warnings.push(`${k} ignored; calculated from rows.`);
  }
  const fields = object(kind === "individual" ? individual : foundation, body);
  if (create) for (const k of ["client_code", kind === "individual" ? "prospect_name" : "foundation_name"])
    if (!fields[k]?.trim()) invalid(k, "is required");
  if (fields.rating && fields.wealth_rating_code && fields.wealth_rating_code !== `1-${6 - fields.rating.stars}`)
    invalid("wealth_rating_code", "disagrees with rating.stars");
  if (fields.rating && fields.star_rating && fields.star_rating !== fields.rating.stars)
    invalid("star_rating", "disagrees with rating.stars");
  if (fields.selected_grants && (fields.grants_paid || fields.grants_approved_future))
    invalid("selected_grants", "cannot combine selected_grants with grant aliases");
  return { fields, warnings };
}
export async function normalizeImages(fields: Fields): Promise<Fields> {
  const out = structuredClone(fields);
  async function walk(v: any): Promise<void> {
    if (!v || typeof v !== "object") return;
    if (Object.hasOwn(v, "data_base64")) {
      // sharp is already installed by Next; no image/network/paid-provider calls.
      const sharp = (await import("sharp")).default;
      let bytes: Buffer;
      try {
        const input = Buffer.from(v.data_base64, "base64");
        const meta = await sharp(input, { limitInputPixels: 40000000, animated: false }).metadata();
        const expected = { "image/jpeg": "jpeg", "image/png": "png", "image/webp": "webp" }[v.content_type as string];
        if (meta.format !== expected || (meta.pages || 1) > 1) invalid("image", "image bytes must match type and be single-frame");
        bytes = await sharp(input, { limitInputPixels: 40000000 }).rotate()
          .resize(1000, 1000, { fit: "inside", withoutEnlargement: true }).flatten({ background: "#ffffff" })
          .jpeg({ quality: 82 }).toBuffer();
      } catch (e) {
        if (e instanceof ApiError) throw e;
        invalid("image", "cannot decode image within pixel limit");
      }
      v.content_type = "image/jpeg"; v.data_base64 = bytes.toString("base64");
      return;
    }
    for (const child of Object.values(v)) await walk(child);
  }
  await walk(out);
  return out;
}
const maps: Record<Kind, Record<string, string>> = {
  individual: {
    client_code: "clientProfiler", date_created: "dateCreated", prospect_name: "name", cptid: "catapultId", client_id: "clientId",
    estimated_income: "estimatedIncome", net_worth: "estimatedNetWorth", estimated_liquidity: "estimatedLiquidity",
    stock_value: "stockValue", giving_capacity_5yr: "givingCapacity", home_address: "homeAddress", born: "born",
    marital_status: "maritalStatus", spouse_name: "spouseName", parents: "parentsNames", military_branch: "militaryBranch",
    military_details: "militaryDetails", religion: "religion", hobbies_interests: "hobbiesInterests",
    relationship_to_org: "relationshipToOrg", business_addresses: "businessAddresses", family_foundation: "familyFoundation",
    political_affiliation: "politicalAffiliation", additional_information: "additionalInformation", boards: "boards",
    clubs_affiliations: "clubsAffiliations", business_colleagues: "businessColleagues", total_charitable_giving: "totalCharitableGiving",
    recommended_ask_amount: "recommendedAskAmount", liquidity_notes: "liquidityExplanation",
  },
  foundation: {
    client_code: "clientProfiler", date_created: "dateCreated", foundation_name: "name", cptid: "catapultId", client_id: "clientId",
    ein: "ein", address: "address", phone: "phone", website: "website", relationship_to_client: "relationshipToOrg",
    giving_capacity_5yr: "givingCapacity",
    giving_history_to_client: "givingHistoryToClient", mission_purpose: "missionPurpose", history: "history",
    officers_directors: "officersDirectors", financial_data: "financialData", geographic_focus: "geographicFocus",
    fields_of_interest: "fieldsOfInterest", program_areas: "programAreas", types_of_support: "typesOfSupport",
    potential_grant_range: "potentialGrantRange", limitations: "limitations", due_date: "dueDate", application_information: "applicationInformation",
  },
};
const uri = (v: any) => v ? `data:image/jpeg;base64,${v.data_base64}` : "";
function block(base: string, label: string, value: string): string {
  if (!value || base.includes(`**${label}:**`)) return base;
  return [base, `**${label}:**\n${value}`].filter(Boolean).join("\n\n");
}
// Same number parser/formatting as the existing Individual builder.
function money(value: string): number {
  const m = (value || "").trim().match(/(-?[\d,]*\.?\d+)\s*([KkMmBb])?/);
  if (!m || !m[1]) return 0;
  const n = parseFloat(m[1].replace(/,/g, ""));
  if (!Number.isFinite(n)) return 0;
  return n * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]?.toUpperCase()] || 1);
}
const total = (rows: Fields[], field: string) => {
  const n = rows.reduce((sum, r) => sum + money(r[field]), 0);
  if (!n) return "";
  const cents = Math.abs(n % 1) > 1e-9;
  return `$${n.toLocaleString("en-US", cents ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumFractionDigits: 0 })}`;
};
export function mergeFields(previous: Fields, patch: Fields): Fields {
  const next = { ...previous, ...patch };
  for (const [helper, label] of [["other_pertinent_information", "Other Pertinent Information"], ["solicitation_tips", "Solicitation Tips"], ["required_attachments", "Required Attachments"]]) {
    if (!Object.hasOwn(patch, helper)) continue;
    for (const field of ["additional_information", "application_information"]) if (typeof next[field] === "string") {
      next[field] = next[field].replace(new RegExp(`(?:\\n\\n)?\\*\\*${label}:\\*\\*[\\s\\S]*?(?=\\n\\n\\*\\*[^\\n]+:\\*\\*|$)`, "g"), "");
    }
  }
  if (Object.hasOwn(patch, "rating") && !Object.hasOwn(patch, "wealth_rating_code")) delete next.wealth_rating_code;
  if (Object.hasOwn(patch, "wealth_rating_code") && !Object.hasOwn(patch, "rating")) delete next.rating;
  if (Object.hasOwn(patch, "rating") && !Object.hasOwn(patch, "star_rating")) delete next.star_rating;
  if (Object.hasOwn(patch, "star_rating") && !Object.hasOwn(patch, "rating")) delete next.rating;
  if (Object.hasOwn(patch, "selected_grants")) { delete next.grants_paid; delete next.grants_approved_future; }
  if (Object.hasOwn(patch, "grants_paid") || Object.hasOwn(patch, "grants_approved_future")) delete next.selected_grants;
  return next;
}
export function toStored(kind: Kind, f: Fields): Fields {
  const d: Fields = { projectLeadEmail: "", catapultRating: f.rating?.catapult_rating || "" };
  for (const [api, stored] of Object.entries(maps[kind])) d[stored] = f[api] ?? "";
  if (Array.isArray(d.address)) d.address = d.address.join("\n");
  // Codes are metadata only; never inserted into narratives or PDF strings.
  if (f.rating?.catapult_rating) d.catapultRating = f.rating.catapult_rating;
  if (kind === "individual") {
    d.wealthRating = f.rating ? `1-${6 - f.rating.stars}` : f.wealth_rating_code || "";
    d.photo = uri(f.profile_photo); d.photo2 = uri(f.spouse_photo);
    d.phones = (f.phones || []).map((r: Fields) => ({ type: r.type || "", customType: r.type === "Other" ? r.custom_label || "" : "", number: r.number || "" }));
    d.emails = (f.emails || []).map((r: Fields) => ({ type: r.type || "", customType: r.type === "Other" ? r.custom_label || "" : "", address: r.address || "" }));
    d.childrenRows = (f.children || []).map((r: Fields) => ({ name: r.name || "", age: r.age || "", otherInfo: r.other_info || "" }));
    d.educationEntries = (f.education || []).map((r: Fields) => ({ institution: r.institution || "", degree: r.degree || "", year: r.year || "" }));
    d.givingHistoryRows = (f.giving_history_to_org || []).map((r: Fields) => ({ year: r.year || "", amount: r.amount || "", comments: r.comments || "" }));
    d.realEstate = (f.real_estate || []).map((r: Fields) => ({ address: r.address || "", description: r.description || "", value: r.value || "", purchaseInfo: r.purchase_info || "", photo: uri(r.photo) }));
    d.otherAssets = (f.other_assets || []).map((r: Fields) => ({ name: r.asset || "", type: r.type || "", value: r.value || "" }));
    d.otherGiving = (f.philanthropic_history || []).map((r: Fields) => ({ recipient: r.recipient || "", giving: r.category || "", year: r.year || "", amount: r.amount || "" }));
    d.fecGiving = (f.political_contributions || []).map((r: Fields) => ({ org: r.organization || "", year: r.year || "", amount: r.amount || "" }));
    d.realEstateValue = total(d.realEstate, "value"); d.realEstatePropertyCount = d.realEstate.length ? String(d.realEstate.length) : "";
    d.nonPhilanthropicPoliticalGiving = total(d.fecGiving, "amount");
    d.recommendedAskAmount = f.recommended_ask_amount ?? "TBD";
    d.additionalInformation = block(block(d.additionalInformation, "Other Pertinent Information", f.other_pertinent_information), "Solicitation Tips", f.solicitation_tips);
  } else {
    d.photo = uri(f.logo);
    d.executives = (f.executives || []).map((r: Fields) => ({
      name: r.name || "", title: r.title || "", bio: r.bio || "", photo: uri(r.headshot),
      contactInfo: r.contact_info ?? [r.phone, r.email].map(x => Array.isArray(x) ? x.join(" / ") : x || "").filter(Boolean).join(" | "),
    }));
    d.missionPurpose ||= f.mission_giving_priorities || "";
    const stars = f.rating?.stars || f.star_rating;
    const line = [stars ? `**Wealth Rating:** (${stars} of 5 Stars)` : "", f.giving_capacity_5yr ? `Estimated 5-Year Giving Capacity: ${f.giving_capacity_5yr}` : ""].filter(Boolean).join(" | ");
    d.financialData = [line, d.financialData, f.grant_commitments_summary].filter(Boolean).join("\n\n");
    d.applicationInformation = block(d.applicationInformation, "Required Attachments", (f.required_attachments || []).map((s: string) => `- ${s}`).join("\n"));
    d.applicationInformation = block(block(d.applicationInformation, "Other Pertinent Information", f.other_pertinent_information), "Solicitation Tips", f.solicitation_tips);
    const grants = f.selected_grants || [...(f.grants_paid || []).map((g: Fields) => ({ ...g, status: "paid" })), ...(f.grants_approved_future || []).map((g: Fields) => ({ ...g, status: "approved_for_future_payment" }))];
    d.selectedGrants = [...grants.filter((g: Fields) => g.status !== "approved_for_future_payment"), ...grants.filter((g: Fields) => g.status === "approved_for_future_payment")]
      .map((g: Fields) => ({ year: g.year || "", grantee: `${g.status === "approved_for_future_payment" ? "Approved for future payment: " : ""}${g.grantee_note || ""}`, amount: g.amount || "" }));
  }
  return d;
}

/** Reconcile a human builder save back to canonical API names, never stale API input. */
export function fromStored(kind: Kind, d: Fields, previous: Fields): Fields {
  const f: Fields = {};
  for (const [api, stored] of Object.entries(maps[kind])) f[api] = d[stored] ?? "";
  function img(v: unknown) {
    if (!v) return null;
    if (typeof v !== "string" || !v.startsWith("data:image/jpeg;base64,"))
      invalid("image", "API-owned images must be JPEG data URLs");
    return { content_type: "image/jpeg", data_base64: v.slice("data:image/jpeg;base64,".length) };
  }
  const rows = (key: string): Fields[] => {
    if (!Array.isArray(d[key])) invalid(key, "must be an array");
    return d[key];
  };
  if (kind === "individual") {
    f.wealth_rating_code = d.wealthRating || "";
    if (f.wealth_rating_code) f.rating = {
      stars: 6 - Number(f.wealth_rating_code.slice(2)),
      ...(d.catapultRating ? { catapult_rating: d.catapultRating } : {}),
    };
    f.profile_photo = img(d.photo); f.spouse_photo = img(d.photo2);
    f.phones = rows("phones").map(r => ({ type: r.type, custom_label: r.customType, number: r.number }));
    f.emails = rows("emails").map(r => ({ type: r.type, custom_label: r.customType, address: r.address }));
    f.children = rows("childrenRows").map(r => ({ name: r.name, age: r.age, other_info: r.otherInfo }));
    f.education = rows("educationEntries").map(r => ({ institution: r.institution, degree: r.degree, year: r.year }));
    f.giving_history_to_org = rows("givingHistoryRows").map(r => ({ year: r.year, amount: r.amount, comments: r.comments }));
    f.real_estate = rows("realEstate").map(r => ({ address: r.address, description: r.description, value: r.value, purchase_info: r.purchaseInfo, photo: img(r.photo) }));
    f.other_assets = rows("otherAssets").map(r => ({ asset: r.name, type: r.type, value: r.value }));
    f.philanthropic_history = rows("otherGiving").map(r => ({ recipient: r.recipient, category: r.giving, year: r.year, amount: r.amount }));
    f.political_contributions = rows("fecGiving").map(r => ({ organization: r.org, year: r.year, amount: r.amount }));
  } else {
    f.logo = img(d.photo);
    f.executives = rows("executives").map(r => ({ name: r.name, title: r.title, contact_info: r.contactInfo, bio: r.bio, headshot: img(r.photo) }));
    f.selected_grants = rows("selectedGrants").map(r => ({
      year: r.year, amount: r.amount,
      grantee_note: (r.grantee || "").replace(/^Approved for future payment: /, ""),
      status: (r.grantee || "").startsWith("Approved for future payment: ") ? "approved_for_future_payment" : "paid",
    }));
    // The builder has no dedicated Foundation stars control. Preserve its internal
    // metadata; narrative edits remain independent and are never rewritten on an
    // unrelated PATCH.
    const stars = previous.rating?.stars || previous.star_rating;
    if (stars) f.rating = { stars, ...(d.catapultRating ? { catapult_rating: d.catapultRating } : {}) };
    const line = [
      stars ? `**Wealth Rating:** (${stars} of 5 Stars)` : "",
      f.giving_capacity_5yr ? `Estimated 5-Year Giving Capacity: ${f.giving_capacity_5yr}` : "",
    ].filter(Boolean).join(" | ");
    if (line && f.financial_data.startsWith(line))
      f.financial_data = f.financial_data.slice(line.length).replace(/^\n\n/, "");
  }
  return validate(kind, JSON.parse(JSON.stringify(f)), false).fields;
}

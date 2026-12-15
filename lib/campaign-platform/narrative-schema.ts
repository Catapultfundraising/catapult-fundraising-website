/** Provider contract only. Post-generation grounding/format/number checks remain authoritative. */
export function narrativeResponseFormat(factIds: string[]) {
  if (!Array.isArray(factIds) || !factIds.length || factIds.length > 64 || new Set(factIds).size !== factIds.length || factIds.some(id => typeof id !== "string" || !/^[a-z][a-zA-Z0-9]{0,39}$/.test(id))) throw new Error("Invalid narrative fact IDs.");
  return {
    type: "json_schema",
    json_schema: {
      name: "campaign_narrative", strict: true,
      schema: {
        type: "object", additionalProperties: false, required: ["title", "sections"],
        properties: {
          title: { type: "string" },
          sections: { type: "array", minItems: 1, maxItems: 7, items: {
            type: "object", additionalProperties: false, required: ["heading", "paragraphs"],
            properties: {
              heading: { type: "string" },
              paragraphs: { type: "array", minItems: 1, maxItems: 3, items: {
                type: "object", additionalProperties: false, required: ["text", "factIds"],
                properties: {
                  text: { type: "string" },
                  factIds: { type: "array", minItems: 1, maxItems: factIds.length, items: { type: "string", enum: factIds } },
                },
              } },
            },
          } },
        },
      },
    },
  };
}

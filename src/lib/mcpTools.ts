// The MCP tools CareVault offers. Used by the /api/mcp endpoint and listed in
// the Developer panel. They read public drug information only, never a patient record.

import { z } from "zod";

export const EXPLAIN_MEDICINE = {
  name: "explain_medicine",
  title: "Explain a medicine",
  description:
    "Plain-language guide to one medicine in English or Bengali: what it does, how to take it, side effects, red-flag symptoms and the missed-dose rule. Finds the medicine's standard id in RxNorm, then its official US label in openFDA, including drug interactions. Works offline for common Indian medicines. General information, not medical advice.",
  inputSchema: {
    type: "object",
    properties: {
      generic_name: { type: "string", description: "Generic name, e.g. Telmisartan. Indian names such as Paracetamol work too.", minLength: 1, maxLength: 100 },
      lang: { type: "string", enum: ["en", "bn"], default: "en", description: "en for English, bn for Bengali" },
    },
    required: ["generic_name"],
    additionalProperties: false,
  },
  annotations: { readOnlyHint: true, openWorldHint: true },
} as const;

export const explainMedicineArgs = z.strictObject({
  generic_name: z.string().trim().min(1).max(100),
  lang: z.enum(["en", "bn"]).default("en"),
});

import { z } from "zod";
import { EXPLAIN_MEDICINE, explainMedicineArgs } from "@/lib/mcpTools";
import { explainMedicine } from "@/services/drugInfoService";

// A small, stateless MCP server (Streamable HTTP, JSON answers). It offers
// public medicine information only, so it needs no key and holds no patient data.

const PROTOCOL_VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26"];

const message = z.object({
  jsonrpc: z.literal("2.0"),
  id: z.union([z.string(), z.number()]).optional(),
  method: z.string(),
  params: z.record(z.string(), z.unknown()).optional(),
});

type Id = string | number | null;
const ok = (id: Id, result: unknown) => Response.json({ jsonrpc: "2.0", id, result });
const fail = (id: Id, code: number, text: string, status = 200) =>
  Response.json({ jsonrpc: "2.0", id, error: { code, message: text } }, { status });

/** POST /api/mcp: one JSON-RPC message in, one answer out. */
export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return fail(null, -32700, "The request body must be JSON.", 400);
  }
  const parsed = message.safeParse(body);
  if (!parsed.success) return fail(null, -32600, "Not a JSON-RPC 2.0 request.", 400);

  const { id, method, params = {} } = parsed.data;
  if (id === undefined) return new Response(null, { status: 202 }); // A notification wants no answer.

  switch (method) {
    case "initialize": {
      const wanted = String(params.protocolVersion);
      return ok(id, {
        protocolVersion: PROTOCOL_VERSIONS.includes(wanted) ? wanted : PROTOCOL_VERSIONS[0],
        capabilities: { tools: {} },
        serverInfo: { name: "carevault", version: "0.1.0" },
      });
    }
    case "ping":
      return ok(id, {});
    case "tools/list":
      return ok(id, { tools: [EXPLAIN_MEDICINE] });
    case "tools/call": {
      if (params.name !== EXPLAIN_MEDICINE.name) return fail(id, -32602, `Unknown tool: ${String(params.name)}`);
      const args = explainMedicineArgs.safeParse(params.arguments);
      if (!args.success) {
        const text = args.error.issues.map((i) => `${i.path.join(".") || "arguments"}: ${i.message}`).join("; ");
        return ok(id, { content: [{ type: "text", text }], isError: true });
      }
      const result = await explainMedicine(args.data.generic_name, args.data.lang);
      return ok(id, { content: [{ type: "text", text: JSON.stringify(result) }], structuredContent: result });
    }
    default:
      return fail(id, -32601, `Unknown method: ${method}`);
  }
}

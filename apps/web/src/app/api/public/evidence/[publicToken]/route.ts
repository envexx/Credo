import { db } from "../../../../../lib/db";
import { findPublicEvidence } from "../../../../../lib/receipts/evidence";

const corsHeaders = {
  "access-control-allow-origin": "*",
  "access-control-allow-methods": "GET, HEAD, OPTIONS",
  "access-control-allow-headers": "Content-Type, Idempotency-Key",
  "access-control-max-age": "86400",
};

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: corsHeaders });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ publicToken: string }> },
) {
  const { publicToken } = await params;
  const evidence = await findPublicEvidence(db, publicToken);
  if (!evidence) {
    return Response.json(
      { error: "not_found", message: "No public evidence for this token." },
      { status: 404, headers: { "cache-control": "no-store" } },
    );
  }
  return Response.json(evidence, {
    status: 200,
    headers: {
      // Public, machine-readable evidence: any application (lender, AI agent,
      // auditor, accounting system) may read it without credentials. Evidence
      // is immutable once finalized, so it is safe to cache.
      "cache-control": "public, max-age=300, stale-while-revalidate=86400",
      ...corsHeaders,
    },
  });
}

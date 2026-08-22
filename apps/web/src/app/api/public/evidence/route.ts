export async function GET() {
  return Response.json(
    {
      name: "Credo public evidence API",
      description:
        "Machine-readable, account-free settlement evidence for any consumer (lender, AI agent, auditor, accounting system). No authentication required.",
      usage: {
        method: "GET",
        path: "/api/public/evidence/:publicToken",
        example:
          "https://credo.coresolution.digital/api/public/evidence/<publicToken>",
      },
      fields: [
        "publicToken",
        "obligationKind",
        "status",
        "token",
        "amountAtomic",
        "sourceChainKey",
        "sourceTxHash",
        "creditcoinTxHash",
        "finalizedAt",
        "verification",
        "ledger",
        "links",
      ],
      docs: "https://credo.coresolution.digital/whitepaper",
      schemaVersion: "1.0",
    },
    {
      status: 200,
      headers: {
        "cache-control": "public, max-age=300",
        "access-control-allow-origin": "*",
      },
    },
  );
}

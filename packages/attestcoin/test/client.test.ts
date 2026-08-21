import { describe, expect, it, vi } from "vitest";
import { AttestcoinClient, ProofNotReadyError } from "../src/client";

const txHash = `0x${"11".repeat(32)}` as const;

describe("AttestcoinClient", () => {
  it("returns normalized proof material", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          chainKey: 1,
          headerNumber: 100,
          txIndex: 2,
          txBytes: "0x02",
          merkleProof: {
            root: `0x${"aa".repeat(32)}`,
            siblings: [{ hash: `0x${"bb".repeat(32)}`, isLeft: true }],
          },
          continuityProof: {
            lowerEndpointDigest: `0x${"cc".repeat(32)}`,
            roots: [`0x${"dd".repeat(32)}`],
          },
        }),
      ),
    );
    const client = new AttestcoinClient("https://proof.invalid", fetcher);

    await expect(client.getProof({ chainKey: 1n, txHash })).resolves.toEqual({
      chainKey: 1n,
      blockHeight: 100n,
      transactionIndex: 2n,
      encodedTransaction: "0x02",
      merkleRoot: `0x${"aa".repeat(32)}`,
      siblings: [{ hash: `0x${"bb".repeat(32)}`, isLeft: true }],
      lowerEndpointDigest: `0x${"cc".repeat(32)}`,
      continuityRoots: [`0x${"dd".repeat(32)}`],
    });
    expect(fetcher).toHaveBeenCalledWith(`https://proof.invalid/api/v1/proof-by-tx/1/${txHash}`);
  });

  it("rejects malformed proof responses", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(JSON.stringify({ proof: null })));
    const client = new AttestcoinClient("https://proof.invalid", fetcher);

    await expect(client.getProof({ chainKey: 1n, txHash })).rejects.toThrow("Invalid Attestcoin proof response");
  });

  it("rejects proof responses for a different chain", async () => {
    const fetcher = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          chainKey: 2,
          headerNumber: 100,
          txIndex: 2,
          txBytes: "0x02",
          merkleProof: { root: `0x${"aa".repeat(32)}`, siblings: [] },
          continuityProof: { lowerEndpointDigest: `0x${"cc".repeat(32)}`, roots: [] },
        }),
      ),
    );
    const client = new AttestcoinClient("https://proof.invalid", fetcher);

    await expect(client.getProof({ chainKey: 1n, txHash })).rejects.toThrow("Invalid Attestcoin proof response");
  });

  it("retries an unattested block response", async () => {
    const client = new AttestcoinClient("https://proof.invalid", vi.fn().mockResolvedValue(new Response(null, { status: 422 })));

    await expect(client.getProof({ chainKey: 1n, txHash })).rejects.toBeInstanceOf(ProofNotReadyError);
  });
});

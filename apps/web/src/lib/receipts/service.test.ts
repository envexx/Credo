import { describe, expect, it, vi } from "vitest";
import type { PrismaClient } from "@prisma/client";
import { findPublicReceipt } from "./service";

const token = "d9428888-122b-4c36-920f-55f5b5f2c169";
const row = {
  publicToken: token, obligationKind: "INVOICE", token: "0xtoken", amountAtomic: 42n,
  sourceChainKey: 11155111n, sourceTxHash: "0xsource", creditcoinTxHash: "0xcredit",
  finalizedAt: new Date("2026-08-21T00:00:00Z"), organizationId: "private-tenant", sender: "private-sender"
};

describe("public receipt", () => {
  it("rejects guessable IDs before querying", async () => {
    const findUnique = vi.fn();
    expect(await findPublicReceipt({ settlement: { findUnique } } as unknown as PrismaClient, "tenant-1")).toBeNull();
    expect(findUnique).not.toHaveBeenCalled();
  });

  it("looks up only the unique token and projects no tenant/private fields", async () => {
    const findUnique = vi.fn().mockResolvedValue(row);
    const receipt = await findPublicReceipt({ settlement: { findUnique } } as unknown as PrismaClient, token);
    expect(findUnique.mock.calls[0]![0].where).toEqual({ publicToken: token });
    expect(findUnique.mock.calls[0]![0].select).not.toHaveProperty("organizationId");
    expect(receipt).not.toHaveProperty("organizationId");
    expect(receipt).not.toHaveProperty("sender");
  });
});

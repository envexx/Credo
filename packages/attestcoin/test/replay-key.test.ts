import { describe, expect, it } from "vitest";
import { replayKey } from "../src/replay-key";

describe("replayKey", () => {
  it("is stable and changes with transaction identity", () => {
    const base = { chainKey: 1n, blockHeight: 100n, transactionIndex: 2n };

    expect(replayKey(base)).toBe(replayKey(base));
    expect(replayKey(base)).not.toBe(replayKey({ ...base, transactionIndex: 3n }));
  });
});

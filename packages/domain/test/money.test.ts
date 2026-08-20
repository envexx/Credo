import { describe, expect, it } from "vitest";
import { nonNegativeAtomic } from "../src/money";

describe("nonNegativeAtomic", () => {
  it("accepts zero atomic money", () => {
    expect(nonNegativeAtomic(0n)).toBe(0n);
  });

  it("rejects negative atomic money", () => {
    expect(() => nonNegativeAtomic(-1n)).toThrow("Atomic amount must be non-negative");
  });

  it("rejects non-bigint values at runtime", () => {
    expect(() => nonNegativeAtomic(1.5 as unknown as bigint)).toThrow(
      "Atomic amount must be bigint",
    );
    expect(() => nonNegativeAtomic(Number.NaN as unknown as bigint)).toThrow(
      "Atomic amount must be bigint",
    );
  });
});

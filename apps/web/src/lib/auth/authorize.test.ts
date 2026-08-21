import { describe, expect, it } from "vitest";
import { CAPABILITIES, requireCapability } from "./authorize";

describe("organization capabilities", () => {
  it("allows owners to perform every operation", () => {
    for (const capability of CAPABILITIES) expect(requireCapability({ role: "OWNER" }, capability)).toEqual({ role: "OWNER" });
  });

  it("keeps admin, approver, accountant, and viewer duties separated", () => {
    expect(requireCapability({ role: "ADMIN" }, "MANAGE_PAYMENTS").role).toBe("ADMIN");
    expect(requireCapability({ role: "APPROVER" }, "APPROVE_PAYMENTS").role).toBe("APPROVER");
    expect(requireCapability({ role: "ACCOUNTANT" }, "MANAGE_ACCOUNTING").role).toBe("ACCOUNTANT");
    expect(() => requireCapability({ role: "ADMIN" }, "APPROVE_PAYMENTS")).toThrow("Forbidden");
    expect(() => requireCapability({ role: "APPROVER" }, "MANAGE_ACCOUNTING")).toThrow("Forbidden");
    expect(() => requireCapability({ role: "ACCOUNTANT" }, "MANAGE_PAYMENTS")).toThrow("Forbidden");
    expect(() => requireCapability({ role: "VIEWER" }, "MANAGE_ADDRESS_BOOK")).toThrow("Forbidden");
  });

  it.each([null, { role: "OPERATOR" }, { role: "__proto__" }])("fails closed for %j", (member) => {
    expect(() => requireCapability(member, "MANAGE_PAYMENTS")).toThrow("Forbidden");
  });
});

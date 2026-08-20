import { describe, expect, it } from "vitest";
import { requireRole } from "./authorize";

describe("requireRole", () => {
  it("enforces OWNER > OPERATOR > VIEWER", () => {
    expect(requireRole({ role: "OWNER" }, "OWNER")).toEqual({ role: "OWNER" });
    expect(requireRole({ role: "OWNER" }, "OPERATOR")).toEqual({ role: "OWNER" });
    expect(requireRole({ role: "OWNER" }, "VIEWER")).toEqual({ role: "OWNER" });
    expect(requireRole({ role: "OPERATOR" }, "OPERATOR")).toEqual({ role: "OPERATOR" });
    expect(requireRole({ role: "OPERATOR" }, "VIEWER")).toEqual({ role: "OPERATOR" });
    expect(requireRole({ role: "VIEWER" }, "VIEWER")).toEqual({ role: "VIEWER" });
    expect(() => requireRole({ role: "OPERATOR" }, "OWNER")).toThrow("Forbidden");
    expect(() => requireRole({ role: "VIEWER" }, "OPERATOR")).toThrow("Forbidden");
  });

  it("fails closed for missing or malformed roles", () => {
    expect(() => requireRole(null, "VIEWER")).toThrow("Forbidden");
    expect(() => requireRole({ role: "ADMIN" }, "VIEWER")).toThrow("Forbidden");
    expect(() => requireRole({ role: "OWNER" }, "ADMIN" as "OWNER")).toThrow("Forbidden");
  });

  it.each(["toString", "constructor", "__proto__"])("rejects inherited role key %s", (role) => {
    expect(() => requireRole({ role }, "VIEWER")).toThrow("Forbidden");
    expect(() => requireRole({ role: "OWNER" }, role as "OWNER")).toThrow("Forbidden");
  });
});

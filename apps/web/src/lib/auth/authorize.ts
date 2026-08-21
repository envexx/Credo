import type { SessionRole } from "./session";

export const CAPABILITIES = ["MANAGE_ORGANIZATION", "MANAGE_PAYMENTS", "APPROVE_PAYMENTS", "MANAGE_ACCOUNTING", "MANAGE_ADDRESS_BOOK"] as const;
export type Capability = (typeof CAPABILITIES)[number];

const permissions: Record<SessionRole, readonly Capability[]> = {
  OWNER: CAPABILITIES,
  ADMIN: ["MANAGE_PAYMENTS", "MANAGE_ADDRESS_BOOK"],
  APPROVER: ["APPROVE_PAYMENTS"],
  ACCOUNTANT: ["MANAGE_ACCOUNTING"],
  VIEWER: [],
};

export function requireCapability<T extends { role: unknown }>(member: T | null | undefined, capability: Capability): T {
  if (!member || typeof member.role !== "string" || !Object.hasOwn(permissions, member.role) || !permissions[member.role as SessionRole].includes(capability)) throw new Error("Forbidden");
  return member;
}

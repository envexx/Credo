import type { SessionRole } from "./session";

const ROLE_RANK: Record<SessionRole, number> = { OWNER: 3, OPERATOR: 2, VIEWER: 1 };

export function requireRole<T extends { role: unknown }>(session: T | null | undefined, required: SessionRole): T {
  if (!session) throw new Error("Forbidden");
  const currentRank = typeof session.role === "string" ? ROLE_RANK[session.role as SessionRole] : undefined;
  const requiredRank = ROLE_RANK[required];
  if (currentRank === undefined || requiredRank === undefined || currentRank < requiredRank) throw new Error("Forbidden");
  return session;
}

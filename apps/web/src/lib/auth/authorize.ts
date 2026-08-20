import type { SessionRole } from "./session";

function roleRank(role: unknown) {
  switch (role) {
    case "OWNER":
      return 3;
    case "OPERATOR":
      return 2;
    case "VIEWER":
      return 1;
    default:
      return 0;
  }
}

export function requireRole<T extends { role: unknown }>(session: T | null | undefined, required: SessionRole): T {
  if (!session) throw new Error("Forbidden");
  const currentRank = roleRank(session.role);
  const requiredRank = roleRank(required);
  if (currentRank === 0 || requiredRank === 0 || currentRank < requiredRank) throw new Error("Forbidden");
  return session;
}

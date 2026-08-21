ALTER TYPE "MemberRole" RENAME TO "MemberRole_old";
CREATE TYPE "MemberRole" AS ENUM ('OWNER', 'ADMIN', 'APPROVER', 'ACCOUNTANT', 'VIEWER');
ALTER TABLE "Member" ALTER COLUMN "role" TYPE "MemberRole" USING (
  CASE WHEN "role"::text = 'OPERATOR' THEN 'ADMIN' ELSE "role"::text END
)::"MemberRole";
DROP TYPE "MemberRole_old";

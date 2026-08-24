import { financingEligibility } from "../packages/domain/src/financing-eligibility.ts";

const evidenceUrl = process.argv[2];
if (!evidenceUrl) throw new Error("Usage: pnpm eligibility:check <public-evidence-url>");

const response = await fetch(evidenceUrl);
if (!response.ok) throw new Error(`Evidence request failed: HTTP ${response.status}`);

console.log(JSON.stringify(financingEligibility(await response.json()), null, 2));

import { captureEvidence } from "./capture-evidence.ts";

const evidence = await captureEvidence();
console.log(`Verified invoice, payroll, and ${evidence.rejection.code} rejection on live RPC receipts.`);

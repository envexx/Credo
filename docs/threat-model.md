# Threat model

| Risk | Control |
|---|---|
| Forged or failed source receipt | Native proof verification and receipt-status decoding |
| Wrong token, receiver, or amount | Immutable obligation checks on Creditcoin |
| Replay | Unique chain/block/transaction identity onchain and in PostgreSQL |
| Cross-tenant access | Wallet sessions plus organization-scoped queries and database constraints |
| Cross-site writes | Exact-origin enforcement, strict same-site session cookie, and security headers |
| Authentication abuse | Per-client auth throttling and one-time wallet challenges |
| Stolen session | Server-side member session version and explicit revocation |
| Duplicate API/worker delivery | Idempotency keys, unique constraints, and leased jobs |
| Ledger corruption | Journal balancing and settlement application in one transaction |
| Key disclosure | Secrets only through environment; health and evidence omit them |
| Vulnerable dependency or committed secret | CI dependency audit, Gitleaks, and weekly Dependabot checks |
| Extension overreach | Only `activeTab`, `contextMenus`, `sidePanel`, and `storage` permissions |

Owner, registrar, and relayer keys remain operational trust points. Compromise can pause/register/submit but cannot forge a valid source proof or redirect an already registered obligation. Beta has no custody, upgrade proxy, fiat, KYC, or autonomous financial decisions.

# Credo — Operator Runbook

**Release:** 0.2.0-beta.1 · **Updated:** 2026-08-22
**Environment:** Public testnet Beta (Sepolia + Creditcoin CC3)

## 1. Architecture overview

```text
Users → https://credo.coresolution.digital (Vercel, Next.js web + API)
             │ DATABASE_URL (PostgreSQL on VPS, SSL)
             ▼
PostgreSQL 18 on VPS 103.93.135.143 (db: credo, user: credo)
             ▲
Worker daemon (systemd "credo-worker" on the same VPS)
  - Attestcoin proof pipeline (PROOF_API_BASE_URL)
  - Creditcoin settlement submission (CREDITCOIN_RPC_URL)
  - Settlement event indexing → PostgreSQL
```

Contracts (unchanged by rebrand): `BatchPay` on Sepolia
`0x5c042c3d0b69ab95d7427175117c75218c6efd6b` · `ProofPaySettlement` on Creditcoin CC3
`0xff70c845295dbda896207a56e143c4677588b311`.

## 2. Components and locations

| Component | Location | Process | Path |
|---|---|---|---|
| Web + API | Vercel project `envexxs-projects/credo` | serverless | repo root: `apps/web` (rootDirectory) |
| Worker | VPS `103.93.135.143` | systemd `credo-worker` | `~/credo/worker` (source + dist + `.env`) |
| Database | VPS PostgreSQL 18 | `postgres` service | db `credo`, user `credo` |
| Monitoring | Hermes cron `Credo health watchdog` | every 15 min | `credo-health-watch.sh` |

## 3. Health checks

- Web health: `GET https://credo.coresolution.digital/api/health`
  - `status: ok` requires `database: ok` and `worker: healthy` (heartbeat < 60s old).
  - `status: degraded` + `worker: stale` = worker heartbeat missing (worker down or DB unreachable).
  - `status: unavailable` = health query failed (cold start tolerated; retry once).
- Worker health (on VPS): `cd ~/credo/worker && set -a && . ./.env && set +a && node apps/worker/dist/health.js`

## 4. Common operations

### Restart the worker
```bash
ssh -i ~/.ssh/biznet_ed25519 coresolution@103.93.135.143
sudo systemctl restart credo-worker
sudo systemctl status credo-worker          # expect: active (running)
sleep 20 && node ~/credo/worker/apps/worker/dist/health.js   # expect worker: healthy
```

### View worker logs
```bash
sudo journalctl -u credo-worker -n 100 --no-pager
sudo journalctl -u credo-worker -f           # follow
```

### Deploy worker changes (VPS)
```bash
# local: commit + push; then on the VPS:
cd ~/credo/worker && git fetch --all && git reset --hard origin/main
NODE_OPTIONS=--max-old-space-size=1200 pnpm install --frozen-lockfile
NODE_OPTIONS=--max-old-space-size=1200 pnpm --filter @credo/attestcoin build
NODE_OPTIONS=--max-old-space-size=1200 pnpm --filter @credo/domain build
NODE_OPTIONS=--max-old-space-size=1200 pnpm --filter @credo/database build
NODE_OPTIONS=--max-old-space-size=1200 pnpm --filter @credo/worker build
sudo systemctl restart credo-worker
```
> Note: the VPS copy currently uses scp/tar; switching to git-based sync keeps it simpler.

### Deploy web (Vercel)
```bash
npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
```
Env vars live in the Vercel project settings (production): `DATABASE_URL`,
`CREDITCOIN_RPC_URL`, `CREDO_SETTLEMENT_ADDRESS`, `CREDITCOIN_RELAYER_PRIVATE_KEY`,
`SOURCE_RPC_URL`, `SOURCE_USDC_ADDRESS`, `SOURCE_CHAIN_KEY`, `BATCH_PAY_ADDRESS`, `AUTH_DOMAIN`,
`AUTH_ORIGIN`, `AUTH_CHAIN_ID`, `SESSION_SECRET`, `APP_BASE_URL`, `PROOF_API_BASE_URL`.

### Database backup (manual)
```bash
ssh coresolution@103.93.135.143
PASS="$(grep -E '^DATABASE_URL=' ~/credo/worker/.env | cut -d= -f2- | sed -E 's|.*://[^:]+:([^@]+)@.*|\1|')"
PGPASSWORD="$PASS" pg_dump -h 127.0.0.1 -U credo -d credo -Fc -f ~/credo-backup-$(date +%F).dump
```
Automated backup: cron job on the VPS runs `pg_dump` nightly with 7-day retention (to be installed).

### Restore drill
```bash
createdb -h 127.0.0.1 -U postgres credo_restore_test
PGPASSWORD="$PASS" pg_restore -h 127.0.0.1 -U credo -d credo_restore_test ~/credo-backup-YYYY-MM-DD.dump
# verify row counts, then drop the test database
```

## 5. Failure scenarios

| Symptom | Likely cause | Action |
|---|---|---|
| Web health `unavailable` once | Serverless cold start | Retry; ignore single occurrence |
| `worker: stale` | Worker crashed / DB unreachable | Restart worker; check `journalctl` |
| `database: unavailable` on web | VPS PG down or network | Check `systemctl status postgresql`; verify port 5432 + firewall |
| Stalled jobs > 0 | Worker stuck mid-job | Restart worker (leases are restart-safe); inspect `verificationJob` rows |
| Relayer nonce conflict | Web publish + worker settle same second | Retry the failed transaction (demo scale only) |
| Publish → "Internal server error" (2026-08-23) | `CREDITCOIN_RELAYER_PRIVATE_KEY` stored without `0x` prefix → `privateKeyToAccount()` threw before any error mapping | Fixed in code: relayer + worker now normalize the key (`0x` optional) and reject malformed keys with an explicit 500 + hint. Also fix the key value in Vercel env (add `0x`) for defense in depth. |
| Publish → revert `Unauthorized()` (2026-08-23) | On-chain `registrar` was `0x27eb…04a1` (deploy-time default) while publish relayer is `0x0954…33eD`; `.env` and chain disagreed | Called `setRegistrar(0x0954…33eD)` from owner `0x27eb…04a1`: tx `0x8ac7e0354e9b19ba3dba886215c9f9df8726b13b96b54546bad16ea813157f86`. Chain state now matches env config. |

### Failure exercise log

| Date | Exercise | Result |
|---|---|---|
| 2026-08-22 | Backup + restore drill | ✅ 20 tables restored from `pg_dump`; test DB dropped |
| 2026-08-22 | Worker `kill -9` restart | ✅ systemd auto-restart → `active`; heartbeat healthy; web health `ok` |
| 2026-08-22 | Duplicate delivery / delayed confirmation / RPC outage | ⬜ pending (procedures in §5; needs active jobs to exercise) |

## 6. Secrets & hygiene

- `.env` on the VPS holds `CREDITCOIN_RELAYER_PRIVATE_KEY` + `DATABASE_URL` (credo DB password).
- Vercel env holds the same relayer key for publish/approve routes.
- Never print keys; never commit `.env`; health endpoints never return secrets.
- TODO: move relayer key to managed secret storage (Phase 3 — multisig / managed keys).

## 7. Incident contacts

- **Owner:** [insert name/contact]
- **VPS provider:** [insert provider/support contact]
- **Alerts:** Hermes cron `Credo health watchdog` (every 15 min) — output saved locally;
  connect a gateway (Telegram/Discord) for live delivery.

## 8. Known limitations

- GitHub Actions CI is blocked at the account level (runners never provisioned) — all gates
  verified locally instead.
- External security audit not started (Phase 3).
- Credo DB password lives in plaintext `.env`/Vercel env until Phase 3 key management.

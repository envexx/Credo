# Credo Companion — Chrome Web Store Submission Guide

**Package:** `apps/extension/credo-companion-0.2.0.zip` (513 KB, 15 files)
**Build:** production (`APP_BASE_URL=https://credo.coresolution.digital`)

---

## 1. Prerequisites (one-time, ~10 minutes)

1. **Register a Chrome Web Store developer account**
   - Go to https://chrome.google.com/webstore/devconsole
   - Sign in with a Google account
   - Pay the one-time registration fee: **$5.00 USD** (credit/debit card)
   - Recommended: enable **2-Step Verification** on the Google account first

2. **(Optional but recommended) Verify a domain badge for `coresolution.digital`**
   - In the dev console → *Account* tab → *Email verification* / domain ownership
   - Lets the listing show a verified-domain badge and lets you reply to reviews officially

## 2. Upload & listing form (~30 minutes)

Go to dev console → **+ New item** → upload `credo-companion-0.2.0.zip`, then fill:

### Store listing tab

| Field | Value |
|---|---|
| Name | Credo Companion |
| Short description | Verify stablecoin business payments on-chain — capture an explorer transaction and match it to verifiable Credo settlement evidence. |
| Category | Productivity → Tools |
| Language | English (US) |

**Detailed description (paste):**

```text
Credo Companion turns any supported explorer transaction into verifiable business evidence.

Select a transaction on a supported block explorer (Etherscan / Blockscout), choose "Verify with Credo" from the context menu, and the Companion reads the payment context and opens the matching capture flow in your authenticated Credo workspace — no private keys, no custody, no copy-pasting hashes.

• Non-custodial: Credo never holds funds or keys; the extension only reads the page you're on.
• Least privilege: activeTab, contextMenus, sidePanel, storage — nothing more.
• Verifiable by design: every settlement is finalized on Creditcoin and exposed through a public evidence API.

Credo is the proof layer for stablecoin business payments: pay on Ethereum, prove through Attestcoin, finalize business settlement on Creditcoin.

Public testnet beta. Requires a free workspace at https://credo.coresolution.digital
```

### Graphic assets tab (all files are in `apps/extension/icons/` and inside the zip's `/icons`)

| Asset | File |
|---|---|
| Store icon 128×128 | `icons/icon-128.png` |
| Small promo tile 440×280 | `icons/promo-440x280.png` |
| Marquee promo 1400×560 | `icons/promo-1400x560.png` |
| Screenshot 1280×800 (upload 1–5) | `icons/screenshot-1280x800.png` |

### Privacy tab

| Field | Answer |
|---|---|
| Single purpose | Reads the transaction context of the active explorer tab when the user invokes "Verify with Credo", to open the matching capture flow in the Credo web app. |
| Remote code | **No** — all JavaScript is bundled in the package. |
| Data usage disclosures (check ALL that apply) | **Website content** (to read the transaction hash on the explorer page). Nothing else. |
| Does it handle personal/sensitive user data? | No. No personal communications, no health, no financial account data, no authentication info stored by the extension itself. |
| Privacy policy URL | `https://credo.coresolution.digital/whitepaper` (site privacy section) — or host a short policy page if preferred |

> Note: because the extension declares `activeTab` + host permission for one site only, the review questionnaire stays minimal. If the form asks about "website content" usage: state that page content is read **only on explicit user action** (context-menu click), transmitted **only** to the user's own Credo workspace origin, never stored on extension servers.

### Distribution tab

| Field | Value |
|---|---|
| Visibility | Public (or Unlisted for a soft launch — recommended first step) |
| Regions | All |
| Pricing | Free |

## 3. Submit & review

1. Click **Submit for review**.
2. Typical review time for this permission set: **a few hours to 3 days**.
3. Watch status in the dev console Items tab; reviewer questions arrive by email.

## 4. After approval

- Share the store URL in README (`apps/extension/README.md`) replacing the load-unpacked instructions.
- Tag release `extension-v0.2.0` in git; bump `manifest.json` version for every resubmission.
- Update `docs/product-status.md`: move "Browser companion" from *unpacked Beta* to *Store release*, and tick roadmap Phase 5 item "Extension store release after permission and privacy review".

## Local build commands (for future releases)

```bash
# production zip
cd apps/extension
CI=true APP_BASE_URL="https://credo.coresolution.digital" node scripts/build.mjs
cd dist && python -c "import zipfile,os;[z.write(os.path.join(r,f),os.path.relpath(os.path.join(r,f),'.')) for r,d,fs in os.walk('.') for f in fs]" --out ../credo-companion-X.Y.Z.zip  # or use any zip tool
```

Keep `host_permissions` pointed at the production origin only. Never ship a build made without `APP_BASE_URL`.

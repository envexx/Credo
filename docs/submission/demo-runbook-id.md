# 🎬 Panduan Praktik Demo Credo (Bahasa Indonesia)

**Tujuan:** memandu demo live end-to-end dari login sampai evidence API, langkah demi langkah, supaya bisa langsung dipraktikkan.
**Durasi demo:** ± 3 menit (tanpa waktu tunggu finality yang dipotong).
**Lingkungan:** Web (Vercel) + Worker (VPS) + PostgreSQL (VPS) — semuanya sudah berjalan.
**Jangan pernah menyebut "mainnet"** — produk ini berjalan di testnet (Sepolia + Creditcoin CC3).

---

## FASE 0 — PERSIAPAN (15–30 menit sebelum demo)

### 0.1 Pastikan wallet demo punya dana (PALING PENTING)

| Kebutuhan | Jumlah minimal | Untuk apa |
|---|---|---|
| USDC testnet (Sepolia) | **≥ 9.0** | Invoice 5.0 + Payroll 3.0 + uji coba 1.0 |
| Sepolia ETH | **≥ 0.05** | Gas transaksi USDC + BatchPay |

Cara cek saldo wallet demo (`0xED8e65CBb20bD11647190633340F65A6Bce55C6D`):
1. Buka faucet USDC testnet (mis. Circle faucet) → kirim ke alamat wallet A
2. Sepolia ETH faucet → kirim ke alamat yang sama
3. Verifikasi: buka explorer Sepolia → cek balance USDC + ETH

> ⚠️ **Jika wallet kosong, demo live TIDAK bisa jalan.** Alternatif: demo pakai evidence yang sudah ada (lihat Lampiran B).

### 0.2 Verifikasi infrastruktur (30 detik)

```bash
curl https://credo.coresolution.digital/api/health
```
Harus menghasilkan:
```json
{"status":"ok","database":"ok","worker":"healthy","stalledVerificationJobs":0}
```

### 0.3 Seed organisasi demo (jika DB masih kosong)

Dari VPS:
```bash
cd ~/credo && set -a && . ./worker/.env && set +a
DEMO_RECEIVER_ADDRESS=0xED8e65CBb20bD11647190633340F65A6Bce55C6D \
DEMO_SOURCE_TOKEN_ADDRESS="$SOURCE_USDC_ADDRESS" \
pnpm tsx scripts/seed-demo.ts
```
Verifikasi: DB punya 1 organisasi "Credo Demo" + 1 invoice draft + 1 payrun draft.

### 0.4 Siapkan daftar alamat (untuk diisi cepat saat demo)

| Peran | Alamat | Catatan |
|---|---|---|
| Wallet A (treasury) | `0xED8e…5C6D` | Login, approve, payer |
| Wallet B (receiver) | siapkan 1 alamat lain | Penerima invoice + payroll #1 |
| Wallet C (receiver) | siapkan 1 alamat lain | Penerima payroll #2 |

---

## FASE 1 — LOGIN (15 detik)

| Langkah | Aksi | Yang muncul di layar |
|---|---|---|
| 1.1 | Buka `https://credo.coresolution.digital` | Landing page |
| 1.2 | Klik **Open console** | Halaman Overview (login diminta) |
| 1.3 | Klik **Connect wallet** → pilih Wallet A | Prompt signature dari wallet |
| 1.4 | Tandatangani | Masuk ke workspace — nama organisasi tampil di sidebar |

**Verifikasi:** sidebar menampilkan "Credo Demo" + alamat Wallet A.

---

## FASE 2 — INVOICE: CREATE + PUBLISH (30 detik)

| Langkah | Aksi | Yang muncul di layar |
|---|---|---|
| 2.1 | Sidebar → **Invoices** → **New invoice** | Form "Create invoice" |
| 2.2 | Pilih token **USDC** (TokenPicker) | Token terisi |
| 2.3 | Isi **Receiver address** = alamat Wallet B | — |
| 2.4 | Isi **Amount in atomic units** = `5000000` (= 5.0 USDC) | — |
| 2.5 | Isi **Expires at** = besok (mis. +1 hari) | — |
| 2.6 | Klik **Create draft** | Redirect ke halaman detail invoice, status **DRAFT** |
| 2.7 | Klik **Publish on Creditcoin** | Timbul tx hash di "Creditcoin obligation" (registrationTxHash) |

**Verifikasi:** status tetap **DRAFT** tapi field "Creditcoin obligation" terisi tx hash (obligasi terdaftar on-chain di CC3).

---

## FASE 3 — ⭐ INVOICE: PAY + VERIFY (60–90 detik) — DEMO MOMENT

| Langkah | Aksi | Yang muncul di layar |
|---|---|---|
| 3.1 | Muat ulang halaman invoice | Status berubah **OPEN** + muncul kartu "Pay on Ethereum" |
| 3.2 | Klik tombol bayar (WalletPaymentButton) | Wallet A membuka prompt transaksi USDC 5.0 → Wallet B |
| 3.3 | Konfirmasi di wallet A | Tx USDC terkirim ke Sepolia |
| 3.4 | (Otomatis) halaman refresh tiap 5 detik | Kartu "Verifiable settlement" muncul — timeline: **Payment captured → Verification queued** |
| 3.5 | Tunggu ±30–90 detik | Timeline bergerak: **Waiting for Attestcoin proof → Proof ready → Proof submitted → Settlement finalized** |
| 3.6 | Status invoice → **SETTLED** | Badge hijau "SETTLED" + tombol **Open public receipt** muncul |

**Verifikasi (demo moment):**
- Timeline menampilkan 6 tahap: `Payment captured → Waiting for source finality → Proof ready → Submitted to Creditcoin → Settlement finalized → Accounting posted`
- Badge **SETTLED**
- Tombol **Open public receipt** muncul (settlement tercatat)

> **Jika proof lambat:** tunggu maksimal 2 menit. Kalau timeline macet di "Waiting for Attestcoin proof", berarti proof API sedang antre — jangan panik, terus tunggu (retry otomatis tiap beberapa detik).

---

## FASE 4 — PAYROLL ATOMIC (30 detik)

| Langkah | Aksi | Yang muncul di layar |
|---|---|---|
| 4.1 | Sidebar → **Payroll** → **New pay run** | Form "Create pay run" |
| 4.2 | Pilih token **USDC** | — |
| 4.3 | Isi **Recipients** (satu baris per penerima):<br>`0x…B,1000000` (Wallet B, 1.0 USDC)<br>`0x…C,2000000` (Wallet C, 2.0 USDC) | — |
| 4.4 | Isi **Expires at** = besok | — |
| 4.5 | Klik **Create draft** | Redirect ke halaman detail pay run, status **DRAFT** |
| 4.6 | Klik **Approve** (jika ada) | Status berubah |
| 4.7 | Klik **Pay atomic batch** → konfirmasi di Wallet A | **Satu** transaksi BatchPay ke Sepolia (2 penerima dalam 1 tx) |
| 4.8 | Tunggu proof + settlement (±60–90 detik) | Status **CONFIRMED** |

**Verifikasi:** satu tx BatchPay → 2 recipients → atomic (all-or-nothing).

---

## FASE 5 — RECEIPT + LEDGER (20 detik)

| Langkah | Aksi | Yang muncul di layar |
|---|---|---|
| 5.1 | Di invoice yang SETTLED, klik **Open public receipt** | Halaman receipt publik (`/receipts/:publicToken`) — tanpa login |
| 5.2 | Perlihatkan: status, amount, source tx, Creditcoin tx | Semua hash bisa diklik ke explorer |
| 5.3 | Buka tab baru → buka URL receipt tanpa login (incognito) | **Bukti account-free** — siapa pun bisa verifikasi |
| 5.4 | Sidebar → **Ledger** | Journal double-entry: debit = credit (balanced) |

**Verifikasi:** Σ Debit = Σ Credit; receipt bisa dibuka tanpa login.

---

## FASE 6 — RECONCILIATION + REPORTS (20 detik)

| Langkah | Aksi | Yang muncul di layar |
|---|---|---|
| 6.1 | Sidebar → **Reconciliation** | Daftar obligations ter-reconcile (matched) |
| 6.2 | (Opsional) buat underpayment | Muncul baris exception `UNDERPAID` |
| 6.3 | Sidebar → **Reports** → export CSV | File CSV period summary |

**Verifikasi:** tidak ada obligation yang "diam-diam" dianggap selesai; mismatch jadi exception.

---

## FASE 7 — EVIDENCE API (10 detik) — BONUS PRIMITIVE

| Langkah | Aksi | Yang muncul |
|---|---|---|
| 7.1 | Ambil `publicToken` dari URL receipt | UUID (mis. `d9428888-…`) |
| 7.2 | Jalankan: `curl https://credo.coresolution.digital/api/public/evidence/<publicToken>` | JSON dengan `"ledger":{"balanced":true}` |

**Verifikasi:** aplikasi lain bisa membaca bukti settlement tanpa kredensial (CORS terbuka).

---

## CHECKLIST RINGKAS SEBELUM MULAI

- [ ] Wallet A punya ≥ 9 USDC + ≥ 0.05 Sepolia ETH
- [ ] Alamat Wallet B & C disiapkan
- [ ] `/api/health` = `ok / healthy`
- [ ] DB sudah di-seed (organisasi demo)
- [ ] Tahu letak tombol: Create draft → Publish on Creditcoin → Pay → Open public receipt
- [ ] JANGAN sebut "mainnet"

---

## LAMPIRAN A — Troubleshooting

| Gejala | Kemungkinan penyebab | Solusi |
|---|---|---|
| Wallet tidak punya USDC | Belum di-funding | Faucet USDC testnet → kirim |
| Gas insufficient saat pay | ETH habis | Faucet Sepolia ETH |
| Timeline stuck "Waiting for Attestcoin proof" | Proof API antre | Tunggu (retry otomatis); cek worker: `systemctl status credo-worker` |
| Status `TERMINAL_FAILED` | Proof gagal permanen | Buat invoice baru + ulangi |
| Health `worker: stale` | Worker mati | `ssh … sudo systemctl restart credo-worker` |
| Invoice tidak berubah ke OPEN | Belum publish | Klik **Publish on Creditcoin** |

## LAMPIRAN B — Alternatif: demo tanpa funding (pakai evidence lama)

Jika wallet tidak sempat di-funding, tetap bisa demo dengan **evidence yang sudah ada**:

| Path | Sepolia source | Creditcoin settlement | Hasil |
|---|---|---|---|
| Invoice (5.0 USDC) | `0x232c00…cf11c` | `0x88cb6e…4cd59f` | ✅ SETTLED |
| Payroll (1.0+2.0 USDC) | `0xab7d15…e8af` | `0xadeaef…fb67` | ✅ SETTLED |
| Underpayment (1.0 vs 2.0) | `0x1004a0…f5924` | `0x6aa3ae…6650` | ❌ REJECTED |

Cara: buka explorer (sepolia.etherscan.io + creditcoin-testnet.blockscout.com), tunjukkan tx hash di atas, dan jelaskan alur dari source → proof → settlement. Kurang meyakinkan daripada live, tapi tetap valid.

---

## CATATAN KEAMANAN DEMO

- Jangan pernah menampilkan `.env`, private key, seed phrase, atau terminal berisi secret.
- Blur saldo/alamat yang tidak relevan di rekaman; JANGAN blur hash bukti publik.
- Jika rekam video: potong waktu tunggu finality; jangan mengganti transaksi asli dengan hash fiktif.

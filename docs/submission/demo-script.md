# ProofPay — script video demo 5 menit

## Pemeran wallet

- **Wallet A:** treasury perusahaan, login, approval, dan payer.
- **Wallet B:** penerima invoice sekaligus penerima payroll pertama.
- **Wallet C:** penerima payroll kedua.

Alur dana:

```text
Invoice: Wallet A → Wallet B
Payroll: Wallet A → Wallet B + Wallet C
```

ProofPay tidak membuat wallet, menyimpan private key, atau memegang dana pengguna.

## 00:00–00:20 — Masalah dan solusi

**Layar:** Landing page, hero dan tiga workflow utama.

**Narasi:**

> Bisnis Web3 dapat mengirim stablecoin dalam hitungan detik, tetapi invoice, payroll, approval, reconciliation, dan bukti audit masih dikerjakan secara terpisah. ProofPay menyatukannya menjadi satu payment operations workflow yang non-custodial dan dapat diverifikasi on-chain.

## 00:20–00:40 — Cara kerja

**Layar:** Bagian product atau diagram alur pada landing page.

**Narasi:**

> Perusahaan tetap membayar langsung dari wallet treasury-nya di Ethereum Sepolia. Attestcoin membuktikan transaksi tersebut, Creditcoin menjadi settlement authority, lalu ProofPay membentuk reconciliation, ledger, report, dan public receipt. ProofPay tidak pernah memegang dana.

## 00:40–01:00 — Login perusahaan

**Aksi:**

1. Klik **Launch app**.
2. Klik **Connect wallet** menggunakan Wallet A.
3. Tampilkan permintaan signature login.
4. Masuk ke workspace perusahaan.

**Narasi:**

> Wallet A adalah treasury perusahaan. Signature ini hanya untuk autentikasi, tidak mengirim transaksi dan tidak memberikan ProofPay akses terhadap dana.

## 01:00–02:05 — Invoice dari A ke B

**Aksi:**

1. Buka **Invoices → New invoice**.
2. Pilih USDC.
3. Isi Wallet B sebagai receiver.
4. Isi jumlah dan expiry.
5. Klik **Create draft**.
6. Pada detail invoice, klik **Publish on Creditcoin**.
7. Setelah status `OPEN`, klik **Pay with wallet**.
8. Konfirmasi transaksi menggunakan Wallet A.

**Narasi:**

> Perusahaan membuat payable invoice untuk Wallet B. Draft tidak membutuhkan transaksi. Saat dipublikasikan, token, receiver, jumlah, dan expiry diregistrasikan sebagai kewajiban immutable di Creditcoin. Wallet A kemudian membayar USDC langsung kepada Wallet B. ProofPay memeriksa network, mengestimasi gas, dan meminta wallet pengguna menandatangani transaksi.

**Layar setelah transaksi:** Proof timeline berubah dari payment captured hingga settlement finalized.

**Narasi:**

> Hash Sepolia dikirim ke verification worker. Attestcoin menghasilkan proof atas transaksi sumber, kemudian ProofPaySettlement memvalidasi proof tersebut di Creditcoin. Setelah finality, invoice berubah menjadi settled dan accounting diposting secara otomatis.

## 02:05–03:20 — Payroll atomik dari A ke B dan C

**Aksi:**

1. Buka **Payroll → New pay run**.
2. Pilih USDC.
3. Masukkan Wallet B dan Wallet C beserta nominal masing-masing.
4. Klik **Create draft**.
5. Klik **Approve pay run**.
6. Tampilkan approval progress.
7. Klik **Pay atomic batch**.
8. Konfirmasi transaksi BatchPay menggunakan Wallet A.

**Narasi:**

> Selanjutnya, treasury yang sama membayar dua penerima. Payroll hanya dapat dibayar setelah melewati kebijakan approval organisasi. Wallet A mengeksekusi satu transaksi BatchPay untuk Wallet B dan Wallet C. Batch ini atomik: seluruh pembayaran berhasil bersama-sama atau seluruhnya gagal.

**Layar setelah transaksi:** Proof timeline payroll sampai `CONFIRMED` atau gunakan cut setelah finality.

**Narasi:**

> Worker menggunakan pipeline Attestcoin dan Creditcoin yang sama. Kontrak memeriksa token, setiap receiver, setiap amount, total batch, expiry, dan replay identity sebelum settlement difinalisasi.

## 03:20–04:00 — Bukti dan accounting

**Aksi:**

1. Buka **Open public receipt**.
2. Tampilkan transaksi sumber dan settlement.
3. Buka **Ledger**.
4. Buka **Reports** dan tampilkan CSV export.

**Narasi:**

> Setiap pembayaran menghasilkan public receipt yang tidak membocorkan data internal organisasi. Event settlement Creditcoin menjadi sumber kebenaran untuk reconciliation dan balanced double-entry ledger. Tim finance dapat membangun period report dan mengekspor data sebagai CSV.

## 04:00–04:30 — Extension dan pembayaran eksternal

**Aksi:** Buka transaksi Sepolia di explorer, lalu buka ProofPay Companion.

**Narasi:**

> Jika pembayaran dilakukan di luar dashboard, ProofPay Companion membaca konteks transaksi dari explorer dan membawanya ke halaman capture. Extension tidak menyimpan private key dan tidak memegang dana; pengguna tetap memilih invoice atau payroll yang ingin dicocokkan.

Jangan submit transaksi yang sudah pernah dicocokkan. Pada video cukup tunjukkan deteksi explorer dan halaman capture, atau gunakan obligation baru khusus extension.

## 04:30–04:50 — Kontrol kegagalan

**Layar:** Reconciliation exception `UNDERPAID` dan link transaksi evidence.

**Narasi:**

> ProofPay tidak hanya menerima transaksi sukses. Pada pembayaran yang kurang, kontrak menolak settlement dan sistem membuat reconciliation exception untuk pemeriksaan operator. Duplicate proof dan detail pembayaran yang tidak cocok juga ditolak.

## 04:50–05:00 — Penutup

**Layar:** Overview atau landing page dengan live contract evidence.

**Narasi:**

> ProofPay menghubungkan wallet approval, USDC payment, Attestcoin verification, Creditcoin settlement, reconciliation, dan accounting dalam satu workflow non-custodial. Dari payment intent hingga audit-ready evidence.

## Checklist rekaman

- Jalankan web, worker, dan database sebelum merekam.
- Pastikan `/api/health` menunjukkan database `ok` dan worker `healthy`.
- Gunakan Ethereum Sepolia dan Creditcoin CC3; jangan menyebutnya mainnet.
- Sensor saldo dan alamat yang tidak relevan, tetapi jangan menyensor hash bukti publik.
- Potong waktu tunggu finality; jangan mengganti transaksi asli dengan hash buatan.
- Hanya gunakan explorer link dari `evidence/live-testnet.json` sebagai bukti rehearsal.
- Jangan menampilkan `.env`, private key, seed phrase, atau terminal yang berisi secret.

## Bukti testnet cadangan

Jika transaksi live lambat, tampilkan record yang memang sudah direhearsal:

- Invoice settled: source `0x232c0029c9fe8c9d6abece160c0ae024dc3290a9c47ff84dac4e37bbba4cf11c`, Creditcoin `0x88cb6e21169f1b80f043f66fbeff36c13ccdd2f95aaf34243295e7a08b4cd59f`.
- Payroll settled: source `0xab7d15355d60880211b572ff6cf1da49659eb9f04849072dded18edcf986e8af`, Creditcoin `0xadeaefe997d3c215e9bfcf661455906cb1ae120ef6988837ed0ede235fe7fb67`.
- Underpayment rejected: source `0x1004a0932639f777c90deb1a437dd8036277f0e9915c4a03deaac535806f5924`, Creditcoin `0x6aa3ae0746fba7265668857bea0aa61be7677e3d9095a6c92115a6e392396650`.

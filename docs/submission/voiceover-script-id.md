# ProofPay — voice-over video demo

Target durasi: 4 menit 45 detik–5 menit. Gaya: percaya diri, hangat, dan tidak terburu-buru.

Petunjuk dalam tanda kurung siku tidak dibaca. Beri jeda singkat setiap pergantian layar.

## 00:00–00:20 — Hook

[Tenang, lalu naikkan energi pada kalimat kedua]

Mengirim stablecoin itu cepat. Tetapi menjalankan operasional pembayaran bisnis… masih rumit.

Invoice ada di satu tempat. Approval di tempat lain. Payroll dibuat manual. Dan ketika transaksi selesai, tim finance masih harus mencocokkan hash, penerima, nominal, dan laporan—satu per satu.

[Jeda]

Inilah ProofPay: settlement operating system untuk pembayaran bisnis Web3.

## 00:20–00:40 — Janji produk

ProofPay menghubungkan payment intent, wallet approval, pembayaran USDC, verifikasi lintas chain, reconciliation, dan accounting… dalam satu alur yang dapat diaudit.

Dan yang paling penting: ProofPay bersifat non-custodial. Dana tidak pernah masuk ke wallet kami. Perusahaan tetap memegang kendali penuh atas treasury-nya.

## 00:40–01:00 — Login dan workspace

Kita mulai dari Wallet A—wallet treasury perusahaan.

Saya menghubungkan wallet, lalu menandatangani authentication message. Signature ini tidak memindahkan dana dan tidak membutuhkan gas. Ia hanya membuktikan bahwa saya memang mengendalikan wallet yang terdaftar pada organization workspace ini.

Di dalam workspace, perusahaan dapat memisahkan peran owner, admin, approver, accountant, dan viewer—tanpa menganggap satu wallet sebagai seluruh perusahaan.

## 01:00–01:30 — Membuat invoice

Sekarang perusahaan perlu membayar sebuah invoice kepada Wallet B.

Saya memilih USDC, memasukkan Wallet B sebagai penerima, menentukan jumlah pembayaran, lalu menetapkan masa berlaku invoice.

Pada tahap ini invoice masih berupa draft. Belum ada transaksi dan belum ada biaya gas. Tim masih dapat memeriksa detailnya sebelum kewajiban tersebut dipublikasikan.

## 01:30–02:10 — Publish, pay, dan verify

Saat saya menekan “Publish on Creditcoin”, ProofPay meregistrasikan payment obligation yang immutable: token, penerima, jumlah, dan expiry.

[Sedikit lebih cepat saat wallet muncul]

Invoice sekarang terbuka untuk dibayar. Saya menekan “Pay with wallet”. ProofPay memastikan wallet berada di Ethereum Sepolia, menyiapkan transfer USDC dengan detail yang tepat, dan mengestimasi gas sebelum meminta konfirmasi.

Wallet A menandatangani transaksi… dan USDC bergerak langsung ke Wallet B.

[Jeda, turunkan tempo]

Tetapi transaksi sukses saja belum cukup. ProofPay menangkap hash Sepolia dan mengirimkannya ke verification worker. Attestcoin menghasilkan proof atas transaksi sumber. Proof tersebut kemudian divalidasi oleh ProofPaySettlement di Creditcoin.

Timeline ini menunjukkan prosesnya secara nyata: payment captured, proof requested, submitted to Creditcoin, lalu settlement finalized.

## 02:10–02:40 — Receipt dan ledger

Setelah finality, ProofPay menerbitkan public receipt yang dapat diperiksa tanpa membuka data internal perusahaan.

Receipt ini menghubungkan kewajiban pembayaran, transaksi USDC di Sepolia, dan hasil settlement di Creditcoin.

Pada saat yang sama, event settlement membentuk balanced ledger entry. Bukan screenshot. Bukan hash simulasi. Setiap bukti dapat dibuka langsung melalui explorer publik.

## 02:40–03:30 — Payroll atomik

Sekarang kita gunakan treasury yang sama untuk payroll.

Wallet B menjadi penerima pertama, dan Wallet C menjadi penerima kedua. Saya menentukan jumlah masing-masing, membuat pay run, lalu menjalankan approval sesuai kebijakan organisasi.

Setelah approval terpenuhi, Wallet A mengeksekusi satu transaksi melalui BatchPay.

[Tekankan]

Satu transaksi. Dua penerima. Satu hasil atomik.

Artinya, seluruh pembayaran berhasil bersama-sama—atau seluruh batch dibatalkan. Tidak ada kondisi ketika satu anggota tim dibayar sementara yang lain tertinggal karena eksekusi berhenti di tengah jalan.

ProofPay kemudian memverifikasi setiap receiver, setiap amount, total batch, token, expiry, dan replay identity. Attestcoin membuktikan transaksi sumber, Creditcoin memfinalisasi settlement, lalu status setiap payroll item diperbarui secara konsisten.

## 03:30–04:00 — Reconciliation dan report

Setelah invoice dan payroll selesai, tim operasi tidak perlu mencari transaksi secara manual.

Reconciliation menunjukkan apakah data off-chain cocok dengan settlement on-chain. Ledger menyimpan journal yang seimbang. Dan laporan periode merangkum invoice yang diselesaikan serta payroll yang dibayar, lengkap dengan export CSV untuk kebutuhan accounting.

Dengan kata lain, ProofPay tidak menjual tombol “send crypto”. ProofPay mengurangi pekerjaan operasional setelah tombol itu ditekan.

## 04:00–04:25 — Browser extension

Bagaimana jika pembayaran dilakukan di luar dashboard?

ProofPay Companion dapat membaca konteks transaksi dari explorer, lalu membawanya ke halaman capture untuk dicocokkan dengan invoice atau payroll yang masih terbuka.

Extension ini tidak menyimpan private key, tidak menandatangani transaksi, dan tidak memegang dana. Ia hanya menghubungkan bukti transaksi dengan workflow operasional yang tepat.

## 04:25–04:45 — Negative path

Sistem pembayaran yang serius tidak hanya menunjukkan happy path.

Di sini, sebuah transaksi mengirim jumlah yang lebih kecil daripada kewajiban invoice. ProofPay mendeteksinya sebagai underpayment, menolak settlement, dan membuat reconciliation exception untuk ditinjau operator.

Detail yang salah, proof duplikat, atau pembayaran yang tidak cocok tidak dapat diam-diam dianggap selesai.

## 04:45–05:00 — Closing

[Perlahan dan tegas]

Dari Wallet A… ke Wallet B dan Wallet C.

Dari payment intent… hingga audit-ready evidence.

ProofPay menyatukan pembayaran USDC, Attestcoin verification, Creditcoin settlement, reconciliation, dan accounting—tanpa mengambil kendali atas dana pengguna.

[Jeda]

ProofPay. Stablecoin payment operations you can prove.

## Catatan pengucapan

- ProofPay: “Pruf Pei”.
- Attestcoin: “A-test-koin”.
- Creditcoin: “Kre-dit-koin”.
- USDC: baca per huruf, “Yu-Es-Di-Si”.
- Non-custodial: “non-kas-to-di-al”.

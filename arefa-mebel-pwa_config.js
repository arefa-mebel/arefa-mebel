/**
 * =====================================================================
 *  KONFIGURASI UTAMA — AREFA MEBEL & KAYU GALAM (SATU FILE SAJA!)
 *  Cukup edit file ini untuk mengatur:
 *   1. Mode Database (Google Drive / Firebase / Sandbox Demo)
 *   2. URL Google Apps Script (Code.gs) & ID Folder Google Drive
 *   3. Konfigurasi Firebase Firestore
 *   4. API WhatsApp (Gratis / Freemium / Self-hosted) & Template Teks
 *   5. API AI (Gemini Opsional untuk Analisis Portofolio Bisnis)
 *   6. API Live Score Sepak Bola Asia & Eropa (Opsional)
 *   7. Identitas Usaha Default
 * =====================================================================
 */

window.APP_CONFIG = {
  // Info Aplikasi
  APP_NAME: "Arefa Mebel",
  APP_TAGLINE: "Kayu Galam, Brugak & Furniture Kayu Berkualitas",
  APP_VERSION: "2.0.0",
  DEV_CREDIT: "by : ahmad fd",

  /**
   * MODE DATABASE DEFAULT:
   * - "gdrive"   -> Google Drive + Apps Script (Code.gs) [FULL ONLINE]
   * - "firebase" -> Firebase Firestore [FULL ONLINE]
   * - "ask"      -> Tampilkan Setup Wizard saat pertama kali dibuka
   * - "demo"     -> Mode simulasi lokal (untuk tes tampilan sebelum API diisi)
   *
   * Catatan: Pengaturan ini bisa langsung diubah dari Setup Awal atau menu
   * Admin -> Pengaturan -> Database & API tanpa harus edit kode lagi!
   */
  DEFAULT_DB_MODE: "ask",

  // Wajib online untuk transaksi & sinkronisasi cloud (sesuai ketentuan #21)
  REQUIRE_ONLINE_FOR_CLOUD: true,

  // Polling sinkronisasi latar belakang (milidetik, default 45 detik)
  BACKGROUND_SYNC_MS: 45000,

  // ---- [1] KONFIGURASI GOOGLE DRIVE (Code.gs) ----
  GDRIVE: {
    // URL hasil Deploy Web App dari backend/Code.gs (akhiran /exec)
    GAS_URL: "https://script.google.com/macros/s/AKfycbwYdhWFiCYwy-vX8xFvJdk4gwaH-ARk0o2W8W1HVn3j36SsBph3H1cbJzUNeDs33HttFA/exec",
    // ID Folder Google Drive tempat menyimpan file JSON database (DB_USAHA_KAYU)
    DRIVE_FOLDER_ID: "1MwMqrLopwtvusWZb6CAfxyCMj38ayH-J",
    // Timeout request (ms)
    REQUEST_TIMEOUT_MS: 25000
  },

  // ---- [2] KONFIGURASI FIREBASE FIRESTORE ----
  // Isi dari Firebase Console -> Project Settings -> Your Apps (Web App)
  FIREBASE: {
    apiKey: "AIzaSyAwAF0I6mXhwOVqUKqYknp9k2-gr-_q5jw",
    authDomain: "arefa-mebel.firebaseapp.com",
    projectId: "arefa-mebel",
    storageBucket: "arefa-mebel.firebasestorage.app",
    messagingSenderId: "356894120732",
    appId: "1:356894120732:web:00a8f1083dd15f23a978d9",
    // Nama koleksi akar di Firestore
    COLLECTION_ROOT: "arefa_mebel_db"
  },

  // ---- [3] KONFIGURASI API WHATSAPP ----
  /**
   * Pilihan WA_PROVIDER:
   * - "wa_me"     : 100% GRATIS tanpa API key (buka chat WA langsung + teks otomatis)
   * - "fonnte"    : Gateway Fonnte (POST form/json header Authorization: token)
   * - "wablas"    : Gateway Wablas (endpoint /api/send-message)
   * - "starsender": Gateway Starsender
   * - "waha"      : Self-hosted WAHA / Baileys / Evolution API (GRATIS open-source!)
   * - "custom"    : Endpoint HTTP POST custom Anda sendiri
   */
  WHATSAPP: {
    PROVIDER: "wa_me",
    API_URL: "https://api.fonnte.com/send",   // Contoh endpoint Fonnte
    API_TOKEN: "",                            // Isi token jika pakai gateway API
    SENDER: "6287780082550",                  // Nomor WA perusahaan (format 62...)
    ADMIN_NOTIFY_NUMBER: "6287780082550",     // Nomor penerima notifikasi pesanan baru
    COUNTRY_CODE: "62",
    // Template pesan kuitansi WA (bisa diedit juga di Admin Settings!)
    // Variabel: {toko}, {invoice}, {tanggal}, {nama}, {hp}, {items}, {subtotal}, {ongkir}, {total}, {metode}, {status}, {alamat}, {link_validasi}, {rekening}
    RECEIPT_TEMPLATE:
      "*{toko}*\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "📄 *KUITANSI DIGITAL*\n" +
      "No. Invoice : *{invoice}*\n" +
      "Tanggal     : {tanggal}\n" +
      "Pelanggan   : {nama}\n" +
      "Metode      : {metode}\n" +
      "Status      : *{status}*\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "🛒 *Rincian Pesanan:*\n{items}\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "Subtotal    : {subtotal}\n" +
      "Ongkir COD  : {ongkir}\n" +
      "*TOTAL      : {total}*\n" +
      "{rekening}\n" +
      "📍 Alamat: {alamat}\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "🔍 Cek Keaslian Kuitansi:\n{link_validasi}\n\n" +
      "Terima kasih telah berbelanja di *{toko}* 🙏",
    DEBT_REMINDER_TEMPLATE:
      "Halo *{nama}*, ini pengingat ramah dari *{toko}* terkait sisa tagihan sebesar *{sisa}* (Jatuh tempo: {jatuh_tempo}).\nMohon konfirmasi bila pembayaran telah dilakukan. Terima kasih 🙏"
  },

  // ---- [4] KONFIGURASI AI (ANALISIS PORTOFOLIO & SARAN EKSPANSI) ----
  /**
   * Jika GEMINI_API_KEY kosong, aplikasi tetap menjalankan Mesin Analisis AI Lokal
   * (otomatis menghitung barang terlaris, kurang diminati, margin laba, stok kritis,
   *  dan strategi ekspansi berdasarkan data penjualan riil).
   * Isi GEMINI_API_KEY untuk analisis naratif mendalam berbasis Google Gemini!
   */
  AI: {
    PROVIDER: "local", // "local" atau "gemini"
    GEMINI_API_KEY: "",
    GEMINI_MODEL: "gemini-2.0-flash"
  },

  // ---- [5] KONFIGURASI LIVE SCORE SEPAK BOLA ASIA & EROPA ----
  /**
   * PROVIDER:
   * - "demo"         : Feed pertandingan ilustratif + Mesin Probabilitas Poisson (aktif langsung)
   * - "api-football" : API-Football v3 (api-sports.io) -> masukkan key di FOOTBALL_API_KEY
   * - "football-data": football-data.org v4 -> masukkan key di FOOTBALL_API_KEY
   */
  SPORTS: {
    PROVIDER: "demo",
    FOOTBALL_API_KEY: "",
    API_FOOTBALL_HOST: "https://v3.football.api-sports.io",
    FOOTBALL_DATA_HOST: "https://api.football-data.org/v4"
  },

  // ---- [6] IDENTITAS USAHA DEFAULT (bisa diubah langsung dari menu Admin) ----
  STORE_DEFAULTS: {
    namaUsaha: "Arefa Mebel",
    tagline: "Kayu Galam, Brugak, Pintu, Jendela & Lemari Kayu Berkualitas",
    alamat: "Jl. Raya Utama No. 88, Kec. Pringgarata, Kab. Lombok Tengah, NTB 83567",
    teleponWa: "6287780082550",
    noIzin: "NIB-1804220016539",
    email: "arefa.mebel@gmail.com",
    lat: -8.6285,
    lng: 116.2564,
    bankNama: "Bank BRI",
    bankRekening: "1234-01-009876-53-2",
    bankAtasNama: "UD. Galam Jaya / Arefa Mebel",
    qrisDataUrl: "",          // Upload gambar QRIS asli di Admin -> Pengaturan Usaha
    logoDataUrl: "",          // Upload logo asli di Admin -> Pengaturan Usaha
    namaAkunting: "Bagian Keuangan Arefa Mebel",
    ttdAkuntingDataUrl: "",   // Tanda tangan digital via Canvas Signature Pad di Akunting/Admin
    // Pengaturan Ongkir COD otomatis (bisa diubah di menu Akunting)
    ongkirDasar: 25000,
    ongkirPerKm: 8000,
    gratisOngkirMinBelanja: 5000000,
    maxJarakCodKm: 120,
    // Tema Default (1 dari 10 tema mewah Win11 + Floral Abstrak)
    theme: "win11-sakura",
    // Teks kustom hasil validasi barcode kuitansi
    validReceiptText: "KUITANSI ASLI & TERVERIFIKASI RESMI OLEH SISTEM",
    invalidReceiptText: "PERINGATAN: KUITANSI TIDAK DITEMUKAN ATAU KODE TIDAK VALID",
    // URL publik GitHub Pages (otomatis terdeteksi jika kosong)
    publicBaseUrl: ""
  }
};

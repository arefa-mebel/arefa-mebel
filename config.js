/**
 * KONFIGURASI UTAMA — AREFA MEBEL
 */

window.APP_CONFIG = {
  APP_NAME: "Arefa Mebel",
  APP_TAGLINE: "Kayu Galam & Furniture Berkualitas",
  APP_VERSION: "2.0.0",
  DEV_CREDIT: "by : ahmad fd",

  // Default langsung ke Firebase agar katalog bisa langsung dibuka publik.
  // Admin tetap bisa beralih ke Google Drive setelah login via Pengaturan Sistem -> Database.
  DEFAULT_DB_MODE: "firebase",

  REQUIRE_ONLINE_FOR_CLOUD: true,
  BACKGROUND_SYNC_MS: 45000,

  // ---- [1] GOOGLE DRIVE (Code.gs) ----
  GDRIVE: {
    GAS_URL: "https://script.google.com/macros/s/AKfycbwYdhWFiCYwy-vX8xFvJdk4gwaH-ARk0o2W8W1HVn3j36SsBph3H1cbJzUNeDs33HttFA/exec",
    DRIVE_FOLDER_ID: "1MwMqrLopwtvusWZb6CAfxyCMj38ayH-J",
    REQUEST_TIMEOUT_MS: 25000
  },

  // ---- [2] FIREBASE FIRESTORE ----
  FIREBASE: {
    apiKey: "AIzaSyAwAF0I6mXhwOVqUKqYknp9k2-gr-_q5jw",
    authDomain: "arefa-mebel.firebaseapp.com",
    projectId: "arefa-mebel",
    storageBucket: "arefa-mebel.firebasestorage.app",
    messagingSenderId: "356894120732",
    appId: "1:356894120732:web:00a8f1083dd15f23a978d9",
    COLLECTION_ROOT: "arefa_mebel_db"
  },

  // ---- [3] WHATSAPP ----
  WHATSAPP: {
    PROVIDER: "wa_me",
    API_URL: "https://api.fonnte.com/send",
    API_TOKEN: "",
    SENDER: "6287780082550",
    ADMIN_NOTIFY_NUMBER: "6287780082550",
    COUNTRY_CODE: "62",
    RECEIPT_TEMPLATE:
      "*{toko}*\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "*KUITANSI DIGITAL*\n" +
      "No. Invoice : *{invoice}*\n" +
      "Tanggal     : {tanggal}\n" +
      "Pelanggan   : {nama}\n" +
      "Metode      : {metode}\n" +
      "Status      : *{status}*\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "*Rincian Pesanan:*\n{items}\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "Subtotal    : {subtotal}\n" +
      "Ongkir      : {ongkir}\n" +
      "*TOTAL      : {total}*\n" +
      "{rekening}\n" +
      "Alamat: {alamat}\n" +
      "━━━━━━━━━━━━━━━━━━━━\n" +
      "Validasi Kuitansi:\n{link_validasi}\n\n" +
      "Terima kasih telah berbelanja di *{toko}*.",
    DEBT_REMINDER_TEMPLATE:
      "Halo *{nama}*, pengingat dari *{toko}* terkait sisa tagihan sebesar *{sisa}* (Jatuh tempo: {jatuh_tempo}).\nMohon konfirmasi bila pembayaran telah dilakukan. Terima kasih."
  },

  // ---- [4] AI ANALISIS ----
  AI: {
    PROVIDER: "local",
    GEMINI_API_KEY: "",
    GEMINI_MODEL: "gemini-2.0-flash"
  },

  // ---- [5] LIVE SCORE ----
  SPORTS: {
    PROVIDER: "demo",
    FOOTBALL_API_KEY: "",
    API_FOOTBALL_HOST: "https://v3.football.api-sports.io",
    FOOTBALL_DATA_HOST: "https://api.football-data.org/v4"
  },

  // ---- [6] IDENTITAS USAHA DEFAULT ----
  STORE_DEFAULTS: {
    namaUsaha: "Arefa Mebel",
    tagline: "Kayu Galam & Furniture Berkualitas",
    alamat: "Jl. Raya Utama No. 88, Kec. Pringgarata, Kab. Lombok Tengah, NTB 83567",
    teleponWa: "6287780082550",
    noIzin: "NIB-1804220016539",
    email: "arefa.mebel@gmail.com",
    lat: -8.6285,
    lng: 116.2564,
    bankNama: "Bank BRI",
    bankRekening: "1234-01-009876-53-2",
    bankAtasNama: "UD. Galam Jaya / Arefa Mebel",
    qrisDataUrl: "",
    logoDataUrl: "",
    namaAkunting: "Bagian Keuangan Arefa Mebel",
    ttdAkuntingDataUrl: "",
    ongkirDasar: 25000,
    ongkirPerKm: 8000,
    gratisOngkirMinBelanja: 5000000,
    maxJarakCodKm: 120,
    theme: "win11-sakura",
    validReceiptText: "KUITANSI ASLI & TERVERIFIKASI",
    invalidReceiptText: "KUITANSI TIDAK DITEMUKAN ATAU TIDAK VALID",
    publicBaseUrl: ""
  }
};

/**
 * =====================================================================
 *  UNIFIED DATABASE LAYER + INDEXEDDB CART + DUAL CLOUD ADAPTER
 *  Mendukung:
 *   1. Google Drive + Apps Script (Code.gs) [FULL ONLINE]
 *   2. Firebase Firestore (Dynamic v10 Compat SDK) [FULL ONLINE]
 *   3. Mode Demo / Sandbox Lokal (untuk pratinjau cepat sebelum API diisi)
 *  Keranjang belanja pembeli selalu tersimpan di IndexedDB HP / Laptop!
 * =====================================================================
 */

window.IDB = (function () {
  const DB_NAME = "arefa_mebel_local_db";
  const DB_VER = 1;
  let _db = null;

  function open() {
    if (_db) return Promise.resolve(_db);
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, DB_VER);
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        if (!db.objectStoreNames.contains("cart")) db.createObjectStore("cart", { keyPath: "productId" });
        if (!db.objectStoreNames.contains("kv")) db.createObjectStore("kv", { keyPath: "key" });
      };
      req.onsuccess = (e) => { _db = e.target.result; resolve(_db); };
      req.onerror = () => reject(req.error);
    });
  }

  async function getCart() {
    const db = await open();
    return new Promise((res) => {
      const tx = db.transaction("cart", "readonly").objectStore("cart").getAll();
      tx.onsuccess = () => res(tx.result || []);
      tx.onerror = () => res([]);
    });
  }

  async function putCartItem(item) {
    const db = await open();
    return new Promise((res, rej) => {
      const tx = db.transaction("cart", "readwrite");
      tx.objectStore("cart").put(item);
      tx.oncomplete = () => res(true);
      tx.onerror = () => rej(tx.error);
    });
  }

  async function removeCartItem(productId) {
    const db = await open();
    return new Promise((res) => {
      const tx = db.transaction("cart", "readwrite");
      tx.objectStore("cart").delete(productId);
      tx.oncomplete = () => res(true);
    });
  }

  async function clearCart() {
    const db = await open();
    return new Promise((res) => {
      const tx = db.transaction("cart", "readwrite");
      tx.objectStore("cart").clear();
      tx.oncomplete = () => res(true);
    });
  }

  async function setKV(key, value) {
    const db = await open();
    return new Promise((res) => {
      const tx = db.transaction("kv", "readwrite");
      tx.objectStore("kv").put({ key, value });
      tx.oncomplete = () => res(true);
    });
  }

  async function getKV(key) {
    const db = await open();
    return new Promise((res) => {
      const rq = db.transaction("kv", "readonly").objectStore("kv").get(key);
      rq.onsuccess = () => res(rq.result ? rq.result.value : null);
      rq.onerror = () => res(null);
    });
  }

  return { getCart, putCartItem, removeCartItem, clearCart, setKV, getKV };
})();

/* ===================== DEFAULT SEED DATA ===================== */
window.buildSeedData = async function () {
  const S = window.APP_CONFIG.STORE_DEFAULTS;
  const now = new Date();
  const dAgo = (days) => new Date(now.getTime() - days * 86400000).toISOString();

  const hAdmin = await Utils.sha256("admin123");
  const hAkunt = await Utils.sha256("akunting123");
  const hOper  = await Utils.sha256("operator123");
  const hSupir = await Utils.sha256("supir123");
  const hTuk   = await Utils.sha256("tukang123");

  const products = [
    { id: "PRD-01", sku: "GLM-1012", nama: "Kayu Galam Super Ø 10–12 cm (4m)", kategori: "Kayu Galam", satuan: "batang", hargaModal: 28000, hargaJual: 42000, stok: 320, minStok: 60, terjual: 145, svgKey: "galam", dimensi: "Panjang 4m, Ø 10–12cm", deskripsi: "Kayu galam pilihan lurus, padat, tahan air & rayap. Ideal untuk pondasi bangunan, tiang pagar, dan konstruksi berat." },
    { id: "PRD-02", sku: "GLM-0810", nama: "Kayu Galam Standar Ø 8–10 cm (4m)", kategori: "Kayu Galam", satuan: "batang", hargaModal: 18000, hargaJual: 29000, stok: 450, minStok: 80, terjual: 210, svgKey: "galam", dimensi: "Panjang 4m, Ø 8–10cm", deskripsi: "Kayu galam ekonomis siap kirim untuk kebutuhan perancah, cor dak, cerucuk tanah lembab, dan proyek rumah." },
    { id: "PRD-03", sku: "BRG-2020", nama: "Brugak / Gazebo Kayu Kelapa & Galam 2×2m", kategori: "Brugak & Gazebo", satuan: "unit", hargaModal: 4200000, hargaJual: 6200000, stok: 6, minStok: 2, terjual: 9, svgKey: "brugak", dimensi: "200 × 200 cm, atap alang/spandek", deskripsi: "Brugak khas Lombok dengan konstruksi kokoh anti-goyang, finishing halus politur natural, termasuk pemasangan area sekitar." },
    { id: "PRD-04", sku: "BRG-2525", nama: "Brugak / Gazebo Jati Ukir 2.5×2.5m", kategori: "Brugak & Gazebo", satuan: "unit", hargaModal: 8500000, hargaJual: 11900000, stok: 3, minStok: 2, terjual: 4, svgKey: "brugak", dimensi: "250 × 250 cm, ukir halus", deskripsi: "Gazebo premium kayu jati pilihan dengan ornamen elegan, lantai papan tebal, cocok untuk halaman rumah, villa, atau kafe." },
    { id: "PRD-05", sku: "LMR-3PT",  nama: "Lemari Pakaian 3 Pintu Kayu Mahoni Solid", kategori: "Lemari", satuan: "unit", hargaModal: 2600000, hargaJual: 3850000, stok: 8, minStok: 3, terjual: 14, svgKey: "lemari", dimensi: "150 × 55 × 205 cm", deskripsi: "Lemari kokoh dengan cermin tengah bevel, sekat gantung dan rak lipat rapi, engsel soft-close tahan lama." },
    { id: "PRD-06", sku: "LMR-2PT",  nama: "Lemari Minimalis 2 Pintu Kayu Jati", kategori: "Lemari", satuan: "unit", hargaModal: 1850000, hargaJual: 2750000, stok: 10, minStok: 3, terjual: 11, svgKey: "lemari", dimensi: "105 × 52 × 195 cm", deskripsi: "Desain Skandinavia-tropis ramping, serat jati menawan dengan finishing doff natural anti-lembab." },
    { id: "PRD-07", sku: "PNT-UTM",  nama: "Pintu Utama Panel Minimalis Jati / Merbau", kategori: "Pintu & Jendela", satuan: "daun", hargaModal: 1400000, hargaJual: 2150000, stok: 12, minStok: 4, terjual: 18, svgKey: "pintu", dimensi: "90 × 210 × 4 cm", deskripsi: "Daun pintu utama tebal 4 cm dengan profil panel mewah, tahan cuaca, siap dipasang handle smart-lock maupun kunci klasik." },
    { id: "PRD-08", sku: "PNT-KMR",  nama: "Pintu Kamar Double Panel Kayu Mahoni", kategori: "Pintu & Jendela", satuan: "daun", hargaModal: 680000, hargaJual: 1100000, stok: 18, minStok: 5, terjual: 22, svgKey: "pintu", dimensi: "80 × 200 × 3.5 cm", deskripsi: "Konstruksi kayu kering oven anti-muai, permukaan halus siap cat duco atau vernis natural." },
    { id: "PRD-09", sku: "JND-CS2",  nama: "Jendela Casement Kaca + Kusen Kayu Solid", kategori: "Pintu & Jendela", satuan: "set", hargaModal: 480000, hargaJual: 820000, stok: 16, minStok: 5, terjual: 15, svgKey: "jendela", dimensi: "120 × 120 cm", deskripsi: "Paket jendela dua daun lengkap kaca bening 5mm dan kusen solid presisi, pencahayaan alami maksimal." },
    { id: "PRD-10", sku: "MJ-MKN6",  nama: "Set Meja Makan 6 Kursi Kayu Jati Minimalis", kategori: "Meja & Kursi", satuan: "set", hargaModal: 3700000, hargaJual: 5400000, stok: 4, minStok: 2, terjual: 6, svgKey: "meja", dimensi: "Meja 160 × 90 × 75 cm", deskripsi: "Finishing melamine satin tahan noda dan air panas, dudukan ergonomis untuk ruang makan modern." },
    { id: "PRD-11", sku: "KSN-BJR",  nama: "Kusen Pintu & Jendela Kayu Bajur / Lokal", kategori: "Kusen & Konstruksi", satuan: "batang", hargaModal: 390000, hargaJual: 620000, stok: 24, minStok: 6, terjual: 19, svgKey: "kusen", dimensi: "Balok 6 × 12 cm", deskripsi: "Kusen presisi serut halus siku sempurna untuk proyek rumah baru atau renovasi." },
    { id: "PRD-12", sku: "DPN-180",  nama: "Ranjang Dipan Minimalis 180×200 Mahoni", kategori: "Meja & Kursi", satuan: "unit", hargaModal: 2100000, hargaJual: 3250000, stok: 5, minStok: 2, terjual: 3, svgKey: "dipan", dimensi: "King 180 × 200 cm", deskripsi: "Rangka dipan tebal tanpa bunyi dengan sandaran kepala bergaris minimalis elegan." }
  ];

  const employees = [
    { id: "EMP-01", nik: "ARF-001", nama: "Administrator Utama", jabatan: "Admin", hp: "6287780082550", alamat: "Pringgarata, Lombok Tengah", upahHarian: 0, tipeUpah: "BULANAN", status: "AKTIF", tanggalMasuk: "2024-01-01" },
    { id: "EMP-02", nik: "ARF-002", nama: "Rina Keuangan", jabatan: "Akunting", hp: "6281234567801", alamat: "Desa Bagu, Lombok Tengah", upahHarian: 120000, tipeUpah: "BULANAN", status: "AKTIF", tanggalMasuk: "2024-02-10" },
    { id: "EMP-03", nik: "ARF-003", nama: "Hendra Operasional", jabatan: "Operator", hp: "6281234567802", alamat: "Pringgarata, Lombok Tengah", upahHarian: 110000, tipeUpah: "BULANAN", status: "AKTIF", tanggalMasuk: "2024-03-01" },
    { id: "EMP-04", nik: "ARF-004", nama: "Budi Supir Pick-Up", jabatan: "Supir", hp: "6281234567803", alamat: "Mantang, Lombok Tengah", upahHarian: 100000, tipeUpah: "HARIAN", status: "AKTIF", tanggalMasuk: "2024-04-12" },
    { id: "EMP-05", nik: "ARF-005", nama: "Sahman Tukang Kayu", jabatan: "Tukang", hp: "6281234567804", alamat: "Bagu, Lombok Tengah", upahHarian: 140000, tipeUpah: "BORONGAN", status: "AKTIF", tanggalMasuk: "2024-05-03" },
    { id: "EMP-06", nik: "ARF-006", nama: "Junaidi Peladen", jabatan: "Peladen", hp: "6281234567805", alamat: "Sintung, Lombok Tengah", upahHarian: 90000, tipeUpah: "HARIAN", status: "AKTIF", tanggalMasuk: "2024-06-15" }
  ];

  const users = [
    { id: "USR-ADMIN", username: "admin", passwordHash: hAdmin, nama: "Administrator Utama", role: "ADMIN", employeeId: "EMP-01", jabatan: "Admin", aktif: true },
    { id: "USR-AKUNT", username: "akunting", passwordHash: hAkunt, nama: "Rina Keuangan", role: "AKUNTING", employeeId: "EMP-02", jabatan: "Akunting", aktif: true },
    { id: "USR-OPER",  username: "operator", passwordHash: hOper, nama: "Hendra Operasional", role: "OPERATOR", employeeId: "EMP-03", jabatan: "Operator", aktif: true },
    { id: "USR-SUPIR", username: "supir", passwordHash: hSupir, nama: "Budi Supir Pick-Up", role: "STAF", employeeId: "EMP-04", jabatan: "Supir", aktif: true },
    { id: "USR-TUKANG",username: "tukang", passwordHash: hTuk, nama: "Sahman Tukang Kayu", role: "STAF", employeeId: "EMP-05", jabatan: "Tukang", aktif: true }
  ];

  const orders = [
    {
      id: "INV-20261215-001", invoice: "INV-20261215-001", checksum: Utils.shortChecksum("INV-20261215-001|6200000"),
      tanggal: dAgo(4), customerNama: "H. Lalu Sapoan", customerHp: "6281911223344",
      customerAlamat: "Desa Bonjeruk, Kec. Jonggat, Lombok Tengah", lat: -8.641, lng: 116.221, jarakKm: 6.4, ongkir: 0,
      items: [{ productId: "PRD-03", sku: "BRG-2020", nama: "Brugak / Gazebo Kayu Kelapa & Galam 2×2m", satuan: "unit", hargaJual: 6200000, hargaModal: 4200000, qty: 1, subtotal: 6200000 }],
      subtotal: 6200000, totalModal: 4200000, total: 6200000, labaEstimasi: 2000000,
      metodeBayar: "TRANSFER", statusBayar: "LUNAS", statusKirim: "SELESAI", supirId: "EMP-04", supirNama: "Budi Supir Pick-Up", catatan: "Pasang di halaman belakang."
    },
    {
      id: "INV-20261217-002", invoice: "INV-20261217-002", checksum: Utils.shortChecksum("INV-20261217-002|2185000"),
      tanggal: dAgo(2), customerNama: "CV. Karya Mandiri", customerHp: "6287755667788",
      customerAlamat: "Praya, Lombok Tengah", lat: -8.708, lng: 116.271, jarakKm: 9.2, ongkir: 85000,
      items: [{ productId: "PRD-01", sku: "GLM-1012", nama: "Kayu Galam Super Ø 10–12 cm (4m)", satuan: "batang", hargaJual: 42000, hargaModal: 28000, qty: 50, subtotal: 2100000 }],
      subtotal: 2100000, totalModal: 1400000, total: 2185000, labaEstimasi: 700000,
      metodeBayar: "COD", statusBayar: "MENUNGGU_BAYAR", statusKirim: "PERLU_DIANTAR", supirId: "EMP-04", supirNama: "Budi Supir Pick-Up", catatan: "Bayar di lokasi proyek."
    },
    {
      id: "INV-20261218-003", invoice: "INV-20261218-003", checksum: Utils.shortChecksum("INV-20261218-003|3850000"),
      tanggal: dAgo(1), customerNama: "Ibu Baiq Kartika", customerHp: "6281800112233",
      customerAlamat: "Cakranegara, Mataram", lat: -8.590, lng: 116.134, jarakKm: 14.5, ongkir: 140000,
      items: [{ productId: "PRD-05", sku: "LMR-3PT", nama: "Lemari Pakaian 3 Pintu Kayu Mahoni Solid", satuan: "unit", hargaJual: 3850000, hargaModal: 2600000, qty: 1, subtotal: 3850000 }],
      subtotal: 3850000, totalModal: 2600000, total: 3990000, labaEstimasi: 1250000,
      metodeBayar: "QRIS", statusBayar: "LUNAS", statusKirim: "DIPROSES", supirId: "EMP-04", supirNama: "Budi Supir Pick-Up", catatan: "Kirim sore hari."
    }
  ];

  const finance = [
    { id: "FIN-01", tanggal: dAgo(35), tipe: "MODAL", kategori: "Modal Awal Usaha", nominal: 35000000, referensi: "MODAL-AWAL", metode: "TRANSFER", keterangan: "Setoran modal awal usaha Arefa Mebel", user: "Admin" },
    { id: "FIN-02", tanggal: dAgo(20), tipe: "PEMBELIAN", kategori: "Restock / Pembelian Bahan", nominal: 8400000, referensi: "PO-GLM-01", metode: "TRANSFER", keterangan: "Suplai 300 batang kayu galam dari supplier", user: "Rina Keuangan" },
    { id: "FIN-03", tanggal: dAgo(10), tipe: "KELUAR", kategori: "Uang Konsumsi", nominal: 450000, referensi: "KONS-12", metode: "CASH", keterangan: "Konsumsi tukang & peladen minggu ke-2", user: "Rina Keuangan" },
    { id: "FIN-04", tanggal: dAgo(6), tipe: "KELUAR", kategori: "Gaji Tukang / Borongan", nominal: 1400000, referensi: "PAY-01", metode: "CASH", keterangan: "Ongkos borongan rakit brugak 2×2m", user: "Rina Keuangan" },
    { id: "FIN-05", tanggal: dAgo(4), tipe: "MASUK", kategori: "Penjualan Barang", nominal: 6200000, referensi: "INV-20261215-001", metode: "TRANSFER", keterangan: "Penjualan Brugak 2×2m - H. Lalu Sapoan", user: "Rina Keuangan" },
    { id: "FIN-06", tanggal: dAgo(1), tipe: "MASUK", kategori: "Penjualan Barang", nominal: 3990000, referensi: "INV-20261218-003", metode: "QRIS", keterangan: "Penjualan Lemari 3 Pintu - Ibu Baiq Kartika", user: "Rina Keuangan" }
  ];

  const debts = [
    { id: "DBT-01", jenis: "HUTANG_USAHA", pihak: "Supplier Kayu Jaya Kalimantan", kontakHp: "6281122334455", total: 5000000, terbayar: 2000000, sisa: 3000000, jatuhTempo: "2027-01-10", status: "CICILAN", catatan: "Sisa pengiriman kayu galam batch 4", riwayat: [{ tanggal: dAgo(12), nominal: 2000000, catatan: "DP Transfer" }] },
    { id: "DBT-02", jenis: "PIUTANG_NASABAH", pihak: "Bpk. H. Rahman (Proyek Kos)", kontakHp: "6281988776655", total: 3500000, terbayar: 1500000, sisa: 2000000, jatuhTempo: "2026-12-28", status: "CICILAN", catatan: "Sisa pelunasan pintu & kusen", riwayat: [{ tanggal: dAgo(7), nominal: 1500000, catatan: "Cicilan 1" }] }
  ];

  const payroll = [
    { id: "PAY-01", employeeId: "EMP-05", nama: "Sahman Tukang Kayu", jabatan: "Tukang", periode: "Desember 2026", tipe: "Ongkos Borongan", nominal: 1400000, statusBayar: "LUNAS", keterangan: "Rakit brugak 2×2m unit #03", tanggal: dAgo(6) },
    { id: "PAY-02", employeeId: "EMP-04", nama: "Budi Supir Pick-Up", jabatan: "Supir", periode: "Desember 2026", tipe: "Gaji & Uang Jalan", nominal: 650000, statusBayar: "BELUM_DIBAYAR", keterangan: "Pengantaran 6 rit & uang makan", tanggal: dAgo(1) }
  ];

  const custom_items = [
    { id: "CST-01", nama: "Uang Konsumsi Tukang & Peladen", jenis: "KELUAR", keterangan: "Makan siang & kopi pekerja" },
    { id: "CST-02", nama: "BBM Pick-Up Pengantaran", jenis: "KELUAR", keterangan: "Solar/Pertalite armada" },
    { id: "CST-03", nama: "Jasa Finishing / Politur Kayu", jenis: "MASUK", keterangan: "Pendapatan jasa servis ulang furniture" },
    { id: "CST-04", nama: "Gaji Pegawai Bulanan", jenis: "KELUAR", keterangan: "Pembayaran gaji staf tetap" },
    { id: "CST-05", nama: "Gaji Tukang / Borongan", jenis: "KELUAR", keterangan: "Upah harian atau borongan unit" }
  ];

  const receipts = orders.map((o) => ({
    id: o.invoice, invoice: o.invoice, checksum: o.checksum, tanggal: o.tanggal,
    customerNama: o.customerNama, customerHp: o.customerHp, total: o.total,
    metodeBayar: o.metodeBayar, statusBayar: o.statusBayar, valid: true
  }));

  return {
    settings: Object.assign({}, S),
    products, orders, finance, debts, employees, users, payroll, custom_items, receipts
  };
};

/* ===================== UNIFIED DB MANAGER ===================== */
window.DB = (function () {
  const CFG_KEY = "arefa_db_conn_cfg";
  const DEMO_KEY = "arefa_demo_snapshot_v2";
  const COLLECTIONS = ["products", "orders", "finance", "debts", "employees", "users", "payroll", "custom_items", "receipts"];
  let _fbApp = null, _fbDb = null;

    function getConn() {
    const c = window.APP_CONFIG || {};
    const fallbackGasUrl = (c.GDRIVE && c.GDRIVE.GAS_URL) || "";
    const fallbackFolderId = (c.GDRIVE && c.GDRIVE.DRIVE_FOLDER_ID) || "";
    const fallbackFb = Object.assign({}, c.FIREBASE || {});
    try {
      const saved = JSON.parse(localStorage.getItem(CFG_KEY) || "null");
      if (saved && saved.mode && saved.mode !== "ask") {
        return {
          mode: saved.mode,
          gasUrl: saved.gasUrl || fallbackGasUrl,
          folderId: saved.folderId || fallbackFolderId,
          firebase: (saved.firebase && saved.firebase.apiKey && saved.firebase.projectId)
            ? Object.assign({}, fallbackFb, saved.firebase)
            : fallbackFb
        };
      }
    } catch (_) {}
    return {
      mode: (c.DEFAULT_DB_MODE && c.DEFAULT_DB_MODE !== "ask") ? c.DEFAULT_DB_MODE : "firebase",
      gasUrl: fallbackGasUrl,
      folderId: fallbackFolderId,
      firebase: fallbackFb
    };
  }


  function saveConn(conn) {
    localStorage.setItem(CFG_KEY, JSON.stringify(conn));
    // Reset cached firebase if changed
    _fbDb = null;
  }

  function isOnline() {
    return navigator.onLine !== false;
  }

  function requireOnlineIfCloud(mode) {
    if (mode !== "demo" && window.APP_CONFIG?.REQUIRE_ONLINE_FOR_CLOUD && !isOnline()) {
      throw new Error("Koneksi internet terputus. Aplikasi database cloud wajib online.");
    }
  }

  /* ---- Google Apps Script Helper (CORS-safe text/plain POST) ---- */
  async function gasCall(payload, connOverride = null) {
    const conn = connOverride || getConn();
    if (!conn.gasUrl) throw new Error("URL Google Apps Script (Code.gs) belum diisi.");
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), (window.APP_CONFIG?.GDRIVE?.REQUEST_TIMEOUT_MS) || 25000);
    try {
      const res = await fetch(conn.gasUrl, {
        method: "POST",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(Object.assign({ folderId: conn.folderId || "" }, payload)),
        signal: ctrl.signal
      });
      const txt = await res.text();
      let data;
      try { data = JSON.parse(txt); }
      catch { throw new Error("Respon Code.gs bukan JSON valid. Pastikan Deployment diset 'Siapa saja / Anyone'."); }
      if (!data.ok) throw new Error(data.error || "Gagal memproses permintaan di Google Drive.");
      return data;
    } finally {
      clearTimeout(t);
    }
  }

  /* ---- Dynamic Firebase Firestore Loader ---- */
  function loadScriptOnce(src) {
    return new Promise((resolve, reject) => {
      if (document.querySelector(`script[src="${src}"]`)) return resolve();
      const s = document.createElement("script");
      s.src = src; s.async = true;
      s.onload = () => resolve();
      s.onerror = () => reject(new Error("Gagal memuat Firebase SDK dari CDN. Periksa internet Anda."));
      document.head.appendChild(s);
    });
  }

  async function ensureFirestore(connOverride = null) {
    const conn = connOverride || getConn();
    const fbCfg = conn.firebase || {};
    if (!fbCfg.apiKey || !fbCfg.projectId) {
      throw new Error("Konfigurasi Firebase (apiKey & projectId) belum lengkap.");
    }
    if (_fbDb) return { db: _fbDb, root: fbCfg.COLLECTION_ROOT || "arefa_mebel_db" };
    await loadScriptOnce("https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js");
    await loadScriptOnce("https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js");
    if (!window.firebase.apps.length) {
      _fbApp = window.firebase.initializeApp({
        apiKey: fbCfg.apiKey,
        authDomain: fbCfg.authDomain || `${fbCfg.projectId}.firebaseapp.com`,
        projectId: fbCfg.projectId,
        storageBucket: fbCfg.storageBucket || `${fbCfg.projectId}.appspot.com`,
        messagingSenderId: fbCfg.messagingSenderId || "",
        appId: fbCfg.appId || ""
      });
    } else {
      _fbApp = window.firebase.app();
    }
    _fbDb = window.firebase.firestore();
    return { db: _fbDb, root: fbCfg.COLLECTION_ROOT || "arefa_mebel_db" };
  }

  /* ---- Demo Sandbox Helpers ---- */
  async function getDemo() {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      try { return JSON.parse(raw); } catch (_) {}
    }
    const seed = await window.buildSeedData();
    localStorage.setItem(DEMO_KEY, JSON.stringify(seed));
    return seed;
  }
  function saveDemo(snap) {
    localStorage.setItem(DEMO_KEY, JSON.stringify(snap));
  }

  /* ---- Public Unified API ---- */
  async function testConnection(conn) {
    if (conn.mode === "demo") return { ok: true, label: "Mode Demo Lokal Aktif" };
    requireOnlineIfCloud(conn.mode);
    if (conn.mode === "gdrive") {
      const r = await gasCall({ action: "ping" }, conn);
      return { ok: true, label: `Terhubung ke folder Google Drive: ${r.folderName || r.folderId}` };
    }
    if (conn.mode === "firebase") {
      const { db, root } = await ensureFirestore(conn);
      await db.collection(root).doc("_meta").set({ lastPing: new Date().toISOString() }, { merge: true });
      return { ok: true, label: `Terhubung ke Firebase Firestore (${conn.firebase.projectId})` };
    }
    throw new Error("Mode database belum dipilih.");
  }

  async function loadAll() {
    const conn = getConn();
    if (conn.mode === "demo") {
      const snap = await getDemo();
      const safeUsers = (snap.users || []).map((u) => { const c = Object.assign({}, u); delete c.passwordHash; return c; });
      return Object.assign({}, snap, { users: safeUsers });
    }
    requireOnlineIfCloud(conn.mode);
    if (conn.mode === "gdrive") {
      const seed = await window.buildSeedData();
      const check = await gasCall({ action: "seedIfEmpty", seedData: seed });
      if (check.data) return check.data;
      const b = await gasCall({ action: "bootstrap" });
      return b.data;
    }
    if (conn.mode === "firebase") {
      const { db, root } = await ensureFirestore();
      const out = {};
      const setDoc = await db.collection(root).doc("settings").get();
      if (!setDoc.exists) {
        const seed = await window.buildSeedData();
        const batch = db.batch();
        batch.set(db.collection(root).doc("settings"), seed.settings);
        COLLECTIONS.forEach((c) => batch.set(db.collection(root).doc(c), { items: seed[c] || [] }));
        await batch.commit();
        out.settings = seed.settings;
        COLLECTIONS.forEach((c) => {
          out[c] = c === "users" ? seed[c].map((u) => { const k = Object.assign({}, u); delete k.passwordHash; return k; }) : seed[c];
        });
        return out;
      }
      out.settings = setDoc.data();
      await Promise.all(COLLECTIONS.map(async (c) => {
        const d = await db.collection(root).doc(c).get();
        const arr = d.exists ? (d.data().items || []) : [];
        out[c] = c === "users" ? arr.map((u) => { const k = Object.assign({}, u); delete k.passwordHash; return k; }) : arr;
      }));
      return out;
    }
    return window.buildSeedData();
  }

  async function login(username, password) {
    const conn = getConn();
    const uClean = String(username || "").trim().toLowerCase();
    const passwordHash = await Utils.sha256(password);

    if (conn.mode === "demo") {
      const snap = await getDemo();
      const f = (snap.users || []).find((u) => String(u.username).toLowerCase() === uClean && u.passwordHash === passwordHash && u.aktif !== false);
      if (!f) throw new Error("Username atau password salah.");
      const safe = Object.assign({}, f); delete safe.passwordHash;
      return safe;
    }
    requireOnlineIfCloud(conn.mode);
    if (conn.mode === "gdrive") {
      const r = await gasCall({ action: "login", username: uClean, passwordHash });
      return r.user;
    }
    if (conn.mode === "firebase") {
      const { db, root } = await ensureFirestore();
      const d = await db.collection(root).doc("users").get();
      const list = d.exists ? (d.data().items || []) : [];
      const f = list.find((u) => String(u.username).toLowerCase() === uClean && u.passwordHash === passwordHash && u.aktif !== false);
      if (!f) throw new Error("Username atau password salah.");
      const safe = Object.assign({}, f); delete safe.passwordHash;
      return safe;
    }
    throw new Error("Database belum dipilih.");
  }

  async function saveSettings(newSettings) {
    const conn = getConn();
    if (conn.mode === "demo") {
      const snap = await getDemo();
      snap.settings = Object.assign({}, snap.settings, newSettings);
      saveDemo(snap);
      return snap.settings;
    }
    requireOnlineIfCloud(conn.mode);
    if (conn.mode === "gdrive") {
      const r = await gasCall({ action: "saveSettings", settings: newSettings });
      return r.settings;
    }
    if (conn.mode === "firebase") {
      const { db, root } = await ensureFirestore();
      await db.collection(root).doc("settings").set(newSettings, { merge: true });
      const d = await db.collection(root).doc("settings").get();
      return d.data();
    }
  }

  async function upsertItem(col, item, actorRole = "") {
    const conn = getConn();
    if (!item.id) item.id = Utils.uid(col.slice(0, 3).toUpperCase());
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      const r = await gasCall({ action: "upsertItem", collection: col, item, actorRole });
      return r.item;
    }
    const readWriteList = async (list) => {
      if (col === "users" && actorRole !== "ADMIN" && String(item.role || "").toUpperCase() === "ADMIN") {
        throw new Error("Operator tidak diizinkan membuat atau mengubah akun Admin.");
      }
      const idx = list.findIndex((x) => String(x.id) === String(item.id));
      item.updatedAt = new Date().toISOString();
      if (idx >= 0) {
        if (col === "users" && !item.passwordHash && list[idx].passwordHash) item.passwordHash = list[idx].passwordHash;
        list[idx] = Object.assign({}, list[idx], item);
      } else {
        item.createdAt = item.createdAt || new Date().toISOString();
        list.unshift(item);
      }
      return list;
    };
    if (conn.mode === "demo") {
      const snap = await getDemo();
      snap[col] = await readWriteList(snap[col] || []);
      saveDemo(snap);
      return item;
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const ref = db.collection(root).doc(col);
    const d = await ref.get();
    const list = await readWriteList(d.exists ? (d.data().items || []) : []);
    await ref.set({ items: list });
    return item;
  }

  async function deleteItem(col, id, actorRole = "") {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return gasCall({ action: "deleteItem", collection: col, id, actorRole });
    }
    const filterList = (list) => {
      if (col === "users" && actorRole !== "ADMIN") {
        const tgt = list.find((x) => String(x.id) === String(id));
        if (tgt && String(tgt.role).toUpperCase() === "ADMIN") throw new Error("Tidak boleh menghapus Admin.");
      }
      return list.filter((x) => String(x.id) !== String(id));
    };
    if (conn.mode === "demo") {
      const snap = await getDemo();
      snap[col] = filterList(snap[col] || []);
      saveDemo(snap);
      return { ok: true };
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const ref = db.collection(root).doc(col);
    const d = await ref.get();
    await ref.set({ items: filterList(d.exists ? (d.data().items || []) : []) });
    return { ok: true };
  }

  async function createOrder(order) {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return (await gasCall({ action: "createOrder", order })).order;
    }
    const applyOrder = (snap) => {
      const products = snap.products || [];
      let subtotal = 0, totalModal = 0;
      const resolved = [];
      for (const req of (order.items || [])) {
        const p = products.find((x) => String(x.id) === String(req.productId));
        if (!p) throw new Error("Produk tidak ditemukan: " + req.nama);
        const qty = Math.max(1, Number(req.qty || 1));
        if (Number(p.stok || 0) < qty) throw new Error(`Stok ${p.nama} tidak cukup (sisa ${p.stok})`);
        p.stok = Number(p.stok) - qty;
        p.terjual = Number(p.terjual || 0) + qty;
        const h = Number(p.hargaJual || 0), m = Number(p.hargaModal || 0);
        subtotal += h * qty; totalModal += m * qty;
        resolved.push({ productId: p.id, sku: p.sku || "", nama: p.nama, kategori: p.kategori || "", satuan: p.satuan || "unit", hargaJual: h, hargaModal: m, qty, subtotal: h * qty });
      }
      const ongkir = Math.max(0, Number(order.ongkir || 0));
      const total = subtotal + ongkir;
      const nowIso = new Date().toISOString();
      const inv = "INV-" + nowIso.slice(0, 10).replace(/-/g, "") + "-" + String((snap.orders || []).length + 1).padStart(3, "0") + "-" + Math.floor(Math.random() * 90 + 10);
      const checksum = Utils.shortChecksum(inv + "|" + total + "|" + (order.customerHp || ""));
      const metode = String(order.metodeBayar || "COD").toUpperCase();
      const isPaid = order.statusBayar === "LUNAS";
      const newOrd = Object.assign({}, order, {
        id: inv, invoice: inv, checksum, tanggal: nowIso, items: resolved,
        subtotal, totalModal, ongkir, total, labaEstimasi: subtotal - totalModal,
        metodeBayar: metode,
        statusBayar: isPaid ? "LUNAS" : (metode === "TRANSFER" || metode === "QRIS" ? "MENUNGGU_VERIFIKASI" : "MENUNGGU_BAYAR"),
        statusKirim: metode === "COD" ? "PERLU_DIANTAR" : "DIPROSES",
        updatedAt: nowIso
      });
      snap.orders = [newOrd, ...(snap.orders || [])];
      snap.receipts = [{ id: inv, invoice: inv, checksum, tanggal: nowIso, customerNama: newOrd.customerNama, customerHp: newOrd.customerHp, total, metodeBayar: metode, statusBayar: newOrd.statusBayar, valid: true }, ...(snap.receipts || [])];
      if (isPaid) {
        snap.finance = [{ id: Utils.uid("FIN"), tanggal: nowIso, tipe: "MASUK", kategori: "Penjualan Barang", nominal: total, referensi: inv, metode, keterangan: `Penjualan ${inv} - ${newOrd.customerNama}`, user: newOrd.createdBy || "PEMBELI" }, ...(snap.finance || [])];
      }
      return newOrd;
    };
    if (conn.mode === "demo") {
      const snap = await getDemo();
      const ord = applyOrder(snap);
      saveDemo(snap);
      return ord;
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const snap = await loadAll();
    const ord = applyOrder(snap);
    const batch = db.batch();
    batch.set(db.collection(root).doc("products"), { items: snap.products });
    batch.set(db.collection(root).doc("orders"), { items: snap.orders });
    batch.set(db.collection(root).doc("receipts"), { items: snap.receipts });
    if (ord.statusBayar === "LUNAS") batch.set(db.collection(root).doc("finance"), { items: snap.finance });
    await batch.commit();
    return ord;
  }

  async function confirmOrder(payload) {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return (await gasCall(Object.assign({ action: "confirmOrder" }, payload))).order;
    }
    const mutate = (snap) => {
      const o = (snap.orders || []).find((x) => x.id === payload.orderId || x.invoice === payload.orderId);
      if (!o) throw new Error("Pesanan tidak ditemukan.");
      const wasPaid = o.statusBayar === "LUNAS";
      if (payload.markPaid) o.statusBayar = "LUNAS";
      if (payload.markDone) o.statusKirim = "SELESAI";
      if (payload.statusKirim) o.statusKirim = payload.statusKirim;
      if (payload.statusBayar) o.statusBayar = payload.statusBayar;
      if (payload.supirId !== undefined) o.supirId = payload.supirId;
      if (payload.supirNama !== undefined) o.supirNama = payload.supirNama;
      o.confirmedBy = payload.actorName || "";
      o.confirmedAt = new Date().toISOString();
      const rc = (snap.receipts || []).find((r) => r.invoice === o.invoice);
      if (rc) rc.statusBayar = o.statusBayar;
      if (!wasPaid && o.statusBayar === "LUNAS") {
        snap.finance = [{ id: Utils.uid("FIN"), tanggal: o.confirmedAt, tipe: "MASUK", kategori: "Penjualan Barang", nominal: Number(o.total), referensi: o.invoice, metode: o.metodeBayar, keterangan: `Konfirmasi bayar ${o.invoice} (${o.confirmedBy})`, user: o.confirmedBy }, ...(snap.finance || [])];
      }
      return o;
    };
    if (conn.mode === "demo") {
      const snap = await getDemo();
      const o = mutate(snap);
      saveDemo(snap);
      return o;
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const snap = await loadAll();
    const o = mutate(snap);
    const batch = db.batch();
    batch.set(db.collection(root).doc("orders"), { items: snap.orders });
    batch.set(db.collection(root).doc("receipts"), { items: snap.receipts });
    batch.set(db.collection(root).doc("finance"), { items: snap.finance });
    await batch.commit();
    return o;
  }

  async function cancelOrder(orderId) {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return (await gasCall({ action: "cancelOrder", orderId })).order;
    }
    const mutate = (snap) => {
      const o = (snap.orders || []).find((x) => x.id === orderId);
      if (!o || o.statusKirim === "DIBATALKAN") return o;
      (o.items || []).forEach((it) => {
        const p = (snap.products || []).find((x) => x.id === it.productId);
        if (p) { p.stok = Number(p.stok || 0) + Number(it.qty || 0); p.terjual = Math.max(0, Number(p.terjual || 0) - Number(it.qty || 0)); }
      });
      o.statusKirim = "DIBATALKAN"; o.statusBayar = "BATAL";
      const rc = (snap.receipts || []).find((r) => r.invoice === o.invoice);
      if (rc) rc.valid = false;
      return o;
    };
    if (conn.mode === "demo") {
      const snap = await getDemo(); const o = mutate(snap); saveDemo(snap); return o;
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const snap = await loadAll(); const o = mutate(snap);
    const batch = db.batch();
    batch.set(db.collection(root).doc("products"), { items: snap.products });
    batch.set(db.collection(root).doc("orders"), { items: snap.orders });
    batch.set(db.collection(root).doc("receipts"), { items: snap.receipts });
    await batch.commit();
    return o;
  }

  async function restockProduct(payload) {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return (await gasCall(Object.assign({ action: "restockProduct" }, payload))).product;
    }
    const mutate = (snap) => {
      const p = (snap.products || []).find((x) => x.id === payload.productId);
      if (!p) throw new Error("Produk tidak ditemukan.");
      const qty = Number(payload.qty || 0);
      if (qty <= 0) throw new Error("Jumlah restock harus > 0.");
      p.stok = Number(p.stok || 0) + qty;
      if (payload.hargaModalBaru > 0) p.hargaModal = Number(payload.hargaModalBaru);
      const biaya = Number(payload.totalBiaya) > 0 ? Number(payload.totalBiaya) : qty * Number(p.hargaModal || 0);
      if (biaya > 0 && payload.recordFinance !== false) {
        snap.finance = [{ id: Utils.uid("FIN"), tanggal: new Date().toISOString(), tipe: "PEMBELIAN", kategori: "Restock / Pembelian Bahan", nominal: biaya, referensi: p.id, metode: payload.metode || "CASH", keterangan: `Restock ${qty} ${p.satuan} ${p.nama}${payload.supplier ? " (" + payload.supplier + ")" : ""}`, user: payload.actorName || "Akunting" }, ...(snap.finance || [])];
      }
      return p;
    };
    if (conn.mode === "demo") {
      const snap = await getDemo(); const p = mutate(snap); saveDemo(snap); return p;
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const snap = await loadAll(); const p = mutate(snap);
    const batch = db.batch();
    batch.set(db.collection(root).doc("products"), { items: snap.products });
    batch.set(db.collection(root).doc("finance"), { items: snap.finance });
    await batch.commit();
    return p;
  }

  async function payDebt(payload) {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return (await gasCall(Object.assign({ action: "payDebt" }, payload))).debt;
    }
    const mutate = (snap) => {
      const d = (snap.debts || []).find((x) => x.id === payload.debtId);
      if (!d) throw new Error("Data hutang tidak ditemukan.");
      const amt = Number(payload.amount || 0);
      d.terbayar = Number(d.terbayar || 0) + amt;
      d.sisa = Math.max(0, Number(d.total || 0) - d.terbayar);
      d.status = d.sisa <= 0 ? "LUNAS" : "CICILAN";
      d.riwayat = [{ tanggal: new Date().toISOString(), nominal: amt, catatan: payload.catatan || "Pembayaran" }, ...(d.riwayat || [])];
      const isP = d.jenis === "PIUTANG_NASABAH";
      snap.finance = [{ id: Utils.uid("FIN"), tanggal: new Date().toISOString(), tipe: isP ? "MASUK" : "KELUAR", kategori: isP ? "Pelunasan Piutang Nasabah" : "Pembayaran Hutang Perusahaan", nominal: amt, referensi: d.id, metode: payload.metode || "CASH", keterangan: `${isP ? "Terima piutang" : "Bayar hutang"} - ${d.pihak}`, user: payload.actorName || "Akunting" }, ...(snap.finance || [])];
      return d;
    };
    if (conn.mode === "demo") {
      const snap = await getDemo(); const d = mutate(snap); saveDemo(snap); return d;
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const snap = await loadAll(); const d = mutate(snap);
    const batch = db.batch();
    batch.set(db.collection(root).doc("debts"), { items: snap.debts });
    batch.set(db.collection(root).doc("finance"), { items: snap.finance });
    await batch.commit();
    return d;
  }

  async function verifyReceipt(code) {
    const conn = getConn();
    const clean = String(code || "").trim().toUpperCase().split("|")[0];
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return gasCall({ action: "verifyReceipt", code: clean });
    }
    const snap = conn.mode === "demo" ? await getDemo() : await loadAll();
    const s = snap.settings || {};
    const f = (snap.orders || []).find((o) => String(o.invoice || o.id).toUpperCase() === clean);
    if (!f || f.statusKirim === "DIBATALKAN") {
      return { ok: true, valid: false, code: clean, message: s.invalidReceiptText || "KUITANSI TIDAK VALID", order: f || null };
    }
    return { ok: true, valid: true, code: clean, message: s.validReceiptText || "KUITANSI ASLI & TERVERIFIKASI", order: f, store: s };
  }

  async function uploadFile(dataUrl, fileName) {
    const conn = getConn();
    if (conn.mode === "gdrive" && isOnline()) {
      try {
        const r = await gasCall({ action: "uploadFile", dataUrl, fileName });
        return r.url;
      } catch (_) {
        return dataUrl; // fallback simpan DataURL agar tetap tidak hilang
      }
    }
    return dataUrl;
  }

  async function backupAll() {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return (await gasCall({ action: "backup" })).backup;
    }
    if (conn.mode === "demo") return getDemo();
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const snap = {};
    snap.settings = (await db.collection(root).doc("settings").get()).data() || {};
    for (const c of COLLECTIONS) {
      const d = await db.collection(root).doc(c).get();
      snap[c] = d.exists ? (d.data().items || []) : [];
    }
    return snap;
  }

  async function restoreAll(backup) {
    const conn = getConn();
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return gasCall({ action: "restore", backup });
    }
    if (conn.mode === "demo") {
      saveDemo(backup); return { ok: true };
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const batch = db.batch();
    if (backup.settings) batch.set(db.collection(root).doc("settings"), backup.settings);
    COLLECTIONS.forEach((c) => {
      if (backup[c] !== undefined) batch.set(db.collection(root).doc(c), { items: backup[c] });
    });
    await batch.commit();
    return { ok: true };
  }

  async function resetAll(adminPassword, keepSeed = true) {
    const conn = getConn();
    const passHash = await Utils.sha256(adminPassword);
    const seed = keepSeed ? await window.buildSeedData() : {
      settings: Object.assign({}, window.APP_CONFIG.STORE_DEFAULTS),
      users: [{ id: "USR-ADMIN", username: "admin", passwordHash: passHash, nama: "Administrator", role: "ADMIN", aktif: true }],
      products: [], orders: [], finance: [], debts: [], employees: [], payroll: [], custom_items: [], receipts: []
    };
    if (conn.mode === "gdrive") {
      requireOnlineIfCloud(conn.mode);
      return gasCall({ action: "resetAll", adminPasswordHash: passHash, seedData: seed });
    }
    if (conn.mode === "demo") {
      const cur = await getDemo();
      const valid = (cur.users || []).some((u) => u.role === "ADMIN" && u.passwordHash === passHash);
      if (!valid) throw new Error("Password Admin salah.");
      saveDemo(seed); return { ok: true };
    }
    requireOnlineIfCloud(conn.mode);
    const { db, root } = await ensureFirestore();
    const uDoc = await db.collection(root).doc("users").get();
    const uList = uDoc.exists ? (uDoc.data().items || []) : [];
    const valid = uList.some((u) => u.role === "ADMIN" && u.passwordHash === passHash);
    if (!valid) throw new Error("Password Admin salah.");
    await restoreAll(seed);
    return { ok: true };
  }

  return {
    getConn, saveConn, isOnline, testConnection, loadAll, login,
    saveSettings, upsertItem, deleteItem, createOrder, confirmOrder,
    cancelOrder, restockProduct, payDebt, verifyReceipt, uploadFile,
    backupAll, restoreAll, resetAll
  };
})();

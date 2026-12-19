/**
 * =====================================================================
 *  APP CONTROLLER — AREFA MEBEL PWA v2.0
 *  Single-file controller: Setup Awal (GDrive/Firebase/Demo), Auth 4 Role,
 *  Katalog & Keranjang IndexedDB, COD Maps/Haversine/Ongkir, Transfer,
 *  QRIS, Kuitansi PNG TTD Akunting + QR/Barcode, Validasi Kamera,
 *  Live Score Asia/Eropa, Dashboard AI, Inventori, Akunting, Operator,
 *  Staf/Supir, 10 Tema Win11 Floral, Backup/Restore & Reset Data.
 * =====================================================================
 */

(function () {
  const SESSION_KEY = "arefa_active_user_v2";
  const STATE = {
    settings: Object.assign({}, window.APP_CONFIG.STORE_DEFAULTS),
    products: [],
    orders: [],
    finance: [],
    debts: [],
    employees: [],
    users: [],
    payroll: [],
    custom_items: [],
    receipts: [],
    cart: [],
    user: null,
    tab: "katalog",
    category: "SEMUA",
    search: "",
    sportsFilter: "SEMUA",
    sportsData: { mode: "demo", matches: [] },
    finSubTab: "kas",
    opSubTab: "pegawai",
    setSubTab: "usaha",
    aiGeminiText: "",
    syncing: false,
    pollTimer: null,
    scannerStream: null,
    bgChannel: null
  };

  const $ = (s, r = document) => r.querySelector(s);
  const esc = Utils.esc;
  const rp = Utils.fmtRp;
  const ic = (k) => (window.UI_ICONS && window.UI_ICONS[k]) || "";

  /* ---------------- THEME & AMBIENT FLORAL ---------------- */
  function applyTheme(themeId) {
    const valid = (window.THEME_LIST || []).some((t) => t.id === themeId);
    const t = valid ? themeId : "win11-sakura";
    document.documentElement.setAttribute("data-theme", t);
    try { localStorage.setItem("arefa_theme", t); } catch (_) {}
    STATE.settings.theme = t;
    const fc = $("#floral-canvas");
    if (fc && window.getFloralBackgroundSVG) fc.innerHTML = window.getFloralBackgroundSVG();
  }

  function updateBranding() {
    const s = STATE.settings;
    const logo = s.logoDataUrl || "./icons/icon-192.png";
    document.title = `${s.namaUsaha || "Arefa Mebel"} — Kayu Galam & Furniture`;
    ["#brand-logo", "#topbar-logo-m"].forEach((sel) => {
      const el = $(sel);
      if (el) { el.src = logo; el.style.visibility = "visible"; }
    });
    if ($("#brand-name")) $("#brand-name").textContent = s.namaUsaha || "Arefa Mebel";
    if ($("#topbar-name-m")) $("#topbar-name-m").textContent = s.namaUsaha || "Arefa Mebel";
    if ($("#brand-sub")) $("#brand-sub").textContent = s.tagline || "Kayu Galam & Furniture";
    if ($("#sidebar-credit")) $("#sidebar-credit").textContent = window.APP_CONFIG.DEV_CREDIT || "by : ahmad fd";
    updateDbPill();
  }

  function updateDbPill() {
    const conn = DB.getConn();
    const online = DB.isOnline();
    const pill = $("#sidebar-db-pill");
    if (!pill) return;
    let label = "Demo Lokal", dot = "demo";
    if (!online && conn.mode !== "demo") { label = "Offline"; dot = "offline"; }
    else if (conn.mode === "gdrive") { label = "Google Drive"; dot = ""; }
    else if (conn.mode === "firebase") { label = "Firebase"; dot = ""; }
    pill.innerHTML = `<span class="db-dot ${dot}"></span><span>${esc(label)}</span>`;
    const ob = $("#offline-banner");
    if (ob) ob.classList.toggle("show", !online && conn.mode !== "demo");
  }

  /* ---------------- MODAL HELPERS ---------------- */
  function openModal(title, bodyHtml, footHtml = "", sizeClass = "") {
    const bd = $("#modal-backdrop");
    const dlg = $("#modal-dialog");
    dlg.className = "modal" + (sizeClass ? " " + sizeClass : "");
    dlg.innerHTML = `
      <div class="modal-head">
        <h3 class="modal-title">${title}</h3>
        <button class="btn btn-icon btn-sm btn-ghost" type="button" data-close-modal aria-label="Tutup">${ic("close")}</button>
      </div>
      <div class="modal-body">${bodyHtml}</div>
      ${footHtml ? `<div class="modal-foot">${footHtml}</div>` : ""}
    `;
    bd.classList.add("open");
    dlg.querySelectorAll("[data-close-modal]").forEach((b) => b.onclick = closeModal);
  }

  function closeModal() {
    stopScanner();
    $("#modal-backdrop").classList.remove("open");
  }

  /* ---------------- NAVIGATION & ROLE ACCESS ---------------- */
  function getNavItems() {
    const role = STATE.user ? String(STATE.user.role).toUpperCase() : "GUEST";
    const items = [
      { id: "katalog", label: "Katalog Toko", icon: "store", group: "PUBLIK" },
      { id: "validasi", label: "Validasi Kuitansi", icon: "qr", group: "PUBLIK" },
      { id: "livescore", label: "Live Score Bola", icon: "trophy", group: "PUBLIK" }
    ];
    if (role === "ADMIN" || role === "AKUNTING") {
      items.push({ id: "dashboard", label: "Dashboard AI", icon: "dashboard", group: "MANAJEMEN" });
      items.push({ id: "transaksi", label: "Transaksi & Kuitansi", icon: "receipt", group: "MANAJEMEN" });
      items.push({ id: "inventori", label: "Stok & Produk", icon: "box", group: "MANAJEMEN" });
      items.push({ id: "keuangan", label: "Keuangan & Gaji", icon: "wallet", group: "MANAJEMEN" });
    }
    if (role === "ADMIN" || role === "OPERATOR") {
      items.push({ id: "operator", label: "Pegawai & Akun", icon: "users", group: "OPERASIONAL" });
    }
    if (role === "ADMIN" || role === "STAF") {
      items.push({ id: "staf", label: "Tugas & Gaji Staf", icon: "truck", group: "OPERASIONAL" });
    }
    if (role === "ADMIN") {
      items.push({ id: "pengaturan", label: "Pengaturan Sistem", icon: "settings", group: "SISTEM" });
    }
    return items;
  }

  function renderNav() {
    const items = getNavItems();
    let html = "", lastGroup = "";
    const pendOrders = STATE.orders.filter((o) => o.statusKirim !== "SELESAI" && o.statusKirim !== "DIBATALKAN").length;
    items.forEach((it) => {
      if (it.group !== lastGroup) {
        html += `<div class="nav-section-label">${esc(it.group)}</div>`;
        lastGroup = it.group;
      }
      const badge = (it.id === "transaksi" || it.id === "staf") && pendOrders > 0 ? `<span class="nav-badge">${pendOrders}</span>` : "";
      html += `<button class="nav-item ${STATE.tab === it.id ? "active" : ""}" data-tab="${it.id}">${ic(it.icon)}<span>${esc(it.label)}</span>${badge}</button>`;
    });
    $("#nav-scroll").innerHTML = html;
    $("#nav-scroll").querySelectorAll("[data-tab]").forEach((b) => {
      b.onclick = () => { Utils.tactile(); navigate(b.dataset.tab); };
    });

    // Topbar actions (Cart + Theme Quick + Sync + Login/Logout)
    const cartCount = STATE.cart.reduce((s, i) => s + Number(i.qty || 0), 0);
    const ta = $("#topbar-actions");
    ta.innerHTML = `
      <button class="btn btn-sm btn-icon btn-ghost" id="btn-quick-sync" title="Sinkronisasi Online">${ic("refresh")}</button>
      <button class="btn btn-sm btn-icon btn-ghost" id="btn-quick-theme" title="Ganti Tema">${ic("palette")}</button>
      <button class="btn btn-sm" id="btn-open-cart">${ic("cart")}<span>${cartCount}</span></button>
      ${STATE.user
        ? `<button class="btn btn-sm btn-primary" id="btn-auth-action" title="Logout">${ic("logout")}<span class="hide-xs">${esc(STATE.user.username)}</span></button>`
        : `<button class="btn btn-sm btn-primary" id="btn-auth-action">${ic("login")}<span>Login</span></button>`}
    `;
    $("#btn-quick-sync").onclick = () => refreshAll(true);
    $("#btn-quick-theme").onclick = openQuickThemeModal;
    $("#btn-open-cart").onclick = openCartModal;
    $("#btn-auth-action").onclick = () => (STATE.user ? logout() : openLoginModal());

    // Mobile Bottom Nav (max 5 slot agar rapi di layar HP)
    const mobileTabs = [];
    mobileTabs.push({ id: "katalog", label: "Katalog", icon: "store" });
    if (STATE.user && (STATE.user.role === "ADMIN" || STATE.user.role === "AKUNTING")) {
      mobileTabs.push({ id: "dashboard", label: "Admin", icon: "dashboard" });
      mobileTabs.push({ id: "keuangan", label: "Keuangan", icon: "wallet" });
    } else if (STATE.user && STATE.user.role === "OPERATOR") {
      mobileTabs.push({ id: "operator", label: "Pegawai", icon: "users" });
    } else if (STATE.user && STATE.user.role === "STAF") {
      mobileTabs.push({ id: "staf", label: "Tugas", icon: "truck" });
    } else {
      mobileTabs.push({ id: "validasi", label: "Validasi", icon: "qr" });
    }
    mobileTabs.push({ id: "livescore", label: "Bola", icon: "trophy" });
    mobileTabs.push({ id: "_menu", label: "Menu", icon: "settings" });

    $("#bottom-nav").innerHTML = mobileTabs.map((t) => `
      <button class="bnav-btn ${STATE.tab === t.id ? "active" : ""}" data-btab="${t.id}">
        ${ic(t.icon)}<span>${esc(t.label)}</span>
      </button>
    `).join("");
    $("#bottom-nav").querySelectorAll("[data-btab]").forEach((b) => {
      b.onclick = () => {
        Utils.tactile();
        if (b.dataset.btab === "_menu") openMobileMenuModal();
        else navigate(b.dataset.btab);
      };
    });
  }

  function openMobileMenuModal() {
    const items = getNavItems();
    openModal("Semua Menu", `
      <div style="display:grid;gap:8px;">
        ${items.map((it) => `
          <button class="btn ${STATE.tab === it.id ? "btn-primary" : ""}" style="justify-content:flex-start;" data-mtab="${it.id}">
            ${ic(it.icon)} ${esc(it.label)}
          </button>
        `).join("")}
        <hr style="border:none;border-top:1px solid var(--border);margin:6px 0;" />
        <button class="btn" id="mm-cart" style="justify-content:flex-start;">${ic("cart")} Keranjang Belanja (${STATE.cart.reduce((s, i) => s + i.qty, 0)})</button>
        <button class="btn" id="mm-db" style="justify-content:flex-start;">${ic("db")} Pengaturan Koneksi DB</button>
        <button class="btn ${STATE.user ? "btn-danger" : "btn-primary"}" id="mm-auth" style="justify-content:flex-start;">
          ${STATE.user ? ic("logout") + " Logout (" + esc(STATE.user.nama) + ")" : ic("login") + " Login Staff / Admin"}
        </button>
      </div>
    `);
    document.querySelectorAll("[data-mtab]").forEach((b) => b.onclick = () => { closeModal(); navigate(b.dataset.mtab); });
    $("#mm-cart").onclick = () => { closeModal(); openCartModal(); };
    $("#mm-db").onclick = () => { closeModal(); openSetupWizard(false); };
    $("#mm-auth").onclick = () => { closeModal(); STATE.user ? logout() : openLoginModal(); };
  }

  function navigate(tab) {
    const allowed = getNavItems().map((x) => x.id);
    if (!allowed.includes(tab)) tab = "katalog";
    STATE.tab = tab;
    if (window.location.hash !== "#" + tab) history.replaceState(null, "", "#" + tab);
    const meta = getNavItems().find((x) => x.id === tab) || { label: "Katalog Toko" };
    if ($("#topbar-title")) $("#topbar-title").textContent = meta.label;
    if ($("#topbar-sub")) $("#topbar-sub").textContent = STATE.settings.namaUsaha + " • " + (STATE.user ? `Login: ${STATE.user.nama} (${STATE.user.role})` : "Portal Pengunjung");
    renderNav();
    renderCurrentTab();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  /* ---------------- FIRST-RUN SETUP WIZARD (GDRIVE / FIREBASE / DEMO) ---------------- */
  function openSetupWizard(forceFirst = false) {
    const conn = DB.getConn();
    const curMode = conn.mode === "ask" ? "gdrive" : conn.mode;
    const fb = conn.firebase || {};
    openModal(
      forceFirst ? "Selamat Datang — Pilih Database Awal" : "Pengaturan Koneksi Database",
      `
      <div class="callout info" style="margin-bottom:14px;">
        Pilih backend database cloud Anda. Pilihan ini bisa diubah kapan saja melalui menu <strong>Admin → Pengaturan Sistem</strong>.
      </div>
      <div class="pay-option-grid">
        <button type="button" class="pay-option ${curMode === "gdrive" ? "active" : ""}" data-dbmode="gdrive">
          <strong>Google Drive (Code.gs)</strong>
          <span>Gratis, full online JSON di Drive</span>
        </button>
        <button type="button" class="pay-option ${curMode === "firebase" ? "active" : ""}" data-dbmode="firebase">
          <strong>Firebase Firestore</strong>
          <span>Realtime cepat cloud Google</span>
        </button>
      </div>
      <div style="margin-bottom:12px;">
        <button type="button" class="pay-option ${curMode === "demo" ? "active" : ""}" style="width:100%;" data-dbmode="demo">
          <strong>Mode Uji Coba / Demo Lokal</strong>
          <span>Coba seluruh fitur dulu tanpa setup API</span>
        </button>
      </div>
      <div id="setup-gdrive-fields" style="display:${curMode === "gdrive" ? "block" : "none"};">
        <div class="field"><label>URL Google Apps Script (/exec)</label><input class="input" id="sw-gas-url" value="${esc(conn.gasUrl || "")}" placeholder="https://script.google.com/macros/s/.../exec" /></div>
        <div class="field"><label>ID Folder Google Drive (DB_USAHA_KAYU)</label><input class="input" id="sw-folder-id" value="${esc(conn.folderId || "")}" placeholder="1MwMqrLopwtvusWZb6CAfxyCMj38ayH-J" /></div>
      </div>
      <div id="setup-firebase-fields" style="display:${curMode === "firebase" ? "block" : "none"};">
        <div class="grid-2">
          <div class="field"><label>Firebase API Key</label><input class="input" id="sw-fb-key" value="${esc(fb.apiKey || "")}" /></div>
          <div class="field"><label>Project ID</label><input class="input" id="sw-fb-proj" value="${esc(fb.projectId || "")}" /></div>
          <div class="field"><label>Auth Domain</label><input class="input" id="sw-fb-auth" value="${esc(fb.authDomain || "")}" /></div>
          <div class="field"><label>App ID</label><input class="input" id="sw-fb-app" value="${esc(fb.appId || "")}" /></div>
        </div>
        <div class="field"><label>Collection Root</label><input class="input" id="sw-fb-root" value="${esc(fb.COLLECTION_ROOT || "arefa_mebel_db")}" /></div>
      </div>
      <div id="sw-test-result" style="font-size:12.5px;margin-top:8px;"></div>
      `,
      `
        <button class="btn" id="sw-btn-test">${ic("shield")} Tes Koneksi</button>
        <button class="btn btn-primary" id="sw-btn-save">${ic("check")} Simpan &amp; Muat Data</button>
      `
    );

    let chosen = curMode;
    const syncPanels = () => {
      document.querySelectorAll("[data-dbmode]").forEach((b) => b.classList.toggle("active", b.dataset.dbmode === chosen));
      $("#setup-gdrive-fields").style.display = chosen === "gdrive" ? "block" : "none";
      $("#setup-firebase-fields").style.display = chosen === "firebase" ? "block" : "none";
    };
    document.querySelectorAll("[data-dbmode]").forEach((b) => b.onclick = () => { chosen = b.dataset.dbmode; syncPanels(); });

    const collectConn = () => ({
      mode: chosen,
      gasUrl: ($("#sw-gas-url")?.value || "").trim(),
      folderId: ($("#sw-folder-id")?.value || "").trim(),
      firebase: {
        apiKey: ($("#sw-fb-key")?.value || "").trim(),
        projectId: ($("#sw-fb-proj")?.value || "").trim(),
        authDomain: ($("#sw-fb-auth")?.value || "").trim(),
        appId: ($("#sw-fb-app")?.value || "").trim(),
        COLLECTION_ROOT: ($("#sw-fb-root")?.value || "arefa_mebel_db").trim()
      }
    });

    $("#sw-btn-test").onclick = async () => {
      const box = $("#sw-test-result");
      box.innerHTML = `<span class="badge badge-info">Menguji koneksi...</span>`;
      try {
        const res = await DB.testConnection(collectConn());
        box.innerHTML = `<div class="callout success">${esc(res.label)}</div>`;
      } catch (e) {
        box.innerHTML = `<div class="callout danger">${esc(e.message)}</div>`;
      }
    };

    $("#sw-btn-save").onclick = async () => {
      const c = collectConn();
      DB.saveConn(c);
      closeModal();
      await refreshAll(true);
    };
  }

  /* ---------------- AUTH (4 ROLE) ---------------- */
  function openLoginModal() {
    openModal(
      "Login Sistem",
      `
      <div class="callout info" style="margin-bottom:12px;font-size:12px;">
        <strong>Akun bawaan (segera ubah setelah login pertama):</strong><br/>
        • Admin: <code>admin</code> / <code>admin123</code><br/>
        • Akunting: <code>akunting</code> / <code>akunting123</code><br/>
        • Operator: <code>operator</code> / <code>operator123</code><br/>
        • Staf Supir: <code>supir</code> / <code>supir123</code> • Tukang: <code>tukang</code> / <code>tukang123</code>
      </div>
      <div class="field"><label>Username</label><input class="input" id="lg-user" placeholder="admin / akunting / operator / supir" autocomplete="username" /></div>
      <div class="field"><label>Password</label><input class="input" id="lg-pass" type="password" placeholder="Masukkan password" autocomplete="current-password" /></div>
      <div id="lg-err" style="color:var(--danger);font-size:12.5px;margin-top:4px;"></div>
      `,
      `
        <button class="btn" id="lg-setup">${ic("db")} Setup DB</button>
        <button class="btn btn-primary" id="lg-submit">${ic("login")} Masuk</button>
      `,
      "modal-sm"
    );
    $("#lg-setup").onclick = () => { closeModal(); openSetupWizard(false); };
    const doLogin = async () => {
      const u = $("#lg-user").value.trim(), p = $("#lg-pass").value;
      const err = $("#lg-err");
      err.textContent = "";
      try {
        const user = await DB.login(u, p);
        STATE.user = user;
        localStorage.setItem(SESSION_KEY, JSON.stringify(user));
        closeModal();
        Utils.toast(`Selamat datang, ${user.nama} (${user.role})`, "success");
        const nextTab = user.role === "ADMIN" || user.role === "AKUNTING" ? "dashboard" : (user.role === "OPERATOR" ? "operator" : "staf");
        navigate(nextTab);
      } catch (e) {
        err.textContent = e.message;
      }
    };
    $("#lg-submit").onclick = doLogin;
    $("#lg-pass").addEventListener("keydown", (e) => { if (e.key === "Enter") doLogin(); });
  }

  function logout() {
    STATE.user = null;
    localStorage.removeItem(SESSION_KEY);
    Utils.toast("Anda telah keluar dari sistem.", "info");
    navigate("katalog");
  }

  /* ---------------- QUICK THEME PICKER ---------------- */
  function openQuickThemeModal() {
    openModal(
      "Pilih 10 Tema Minimalis Win11 Floral",
      `<div class="theme-grid">${(window.THEME_LIST || []).map((t) => `
        <button class="theme-card ${STATE.settings.theme === t.id ? "active" : ""}" data-pick-theme="${t.id}">
          <div class="theme-swatch" style="background:linear-gradient(135deg,${t.swatches[0]},${t.swatches[1]}33);">
            ${t.swatches.map((c) => `<span class="swatch-dot" style="background:${c};"></span>`).join("")}
          </div>
          <div class="theme-info"><div class="theme-name">${esc(t.name)}</div><div class="theme-desc">${esc(t.desc)}</div></div>
        </button>
      `).join("")}</div>`,
      `<button class="btn btn-primary" data-close-modal>Selesai</button>`,
      "modal-lg"
    );
    document.querySelectorAll("[data-pick-theme]").forEach((b) => {
      b.onclick = async () => {
        const th = b.dataset.pickTheme;
        applyTheme(th);
        document.querySelectorAll("[data-pick-theme]").forEach((x) => x.classList.toggle("active", x.dataset.pickTheme === th));
        if (STATE.user && STATE.user.role === "ADMIN") {
          try { await DB.saveSettings({ theme: th }); } catch (_) {}
        }
        Utils.toast("Tema diterapkan!", "success");
      };
    });
  }

  /* ---------------- DATA SYNC ---------------- */
  async function refreshAll(showToast = false) {
    if (STATE.syncing) return;
    STATE.syncing = true;
    try {
      const data = await DB.loadAll();
      if (data.settings) STATE.settings = Object.assign({}, window.APP_CONFIG.STORE_DEFAULTS, data.settings);
      ["products", "orders", "finance", "debts", "employees", "users", "payroll", "custom_items", "receipts"].forEach((k) => {
        STATE[k] = Array.isArray(data[k]) ? data[k] : [];
      });
      const localTheme = localStorage.getItem("arefa_theme");
      applyTheme(STATE.settings.theme || localTheme || "win11-sakura");
      updateBranding();
      renderNav();
      renderCurrentTab();
      if (showToast) Utils.toast("Data berhasil disinkronkan dari database!", "success");
      if (STATE.bgChannel) STATE.bgChannel.postMessage({ type: "DATA_REFRESHED" });
    } catch (e) {
      if (showToast) Utils.toast("Gagal sinkronisasi: " + e.message, "error", 5000);
      renderCurrentTab();
    } finally {
      STATE.syncing = false;
      updateDbPill();
    }
  }

  /* ---------------- RENDER ROUTER ---------------- */
  function renderCurrentTab() {
    const el = $("#page-content");
    switch (STATE.tab) {
      case "katalog":    return renderCatalog(el);
      case "validasi":   return renderValidator(el);
      case "livescore":  return renderLiveScore(el);
      case "dashboard":  return renderDashboard(el);
      case "transaksi":  return renderTransactions(el);
      case "inventori":  return renderInventory(el);
      case "keuangan":   return renderFinance(el);
      case "operator":   return renderOperator(el);
      case "staf":       return renderStaff(el);
      case "pengaturan": return renderSettings(el);
      default:           return renderCatalog(el);
    }
  }

  /* ===================== 1. KATALOG TOKO ===================== */
  function renderCatalog(el) {
    const cats = ["SEMUA", ...Array.from(new Set(STATE.products.map((p) => p.kategori || "Lainnya")))];
    const q = STATE.search.trim().toLowerCase();
    const list = STATE.products.filter((p) => {
      const mCat = STATE.category === "SEMUA" || p.kategori === STATE.category;
      const mQ = !q || (p.nama + " " + (p.deskripsi || "") + " " + (p.sku || "")).toLowerCase().includes(q);
      return mCat && mQ;
    });

    el.innerHTML = `
      <section class="hero-banner">
        <div>
          <span class="hero-badge">${ic("spark")} ${esc(STATE.settings.namaUsaha)} • ${esc(STATE.settings.noIzin || "")}</span>
          <h1 class="hero-title">Kayu Galam &amp; Furniture Kayu Elegan untuk Rumah &amp; Proyek Anda</h1>
          <p class="hero-desc">${esc(STATE.settings.tagline || "")}. Pesan langsung via COD dengan hitung ongkir otomatis Google Maps, Transfer, Cash, maupun QRIS — lengkap kuitansi digital ber-barcode.</p>
          <div class="hero-actions">
            <button class="btn btn-primary" id="hero-cart">${ic("cart")} Lihat Keranjang (${STATE.cart.reduce((s, i) => s + i.qty, 0)})</button>
            <button class="btn" id="hero-print-cat">${ic("print")} Cetak Katalog PDF</button>
            <button class="btn" id="hero-maps">${ic("pin")} Lokasi Toko</button>
          </div>
        </div>
        <div class="hero-visual">
          <div style="width:100%;max-width:280px;">${window.getProductSVG("brugak")}</div>
        </div>
      </section>

      <div class="toolbar">
        <div class="search-box">${ic("search")}<input class="input" id="cat-search" placeholder="Cari kayu galam, lemari, pintu, brugak..." value="${esc(STATE.search)}" /></div>
        <button class="btn btn-sm" id="btn-catalog-print">${ic("print")} Brosur Katalog</button>
      </div>

      <div class="chips">
        ${cats.map((c) => `<button class="chip ${STATE.category === c ? "active" : ""}" data-cat="${esc(c)}">${esc(c)}</button>`).join("")}
      </div>

      <div class="product-grid">
        ${list.length ? list.map((p) => {
          const stok = Number(p.stok || 0);
          const sCls = stok <= 0 ? "out" : (stok <= Number(p.minStok || 3) ? "low" : "");
          const sLbl = stok <= 0 ? "Habis" : `Stok ${stok}`;
          const visual = p.gambarUrl ? `<img src="${esc(p.gambarUrl)}" alt="${esc(p.nama)}" />` : window.getProductSVG(p.svgKey || "galam");
          return `
            <article class="product-card">
              <div class="product-thumb">
                ${visual}
                <span class="product-cat-badge">${esc(p.kategori || "Kayu")}</span>
                <span class="product-stock-badge ${sCls}">${sLbl}</span>
              </div>
              <div class="product-body">
                <h3 class="product-name">${esc(p.nama)}</h3>
                <p class="product-desc">${esc(p.deskripsi || "")}</p>
                <div class="product-price-row">
                  <span class="product-price">${rp(p.hargaJual)}</span>
                  <span class="product-unit">/ ${esc(p.satuan || "unit")}</span>
                </div>
                <div class="product-btns">
                  <button class="btn btn-primary btn-sm" data-add="${esc(p.id)}" ${stok <= 0 ? "disabled" : ""}>${ic("plus")} Keranjang</button>
                  <button class="btn btn-sm btn-icon" data-share="${esc(p.id)}" title="Bagikan Katalog & Gambar">${ic("share")}</button>
                  <button class="btn btn-sm btn-icon btn-detail-hide-sm" data-detail="${esc(p.id)}" title="Detail & Beli Langsung">${ic("search")}</button>
                </div>
              </div>
            </article>
          `;
        }).join("") : `<div class="card empty-state" style="grid-column:1/-1;">${ic("box")}<p>Produk tidak ditemukan.</p></div>`}
      </div>
    `;

    $("#hero-cart").onclick = openCartModal;
    $("#hero-print-cat").onclick = printCatalogBrochure;
    $("#btn-catalog-print").onclick = printCatalogBrochure;
    $("#hero-maps").onclick = () => {
      window.open(`https://www.google.com/maps?q=${STATE.settings.lat},${STATE.settings.lng}`, "_blank", "noopener");
    };
    $("#cat-search").oninput = (e) => {
      STATE.search = e.target.value;
      const pos = e.target.selectionStart;
      renderCatalog(el);
      const inp = $("#cat-search");
      if (inp) { inp.focus(); inp.setSelectionRange(pos, pos); }
    };
    el.querySelectorAll("[data-cat]").forEach((b) => b.onclick = () => { STATE.category = b.dataset.cat; renderCatalog(el); });
    el.querySelectorAll("[data-add]").forEach((b) => b.onclick = () => addToCart(b.dataset.add, false));
    el.querySelectorAll("[data-share]").forEach((b) => b.onclick = () => openShareProductModal(b.dataset.share));
    el.querySelectorAll("[data-detail]").forEach((b) => b.onclick = () => openProductDetail(b.dataset.detail));
  }

  function openProductDetail(id) {
    const p = STATE.products.find((x) => x.id === id);
    if (!p) return;
    const visual = p.gambarUrl ? `<img src="${esc(p.gambarUrl)}" style="max-height:240px;border-radius:12px;object-fit:cover;width:100%;" />` : `<div style="max-width:260px;margin:0 auto;">${window.getProductSVG(p.svgKey)}</div>`;
    openModal(esc(p.nama), `
      <div style="text-align:center;background:var(--surface-subtle);padding:14px;border-radius:14px;margin-bottom:14px;">${visual}</div>
      <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:10px;flex-wrap:wrap;gap:8px;">
        <span class="badge badge-accent">${esc(p.kategori)}</span>
        <span class="badge ${p.stok > 0 ? "badge-success" : "badge-danger"}">Stok: ${p.stok} ${esc(p.satuan)}</span>
      </div>
      <div style="font-size:22px;font-weight:800;color:var(--accent);margin-bottom:6px;">${rp(p.hargaJual)} <small style="font-size:12px;color:var(--text-muted);">/ ${esc(p.satuan)}</small></div>
      <p style="font-size:13.5px;line-height:1.55;color:var(--text-muted);">${esc(p.deskripsi || "-")}</p>
      <div class="callout" style="font-size:12.5px;"><strong>Dimensi / Spesifikasi:</strong> ${esc(p.dimensi || "-")} &nbsp;|&nbsp; <strong>SKU:</strong> ${esc(p.sku || p.id)}</div>
    `, `
      <button class="btn" id="pd-share">${ic("share")} Bagikan</button>
      <button class="btn" id="pd-add" ${p.stok <= 0 ? "disabled" : ""}>${ic("plus")} Keranjang</button>
      <button class="btn btn-primary" id="pd-buy" ${p.stok <= 0 ? "disabled" : ""}>Beli Langsung</button>
    `);
    $("#pd-share").onclick = () => openShareProductModal(p.id);
    $("#pd-add").onclick = () => { addToCart(p.id, false); closeModal(); };
    $("#pd-buy").onclick = async () => { await addToCart(p.id, false); closeModal(); openCartModal(); };
  }

  async function openShareProductModal(id) {
    const p = STATE.products.find((x) => x.id === id);
    if (!p) return;
    const shareText = `*${p.nama}*\nHarga: ${rp(p.hargaJual)} / ${p.satuan}\nStok: ${p.stok}\n${p.deskripsi || ""}\n\nPesan via ${STATE.settings.namaUsaha} — WA: ${STATE.settings.teleponWa}`;
    openModal("Bagikan Produk & Poster Gambar", `
      <div id="poster-preview" style="text-align:center;margin-bottom:12px;"><span class="badge badge-info">Menyiapkan poster gambar...</span></div>
      <textarea class="textarea" id="share-text-box">${esc(shareText)}</textarea>
    `, `
      <button class="btn" id="sh-copy">Salin Teks</button>
      <button class="btn" id="sh-dl">${ic("download")} Unduh Poster</button>
      <button class="btn" id="sh-fb">Facebook</button>
      <button class="btn btn-success" id="sh-wa">${ic("wa")} WhatsApp</button>
      <button class="btn btn-primary" id="sh-native">${ic("share")} Share Semua</button>
    `);

    const canvas = await Utils.generateProductPosterCanvas(p, STATE.settings);
    const dataUrl = canvas.toDataURL("image/png");
    if ($("#poster-preview")) {
      $("#poster-preview").innerHTML = `<img src="${dataUrl}" style="max-height:280px;border-radius:12px;border:1px solid var(--border);box-shadow:var(--shadow-sm);" />`;
    }
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const file = new File([blob], `${(p.sku || p.id)}.png`, { type: "image/png" });

    $("#sh-copy").onclick = () => { navigator.clipboard?.writeText($("#share-text-box").value); Utils.toast("Deskripsi disalin!", "success"); };
    $("#sh-dl").onclick = () => Utils.downloadBlob(blob, `${p.sku || p.id}-poster.png`);
    $("#sh-wa").onclick = () => window.open(`https://wa.me/?text=${encodeURIComponent($("#share-text-box").value)}`, "_blank", "noopener");
    $("#sh-fb").onclick = () => window.open(`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(location.href)}&quote=${encodeURIComponent($("#share-text-box").value)}`, "_blank", "noopener");
    $("#sh-native").onclick = async () => {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: p.nama, text: $("#share-text-box").value, files: [file] });
      } else if (navigator.share) {
        await navigator.share({ title: p.nama, text: $("#share-text-box").value, url: location.href });
      } else {
        Utils.downloadBlob(blob, `${p.sku || p.id}-poster.png`);
        Utils.toast("Browser ini belum mendukung Web Share file. Poster telah diunduh.", "info");
      }
    };
  }

  /* ===================== KERANJANG (INDEXEDDB) & CHECKOUT ===================== */
  async function addToCart(productId, openAfter = false) {
    const p = STATE.products.find((x) => x.id === productId);
    if (!p) return;
    if (Number(p.stok || 0) <= 0) return Utils.toast("Stok produk sedang habis.", "warn");
    const ex = STATE.cart.find((c) => c.productId === productId);
    const nextQty = ex ? ex.qty + 1 : 1;
    if (nextQty > p.stok) return Utils.toast(`Maksimal stok tersedia: ${p.stok}`, "warn");
    const item = { productId: p.id, nama: p.nama, satuan: p.satuan, hargaJual: Number(p.hargaJual), qty: nextQty };
    await IDB.putCartItem(item);
    STATE.cart = await IDB.getCart();
    Utils.toast(`${p.nama} masuk keranjang IndexedDB`, "success");
    renderNav();
    if (openAfter) openCartModal();
  }

  async function openCartModal() {
    STATE.cart = await IDB.getCart();
    if (STATE.cart.length === 0) {
      return openModal("Keranjang Belanja (IndexedDB)", `<div class="empty-state">${ic("cart")}<p>Keranjang masih kosong. Yuk pilih kayu galam atau furniture pilihan Anda!</p></div>`, `<button class="btn btn-primary" data-close-modal>Belanja Sekarang</button>`);
    }

    let payMethod = "COD";
    let custLat = null, custLng = null, jarakKm = 0;

    const calcSub = () => STATE.cart.reduce((s, c) => s + Number(c.hargaJual) * Number(c.qty), 0);

    const draw = () => {
      const subtotal = calcSub();
      const ongkir = payMethod === "COD" ? Utils.calcOngkir(jarakKm, subtotal, STATE.settings) : 0;
      const total = subtotal + ongkir;
      const s = STATE.settings;
      const mapSrc = (custLat && custLng)
        ? `https://www.openstreetmap.org/export/embed.html?bbox=${custLng - 0.02}%2C${custLat - 0.015}%2C${custLng + 0.02}%2C${custLat + 0.015}&layer=mapnik&marker=${custLat}%2C${custLng}`
        : "";

      openModal("Keranjang & Checkout", `
        <div class="table-wrap" style="margin-bottom:14px;">
          <table class="data-table" style="min-width:420px;">
            <thead><tr><th>Barang</th><th>Qty</th><th>Subtotal</th><th></th></tr></thead>
            <tbody>
              ${STATE.cart.map((c) => `
                <tr>
                  <td><strong>${esc(c.nama)}</strong><div style="font-size:11px;color:var(--text-muted);">${rp(c.hargaJual)} / ${esc(c.satuan)}</div></td>
                  <td>
                    <div style="display:flex;align-items:center;gap:6px;">
                      <button class="btn btn-sm btn-icon" data-qdec="${esc(c.productId)}">−</button>
                      <strong>${c.qty}</strong>
                      <button class="btn btn-sm btn-icon" data-qinc="${esc(c.productId)}">+</button>
                    </div>
                  </td>
                  <td><strong>${rp(c.hargaJual * c.qty)}</strong></td>
                  <td><button class="btn btn-sm btn-icon btn-ghost" data-qdel="${esc(c.productId)}">${ic("trash")}</button></td>
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>

        <div class="grid-2">
          <div class="field"><label>Nama Pembeli *</label><input class="input" id="co-nama" placeholder="Nama lengkap" /></div>
          <div class="field"><label>No. WhatsApp Pembeli *</label><input class="input" id="co-hp" placeholder="08xxxxxxxxxx" /></div>
        </div>

        <label style="font-size:12px;font-weight:600;color:var(--text-muted);display:block;margin-bottom:6px;">Pilih Metode Pembayaran</label>
        <div class="pay-option-grid">
          ${[
            ["COD", "COD (Bayar di Tempat)", "Hitung jarak & ongkir otomatis"],
            ["CASH", "Cash / Ambil di Toko", "Konfirmasi kasir / staf"],
            ["TRANSFER", "Transfer Bank", "Tampil rekening perusahaan"],
            ["QRIS", "QRIS Perusahaan", "Scan barcode QRIS resmi"]
          ].map(([k, t, d]) => `
            <button type="button" class="pay-option ${payMethod === k ? "active" : ""}" data-pm="${k}"><strong>${t}</strong><span>${d}</span></button>
          `).join("")}
        </div>

        ${payMethod === "TRANSFER" ? `
          <div class="callout info" style="margin-bottom:12px;">
            <strong>Rekening Resmi Perusahaan:</strong><br/>
            ${esc(s.bankNama)} — <strong style="font-size:15px;">${esc(s.bankRekening)}</strong><br/>
            a.n. ${esc(s.bankAtasNama)}
            <div style="margin-top:6px;"><button type="button" class="btn btn-sm" id="co-copy-rek">Salin No. Rekening</button></div>
          </div>` : ""}

        ${payMethod === "QRIS" ? `
          <div class="callout info" style="margin-bottom:12px;text-align:center;">
            <strong>Scan QRIS Perusahaan (${rp(total)})</strong><br/>
            ${s.qrisDataUrl
              ? `<img src="${esc(s.qrisDataUrl)}" style="max-width:200px;margin:8px auto;border-radius:10px;border:1px solid var(--border);" />`
              : `<div style="margin:8px auto;">${QRBarcode.renderQRSVG(`QRIS:${s.namaUsaha}|${total}`, 150)}</div><small>Upload gambar QRIS asli di Admin → Pengaturan Usaha.</small>`}
          </div>` : ""}

        ${payMethod === "COD" ? `
          <div class="field"><label>Alamat Lengkap Pengantaran *</label><textarea class="textarea" id="co-alamat" placeholder="Dusun, Desa, Kecamatan, patokan rumah..."></textarea></div>
          <div class="field">
            <label>Titik Lokasi Google Maps / Koordinat (Otomatis Hitung Jarak)</label>
            <div style="display:flex;gap:6px;flex-wrap:wrap;">
              <input class="input" id="co-maps-input" style="flex:1;min-width:180px;" placeholder="Tempel link Google Maps atau -8.64, 116.22" />
              <button type="button" class="btn btn-sm" id="co-gps-btn">${ic("pin")} GPS Saya</button>
              <button type="button" class="btn btn-sm" id="co-parse-btn">Hitung Jarak</button>
            </div>
            <div style="font-size:12px;color:var(--text-muted);margin-top:6px;">
              Jarak dari toko: <strong>${jarakKm} km</strong> • Tarif: ${rp(s.ongkirDasar)} + ${rp(s.ongkirPerKm)}/km (Gratis jika belanja ≥ ${rp(s.gratisOngkirMinBelanja)})
            </div>
            ${mapSrc ? `<div class="map-frame"><iframe src="${mapSrc}" loading="lazy"></iframe></div>` : ""}
          </div>` : `
          <div class="field"><label>Alamat / Catatan (Opsional)</label><input class="input" id="co-alamat" placeholder="Catatan pesanan..." /></div>
        `}

        <div class="callout" style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;">
          <div>Subtotal: <strong>${rp(subtotal)}</strong> • Ongkir: <strong>${ongkir > 0 ? rp(ongkir) : "Gratis"}</strong></div>
          <div style="font-size:18px;font-weight:800;color:var(--accent);">Total: ${rp(total)}</div>
        </div>
      `, `
        <button class="btn" id="co-clear">Kosongkan</button>
        <button class="btn btn-primary" id="co-submit">${ic("check")} Buat Pesanan &amp; Terbitkan Kuitansi</button>
      `, "modal-lg");

      // Preserve values on re-render helpers
      document.querySelectorAll("[data-pm]").forEach((b) => b.onclick = () => { payMethod = b.dataset.pm; draw(); });
      document.querySelectorAll("[data-qinc]").forEach((b) => b.onclick = async () => { await addToCart(b.dataset.qinc, false); draw(); });
      document.querySelectorAll("[data-qdec]").forEach((b) => b.onclick = async () => {
        const c = STATE.cart.find((x) => x.productId === b.dataset.qdec);
        if (!c) return;
        if (c.qty <= 1) await IDB.removeCartItem(c.productId);
        else await IDB.putCartItem(Object.assign({}, c, { qty: c.qty - 1 }));
        STATE.cart = await IDB.getCart();
        renderNav();
        STATE.cart.length ? draw() : closeModal();
      });
      document.querySelectorAll("[data-qdel]").forEach((b) => b.onclick = async () => {
        await IDB.removeCartItem(b.dataset.qdel);
        STATE.cart = await IDB.getCart();
        renderNav();
        STATE.cart.length ? draw() : closeModal();
      });
      if ($("#co-copy-rek")) $("#co-copy-rek").onclick = () => { navigator.clipboard?.writeText(s.bankRekening); Utils.toast("No. rekening disalin!", "success"); };
      if ($("#co-gps-btn")) $("#co-gps-btn").onclick = () => {
        if (!navigator.geolocation) return Utils.toast("GPS tidak tersedia.", "warn");
        navigator.geolocation.getCurrentPosition((pos) => {
          custLat = pos.coords.latitude; custLng = pos.coords.longitude;
          jarakKm = Utils.haversineKm(s.lat, s.lng, custLat, custLng);
          Utils.toast(`Lokasi terdeteksi (${jarakKm} km dari toko)`, "success");
          draw();
        }, () => Utils.toast("Izin lokasi ditolak. Tempel link Google Maps secara manual.", "warn"));
      };
      if ($("#co-parse-btn")) $("#co-parse-btn").onclick = () => {
        const parsed = Utils.parseCoords($("#co-maps-input").value);
        if (!parsed) return Utils.toast("Format koordinat/link Google Maps tidak terbaca.", "warn");
        custLat = parsed.lat; custLng = parsed.lng;
        jarakKm = Utils.haversineKm(s.lat, s.lng, custLat, custLng);
        Utils.toast(`Jarak dihitung: ${jarakKm} km`, "success");
        draw();
      };
      $("#co-clear").onclick = async () => { await IDB.clearCart(); STATE.cart = []; renderNav(); closeModal(); };
      $("#co-submit").onclick = async () => {
        const nama = $("#co-nama").value.trim();
        const hp = $("#co-hp").value.trim();
        const alamat = ($("#co-alamat")?.value || "-").trim();
        if (!nama || !hp) return Utils.toast("Nama dan No. WhatsApp wajib diisi.", "warn");
        if (payMethod === "COD" && alamat.length < 5) return Utils.toast("Alamat pengantaran COD wajib diisi.", "warn");

        const btn = $("#co-submit");
        btn.disabled = true; btn.textContent = "Memproses pesanan...";
        try {
          const order = await DB.createOrder({
            customerNama: nama,
            customerHp: Utils.normalizePhone(hp),
            customerAlamat: alamat,
            lat: custLat, lng: custLng, jarakKm,
            ongkir,
            items: STATE.cart,
            metodeBayar: payMethod,
            statusBayar: (STATE.user && (STATE.user.role === "ADMIN" || STATE.user.role === "AKUNTING") && payMethod === "CASH") ? "LUNAS" : "MENUNGGU_BAYAR",
            createdBy: STATE.user ? STATE.user.nama : "PEMBELI"
          });
          await IDB.clearCart();
          STATE.cart = [];
          await refreshAll(false);
          closeModal();
          Utils.toast(`Pesanan ${order.invoice} berhasil dibuat! Stok otomatis berkurang.`, "success");
          openReceiptModal(order);
        } catch (e) {
          Utils.toast(e.message, "error", 5000);
          btn.disabled = false; btn.innerHTML = `${ic("check")} Buat Pesanan &amp; Terbitkan Kuitansi`;
        }
      };
    };
    draw();
  }

  /* ===================== KUITANSI DIGITAL PNG + WA + PRINT ===================== */
  async function openReceiptModal(order) {
    openModal(`Kuitansi Digital — ${esc(order.invoice)}`, `
      <div id="rcp-preview" style="text-align:center;"><span class="badge badge-info">Merender kuitansi PNG bertanda tangan &amp; QR Code...</span></div>
    `, `
      <button class="btn" id="rcp-print-th">${ic("print")} Print Thermal</button>
      <button class="btn" id="rcp-print-a4">${ic("print")} Print PDF A4</button>
      <button class="btn" id="rcp-dl">${ic("download")} Unduh PNG</button>
      <button class="btn btn-success" id="rcp-wa">${ic("wa")} Kirim ke WA</button>
      <button class="btn btn-primary" id="rcp-share">${ic("share")} Share Gambar</button>
    `, "modal-lg");

    const canvas = await Utils.generateReceiptCanvas(order, STATE.settings);
    const dataUrl = canvas.toDataURL("image/png");
    if ($("#rcp-preview")) $("#rcp-preview").innerHTML = `<img src="${dataUrl}" style="max-width:100%;border-radius:12px;border:1px solid var(--border);box-shadow:var(--shadow-sm);" />`;
    const blob = await new Promise((r) => canvas.toBlob(r, "image/png"));
    const file = new File([blob], `${order.invoice}.png`, { type: "image/png" });

    $("#rcp-dl").onclick = () => Utils.downloadBlob(blob, `${order.invoice}.png`);
    $("#rcp-print-th").onclick = () => printReceipt(order, true);
    $("#rcp-print-a4").onclick = () => printReceipt(order, false);
    $("#rcp-wa").onclick = async () => {
      const txt = Utils.buildReceiptWaText(order, STATE.settings);
      const uploadedUrl = await DB.uploadFile(dataUrl, `${order.invoice}.png`);
      const res = await Utils.sendWhatsAppMessage(order.customerHp, txt, uploadedUrl.startsWith("http") ? uploadedUrl : "");
      Utils.toast(res.mode === "wa_me" ? "Membuka WhatsApp dengan teks kuitansi..." : `Terkirim via ${res.mode}`, "success");
    };
    $("#rcp-share").onclick = async () => {
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        await navigator.share({ title: `Kuitansi ${order.invoice}`, text: Utils.buildReceiptWaText(order, STATE.settings), files: [file] });
      } else {
        Utils.downloadBlob(blob, `${order.invoice}.png`);
        Utils.toast("Kuitansi PNG diunduh agar mudah dikirim ke WhatsApp.", "info");
      }
    };
  }

  /* ===================== 2. VALIDASI KUITANSI (QR/BARCODE + KAMERA) ===================== */
  function renderValidator(el) {
    const params = new URLSearchParams(window.location.search);
    const prefill = params.get("cek") || "";
    el.innerHTML = `
      <div class="card" style="max-width:680px;margin:0 auto;">
        <div class="card-header">
          <div>
            <h2 class="card-title">${ic("shield")} Validasi Keaslian Kuitansi</h2>
            <p class="card-subtitle">Masukkan nomor invoice atau scan barcode / QR pada kuitansi digital.</p>
          </div>
        </div>
        <div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:12px;">
          <input class="input" id="val-code" style="flex:1;min-width:200px;" placeholder="Contoh: INV-20261215-001" value="${esc(prefill)}" />
          <button class="btn btn-primary" id="val-check">${ic("search")} Validasi</button>
          <button class="btn" id="val-cam">${ic("qr")} Scan Kamera</button>
        </div>
        <div id="scanner-slot"></div>
        <div id="val-result"></div>
      </div>
    `;
    const runCheck = async () => {
      const code = $("#val-code").value.trim();
      const box = $("#val-result");
      if (!code) return Utils.toast("Masukkan nomor invoice terlebih dahulu.", "warn");
      box.innerHTML = `<div class="callout info">Memverifikasi ke database online...</div>`;
      try {
        const res = await DB.verifyReceipt(code);
        if (res.valid && res.order) {
          const o = res.order;
          box.innerHTML = `
            <div class="callout success" style="margin-top:12px;">
              <strong style="font-size:15px;">${ic("check")} ${esc(res.message)}</strong>
              <hr style="border:none;border-top:1px solid rgba(0,0,0,0.08);margin:8px 0;" />
              <div><strong>Invoice:</strong> ${esc(o.invoice)}</div>
              <div><strong>Pelanggan:</strong> ${esc(o.customerNama)}</div>
              <div><strong>Tanggal:</strong> ${Utils.fmtDate(o.tanggal, true)}</div>
              <div><strong>Total:</strong> ${rp(o.total)} (${esc(o.metodeBayar)} — <strong>${esc(o.statusBayar)}</strong>)</div>
              <div><strong>Status Kirim:</strong> ${esc(o.statusKirim)}</div>
              <div style="margin-top:10px;"><button class="btn btn-sm btn-primary" id="val-open-rcp">${ic("receipt")} Lihat Kuitansi</button></div>
            </div>
          `;
          $("#val-open-rcp").onclick = () => openReceiptModal(o);
        } else {
          box.innerHTML = `<div class="callout danger" style="margin-top:12px;"><strong>${esc(res.message)}</strong><br/>Kode: <code>${esc(code)}</code></div>`;
        }
      } catch (e) {
        box.innerHTML = `<div class="callout danger" style="margin-top:12px;">Gagal memvalidasi: ${esc(e.message)}</div>`;
      }
    };
    $("#val-check").onclick = runCheck;
    $("#val-cam").onclick = () => startScanner(runCheck);
    if (prefill) runCheck();
  }

  async function startScanner(onFound) {
    stopScanner();
    if (!("BarcodeDetector" in window)) {
      return Utils.toast("Browser ini belum mendukung BarcodeDetector kamera otomatis. Gunakan input manual atau Google Lens.", "warn", 5000);
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
      STATE.scannerStream = stream;
      $("#scanner-slot").innerHTML = `<div class="scanner-box"><video id="sc-vid" autoplay playsinline></video></div><div style="text-align:center;"><button class="btn btn-sm" id="sc-stop">Hentikan Kamera</button></div>`;
      const vid = $("#sc-vid");
      vid.srcObject = stream;
      $("#sc-stop").onclick = stopScanner;
      const detector = new BarcodeDetector({ formats: ["qr_code", "code_39", "code_128"] });
      const loop = async () => {
        if (!STATE.scannerStream) return;
        try {
          const codes = await detector.detect(vid);
          if (codes.length > 0) {
            const raw = String(codes[0].rawValue || "");
            const m = raw.match(/cek=([^&#]+)/i);
            const clean = m ? decodeURIComponent(m[1]) : raw.split("|")[0];
            $("#val-code").value = clean;
            stopScanner();
            onFound();
            return;
          }
        } catch (_) {}
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    } catch (e) {
      Utils.toast("Gagal membuka kamera: " + e.message, "error");
    }
  }

  function stopScanner() {
    if (STATE.scannerStream) {
      STATE.scannerStream.getTracks().forEach((t) => t.stop());
      STATE.scannerStream = null;
    }
    if ($("#scanner-slot")) $("#scanner-slot").innerHTML = "";
  }

  /* ===================== 3. LIVE SCORE ASIA & EROPA + POISSON ===================== */
  async function renderLiveScore(el) {
    el.innerHTML = `<div class="card empty-state">Memuat jadwal &amp; analisis pertandingan...</div>`;
    STATE.sportsData = await SportsEngine.fetchMatches();
    const draw = () => {
      const list = STATE.sportsData.matches.filter((m) => STATE.sportsFilter === "SEMUA" || m.region === STATE.sportsFilter);
      el.innerHTML = `
        <div class="card-header">
          <div>
            <h2 class="card-title">${ic("trophy")} Live Score Sepak Bola Asia &amp; Eropa</h2>
            <p class="card-subtitle">Lengkap analisis probabilitas menang (%) berbasis model Poisson &amp; xG.</p>
          </div>
          <span class="badge ${STATE.sportsData.mode === "live" ? "badge-success" : "badge-warn"}">
            ${STATE.sportsData.mode === "live" ? "Feed Live API" : "Mode Simulasi (Isi FOOTBALL_API_KEY di config.js untuk live)"}
          </span>
        </div>
        <div class="chips">
          ${["SEMUA", "EROPA", "ASIA"].map((f) => `<button class="chip ${STATE.sportsFilter === f ? "active" : ""}" data-sf="${f}">${f}</button>`).join("")}
        </div>
        <div class="grid-2">
          ${list.map((m) => {
            const pr = SportsEngine.predictMatch(m.hr, m.ar, m.hs, m.as, m.isLive);
            return `
              <div class="match-card">
                <div class="match-meta">
                  <strong>${esc(m.league)} (${esc(m.region)})</strong>
                  <span class="badge ${m.isLive ? "badge-danger" : "badge-info"}">${esc(m.status)}</span>
                </div>
                <div class="match-teams">
                  <div><div class="team-name">${esc(m.home)}</div><small style="color:var(--text-soft);">Form: ${esc(m.formH)}</small></div>
                  <div class="match-score">${m.hs} - ${m.as}</div>
                  <div><div class="team-name">${esc(m.away)}</div><small style="color:var(--text-soft);">Form: ${esc(m.formA)}</small></div>
                </div>
                <div class="prob-labels">
                  <span style="color:var(--success);">Menang ${pr.homePct}%</span>
                  <span style="color:var(--warn);">Seri ${pr.drawPct}%</span>
                  <span style="color:var(--info);">Menang ${pr.awayPct}%</span>
                </div>
                <div class="prob-bar">
                  <div class="prob-h" style="width:${pr.homePct}%;"></div>
                  <div class="prob-d" style="width:${pr.drawPct}%;"></div>
                  <div class="prob-a" style="width:${pr.awayPct}%;"></div>
                </div>
                <div style="font-size:12px;color:var(--text-muted);">
                  Prediksi Skor: <strong>${pr.predictedScore}</strong> • xG: ${pr.xgHome} vs ${pr.xgAway}<br/>
                  ${esc(m.note)}
                </div>
              </div>
            `;
          }).join("")}
        </div>
      `;
      el.querySelectorAll("[data-sf]").forEach((b) => b.onclick = () => { STATE.sportsFilter = b.dataset.sf; draw(); });
    };
    draw();
  }

  /* ===================== 4. DASHBOARD ADMIN + PORTOFOLIO AI ===================== */
  function renderDashboard(el) {
    const validOrders = STATE.orders.filter((o) => o.statusKirim !== "DIBATALKAN");
    const totalStok = STATE.products.reduce((s, p) => s + Number(p.stok || 0), 0);
    const totalJual = validOrders.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalBeli = STATE.finance.filter((f) => f.tipe === "PEMBELIAN").reduce((s, f) => s + Number(f.nominal || 0), 0);
    const modal = STATE.finance.filter((f) => f.tipe === "MODAL").reduce((s, f) => s + Number(f.nominal || 0), 0);
    const masuk = STATE.finance.filter((f) => f.tipe === "MASUK").reduce((s, f) => s + Number(f.nominal || 0), 0);
    const keluar = STATE.finance.filter((f) => f.tipe === "KELUAR" || f.tipe === "PEMBELIAN").reduce((s, f) => s + Number(f.nominal || 0), 0);
    const kas = modal + masuk - keluar;
    const laba = masuk - keluar;
    const ai = AIEngine.analyzePortfolio(STATE);

    el.innerHTML = `
      <div class="kpi-grid">
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Total Stok Barang</span><span class="kpi-icon">${ic("box")}</span></div><div class="kpi-value">${Utils.fmtNum(totalStok)}</div><div class="kpi-foot">${STATE.products.length} jenis produk (${ai.lowStock.length} stok kritis)</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Total Penjualan</span><span class="kpi-icon">${ic("receipt")}</span></div><div class="kpi-value">${rp(totalJual)}</div><div class="kpi-foot">${validOrders.length} transaksi aktif</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Total Pembelian</span><span class="kpi-icon">${ic("truck")}</span></div><div class="kpi-value">${rp(totalBeli)}</div><div class="kpi-foot">Restock &amp; suplai bahan</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Kas Usaha Saat Ini</span><span class="kpi-icon">${ic("wallet")}</span></div><div class="kpi-value">${rp(kas)}</div><div class="kpi-foot">Modal ${rp(modal)} + Masuk − Keluar</div></div>
        <div class="kpi-card"><div class="kpi-top"><span class="kpi-label">Laba / Rugi Operasional</span><span class="kpi-icon">${ic("money")}</span></div><div class="kpi-value" style="color:${laba >= 0 ? "var(--success)" : "var(--danger)"};">${rp(laba)}</div><div class="kpi-foot">${laba >= 0 ? "Surplus" : "Defisit"} arus kas</div></div>
      </div>

      <div class="grid-2" style="margin-bottom:16px;">
        <div class="card">
          <div class="card-header"><h3 class="card-title">${ic("spark")} Portofolio Analisis AI</h3><button class="btn btn-sm btn-primary" id="btn-ask-gemini">${ic("spark")} Tanya Gemini AI</button></div>
          <div class="grid-2" style="margin-bottom:10px;">
            <div>
              <strong style="font-size:12px;color:var(--success);">Paling Laku</strong>
              <ul style="padding-left:18px;font-size:12.5px;margin:6px 0;">
                ${ai.topSellers.map((x) => `<li>${esc(x.p.nama)} (<strong>${x.qty}</strong> terjual)</li>`).join("")}
              </ul>
            </div>
            <div>
              <strong style="font-size:12px;color:var(--warn);">Kurang Diminati</strong>
              <ul style="padding-left:18px;font-size:12.5px;margin:6px 0;">
                ${ai.slowMovers.map((x) => `<li>${esc(x.p.nama)} (<strong>${x.qty}</strong> terjual)</li>`).join("")}
              </ul>
            </div>
          </div>
          <div class="callout info" style="font-size:12.5px;">
            <strong>Saran Ekspansi &amp; Optimasi:</strong>
            <ul style="padding-left:18px;margin:6px 0 0;">
              ${ai.recommendations.map((r) => `<li>${esc(r.replace(/\*\*/g, ""))}</li>`).join("")}
            </ul>
          </div>
          ${STATE.aiGeminiText ? `<div class="callout success" style="margin-top:10px;white-space:pre-line;font-size:12.5px;"><strong>Gemini AI Insight:</strong>\n${esc(STATE.aiGeminiText)}</div>` : ""}
        </div>

        <div class="card">
          <div class="card-header"><h3 class="card-title">Ringkasan Arus Kas (SVG)</h3></div>
          ${renderCashBarSVG(modal, masuk, keluar)}
          <hr style="border:none;border-top:1px solid var(--border);margin:14px 0;" />
          <h4 style="font-size:13px;margin:0 0 8px;">Peringatan Stok Kritis</h4>
          ${ai.lowStock.length ? ai.lowStock.map((p) => `<div style="display:flex;justify-content:space-between;font-size:12.5px;padding:4px 0;"><span>${esc(p.nama)}</span><span class="badge badge-danger">Sisa ${p.stok}</span></div>`).join("") : `<div class="badge badge-success">Semua stok aman</div>`}
        </div>
      </div>

      <div class="card">
        <div class="card-header"><h3 class="card-title">Pesanan Terbaru</h3><button class="btn btn-sm" id="dash-to-tx">Lihat Semua</button></div>
        <div class="table-wrap"><table class="data-table"><thead><tr><th>Invoice</th><th>Pelanggan</th><th>Total</th><th>Metode</th><th>Status</th></tr></thead><tbody>
          ${STATE.orders.slice(0, 6).map((o) => `<tr><td><strong>${esc(o.invoice)}</strong></td><td>${esc(o.customerNama)}</td><td>${rp(o.total)}</td><td>${esc(o.metodeBayar)}</td><td><span class="badge ${o.statusBayar === "LUNAS" ? "badge-success" : "badge-warn"}">${esc(o.statusBayar)}</span></td></tr>`).join("")}
        </tbody></table></div>
      </div>
    `;
    $("#dash-to-tx").onclick = () => navigate("transaksi");
    $("#btn-ask-gemini").onclick = async () => {
      const b = $("#btn-ask-gemini"); b.disabled = true; b.textContent = "Menganalisis...";
      try {
        STATE.aiGeminiText = await AIEngine.askGeminiInsight(STATE, ai);
        renderDashboard(el);
      } catch (e) {
        Utils.toast(e.message, "warn", 5000);
        b.disabled = false; b.innerHTML = `${ic("spark")} Tanya Gemini AI`;
      }
    };
  }

  function renderCashBarSVG(modal, masuk, keluar) {
    const maxV = Math.max(1, modal, masuk, keluar);
    const bar = (lbl, val, col, y) => {
      const w = Math.max(6, Math.round((val / maxV) * 230));
      return `<text x="0" y="${y + 16}" font-size="12" fill="currentColor" opacity="0.78">${lbl}</text>
              <rect x="82" y="${y + 3}" width="${w}" height="18" rx="6" fill="${col}"/>
              <text x="${90 + w}" y="${y + 16}" font-size="11.5" font-weight="700" fill="currentColor">${rp(val)}</text>`;
    };
    return `<svg viewBox="0 0 430 112" style="width:100%;height:auto;">${bar("Modal Awal", modal, "#3b82f6", 6)}${bar("Uang Masuk", masuk, "#0f766e", 42)}${bar("Uang Keluar", keluar, "#b91c1c", 78)}</svg>`;
  }

  /* ===================== 5. TRANSAKSI & DATA NASABAH ===================== */
  function renderTransactions(el) {
    const drivers = STATE.employees.filter((e) => /supir|driver|kurir/i.test(e.jabatan || "") || e.status === "AKTIF");
    el.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div><h2 class="card-title">${ic("receipt")} Transaksi &amp; Rekap Nasabah</h2><p class="card-subtitle">Semua data kuitansi tercatat &amp; dapat dicetak PDF atau dikirim ke WhatsApp.</p></div>
          <div style="display:flex;gap:8px;flex-wrap:wrap;">
            <button class="btn btn-sm" id="tx-csv">${ic("download")} Export CSV</button>
            <button class="btn btn-sm btn-primary" id="tx-print">${ic("print")} Cetak Rekap PDF</button>
          </div>
        </div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Invoice / Tgl</th><th>Nasabah &amp; Alamat</th><th>Total</th><th>Metode / Status</th><th>Supir</th><th>Aksi</th></tr></thead>
          <tbody>
            ${STATE.orders.map((o) => `
              <tr>
                <td><strong>${esc(o.invoice)}</strong><div style="font-size:11px;color:var(--text-muted);">${Utils.fmtDate(o.tanggal, true)}</div></td>
                <td><strong>${esc(o.customerNama)}</strong> (${esc(o.customerHp)})<div style="font-size:11px;color:var(--text-muted);">${esc(o.customerAlamat)}</div></td>
                <td><strong>${rp(o.total)}</strong>${o.ongkir > 0 ? `<div style="font-size:11px;color:var(--text-muted);">Ongkir ${rp(o.ongkir)}</div>` : ""}</td>
                <td><span class="badge badge-accent">${esc(o.metodeBayar)}</span><br/><span class="badge ${o.statusBayar === "LUNAS" ? "badge-success" : (o.statusBayar === "BATAL" ? "badge-danger" : "badge-warn")}" style="margin-top:3px;">${esc(o.statusBayar)} / ${esc(o.statusKirim)}</span></td>
                <td>
                  <select class="select" style="min-height:32px;font-size:12px;" data-assign="${esc(o.id)}">
                    <option value="">-- Pilih Supir --</option>
                    ${drivers.map((d) => `<option value="${esc(d.id)}" ${o.supirId === d.id ? "selected" : ""}>${esc(d.nama)}</option>`).join("")}
                  </select>
                </td>
                <td>
                  <div style="display:flex;gap:5px;flex-wrap:wrap;">
                    <button class="btn btn-sm btn-icon" data-rcp="${esc(o.id)}" title="Kuitansi PNG / WA / Print">${ic("receipt")}</button>
                    ${o.statusBayar !== "LUNAS" && o.statusKirim !== "DIBATALKAN" ? `<button class="btn btn-sm btn-success" data-paid="${esc(o.id)}">Lunas</button>` : ""}
                    ${o.statusKirim !== "DIBATALKAN" ? `<button class="btn btn-sm btn-danger" data-cancel="${esc(o.id)}">Batal</button>` : ""}
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table></div>
      </div>
    `;
    $("#tx-csv").onclick = () => Utils.exportCSV(STATE.orders.map((o) => ({ Invoice: o.invoice, Tanggal: o.tanggal, Nasabah: o.customerNama, HP: o.customerHp, Alamat: o.customerAlamat, Total: o.total, Metode: o.metodeBayar, StatusBayar: o.statusBayar, StatusKirim: o.statusKirim })), "rekap-transaksi-arefa.csv");
    $("#tx-print").onclick = () => printMonthlyReport();
    el.querySelectorAll("[data-rcp]").forEach((b) => b.onclick = () => {
      const o = STATE.orders.find((x) => x.id === b.dataset.rcp);
      if (o) openReceiptModal(o);
    });
    el.querySelectorAll("[data-paid]").forEach((b) => b.onclick = async () => {
      await DB.confirmOrder({ orderId: b.dataset.paid, markPaid: true, markDone: true, actorName: STATE.user?.nama || "Akunting" });
      await refreshAll(true);
    });
    el.querySelectorAll("[data-cancel]").forEach((b) => b.onclick = async () => {
      if (!confirm("Batalkan pesanan ini? Stok barang akan dikembalikan otomatis.")) return;
      await DB.cancelOrder(b.dataset.cancel);
      await refreshAll(true);
    });
    el.querySelectorAll("[data-assign]").forEach((sel) => sel.onchange = async () => {
      const d = STATE.employees.find((e) => e.id === sel.value);
      await DB.confirmOrder({ orderId: sel.dataset.assign, supirId: d ? d.id : "", supirNama: d ? d.nama : "", actorName: STATE.user?.nama });
      Utils.toast("Supir pengantar diperbarui.", "success");
    });
  }

  /* ===================== 6. INVENTORI & RESTOCK ===================== */
  function renderInventory(el) {
    el.innerHTML = `
      <div class="card">
        <div class="card-header">
          <div><h2 class="card-title">${ic("box")} Manajemen Produk &amp; Stok Otomatis</h2><p class="card-subtitle">Stok berkurang saat checkout &amp; bertambah otomatis saat restock dicatat.</p></div>
          <button class="btn btn-primary btn-sm" id="inv-add">${ic("plus")} Tambah Produk</button>
        </div>
        <div class="table-wrap"><table class="data-table">
          <thead><tr><th>Produk / SKU</th><th>Kategori</th><th>Modal</th><th>Harga Jual</th><th>Stok</th><th>Aksi</th></tr></thead>
          <tbody>
            ${STATE.products.map((p) => `
              <tr>
                <td><strong>${esc(p.nama)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(p.sku || p.id)} • ${esc(p.dimensi || "")}</div></td>
                <td>${esc(p.kategori)}</td>
                <td>${rp(p.hargaModal)}</td>
                <td><strong>${rp(p.hargaJual)}</strong> / ${esc(p.satuan)}</td>
                <td><span class="badge ${p.stok <= p.minStok ? "badge-danger" : "badge-success"}">${p.stok}</span></td>
                <td>
                  <div style="display:flex;gap:5px;">
                    <button class="btn btn-sm btn-success" data-restock="${esc(p.id)}">+ Stok</button>
                    <button class="btn btn-sm btn-icon" data-editp="${esc(p.id)}">${ic("edit")}</button>
                    <button class="btn btn-sm btn-icon btn-danger" data-delp="${esc(p.id)}">${ic("trash")}</button>
                  </div>
                </td>
              </tr>
            `).join("")}
          </tbody>
        </table></div>
      </div>
    `;
    $("#inv-add").onclick = () => openProductForm(null);
    el.querySelectorAll("[data-editp]").forEach((b) => b.onclick = () => openProductForm(STATE.products.find((x) => x.id === b.dataset.editp)));
    el.querySelectorAll("[data-delp]").forEach((b) => b.onclick = async () => {
      if (!confirm("Hapus produk ini?")) return;
      await DB.deleteItem("products", b.dataset.delp, STATE.user?.role);
      await refreshAll(true);
    });
    el.querySelectorAll("[data-restock]").forEach((b) => b.onclick = () => openRestockModal(STATE.products.find((x) => x.id === b.dataset.restock)));
  }

  function openProductForm(p) {
    const isEdit = !!p;
    let imgData = p?.gambarUrl || "";
    openModal(isEdit ? "Edit Produk" : "Tambah Produk Baru", `
      <div class="grid-2">
        <div class="field"><label>Nama Produk *</label><input class="input" id="pf-nama" value="${esc(p?.nama || "")}" /></div>
        <div class="field"><label>SKU</label><input class="input" id="pf-sku" value="${esc(p?.sku || "")}" /></div>
        <div class="field"><label>Kategori</label><select class="select" id="pf-kat">${["Kayu Galam", "Brugak & Gazebo", "Lemari", "Pintu & Jendela", "Meja & Kursi", "Kusen & Konstruksi"].map((k) => `<option ${p?.kategori === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
        <div class="field"><label>Satuan</label><input class="input" id="pf-sat" value="${esc(p?.satuan || "unit")}" /></div>
        <div class="field"><label>Harga Modal (Rp)</label><input class="input" id="pf-mod" type="number" value="${p?.hargaModal || 0}" /></div>
        <div class="field"><label>Harga Jual (Rp)</label><input class="input" id="pf-jual" type="number" value="${p?.hargaJual || 0}" /></div>
        <div class="field"><label>Stok Awal</label><input class="input" id="pf-stok" type="number" value="${p?.stok || 0}" /></div>
        <div class="field"><label>Min. Peringatan Stok</label><input class="input" id="pf-min" type="number" value="${p?.minStok || 3}" /></div>
        <div class="field"><label>Ilustrasi SVG Bawaan</label><select class="select" id="pf-svg">${["galam", "brugak", "lemari", "pintu", "jendela", "meja", "kusen", "dipan"].map((k) => `<option value="${k}" ${p?.svgKey === k ? "selected" : ""}>${k}</option>`).join("")}</select></div>
        <div class="field"><label>Upload Foto Produk (Opsional)</label><input class="input" id="pf-file" type="file" accept="image/*" /></div>
      </div>
      <div class="field"><label>Dimensi / Spesifikasi</label><input class="input" id="pf-dim" value="${esc(p?.dimensi || "")}" /></div>
      <div class="field"><label>Deskripsi</label><textarea class="textarea" id="pf-desc">${esc(p?.deskripsi || "")}</textarea></div>
    `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-primary" id="pf-save">${ic("check")} Simpan Produk</button>`, "modal-lg");

    $("#pf-file").onchange = async (e) => {
      if (e.target.files[0]) {
        imgData = await Utils.fileToDataUrl(e.target.files[0], 800, 0.8);
        Utils.toast("Foto siap disimpan.", "success");
      }
    };
    $("#pf-save").onclick = async () => {
      const nama = $("#pf-nama").value.trim();
      if (!nama) return Utils.toast("Nama produk wajib diisi.", "warn");
      const finalImg = imgData && imgData.startsWith("data:") ? await DB.uploadFile(imgData, `${$("#pf-sku").value || "prod"}.jpg`) : imgData;
      await DB.upsertItem("products", {
        id: p?.id || Utils.uid("PRD"),
        sku: $("#pf-sku").value.trim(), nama, kategori: $("#pf-kat").value, satuan: $("#pf-sat").value.trim() || "unit",
        hargaModal: Number($("#pf-mod").value || 0), hargaJual: Number($("#pf-jual").value || 0),
        stok: Number($("#pf-stok").value || 0), minStok: Number($("#pf-min").value || 3),
        terjual: Number(p?.terjual || 0), svgKey: $("#pf-svg").value,
        gambarUrl: finalImg, dimensi: $("#pf-dim").value.trim(), deskripsi: $("#pf-desc").value.trim()
      }, STATE.user?.role);
      closeModal();
      await refreshAll(true);
    };
  }

  function openRestockModal(p) {
    if (!p) return;
    openModal(`Restock — ${esc(p.nama)}`, `
      <div class="field"><label>Jumlah Tambahan Stok (${esc(p.satuan)})</label><input class="input" id="rs-qty" type="number" min="1" value="10" /></div>
      <div class="field"><label>Harga Modal Baru / ${esc(p.satuan)} (Rp)</label><input class="input" id="rs-mod" type="number" value="${p.hargaModal || 0}" /></div>
      <div class="field"><label>Supplier (Opsional)</label><input class="input" id="rs-sup" placeholder="Nama supplier kayu" /></div>
      <label style="display:flex;align-items:center;gap:8px;font-size:13px;"><input type="checkbox" id="rs-fin" checked /> Catat otomatis ke Pengeluaran / Pembelian Buku Kas</label>
    `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-success" id="rs-save">${ic("check")} Tambah Stok</button>`, "modal-sm");
    $("#rs-save").onclick = async () => {
      const qty = Number($("#rs-qty").value || 0);
      const modal = Number($("#rs-mod").value || 0);
      await DB.restockProduct({
        productId: p.id, qty, hargaModalBaru: modal, totalBiaya: qty * modal,
        supplier: $("#rs-sup").value.trim(), recordFinance: $("#rs-fin").checked, actorName: STATE.user?.nama || "Akunting"
      });
      closeModal();
      await refreshAll(true);
    };
  }

  /* ===================== 7. KEUANGAN / AKUNTING ===================== */
  function renderFinance(el) {
    const sub = STATE.finSubTab;
    const cats = ["Penjualan Barang", "Modal Awal Usaha", "Restock / Pembelian Bahan", "Uang Konsumsi", "Gaji Pegawai", "Gaji Tukang / Borongan", ...STATE.custom_items.map((c) => c.nama)];
    el.innerHTML = `
      <div class="subtabs">
        ${[["kas", "Buku Kas & Modal"], ["hutang", "Hutang & Piutang"], ["gaji", "Gaji & Ongkos"], ["ongkir", "Ongkir COD & TTD"]].map(([k, l]) =>
          `<button class="subtab ${sub === k ? "active" : ""}" data-fsub="${k}">${l}</button>`).join("")}
      </div>
      <div id="fin-body"></div>
    `;
    el.querySelectorAll("[data-fsub]").forEach((b) => b.onclick = () => { STATE.finSubTab = b.dataset.fsub; renderFinance(el); });
    const body = $("#fin-body");

    if (sub === "kas") {
      body.innerHTML = `
        <div class="card">
          <div class="card-header">
            <h3 class="card-title">${ic("wallet")} Buku Kas (Modal, Masuk, Keluar &amp; Pembelian)</h3>
            <div style="display:flex;gap:8px;flex-wrap:wrap;">
              <button class="btn btn-sm" id="fin-csv">${ic("download")} CSV</button>
              <button class="btn btn-sm" id="fin-pdf">${ic("print")} Laporan Bulanan PDF</button>
              <button class="btn btn-sm btn-primary" id="fin-add">${ic("plus")} Catat Transaksi</button>
            </div>
          </div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Tanggal</th><th>Tipe</th><th>Kategori</th><th>Nominal</th><th>Keterangan</th></tr></thead>
            <tbody>${STATE.finance.map((f) => `
              <tr>
                <td>${Utils.fmtDate(f.tanggal, true)}</td>
                <td><span class="badge ${f.tipe === "MASUK" || f.tipe === "MODAL" ? "badge-success" : "badge-danger"}">${esc(f.tipe)}</span></td>
                <td>${esc(f.kategori)}</td>
                <td><strong>${rp(f.nominal)}</strong></td>
                <td>${esc(f.keterangan || "-")}</td>
              </tr>`).join("")}
            </tbody>
          </table></div>
        </div>`;
      $("#fin-csv").onclick = () => Utils.exportCSV(STATE.finance, "buku-kas-arefa.csv");
      $("#fin-pdf").onclick = printMonthlyReport;
      $("#fin-add").onclick = () => {
        openModal("Catat Transaksi Kas / Modal Awal", `
          <div class="grid-2">
            <div class="field"><label>Tipe</label><select class="select" id="fn-tipe"><option value="MASUK">Uang Masuk</option><option value="KELUAR">Uang Keluar</option><option value="MODAL">Set Modal Awal</option><option value="PEMBELIAN">Pembelian Bahan</option></select></div>
            <div class="field"><label>Kategori (termasuk item Operator)</label><select class="select" id="fn-kat">${cats.map((c) => `<option>${esc(c)}</option>`).join("")}</select></div>
          </div>
          <div class="field"><label>Nominal (Rp)</label><input class="input" id="fn-nom" type="number" min="1" /></div>
          <div class="field"><label>Keterangan</label><input class="input" id="fn-ket" /></div>
        `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-primary" id="fn-save">${ic("check")} Simpan</button>`, "modal-sm");
        $("#fn-save").onclick = async () => {
          const nom = Number($("#fn-nom").value || 0);
          if (nom <= 0) return Utils.toast("Nominal harus > 0.", "warn");
          await DB.upsertItem("finance", { id: Utils.uid("FIN"), tanggal: new Date().toISOString(), tipe: $("#fn-tipe").value, kategori: $("#fn-kat").value, nominal: nom, keterangan: $("#fn-ket").value.trim(), user: STATE.user?.nama || "Akunting" }, STATE.user?.role);
          closeModal(); await refreshAll(true);
        };
      };
    }

    if (sub === "hutang") {
      body.innerHTML = `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Hutang Perusahaan &amp; Piutang Nasabah</h3><button class="btn btn-sm btn-primary" id="db-add">${ic("plus")} Tambah</button></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Jenis</th><th>Pihak</th><th>Total</th><th>Sisa</th><th>Jatuh Tempo</th><th>Aksi</th></tr></thead>
            <tbody>${STATE.debts.map((d) => `
              <tr>
                <td><span class="badge ${d.jenis === "PIUTANG_NASABAH" ? "badge-info" : "badge-warn"}">${d.jenis === "PIUTANG_NASABAH" ? "Piutang" : "Hutang Usaha"}</span></td>
                <td><strong>${esc(d.pihak)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(d.kontakHp || "")} • ${esc(d.catatan || "")}</div></td>
                <td>${rp(d.total)}</td>
                <td><strong>${rp(d.sisa)}</strong></td>
                <td>${esc(d.jatuhTempo || "-")}</td>
                <td>
                  <div style="display:flex;gap:5px;">
                    ${d.sisa > 0 ? `<button class="btn btn-sm btn-success" data-payd="${esc(d.id)}">Bayar</button>` : `<span class="badge badge-success">LUNAS</span>`}
                    ${d.jenis === "PIUTANG_NASABAH" && d.sisa > 0 ? `<button class="btn btn-sm btn-icon" data-tagih="${esc(d.id)}" title="Tagih WA">${ic("wa")}</button>` : ""}
                  </div>
                </td>
              </tr>`).join("")}
            </tbody>
          </table></div>
        </div>`;
      $("#db-add").onclick = () => {
        openModal("Tambah Hutang / Piutang", `
          <div class="field"><label>Jenis</label><select class="select" id="da-jns"><option value="PIUTANG_NASABAH">Piutang Nasabah</option><option value="HUTANG_USAHA">Hutang Perusahaan</option></select></div>
          <div class="field"><label>Nama Pihak / Nasabah</label><input class="input" id="da-pihak" /></div>
          <div class="grid-2">
            <div class="field"><label>No. WA</label><input class="input" id="da-hp" /></div>
            <div class="field"><label>Jatuh Tempo</label><input class="input" id="da-jt" type="date" value="${Utils.todayInput()}" /></div>
          </div>
          <div class="field"><label>Total (Rp)</label><input class="input" id="da-tot" type="number" /></div>
          <div class="field"><label>Catatan</label><input class="input" id="da-cat" /></div>
        `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-primary" id="da-save">Simpan</button>`, "modal-sm");
        $("#da-save").onclick = async () => {
          const tot = Number($("#da-tot").value || 0);
          await DB.upsertItem("debts", { id: Utils.uid("DBT"), jenis: $("#da-jns").value, pihak: $("#da-pihak").value.trim(), kontakHp: Utils.normalizePhone($("#da-hp").value), total: tot, terbayar: 0, sisa: tot, jatuhTempo: $("#da-jt").value, status: "BELUM_LUNAS", catatan: $("#da-cat").value.trim(), riwayat: [] }, STATE.user?.role);
          closeModal(); await refreshAll(true);
        };
      };
      body.querySelectorAll("[data-payd]").forEach((b) => b.onclick = async () => {
        const d = STATE.debts.find((x) => x.id === b.dataset.payd);
        const amt = prompt(`Nominal pembayaran untuk ${d.pihak} (sisa ${rp(d.sisa)}):`, String(d.sisa));
        if (!amt || Number(amt) <= 0) return;
        await DB.payDebt({ debtId: d.id, amount: Number(amt), actorName: STATE.user?.nama || "Akunting" });
        await refreshAll(true);
      });
      body.querySelectorAll("[data-tagih]").forEach((b) => b.onclick = () => {
        const d = STATE.debts.find((x) => x.id === b.dataset.tagih);
        const msg = Utils.formatWaTemplate(window.APP_CONFIG.WHATSAPP.DEBT_REMINDER_TEMPLATE, { nama: d.pihak, toko: STATE.settings.namaUsaha, sisa: rp(d.sisa), jatuh_tempo: d.jatuhTempo || "-" });
        Utils.sendWhatsAppMessage(d.kontakHp, msg);
      });
    }

    if (sub === "gaji") {
      body.innerHTML = `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Gaji Pegawai, Tukang &amp; Ongkos Proyek</h3><button class="btn btn-sm btn-primary" id="py-add">${ic("plus")} Input Gaji</button></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Pegawai</th><th>Tipe / Periode</th><th>Nominal</th><th>Status</th><th>Aksi</th></tr></thead>
            <tbody>${STATE.payroll.map((py) => `
              <tr>
                <td><strong>${esc(py.nama)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(py.jabatan)}</div></td>
                <td>${esc(py.tipe)}<div style="font-size:11px;color:var(--text-muted);">${esc(py.periode)} • ${esc(py.keterangan || "")}</div></td>
                <td><strong>${rp(py.nominal)}</strong></td>
                <td><span class="badge ${py.statusBayar === "LUNAS" ? "badge-success" : "badge-warn"}">${esc(py.statusBayar)}</span></td>
                <td>
                  <div style="display:flex;gap:5px;">
                    ${py.statusBayar !== "LUNAS" ? `<button class="btn btn-sm btn-success" data-pypaid="${esc(py.id)}">Bayar</button>` : ""}
                    <button class="btn btn-sm btn-icon" data-pyprint="${esc(py.id)}" title="Cetak Slip">${ic("print")}</button>
                  </div>
                </td>
              </tr>`).join("")}
            </tbody>
          </table></div>
        </div>`;
      $("#py-add").onclick = () => {
        openModal("Input Gaji / Ongkos Tukang", `
          <div class="field"><label>Pegawai / Tukang / Supir</label><select class="select" id="pa-emp">${STATE.employees.map((e) => `<option value="${esc(e.id)}">${esc(e.nama)} (${esc(e.jabatan)})</option>`).join("")}</select></div>
          <div class="grid-2">
            <div class="field"><label>Tipe</label><select class="select" id="pa-tipe"><option>Gaji Bulanan</option><option>Upah Harian</option><option>Ongkos Borongan</option><option>Uang Konsumsi</option><option>Uang Jalan Supir</option></select></div>
            <div class="field"><label>Periode</label><input class="input" id="pa-per" value="Desember 2026" /></div>
          </div>
          <div class="field"><label>Nominal (Rp)</label><input class="input" id="pa-nom" type="number" /></div>
          <div class="field"><label>Keterangan Proyek / Tugas</label><input class="input" id="pa-ket" /></div>
        `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-primary" id="pa-save">Simpan</button>`, "modal-sm");
        $("#pa-save").onclick = async () => {
          const e = STATE.employees.find((x) => x.id === $("#pa-emp").value);
          await DB.upsertItem("payroll", { id: Utils.uid("PAY"), employeeId: e.id, nama: e.nama, jabatan: e.jabatan, periode: $("#pa-per").value, tipe: $("#pa-tipe").value, nominal: Number($("#pa-nom").value || 0), statusBayar: "BELUM_DIBAYAR", keterangan: $("#pa-ket").value.trim(), tanggal: new Date().toISOString() }, STATE.user?.role);
          closeModal(); await refreshAll(true);
        };
      };
      body.querySelectorAll("[data-pypaid]").forEach((b) => b.onclick = async () => {
        const py = STATE.payroll.find((x) => x.id === b.dataset.pypaid);
        py.statusBayar = "LUNAS";
        await DB.upsertItem("payroll", py, STATE.user?.role);
        await DB.upsertItem("finance", { id: Utils.uid("FIN"), tanggal: new Date().toISOString(), tipe: "KELUAR", kategori: "Gaji / Ongkos Tukang", nominal: py.nominal, referensi: py.id, keterangan: `${py.tipe} - ${py.nama}`, user: STATE.user?.nama }, STATE.user?.role);
        await refreshAll(true);
      });
      body.querySelectorAll("[data-pyprint]").forEach((b) => b.onclick = () => printPayslip(STATE.payroll.find((x) => x.id === b.dataset.pyprint)));
    }

    if (sub === "ongkir") {
      const s = STATE.settings;
      body.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <h3 class="card-title" style="margin-bottom:12px;">Tarif Ongkir COD Otomatis</h3>
            <div class="field"><label>Tarif Dasar Pengantaran (Rp)</label><input class="input" id="ok-dasar" type="number" value="${s.ongkirDasar || 0}" /></div>
            <div class="field"><label>Tarif per Kilometer (Rp/km)</label><input class="input" id="ok-km" type="number" value="${s.ongkirPerKm || 0}" /></div>
            <div class="field"><label>Gratis Ongkir Minimum Belanja (Rp)</label><input class="input" id="ok-free" type="number" value="${s.gratisOngkirMinBelanja || 0}" /></div>
            <button class="btn btn-primary" id="ok-save">${ic("check")} Simpan Tarif Ongkir</button>
          </div>
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Tanda Tangan Digital Akunting</h3>
            <p style="font-size:12px;color:var(--text-muted);margin:0 0 8px;">Otomatis tampil di gambar Kuitansi PNG yang dikirim ke WhatsApp.</p>
            <div class="field"><label>Nama Penandatangan</label><input class="input" id="sig-name" value="${esc(s.namaAkunting || "")}" /></div>
            <div class="sig-wrap"><canvas id="sig-canvas" width="460" height="150"></canvas></div>
            <div style="display:flex;gap:8px;margin-top:8px;">
              <button class="btn btn-sm" id="sig-clear">Hapus</button>
              <button class="btn btn-sm btn-primary" id="sig-save">${ic("check")} Simpan TTD Digital</button>
            </div>
          </div>
        </div>`;
      initSignaturePad($("#sig-canvas"), s.ttdAkuntingDataUrl);
      $("#ok-save").onclick = async () => {
        await DB.saveSettings({ ongkirDasar: Number($("#ok-dasar").value), ongkirPerKm: Number($("#ok-km").value), gratisOngkirMinBelanja: Number($("#ok-free").value) });
        await refreshAll(true);
      };
      $("#sig-clear").onclick = () => { const c = $("#sig-canvas"); c.getContext("2d").clearRect(0, 0, c.width, c.height); };
      $("#sig-save").onclick = async () => {
        const dataUrl = $("#sig-canvas").toDataURL("image/png");
        await DB.saveSettings({ namaAkunting: $("#sig-name").value.trim(), ttdAkuntingDataUrl: dataUrl });
        await refreshAll(true);
      };
    }
  }

  function initSignaturePad(canvas, existingUrl) {
    const ctx = canvas.getContext("2d");
    ctx.lineWidth = 2.6; ctx.lineCap = "round"; ctx.strokeStyle = "#1c2738";
    if (existingUrl) {
      const img = new Image(); img.onload = () => ctx.drawImage(img, 0, 0, canvas.width, canvas.height); img.src = existingUrl;
    }
    let drawing = false;
    const pt = (e) => {
      const r = canvas.getBoundingClientRect();
      const src = e.touches ? e.touches[0] : e;
      return { x: ((src.clientX - r.left) / r.width) * canvas.width, y: ((src.clientY - r.top) / r.height) * canvas.height };
    };
    canvas.onmousedown = canvas.ontouchstart = (e) => { drawing = true; const p = pt(e); ctx.beginPath(); ctx.moveTo(p.x, p.y); e.preventDefault(); };
    canvas.onmousemove = canvas.ontouchmove = (e) => { if (!drawing) return; const p = pt(e); ctx.lineTo(p.x, p.y); ctx.stroke(); e.preventDefault(); };
    window.onmouseup = window.ontouchend = () => { drawing = false; };
  }

  /* ===================== 8. OPERATOR (PEGAWAI, ID CARD, AKUN, ITEM) ===================== */
  function renderOperator(el) {
    const sub = STATE.opSubTab;
    el.innerHTML = `
      <div class="subtabs">
        ${[["pegawai", "Data Pegawai & ID Card"], ["akun", "User & Password"], ["item", "Item Operasional Akunting"]].map(([k, l]) =>
          `<button class="subtab ${sub === k ? "active" : ""}" data-osub="${k}">${l}</button>`).join("")}
      </div>
      <div id="op-body"></div>
    `;
    el.querySelectorAll("[data-osub]").forEach((b) => b.onclick = () => { STATE.opSubTab = b.dataset.osub; renderOperator(el); });
    const body = $("#op-body");

    if (sub === "pegawai") {
      body.innerHTML = `
        <div class="card">
          <div class="card-header"><h3 class="card-title">${ic("users")} Pegawai, Tukang, Peladen, Supir &amp; Supplier</h3><button class="btn btn-sm btn-primary" id="emp-add">${ic("plus")} Tambah</button></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>NIK / Nama</th><th>Jabatan</th><th>Kontak</th><th>Upah</th><th>Aksi</th></tr></thead>
            <tbody>${STATE.employees.map((e) => `
              <tr>
                <td><strong>${esc(e.nama)}</strong><div style="font-size:11px;color:var(--text-muted);">${esc(e.nik)}</div></td>
                <td><span class="badge badge-accent">${esc(e.jabatan)}</span></td>
                <td>${esc(e.hp || "-")}</td>
                <td>${rp(e.upahHarian || 0)} (${esc(e.tipeUpah || "HARIAN")})</td>
                <td><button class="btn btn-sm" data-idcard="${esc(e.id)}">${ic("qr")} Kartu ID</button></td>
              </tr>`).join("")}
            </tbody>
          </table></div>
        </div>`;
      $("#emp-add").onclick = () => {
        openModal("Tambah Pegawai / Tukang / Supir", `
          <div class="grid-2">
            <div class="field"><label>Nama Lengkap</label><input class="input" id="ea-nama" /></div>
            <div class="field"><label>NIK / Kode</label><input class="input" id="ea-nik" value="ARF-0${STATE.employees.length + 1}" /></div>
            <div class="field"><label>Jabatan</label><select class="select" id="ea-jab"><option>Tukang</option><option>Supir</option><option>Peladen</option><option>Supplier</option><option>Akunting</option><option>Operator</option></select></div>
            <div class="field"><label>No. HP / WA</label><input class="input" id="ea-hp" /></div>
            <div class="field"><label>Upah Harian / Dasar (Rp)</label><input class="input" id="ea-upah" type="number" value="100000" /></div>
            <div class="field"><label>Skema Upah</label><select class="select" id="ea-sk"><option>HARIAN</option><option>BORONGAN</option><option>BULANAN</option></select></div>
          </div>
        `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-primary" id="ea-save">Simpan</button>`);
        $("#ea-save").onclick = async () => {
          await DB.upsertItem("employees", { id: Utils.uid("EMP"), nik: $("#ea-nik").value, nama: $("#ea-nama").value.trim(), jabatan: $("#ea-jab").value, hp: Utils.normalizePhone($("#ea-hp").value), upahHarian: Number($("#ea-upah").value || 0), tipeUpah: $("#ea-sk").value, status: "AKTIF", tanggalMasuk: Utils.todayInput() }, STATE.user?.role);
          closeModal(); await refreshAll(true);
        };
      };
      body.querySelectorAll("[data-idcard]").forEach((b) => b.onclick = () => openEmployeeIdCardModal(STATE.employees.find((x) => x.id === b.dataset.idcard)));
    }

    if (sub === "akun") {
      const isAdmin = STATE.user?.role === "ADMIN";
      body.innerHTML = `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Kelola Akun Login (${isAdmin ? "Semua Role" : "Kecuali Admin"})</h3><button class="btn btn-sm btn-primary" id="usr-add">${ic("plus")} Buat User</button></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Username</th><th>Nama</th><th>Role</th><th>Jabatan</th><th>Aksi</th></tr></thead>
            <tbody>${STATE.users.map((u) => `
              <tr>
                <td><strong>${esc(u.username)}</strong></td>
                <td>${esc(u.nama)}</td>
                <td><span class="badge badge-info">${esc(u.role)}</span></td>
                <td>${esc(u.jabatan || "-")}</td>
                <td>${(!isAdmin && u.role === "ADMIN") ? `<span style="font-size:11px;color:var(--text-soft);">Dilindungi</span>` : `<button class="btn btn-sm btn-danger" data-delu="${esc(u.id)}">${ic("trash")}</button>`}</td>
              </tr>`).join("")}
            </tbody>
          </table></div>
        </div>`;
      $("#usr-add").onclick = () => {
        openModal("Buat Akun Login Baru", `
          <div class="grid-2">
            <div class="field"><label>Username</label><input class="input" id="ua-user" /></div>
            <div class="field"><label>Password</label><input class="input" id="ua-pass" type="password" /></div>
            <div class="field"><label>Role</label><select class="select" id="ua-role">${isAdmin ? `<option>ADMIN</option>` : ""}<option>AKUNTING</option><option>OPERATOR</option><option>STAF</option></select></div>
            <div class="field"><label>Tautkan Pegawai</label><select class="select" id="ua-emp">${STATE.employees.map((e) => `<option value="${esc(e.id)}">${esc(e.nama)} (${esc(e.jabatan)})</option>`).join("")}</select></div>
          </div>
        `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-primary" id="ua-save">Buat Akun</button>`, "modal-sm");
        $("#ua-save").onclick = async () => {
          const emp = STATE.employees.find((e) => e.id === $("#ua-emp").value);
          const pw = $("#ua-pass").value;
          if (!$("#ua-user").value.trim() || pw.length < 4) return Utils.toast("Username & password minimal 4 karakter.", "warn");
          const h = await Utils.sha256(pw);
          await DB.upsertItem("users", { id: Utils.uid("USR"), username: $("#ua-user").value.trim().toLowerCase(), passwordHash: h, nama: emp?.nama || $("#ua-user").value, role: $("#ua-role").value, employeeId: emp?.id || "", jabatan: emp?.jabatan || "", aktif: true }, STATE.user?.role);
          closeModal(); await refreshAll(true);
        };
      };
      body.querySelectorAll("[data-delu]").forEach((b) => b.onclick = async () => {
        if (!confirm("Hapus user ini?")) return;
        await DB.deleteItem("users", b.dataset.delu, STATE.user?.role);
        await refreshAll(true);
      });
    }

    if (sub === "item") {
      body.innerHTML = `
        <div class="card">
          <div class="card-header"><h3 class="card-title">Item Operasional Tambahan untuk Akunting</h3><button class="btn btn-sm btn-primary" id="ci-add">${ic("plus")} Tambah Item</button></div>
          <div class="table-wrap"><table class="data-table">
            <thead><tr><th>Nama Item</th><th>Jenis</th><th>Keterangan</th><th></th></tr></thead>
            <tbody>${STATE.custom_items.map((c) => `<tr><td><strong>${esc(c.nama)}</strong></td><td><span class="badge ${c.jenis === "MASUK" ? "badge-success" : "badge-warn"}">${esc(c.jenis)}</span></td><td>${esc(c.keterangan || "-")}</td><td><button class="btn btn-sm btn-icon btn-danger" data-delci="${esc(c.id)}">${ic("trash")}</button></td></tr>`).join("")}</tbody>
          </table></div>
        </div>`;
      $("#ci-add").onclick = () => {
        openModal("Tambah Item Rutin / Biaya Operasional", `
          <div class="field"><label>Nama Item (mis. Uang Konsumsi, Ongkos Bongkar)</label><input class="input" id="ci-nama" /></div>
          <div class="field"><label>Jenis</label><select class="select" id="ci-jns"><option value="KELUAR">Pengeluaran</option><option value="MASUK">Pemasukan</option></select></div>
          <div class="field"><label>Keterangan</label><input class="input" id="ci-ket" /></div>
        `, `<button class="btn" data-close-modal>Batal</button><button class="btn btn-primary" id="ci-save">Simpan</button>`, "modal-sm");
        $("#ci-save").onclick = async () => {
          await DB.upsertItem("custom_items", { id: Utils.uid("CST"), nama: $("#ci-nama").value.trim(), jenis: $("#ci-jns").value, keterangan: $("#ci-ket").value.trim() }, STATE.user?.role);
          closeModal(); await refreshAll(true);
        };
      };
      body.querySelectorAll("[data-delci]").forEach((b) => b.onclick = async () => {
        await DB.deleteItem("custom_items", b.dataset.delci, STATE.user?.role);
        await refreshAll(true);
      });
    }
  }

  function openEmployeeIdCardModal(emp) {
    if (!emp) return;
    const html = `
      <div class="idcard-preview">
        <div class="idcard-head">
          <div style="font-size:15px;font-weight:800;">${esc(STATE.settings.namaUsaha)}</div>
          <div style="font-size:11px;opacity:0.85;">KARTU IDENTITAS PEGAWAI</div>
        </div>
        <div class="idcard-body">
          <div style="font-size:17px;font-weight:800;">${esc(emp.nama)}</div>
          <div style="margin:6px 0;"><span class="badge badge-accent">${esc(emp.jabatan)}</span></div>
          <div style="font-size:12px;color:#475569;margin-bottom:10px;">NIK: ${esc(emp.nik)} • WA: ${esc(emp.hp || "-")}</div>
          <div style="display:flex;justify-content:center;margin-bottom:6px;">${QRBarcode.renderQRSVG(emp.nik + "|" + emp.nama, 92)}</div>
          ${QRBarcode.renderBarcodeSVG(emp.nik, 190, 32)}
        </div>
      </div>`;
    openModal("Kartu Pegawai Siap Cetak", html, `<button class="btn btn-primary" id="print-idc">${ic("print")} Cetak ID Card PDF</button>`, "modal-sm");
    $("#print-idc").onclick = () => {
      const pr = $("#print-root"); pr.className = ""; pr.innerHTML = `<div style="padding:20px;">${html}</div>`; window.print();
    };
  }

  /* ===================== 9. STAF (SUPIR / TUKANG / PELADEN) ===================== */
  function renderStaff(el) {
    const uid = STATE.user?.employeeId;
    const myTasks = STATE.orders.filter((o) => o.statusKirim !== "DIBATALKAN" && (STATE.user?.role === "ADMIN" || !o.supirId || o.supirId === uid));
    const myPay = STATE.payroll.filter((p) => STATE.user?.role === "ADMIN" || p.employeeId === uid);
    el.innerHTML = `
      <div class="grid-2">
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">${ic("truck")} Tugas Pengantaran &amp; Konfirmasi COD / Cash</h3>
          ${myTasks.length ? myTasks.map((o) => `
            <div class="callout" style="margin-bottom:10px;">
              <strong>${esc(o.invoice)} — ${esc(o.customerNama)}</strong><br/>
              <small>${esc(o.customerAlamat)} • ${rp(o.total)} (${esc(o.metodeBayar)})</small><br/>
              <div style="margin-top:8px;display:flex;gap:6px;flex-wrap:wrap;">
                <span class="badge ${o.statusBayar === "LUNAS" ? "badge-success" : "badge-warn"}">${esc(o.statusBayar)}</span>
                <span class="badge badge-info">${esc(o.statusKirim)}</span>
                ${o.statusBayar !== "LUNAS" ? `<button class="btn btn-sm btn-success" data-stpaid="${esc(o.id)}">Terima Uang &amp; Selesai</button>` : (o.statusKirim !== "SELESAI" ? `<button class="btn btn-sm btn-primary" data-stdone="${esc(o.id)}">Konfirmasi Selesai</button>` : "")}
              </div>
            </div>
          `).join("") : `<div class="empty-state">Tidak ada tugas aktif.</div>`}
        </div>
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">${ic("money")} Gaji &amp; Ongkos Proyek Saya</h3>
          ${myPay.length ? myPay.map((py) => `
            <div class="callout" style="margin-bottom:10px;display:flex;justify-content:space-between;align-items:center;gap:8px;flex-wrap:wrap;">
              <div><strong>${esc(py.tipe)} (${esc(py.periode)})</strong><div style="font-size:12px;color:var(--text-muted);">${esc(py.keterangan || "")}</div><strong style="color:var(--accent);">${rp(py.nominal)}</strong></div>
              <div style="display:flex;gap:6px;align-items:center;"><span class="badge ${py.statusBayar === "LUNAS" ? "badge-success" : "badge-warn"}">${esc(py.statusBayar)}</span><button class="btn btn-sm btn-icon" data-stslip="${esc(py.id)}">${ic("print")}</button></div>
            </div>
          `).join("") : `<div class="empty-state">Belum ada riwayat gaji tercatat.</div>`}
        </div>
      </div>
    `;
    el.querySelectorAll("[data-stpaid]").forEach((b) => b.onclick = async () => {
      if (!confirm("Konfirmasi uang COD/Cash sudah diterima & pekerjaan selesai?")) return;
      await DB.confirmOrder({ orderId: b.dataset.stpaid, markPaid: true, markDone: true, actorName: STATE.user?.nama });
      await refreshAll(true);
    });
    el.querySelectorAll("[data-stdone]").forEach((b) => b.onclick = async () => {
      await DB.confirmOrder({ orderId: b.dataset.stdone, markDone: true, actorName: STATE.user?.nama });
      await refreshAll(true);
    });
    el.querySelectorAll("[data-stslip]").forEach((b) => b.onclick = () => printPayslip(STATE.payroll.find((x) => x.id === b.dataset.stslip)));
  }

  /* ===================== 10. PENGATURAN ADMIN ===================== */
  function renderSettings(el) {
    const s = STATE.settings;
    const sub = STATE.setSubTab;
    el.innerHTML = `
      <div class="subtabs">
        ${[["usaha", "Identitas Usaha & Rekening"], ["tema", "10 Tema Tampilan"], ["db", "Database & Validasi"], ["backup", "Backup & Hapus Data"]].map(([k, l]) =>
          `<button class="subtab ${sub === k ? "active" : ""}" data-ssub="${k}">${l}</button>`).join("")}
      </div>
      <div id="set-body"></div>
    `;
    el.querySelectorAll("[data-ssub]").forEach((b) => b.onclick = () => { STATE.setSubTab = b.dataset.ssub; renderSettings(el); });
    const body = $("#set-body");

    if (sub === "usaha") {
      body.innerHTML = `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:12px;">Profil Usaha, Rekening, QRIS &amp; Logo</h3>
          <div class="grid-2">
            <div class="field"><label>Nama Usaha</label><input class="input" id="st-nama" value="${esc(s.namaUsaha)}" /></div>
            <div class="field"><label>No. Izin Usaha (NIB/SIUP)</label><input class="input" id="st-izin" value="${esc(s.noIzin || "")}" /></div>
            <div class="field"><label>Tagline</label><input class="input" id="st-tag" value="${esc(s.tagline || "")}" /></div>
            <div class="field"><label>No. WhatsApp Perusahaan (62...)</label><input class="input" id="st-wa" value="${esc(s.teleponWa || "")}" /></div>
            <div class="field"><label>Bank</label><input class="input" id="st-bnk" value="${esc(s.bankNama || "")}" /></div>
            <div class="field"><label>No. Rekening</label><input class="input" id="st-rek" value="${esc(s.bankRekening || "")}" /></div>
            <div class="field"><label>Atas Nama Rekening</label><input class="input" id="st-an" value="${esc(s.bankAtasNama || "")}" /></div>
            <div class="field"><label>Koordinat Toko (Lat, Lng)</label><input class="input" id="st-geo" value="${s.lat}, ${s.lng}" /></div>
            <div class="field"><label>Upload Logo Usaha</label><input class="input" id="st-logo" type="file" accept="image/*" /></div>
            <div class="field"><label>Upload Gambar QRIS Perusahaan</label><input class="input" id="st-qris" type="file" accept="image/*" /></div>
          </div>
          <div class="field"><label>Alamat Lengkap</label><textarea class="textarea" id="st-alm">${esc(s.alamat || "")}</textarea></div>
          <button class="btn btn-primary" id="st-save">${ic("check")} Simpan Pengaturan Usaha</button>
        </div>`;
      let logoUp = s.logoDataUrl || "", qrisUp = s.qrisDataUrl || "";
      $("#st-logo").onchange = async (e) => { if (e.target.files[0]) logoUp = await Utils.fileToDataUrl(e.target.files[0], 400, 0.85); };
      $("#st-qris").onchange = async (e) => { if (e.target.files[0]) qrisUp = await Utils.fileToDataUrl(e.target.files[0], 600, 0.9); };
      $("#st-save").onclick = async () => {
        const g = Utils.parseCoords($("#st-geo").value) || { lat: s.lat, lng: s.lng };
        await DB.saveSettings({
          namaUsaha: $("#st-nama").value.trim(), noIzin: $("#st-izin").value.trim(), tagline: $("#st-tag").value.trim(),
          teleponWa: Utils.normalizePhone($("#st-wa").value), bankNama: $("#st-bnk").value.trim(),
          bankRekening: $("#st-rek").value.trim(), bankAtasNama: $("#st-an").value.trim(),
          alamat: $("#st-alm").value.trim(), lat: g.lat, lng: g.lng, logoDataUrl: logoUp, qrisDataUrl: qrisUp
        });
        await refreshAll(true);
      };
    }

    if (sub === "tema") {
      body.innerHTML = `<div class="card"><h3 class="card-title" style="margin-bottom:12px;">10 Pilihan Tema Windows 11 Minimalis &amp; Bunga Abstrak</h3>
        <div class="theme-grid">${(window.THEME_LIST || []).map((t) => `
          <button class="theme-card ${s.theme === t.id ? "active" : ""}" data-stheme="${t.id}">
            <div class="theme-swatch" style="background:linear-gradient(135deg,${t.swatches[0]},${t.swatches[1]}33);">${t.swatches.map((c) => `<span class="swatch-dot" style="background:${c};"></span>`).join("")}</div>
            <div class="theme-info"><div class="theme-name">${esc(t.name)}</div><div class="theme-desc">${esc(t.desc)}</div></div>
          </button>`).join("")}
        </div></div>`;
      body.querySelectorAll("[data-stheme]").forEach((b) => b.onclick = async () => {
        applyTheme(b.dataset.stheme);
        await DB.saveSettings({ theme: b.dataset.stheme });
        renderSettings(el);
        Utils.toast("Tema disimpan & disinkronkan!", "success");
      });
    }

    if (sub === "db") {
      body.innerHTML = `
        <div class="card">
          <h3 class="card-title" style="margin-bottom:10px;">Database Cloud, Teks Validasi Kuitansi &amp; Template WA</h3>
          <div class="callout info" style="margin-bottom:12px;">Mode aktif saat ini: <strong>${esc(DB.getConn().mode.toUpperCase())}</strong> &nbsp; <button class="btn btn-sm btn-primary" id="db-open-wiz">Ubah Koneksi Drive / Firebase</button></div>
          <div class="field"><label>Teks Kuitansi VALID</label><input class="input" id="vt-ok" value="${esc(s.validReceiptText || "")}" /></div>
          <div class="field"><label>Teks Kuitansi INVALID</label><input class="input" id="vt-no" value="${esc(s.invalidReceiptText || "")}" /></div>
          <div class="field"><label>URL Publik GitHub Pages (opsional untuk link QR kuitansi)</label><input class="input" id="vt-url" value="${esc(s.publicBaseUrl || "")}" placeholder="https://username.github.io/arefa-mebel" /></div>
          <div class="field"><label>Template Pesan WA Kuitansi</label><textarea class="textarea" id="vt-wa" style="min-height:140px;">${esc(s.waReceiptTemplate || window.APP_CONFIG.WHATSAPP.RECEIPT_TEMPLATE)}</textarea></div>
          <button class="btn btn-primary" id="vt-save">${ic("check")} Simpan Pengaturan</button>
        </div>`;
      $("#db-open-wiz").onclick = () => openSetupWizard(false);
      $("#vt-save").onclick = async () => {
        await DB.saveSettings({ validReceiptText: $("#vt-ok").value, invalidReceiptText: $("#vt-no").value, publicBaseUrl: $("#vt-url").value.trim(), waReceiptTemplate: $("#vt-wa").value });
        await refreshAll(true);
      };
    }

    if (sub === "backup") {
      body.innerHTML = `
        <div class="grid-2">
          <div class="card">
            <h3 class="card-title" style="margin-bottom:8px;">Backup &amp; Restore Database (JSON)</h3>
            <p style="font-size:12.5px;color:var(--text-muted);">Unduh salinan penuh semua tabel data atau pulihkan kembali kapan saja.</p>
            <div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:12px;">
              <button class="btn btn-primary" id="bk-export">${ic("download")} Unduh Backup JSON</button>
              <button class="btn" id="bk-import">Restore JSON</button>
            </div>
          </div>
          <div class="card" style="border-color:var(--danger);">
            <h3 class="card-title" style="color:var(--danger);margin-bottom:8px;">Zona Berbahaya — Hapus / Reset Data</h3>
            <p style="font-size:12.5px;color:var(--text-muted);">Wajib memasukkan password Admin dan mengetik <strong>HAPUS</strong> untuk konfirmasi.</p>
            <div class="field"><label>Password Admin</label><input class="input" id="rs-pass" type="password" /></div>
            <div class="field"><label>Ketik: HAPUS</label><input class="input" id="rs-confirm" /></div>
            <button class="btn btn-danger" id="rs-btn">${ic("trash")} Reset Semua Data</button>
          </div>
        </div>`;
      $("#bk-export").onclick = async () => {
        const snap = await DB.backupAll();
        Utils.downloadBlob(new Blob([JSON.stringify(snap, null, 2)], { type: "application/json" }), `backup-arefa-${Utils.todayInput()}.json`);
        Utils.toast("Backup JSON berhasil diunduh.", "success");
      };
      $("#bk-import").onclick = () => $("#file-restore-input").click();
      $("#rs-btn").onclick = async () => {
        if ($("#rs-confirm").value.trim() !== "HAPUS") return Utils.toast("Ketik tepat: HAPUS", "warn");
        try {
          await DB.resetAll($("#rs-pass").value, true);
          Utils.toast("Seluruh data berhasil direset ke kondisi awal.", "success");
          await refreshAll(false);
        } catch (e) { Utils.toast(e.message, "error"); }
      };
    }
  }

  /* ===================== PRINT HELPERS (PDF / THERMAL) ===================== */
  function printCatalogBrochure() {
    const pr = $("#print-root"); pr.className = "";
    pr.innerHTML = `
      <div style="text-align:center;border-bottom:2px solid #1c2738;padding-bottom:10px;margin-bottom:14px;">
        <h2 style="margin:0;">KATALOG PRODUK — ${esc(STATE.settings.namaUsaha)}</h2>
        <div>${esc(STATE.settings.alamat)} • WA: ${esc(STATE.settings.teleponWa)} • ${esc(STATE.settings.noIzin || "")}</div>
      </div>
      <div class="print-grid-catalog">
        ${STATE.products.map((p) => `
          <div class="print-cat-card">
            <div style="text-align:center;height:110px;display:flex;align-items:center;justify-content:center;">${p.gambarUrl ? `<img src="${esc(p.gambarUrl)}" style="max-height:105px;max-width:100%;" />` : window.getProductSVG(p.svgKey)}</div>
            <strong style="display:block;font-size:12.5px;margin-top:6px;">${esc(p.nama)}</strong>
            <div style="font-size:11px;color:#555;">${esc(p.dimensi || "")}</div>
            <div style="font-size:14px;font-weight:800;margin-top:4px;">${rp(p.hargaJual)} / ${esc(p.satuan)}</div>
          </div>`).join("")}
      </div>`;
    window.print();
  }

  function printReceipt(order, thermal) {
    const pr = $("#print-root"); pr.className = thermal ? "thermal" : "";
    pr.innerHTML = `
      <div style="text-align:center;border-bottom:1px dashed #333;padding-bottom:8px;margin-bottom:8px;">
        <strong style="font-size:${thermal ? "14px" : "18px"};">${esc(STATE.settings.namaUsaha)}</strong><br/>
        <span>${esc(STATE.settings.alamat)}</span><br/>
        <span>WA: ${esc(STATE.settings.teleponWa)}</span>
      </div>
      <div>Invoice: <strong>${esc(order.invoice)}</strong><br/>Tgl: ${Utils.fmtDate(order.tanggal, true)}<br/>Pembeli: ${esc(order.customerNama)}<br/>Metode: ${esc(order.metodeBayar)} (${esc(order.statusBayar)})</div>
      <table><thead><tr><th>Item</th><th>Qty</th><th>Total</th></tr></thead><tbody>
        ${(order.items || []).map((i) => `<tr><td>${esc(i.nama)}</td><td>${i.qty}</td><td>${rp(i.subtotal)}</td></tr>`).join("")}
      </tbody></table>
      <div style="text-align:right;">Ongkir: ${rp(order.ongkir || 0)}<br/><strong style="font-size:15px;">TOTAL: ${rp(order.total)}</strong></div>
      <div style="text-align:center;margin-top:10px;">${QRBarcode.renderQRSVG(Utils.getValidationUrl(order.invoice, STATE.settings), 92)}<br/><small>${esc(order.invoice)}</small></div>
    `;
    window.print();
  }

  function printMonthlyReport() {
    const pr = $("#print-root"); pr.className = "";
    const masuk = STATE.finance.filter((f) => f.tipe === "MASUK").reduce((s, f) => s + Number(f.nominal || 0), 0);
    const keluar = STATE.finance.filter((f) => f.tipe === "KELUAR" || f.tipe === "PEMBELIAN").reduce((s, f) => s + Number(f.nominal || 0), 0);
    pr.innerHTML = `
      <div style="border-bottom:2px solid #1c2738;padding-bottom:10px;margin-bottom:12px;">
        <h2 style="margin:0;">LAPORAN KEUANGAN &amp; PENJUALAN — ${esc(STATE.settings.namaUsaha)}</h2>
        <div>Dicetak: ${Utils.fmtDate(new Date().toISOString(), true)} • ${esc(STATE.settings.alamat)}</div>
      </div>
      <div><strong>Total Pemasukan:</strong> ${rp(masuk)} &nbsp;|&nbsp; <strong>Total Pengeluaran &amp; Pembelian:</strong> ${rp(keluar)} &nbsp;|&nbsp; <strong>Selisih Bersih:</strong> ${rp(masuk - keluar)}</div>
      <h3>Rekap Buku Kas</h3>
      <table><thead><tr><th>Tanggal</th><th>Tipe</th><th>Kategori</th><th>Nominal</th><th>Keterangan</th></tr></thead><tbody>
        ${STATE.finance.map((f) => `<tr><td>${Utils.fmtDate(f.tanggal)}</td><td>${esc(f.tipe)}</td><td>${esc(f.kategori)}</td><td>${rp(f.nominal)}</td><td>${esc(f.keterangan || "")}</td></tr>`).join("")}
      </tbody></table>
      <h3>Rekap Data Nasabah &amp; Penjualan</h3>
      <table><thead><tr><th>Invoice</th><th>Nasabah</th><th>HP</th><th>Total</th><th>Status</th></tr></thead><tbody>
        ${STATE.orders.map((o) => `<tr><td>${esc(o.invoice)}</td><td>${esc(o.customerNama)}</td><td>${esc(o.customerHp)}</td><td>${rp(o.total)}</td><td>${esc(o.statusBayar)}</td></tr>`).join("")}
      </tbody></table>
    `;
    window.print();
  }

  function printPayslip(py) {
    if (!py) return;
    const pr = $("#print-root"); pr.className = "";
    pr.innerHTML = `
      <div style="max-width:480px;margin:20px auto;border:1px solid #333;padding:20px;">
        <h3 style="margin:0;">SLIP GAJI — ${esc(STATE.settings.namaUsaha)}</h3>
        <hr/>
        <div>Nama: <strong>${esc(py.nama)}</strong> (${esc(py.jabatan)})</div>
        <div>Periode: ${esc(py.periode)} • Tipe: ${esc(py.tipe)}</div>
        <div>Keterangan: ${esc(py.keterangan || "-")}</div>
        <div style="font-size:18px;font-weight:800;margin:14px 0;">TOTAL DITERIMA: ${rp(py.nominal)}</div>
        <div>Status: <strong>${esc(py.statusBayar)}</strong></div>
      </div>`;
    window.print();
  }

  /* ===================== BOOTSTRAP ===================== */
  async function init() {
    applyTheme(localStorage.getItem("arefa_theme") || window.APP_CONFIG.STORE_DEFAULTS.theme);
    STATE.cart = await IDB.getCart();
    try { STATE.user = JSON.parse(localStorage.getItem(SESSION_KEY) || "null"); } catch (_) {}

    // Restore backup file input
    $("#file-restore-input").onchange = async (e) => {
      const f = e.target.files[0]; if (!f) return;
      try {
        const json = JSON.parse(await f.text());
        await DB.restoreAll(json);
        await refreshAll(true);
      } catch (err) { Utils.toast("File backup tidak valid: " + err.message, "error"); }
    };

    // Tutup modal klik area luar
    $("#modal-backdrop").onclick = (e) => { if (e.target.id === "modal-backdrop") closeModal(); };

    // Monitor Online/Offline
    window.addEventListener("online", () => { updateDbPill(); refreshAll(true); });
    window.addEventListener("offline", updateDbPill);

    // Sync antar tab browser
    if ("BroadcastChannel" in window) {
      STATE.bgChannel = new BroadcastChannel("arefa_sync_bus");
    }

    // Daftarkan Service Worker PWA & background sync tick
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
      navigator.serviceWorker.addEventListener("message", (ev) => {
        if (ev.data?.type === "BG_SYNC_TICK" && DB.isOnline()) refreshAll(false);
      });
    }

    // Polling latar belakang seamless
    const ms = Number(window.APP_CONFIG.BACKGROUND_SYNC_MS || 45000);
    STATE.pollTimer = setInterval(() => {
      if (DB.isOnline() && document.visibilityState === "visible" && DB.getConn().mode !== "ask") {
        refreshAll(false);
      }
    }, ms);

    // Deteksi hash / link validasi QR (?cek=INV-...)
    const urlHash = (window.location.hash || "").replace("#", "");
    const hasCek = new URLSearchParams(window.location.search).has("cek");
    STATE.tab = hasCek ? "validasi" : (urlHash || "katalog");

    updateBranding();
    renderNav();

    // Tampilkan Setup Awal bila mode masih "ask"
    if (DB.getConn().mode === "ask") {
      await refreshAll(false);
      openSetupWizard(true);
    } else {
      await refreshAll(false);
    }
  }

  document.addEventListener("DOMContentLoaded", init);
})();

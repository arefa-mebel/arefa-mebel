/**
 * =====================================================================
 *  UTILITIES — Format, SHA-256, Haversine Maps, Toast, Tactile Sound,
 *  WhatsApp Multi-Provider API, High-Res Canvas Receipt & Share Poster
 * =====================================================================
 */

window.Utils = (function () {
  function fmtRp(n) {
    const val = Math.round(Number(n) || 0);
    return "Rp " + val.toLocaleString("id-ID");
  }

  function fmtNum(n) {
    return (Number(n) || 0).toLocaleString("id-ID");
  }

  function fmtDate(iso, withTime = false) {
    if (!iso) return "-";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return String(iso);
    const opts = { day: "2-digit", month: "short", year: "numeric" };
    if (withTime) { opts.hour = "2-digit"; opts.minute = "2-digit"; }
    return d.toLocaleDateString("id-ID", opts);
  }

  function esc(str) {
    return String(str == null ? "" : str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function uid(prefix = "ID") {
    return prefix + "-" + Date.now().toString(36).toUpperCase() + "-" + Math.random().toString(36).slice(2, 6).toUpperCase();
  }

  function todayInput() {
    return new Date().toISOString().slice(0, 10);
  }

  // SHA-256 via Web Crypto API (fallback deterministic hash for non-HTTPS file:// preview)
  async function sha256(text) {
    const s = String(text || "");
    if (window.crypto && window.crypto.subtle) {
      const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));
      return Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
    // Simple non-crypto fallback only for local insecure testing
    let h1 = 0xdeadbeef ^ s.length, h2 = 0x41c6ce57 ^ s.length;
    for (let i = 0; i < s.length; i++) {
      const ch = s.charCodeAt(i);
      h1 = Math.imul(h1 ^ ch, 2654435761);
      h2 = Math.imul(h2 ^ ch, 1597334677);
    }
    h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
    h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
    return (h2 >>> 0).toString(16).padStart(8, "0") + (h1 >>> 0).toString(16).padStart(8, "0") + "fallback";
  }

  function shortChecksum(str) {
    let h = 2166136261;
    const s = String(str || "");
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return (h >>> 0).toString(16).toUpperCase().padStart(8, "0");
  }

  // Haversine Distance (km) between two GPS points
  function haversineKm(lat1, lng1, lat2, lng2) {
    const a = Number(lat1), b = Number(lng1), c = Number(lat2), d = Number(lng2);
    if ([a, b, c, d].some((v) => isNaN(v))) return 0;
    const R = 6371;
    const dLat = ((c - a) * Math.PI) / 180;
    const dLng = ((d - b) * Math.PI) / 180;
    const x =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((a * Math.PI) / 180) * Math.cos((c * Math.PI) / 180) *
      Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Math.round(R * 2 * Math.atan2(Math.sqrt(x), Math.sqrt(1 - x)) * 10) / 10;
  }

  // Parse Google Maps URL or raw "-8.62, 116.25" text
  function parseCoords(input) {
    const s = String(input || "").trim();
    if (!s) return null;
    const mAt = s.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (mAt) return { lat: parseFloat(mAt[1]), lng: parseFloat(mAt[2]) };
    const mQ = s.match(/[?&](?:q|ll|query)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
    if (mQ) return { lat: parseFloat(mQ[1]), lng: parseFloat(mQ[2]) };
    const mPlain = s.match(/^(-?\d+\.?\d*)\s*[,;\s]\s*(-?\d+\.?\d*)$/);
    if (mPlain) return { lat: parseFloat(mPlain[1]), lng: parseFloat(mPlain[2]) };
    return null;
  }

  function calcOngkir(jarakKm, subtotal, settings) {
    const minFree = Number(settings.gratisOngkirMinBelanja || 0);
    if (minFree > 0 && subtotal >= minFree) return 0;
    const dasar = Number(settings.ongkirDasar || 0);
    const perKm = Number(settings.ongkirPerKm || 0);
    const dist = Math.max(0, Number(jarakKm || 0));
    return Math.round((dasar + dist * perKm) / 1000) * 1000;
  }

  function normalizePhone(hp) {
    let digits = String(hp || "").replace(/\D/g, "");
    if (!digits) return "";
    if (digits.startsWith("0")) digits = "62" + digits.slice(1);
    else if (!digits.startsWith("62") && digits.length >= 9) digits = "62" + digits;
    return digits;
  }

  // Tactile Audio + Haptic feedback
  let _audioCtx = null;
  function tactile(kind = "tap") {
    try {
      if (navigator.vibrate) navigator.vibrate(kind === "success" ? [15, 25, 18] : 10);
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      if (!_audioCtx) _audioCtx = new Ctx();
      if (_audioCtx.state === "suspended") _audioCtx.resume().catch(() => {});
      const osc = _audioCtx.createOscillator();
      const gain = _audioCtx.createGain();
      osc.type = "sine";
      osc.frequency.value = kind === "success" ? 720 : kind === "error" ? 240 : 520;
      gain.gain.setValueAtTime(0.025, _audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.0001, _audioCtx.currentTime + 0.08);
      osc.connect(gain);
      gain.connect(_audioCtx.destination);
      osc.start();
      osc.stop(_audioCtx.currentTime + 0.09);
    } catch (_) {}
  }

  // Toast notifications
  function toast(msg, type = "info", duration = 3400) {
    const wrap = document.getElementById("toast-container");
    if (!wrap) return;
    const el = document.createElement("div");
    el.className = "toast " + type;
    el.innerHTML = `<span>${esc(msg)}</span>`;
    wrap.appendChild(el);
    if (type === "success") tactile("success");
    else if (type === "error") tactile("error");
    setTimeout(() => {
      el.style.opacity = "0";
      el.style.transform = "translateX(14px)";
      el.style.transition = "180ms ease";
      setTimeout(() => el.remove(), 200);
    }, duration);
  }

  function formatWaTemplate(template, vars) {
    return String(template || "").replace(/\{(\w+)\}/g, (_, k) => (vars[k] !== undefined ? vars[k] : ""));
  }

  function getValidationUrl(invoice, settings) {
    const base = (settings && settings.publicBaseUrl)
      ? settings.publicBaseUrl.replace(/\/$/, "")
      : (window.location.origin + window.location.pathname).replace(/index\.html$/, "").replace(/\/$/, "");
    return `${base}/index.html?cek=${encodeURIComponent(invoice)}#validasi`;
  }

  function buildReceiptWaText(order, settings) {
    const waCfg = (window.APP_CONFIG && window.APP_CONFIG.WHATSAPP) || {};
    const tpl = (settings && settings.waReceiptTemplate) || waCfg.RECEIPT_TEMPLATE || "";
    const itemsText = (order.items || [])
      .map((i) => `• ${i.nama} (${i.qty}x ${fmtRp(i.hargaJual)}) = ${fmtRp(i.subtotal)}`)
      .join("\n");
    const rekText = order.metodeBayar === "TRANSFER"
      ? `🏦 Transfer ke: *${settings.bankNama || ""}* ${settings.bankRekening || ""} a.n. ${settings.bankAtasNama || ""}`
      : (order.metodeBayar === "QRIS" ? "📱 Pembayaran via *QRIS Perusahaan*" : "");
    return formatWaTemplate(tpl, {
      toko: settings.namaUsaha || "Arefa Mebel",
      invoice: order.invoice || order.id,
      tanggal: fmtDate(order.tanggal, true),
      nama: order.customerNama || "Pelanggan",
      hp: order.customerHp || "-",
      items: itemsText,
      subtotal: fmtRp(order.subtotal),
      ongkir: order.ongkir > 0 ? fmtRp(order.ongkir) : "Gratis / Ambil di Toko",
      total: fmtRp(order.total),
      metode: order.metodeBayar || "COD",
      status: String(order.statusBayar || "").replace(/_/g, " "),
      alamat: order.customerAlamat || "-",
      link_validasi: getValidationUrl(order.invoice || order.id, settings),
      rekening: rekText
    });
  }

  // Send WA via configured API gateway or wa.me fallback
  async function sendWhatsAppMessage(targetHp, text, imageUrl = "") {
    const phone = normalizePhone(targetHp);
    if (!phone) return { ok: false, error: "Nomor WhatsApp tidak valid." };
    const cfg = (window.APP_CONFIG && window.APP_CONFIG.WHATSAPP) || { PROVIDER: "wa_me" };
    const provider = String(cfg.PROVIDER || "wa_me").toLowerCase();

    if (provider === "wa_me" || !cfg.API_TOKEN) {
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      return { ok: true, mode: "wa_me" };
    }

    try {
      let res;
      if (provider === "fonnte") {
        const fd = new FormData();
        fd.append("target", phone);
        fd.append("message", text);
        if (imageUrl) fd.append("url", imageUrl);
        res = await fetch(cfg.API_URL || "https://api.fonnte.com/send", {
          method: "POST",
          headers: { Authorization: cfg.API_TOKEN },
          body: fd
        });
      } else if (provider === "wablas") {
        res = await fetch(cfg.API_URL, {
          method: "POST",
          headers: { Authorization: cfg.API_TOKEN, "Content-Type": "application/json" },
          body: JSON.stringify({ phone, message: text, image: imageUrl || undefined })
        });
      } else if (provider === "waha") {
        res = await fetch(cfg.API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", "X-Api-Key": cfg.API_TOKEN },
          body: JSON.stringify({ chatId: phone + "@c.us", text, session: "default" })
        });
      } else {
        res = await fetch(cfg.API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json", Authorization: "Bearer " + cfg.API_TOKEN },
          body: JSON.stringify({ to: phone, message: text, imageUrl, sender: cfg.SENDER })
        });
      }
      const data = await res.text();
      return { ok: res.ok, mode: provider, response: data };
    } catch (err) {
      // Graceful fallback to wa.me
      window.open(`https://wa.me/${phone}?text=${encodeURIComponent(text)}`, "_blank", "noopener");
      return { ok: true, mode: "wa_me_fallback", note: String(err.message || err) };
    }
  }

  function loadImage(src) {
    return new Promise((resolve) => {
      if (!src) return resolve(null);
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  function svgToImage(svgString) {
    return new Promise((resolve) => {
      const blob = new Blob([svgString], { type: "image/svg+xml;charset=utf-8" });
      const url = URL.createObjectURL(blob);
      const img = new Image();
      img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(null); };
      img.src = url;
    });
  }

  function wrapText(ctx, text, maxWidth) {
    const words = String(text || "").split(/\s+/);
    const lines = [];
    let cur = "";
    for (const w of words) {
      const test = cur ? cur + " " + w : w;
      if (ctx.measureText(test).width > maxWidth && cur) {
        lines.push(cur);
        cur = w;
      } else {
        cur = test;
      }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  // HIGH-RES CANVAS RECEIPT PNG (Signed by Accounting + QR + Code39 Barcode)
  async function generateReceiptCanvas(order, settings) {
    const items = order.items || [];
    const W = 820;
    const itemRowsH = Math.max(1, items.length) * 42;
    const H = 760 + itemRowsH;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Background crisp paper
    ctx.fillStyle = "#fffdf9";
    ctx.fillRect(0, 0, W, H);

    // Subtle botanical corner wash
    ctx.fillStyle = "rgba(180, 128, 82, 0.06)";
    ctx.beginPath(); ctx.arc(W - 40, 40, 180, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(40, H - 40, 160, 0, Math.PI * 2); ctx.fill();

    // Luxury top header bar
    const hdrGrad = ctx.createLinearGradient(0, 0, W, 148);
    hdrGrad.addColorStop(0, "#1c2738");
    hdrGrad.addColorStop(1, "#5c3923");
    ctx.fillStyle = hdrGrad;
    ctx.fillRect(0, 0, W, 148);

    // Gold accent stripe
    ctx.fillStyle = "#d8ad5d";
    ctx.fillRect(0, 148, W, 6);

    // Logo
    const logoImg = await loadImage(settings.logoDataUrl || "./icons/icon-192.png");
    if (logoImg) {
      ctx.save();
      ctx.beginPath(); ctx.roundRect(38, 30, 86, 86, 18); ctx.clip();
      ctx.drawImage(logoImg, 38, 30, 86, 86);
      ctx.restore();
    }

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 30px Segoe UI, sans-serif";
    ctx.fillText(settings.namaUsaha || "Arefa Mebel", 142, 62);
    ctx.fillStyle = "#f2dfb7";
    ctx.font = "15px Segoe UI, sans-serif";
    ctx.fillText(settings.tagline || "Kayu Galam & Furniture Kayu Berkualitas", 142, 86);
    ctx.fillStyle = "#d7dce4";
    ctx.font = "13px Segoe UI, sans-serif";
    ctx.fillText(`${settings.alamat || ""}  •  WA: ${settings.teleponWa || ""}`, 142, 109);
    ctx.fillText(`Izin Usaha: ${settings.noIzin || "-"}`, 142, 128);

    // Title & Invoice Pill
    ctx.fillStyle = "#1c2738";
    ctx.font = "bold 24px Segoe UI, sans-serif";
    ctx.fillText("KUITANSI PEMBAYARAN RESMI", 40, 198);

    const statusStr = String(order.statusBayar || "MENUNGGU_BAYAR").replace(/_/g, " ");
    const isPaid = order.statusBayar === "LUNAS";
    ctx.fillStyle = isPaid ? "#0f766e" : (order.statusBayar === "BATAL" ? "#b91c1c" : "#b45309");
    ctx.beginPath(); ctx.roundRect(W - 245, 170, 205, 38, 19); ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = "bold 14px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(statusStr, W - 142.5, 194);
    ctx.textAlign = "left";

    // Meta Grid
    ctx.fillStyle = "#f4efe8";
    ctx.beginPath(); ctx.roundRect(40, 220, W - 80, 104, 12); ctx.fill();
    ctx.strokeStyle = "#e2d6c5"; ctx.lineWidth = 1; ctx.stroke();

    ctx.fillStyle = "#6b5e51"; ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText("NO. INVOICE", 58, 246);
    ctx.fillText("TANGGAL", 310, 246);
    ctx.fillText("METODE BAYAR", 560, 246);
    ctx.fillStyle = "#1c2738"; ctx.font = "bold 15px Segoe UI, sans-serif";
    ctx.fillText(order.invoice || order.id, 58, 267);
    ctx.fillText(fmtDate(order.tanggal, true), 310, 267);
    ctx.fillText(order.metodeBayar || "COD", 560, 267);

    ctx.fillStyle = "#6b5e51"; ctx.font = "bold 12px Segoe UI, sans-serif";
    ctx.fillText("PELANGGAN / NASABAH", 58, 294);
    ctx.fillText("ALAMAT PENGANTARAN", 310, 294);
    ctx.fillStyle = "#1c2738"; ctx.font = "14px Segoe UI, sans-serif";
    ctx.fillText(`${order.customerNama || "-"} (${order.customerHp || "-"})`, 58, 313);
    const addrShort = String(order.customerAlamat || "-").slice(0, 52);
    ctx.fillText(addrShort + (order.jarakKm > 0 ? ` (${order.jarakKm} km)` : ""), 310, 313);

    // Table Header
    let y = 348;
    ctx.fillStyle = "#1c2738";
    ctx.beginPath(); ctx.roundRect(40, y, W - 80, 36, 8); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 13px Segoe UI, sans-serif";
    ctx.fillText("PRODUK / BARANG", 56, y + 23);
    ctx.fillText("QTY", 470, y + 23);
    ctx.fillText("HARGA", 540, y + 23);
    ctx.textAlign = "right";
    ctx.fillText("SUBTOTAL", W - 56, y + 23);
    ctx.textAlign = "left";
    y += 38;

    items.forEach((it, idx) => {
      if (idx % 2 === 1) {
        ctx.fillStyle = "#faf6f0";
        ctx.fillRect(40, y, W - 80, 40);
      }
      ctx.fillStyle = "#1f2937"; ctx.font = "bold 14px Segoe UI, sans-serif";
      ctx.fillText(String(it.nama || "").slice(0, 42), 56, y + 25);
      ctx.font = "14px Segoe UI, sans-serif";
      ctx.fillText(`${it.qty} ${it.satuan || ""}`, 470, y + 25);
      ctx.fillText(fmtRp(it.hargaJual), 540, y + 25);
      ctx.textAlign = "right";
      ctx.font = "bold 14px Segoe UI, sans-serif";
      ctx.fillText(fmtRp(it.subtotal), W - 56, y + 25);
      ctx.textAlign = "left";
      ctx.strokeStyle = "#e7dfd3"; ctx.beginPath(); ctx.moveTo(40, y + 40); ctx.lineTo(W - 40, y + 40); ctx.stroke();
      y += 42;
    });

    // Totals Box
    y += 18;
    ctx.fillStyle = "#4b5563"; ctx.font = "15px Segoe UI, sans-serif";
    ctx.fillText("Subtotal Barang", 460, y + 18);
    ctx.textAlign = "right"; ctx.fillText(fmtRp(order.subtotal), W - 56, y + 18); ctx.textAlign = "left";
    y += 28;
    ctx.fillText(`Ongkir / Pengantaran${order.jarakKm > 0 ? ` (${order.jarakKm} km)` : ""}`, 460, y + 18);
    ctx.textAlign = "right"; ctx.fillText(order.ongkir > 0 ? fmtRp(order.ongkir) : "Gratis", W - 56, y + 18); ctx.textAlign = "left";
    y += 30;
    ctx.fillStyle = "#1c2738";
    ctx.beginPath(); ctx.roundRect(444, y, W - 484, 48, 10); ctx.fill();
    ctx.fillStyle = "#f2dfb7"; ctx.font = "bold 15px Segoe UI, sans-serif";
    ctx.fillText("TOTAL BAYAR", 462, y + 30);
    ctx.textAlign = "right"; ctx.fillStyle = "#fff"; ctx.font = "bold 20px Segoe UI, sans-serif";
    ctx.fillText(fmtRp(order.total), W - 56, y + 31); ctx.textAlign = "left";

    // QR Code + Barcode + Digital Signature Row
    const footerY = y + 76;
    const qrVal = getValidationUrl(order.invoice || order.id, settings);
    if (window.QRBarcode) {
      ctx.fillStyle = "#ffffff";
      ctx.strokeStyle = "#d5c7b2"; ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.roundRect(40, footerY, 138, 138, 10); ctx.fill(); ctx.stroke();
      window.QRBarcode.drawQROnCanvas(ctx, qrVal.length <= 130 ? qrVal : (order.invoice + "|" + (order.checksum || "")), 49, footerY + 9, 120);

      // Code 39 Barcode beside QR
      ctx.fillStyle = "#475569"; ctx.font = "bold 11px Segoe UI, sans-serif";
      ctx.fillText("SCAN VALIDASI KUITANSI", 198, footerY + 20);
      window.QRBarcode.drawBarcodeOnCanvas(ctx, order.invoice || order.id, 198, footerY + 30, 270, 56, "#1c2738");
      ctx.fillStyle = "#1c2738"; ctx.font = "bold 13px monospace";
      ctx.fillText(order.invoice || order.id, 198, footerY + 104);
      ctx.fillStyle = "#64748b"; ctx.font = "11px Segoe UI, sans-serif";
      ctx.fillText("Checksum: " + (order.checksum || shortChecksum(order.invoice)), 198, footerY + 124);
    }

    // Accounting Digital Signature Box
    ctx.textAlign = "center";
    ctx.fillStyle = "#475569"; ctx.font = "13px Segoe UI, sans-serif";
    ctx.fillText("Disahkan Oleh Bagian Keuangan,", W - 155, footerY + 20);
    if (settings.ttdAkuntingDataUrl) {
      const sigImg = await loadImage(settings.ttdAkuntingDataUrl);
      if (sigImg) ctx.drawImage(sigImg, W - 245, footerY + 26, 180, 74);
    } else {
      ctx.fillStyle = "#0f766e"; ctx.font = "italic bold 22px Georgia, serif";
      ctx.fillText("TTD Digital Sah", W - 155, footerY + 72);
    }
    ctx.strokeStyle = "#94a3b8"; ctx.beginPath(); ctx.moveTo(W - 255, footerY + 108); ctx.lineTo(W - 55, footerY + 108); ctx.stroke();
    ctx.fillStyle = "#1c2738"; ctx.font = "bold 13px Segoe UI, sans-serif";
    ctx.fillText(settings.namaAkunting || "Akunting " + (settings.namaUsaha || ""), W - 155, footerY + 126);
    ctx.textAlign = "left";

    // Bottom legal note
    ctx.fillStyle = "#6b7280"; ctx.font = "11.5px Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText("Dokumen ini diterbitkan otomatis secara digital dan dapat divalidasi melalui fitur Validasi Kuitansi di aplikasi.", W / 2, H - 28);
    ctx.textAlign = "left";

    return canvas;
  }

  // HIGH-RES PRODUCT SHARE POSTER PNG (for WA Status / Facebook / IG / Chat)
  async function generateProductPosterCanvas(product, settings) {
    const W = 900, H = 1080;
    const canvas = document.createElement("canvas");
    canvas.width = W; canvas.height = H;
    const ctx = canvas.getContext("2d");

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#fdf8f2");
    bg.addColorStop(0.55, "#f5ece3");
    bg.addColorStop(1, "#ece3dc");
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

    // Subtle decorative floral circles
    ctx.fillStyle = "rgba(182, 122, 76, 0.12)";
    ctx.beginPath(); ctx.arc(820, 120, 220, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(159, 62, 82, 0.08)";
    ctx.beginPath(); ctx.arc(90, 960, 250, 0, Math.PI * 2); ctx.fill();

    // Header
    ctx.fillStyle = "#1c2738";
    ctx.beginPath(); ctx.roundRect(44, 42, W - 88, 108, 22); ctx.fill();
    const logoImg = await loadImage(settings.logoDataUrl || "./icons/icon-192.png");
    if (logoImg) {
      ctx.save(); ctx.beginPath(); ctx.roundRect(66, 58, 76, 76, 16); ctx.clip();
      ctx.drawImage(logoImg, 66, 58, 76, 76); ctx.restore();
    }
    ctx.fillStyle = "#fff"; ctx.font = "bold 32px Segoe UI, sans-serif";
    ctx.fillText(settings.namaUsaha || "Arefa Mebel", 162, 92);
    ctx.fillStyle = "#f2dfb7"; ctx.font = "18px Segoe UI, sans-serif";
    ctx.fillText(settings.tagline || "Kayu Galam & Furniture Kayu Berkualitas", 162, 122);

    // Product Image Frame
    ctx.fillStyle = "#ffffff";
    ctx.beginPath(); ctx.roundRect(44, 180, W - 88, 520, 26); ctx.fill();
    ctx.strokeStyle = "rgba(28,39,56,0.1)"; ctx.lineWidth = 2; ctx.stroke();

    let prodImg = product.gambarUrl ? await loadImage(product.gambarUrl) : null;
    if (!prodImg && window.getProductSVG) {
      prodImg = await svgToImage(window.getProductSVG(product.svgKey || "galam"));
    }
    if (prodImg) {
      ctx.save(); ctx.beginPath(); ctx.roundRect(56, 192, W - 112, 496, 20); ctx.clip();
      const ratio = Math.min((W - 140) / prodImg.width, 460 / prodImg.height);
      const dw = prodImg.width * ratio, dh = prodImg.height * ratio;
      ctx.drawImage(prodImg, (W - dw) / 2, 192 + (496 - dh) / 2, dw, dh);
      ctx.restore();
    }

    // Category pill
    ctx.fillStyle = "#9f3e52";
    ctx.beginPath(); ctx.roundRect(68, 208, 210, 40, 20); ctx.fill();
    ctx.fillStyle = "#fff"; ctx.font = "bold 17px Segoe UI, sans-serif";
    ctx.textAlign = "center"; ctx.fillText(String(product.kategori || "KAYU").toUpperCase(), 173, 234); ctx.textAlign = "left";

    // Product Title & Description
    ctx.fillStyle = "#1c2738"; ctx.font = "bold 36px Segoe UI, sans-serif";
    const titleLines = wrapText(ctx, product.nama, W - 108).slice(0, 2);
    let ty = 758;
    titleLines.forEach((ln) => { ctx.fillText(ln, 54, ty); ty += 44; });

    ctx.fillStyle = "#4b5563"; ctx.font = "21px Segoe UI, sans-serif";
    const descLines = wrapText(ctx, product.deskripsi || "", W - 108).slice(0, 3);
    ty += 6;
    descLines.forEach((ln) => { ctx.fillText(ln, 54, ty); ty += 30; });

    // Price & CTA Footer
    ctx.fillStyle = "#1c2738";
    ctx.beginPath(); ctx.roundRect(44, H - 156, W - 88, 112, 22); ctx.fill();
    ctx.fillStyle = "#f2dfb7"; ctx.font = "bold 18px Segoe UI, sans-serif";
    ctx.fillText(`HARGA PER ${String(product.satuan || "UNIT").toUpperCase()}`, 76, H - 112);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 40px Segoe UI, sans-serif";
    ctx.fillText(fmtRp(product.hargaJual), 76, H - 68);

    ctx.textAlign = "right";
    ctx.fillStyle = "#34d399"; ctx.font = "bold 20px Segoe UI, sans-serif";
    ctx.fillText(`Stok Tersedia: ${product.stok || 0}`, W - 76, H - 106);
    ctx.fillStyle = "#ffffff"; ctx.font = "bold 22px Segoe UI, sans-serif";
    ctx.fillText(`WA: ${settings.teleponWa || ""}`, W - 76, H - 68);
    ctx.textAlign = "left";

    return canvas;
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCSV(rows, filename) {
    if (!rows || rows.length === 0) return toast("Tidak ada data untuk diekspor.", "warn");
    const keys = Object.keys(rows[0]);
    const escCsv = (v) => `"${String(v == null ? "" : v).replace(/"/g, '""')}"`;
    const csv = [keys.join(","), ...rows.map((r) => keys.map((k) => escCsv(r[k])).join(","))].join("\r\n");
    downloadBlob(new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" }), filename);
  }

  function fileToDataUrl(file, maxDim = 900, quality = 0.82) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file."));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => resolve(reader.result);
        img.onload = () => {
          let w = img.width, h = img.height;
          if (w > maxDim || h > maxDim) {
            const s = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * s); h = Math.round(h * s);
          }
          const c = document.createElement("canvas");
          c.width = w; c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  return {
    fmtRp, fmtNum, fmtDate, esc, uid, todayInput, sha256, shortChecksum,
    haversineKm, parseCoords, calcOngkir, normalizePhone,
    tactile, toast, formatWaTemplate, getValidationUrl, buildReceiptWaText,
    sendWhatsAppMessage, generateReceiptCanvas, generateProductPosterCanvas,
    downloadBlob, exportCSV, fileToDataUrl
  };
})();

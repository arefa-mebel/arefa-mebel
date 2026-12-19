/**
 * =====================================================================
 *  ENGINE ANALISIS PORTOFOLIO AI (Lokal + Opsional Google Gemini API)
 *  & LIVE SCORE SEPAK BOLA ASIA / EROPA + PROBABILITAS POISSON (%)
 * =====================================================================
 */

window.AIEngine = (function () {
  function analyzePortfolio(state) {
    const products = state.products || [];
    const orders = (state.orders || []).filter((o) => o.statusKirim !== "DIBATALKAN");
    const finance = state.finance || [];

    // Hitung unit terjual & omzet riil per produk
    const soldMap = {};
    products.forEach((p) => { soldMap[p.id] = { qty: Number(p.terjual || 0), omzet: 0, laba: 0, p }; });
    orders.forEach((o) => {
      (o.items || []).forEach((it) => {
        if (!soldMap[it.productId]) return;
        soldMap[it.productId].omzet += Number(it.subtotal || 0);
        soldMap[it.productId].laba += (Number(it.hargaJual || 0) - Number(it.hargaModal || 0)) * Number(it.qty || 0);
      });
    });

    const ranked = Object.values(soldMap).sort((a, b) => b.qty - a.qty);
    const topSellers = ranked.slice(0, 4);
    const slowMovers = [...ranked].reverse().slice(0, 4);
    const lowStock = products.filter((p) => Number(p.stok || 0) <= Number(p.minStok || 3));
    const bestMargin = [...products]
      .map((p) => ({
        p,
        marginPct: p.hargaJual > 0 ? Math.round(((p.hargaJual - p.hargaModal) / p.hargaJual) * 100) : 0
      }))
      .sort((a, b) => b.marginPct - a.marginPct)
      .slice(0, 3);

    const totalOmzet = orders.reduce((s, o) => s + Number(o.total || 0), 0);
    const totalMasuk = finance.filter((f) => f.tipe === "MASUK").reduce((s, f) => s + Number(f.nominal || 0), 0);
    const totalKeluar = finance.filter((f) => f.tipe === "KELUAR" || f.tipe === "PEMBELIAN").reduce((s, f) => s + Number(f.nominal || 0), 0);

    const recommendations = [];
    if (topSellers[0]) {
      recommendations.push(`Fokus stok & promosi bundling pada produk terlaris **${topSellers[0].p.nama}** (${topSellers[0].qty} terjual). Paketkan dengan produk pendukung (misal kayu galam + kusen/pintu).`);
    }
    if (lowStock.length > 0) {
      recommendations.push(`Prioritas restock segera: ${lowStock.slice(0, 3).map((p) => `${p.nama} (sisa ${p.stok})`).join(", ")} agar tidak kehilangan pesanan proyek.`);
    }
    if (slowMovers[0] && slowMovers[0].qty < 5) {
      recommendations.push(`Produk kurang diminati: **${slowMovers[0].p.nama}**. Pertimbangkan promo potongan harga 5–8%, skema kredit ringan, atau tampilkan poster katalog ke status WhatsApp & Facebook.`);
    }
    if (bestMargin[0]) {
      recommendations.push(`Peluang margin tertinggi ada pada **${bestMargin[0].p.nama}** (±${bestMargin[0].marginPct}%). Ekspansi penawaran ke segmen villa, kafe, perumahan baru, dan kontraktor lokal.`);
    }
    if (totalOmzet > 0 && totalKeluar / Math.max(1, totalMasuk) > 0.7) {
      recommendations.push("Rasio pengeluaran cukup tinggi dibanding kas masuk. Evaluasi efisiensi BBM armada, negosiasi harga kayu galam langsung dari supplier, dan percepat penagihan piutang.");
    } else {
      recommendations.push("Arus kas operasional sehat! Anda dapat memperluas variasi produk seperti gazebo ukuran custom 3×3m, pintu minimalis duco, atau kitchen set kayu solid.");
    }

    return { topSellers, slowMovers, lowStock, bestMargin, recommendations };
  }

  async function askGeminiInsight(state, localSummary) {
    const aiCfg = (window.APP_CONFIG && window.APP_CONFIG.AI) || {};
    if (!aiCfg.GEMINI_API_KEY) {
      throw new Error("GEMINI_API_KEY belum diisi di file config.js. Sementara itu, Analisis AI Lokal sudah aktif otomatis.");
    }
    const model = aiCfg.GEMINI_MODEL || "gemini-2.0-flash";
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(aiCfg.GEMINI_API_KEY)}`;
    const prompt = `Anda adalah konsultan bisnis kayu galam & furniture di Lombok Tengah. Berikan analisis tajam & 5 saran ekspansi konkret berbahasa Indonesia berdasarkan data ringkas usaha berikut:\n` +
      `- Produk terlaris: ${localSummary.topSellers.map((x) => `${x.p.nama} (${x.qty} unit)`).join(", ")}\n` +
      `- Kurang laku: ${localSummary.slowMovers.map((x) => `${x.p.nama} (${x.qty} unit)`).join(", ")}\n` +
      `- Margin tertinggi: ${localSummary.bestMargin.map((x) => `${x.p.nama} (${x.marginPct}%)`).join(", ")}\n` +
      `- Stok kritis: ${localSummary.lowStock.map((p) => `${p.nama} (${p.stok})`).join(", ") || "Tidak ada"}\n` +
      `- Total pesanan tercatat: ${(state.orders || []).length}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] })
    });
    const data = await res.json();
    const txt = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!txt) throw new Error(data?.error?.message || "Respon Gemini kosong.");
    return txt;
  }

  return { analyzePortfolio, askGeminiInsight };
})();

window.SportsEngine = (function () {
  // Poisson Win/Draw/Away probability calculator
  function poissonPmf(k, lambda) {
    let fact = 1;
    for (let i = 2; i <= k; i++) fact *= i;
    return (Math.pow(lambda, k) * Math.exp(-lambda)) / fact;
  }

  function predictMatch(homeRating, awayRating, homeGoals = 0, awayGoals = 0, isLive = false) {
    // Baseline expected goals with home advantage
    const diff = (homeRating - awayRating) / 14;
    let xgH = Math.max(0.45, Math.min(3.4, 1.52 + diff * 0.85));
    let xgA = Math.max(0.35, Math.min(3.1, 1.16 - diff * 0.78));

    // If match is live, adjust remaining expected goals proportionally
    const factor = isLive ? 0.45 : 1.0;
    const remH = xgH * factor;
    const remA = xgA * factor;

    let pH = 0, pD = 0, pA = 0;
    let bestScore = "1-1", bestProb = 0;
    for (let h = 0; h <= 6; h++) {
      for (let a = 0; a <= 6; a++) {
        const pr = poissonPmf(h, remH) * poissonPmf(a, remA);
        const fh = homeGoals + h, fa = awayGoals + a;
        if (fh > fa) pH += pr;
        else if (fh === fa) pD += pr;
        else pA += pr;
        if (pr > bestProb) { bestProb = pr; bestScore = `${fh}-${fa}`; }
      }
    }
    const tot = pH + pD + pA || 1;
    return {
      homePct: Math.round((pH / tot) * 100),
      drawPct: Math.round((pD / tot) * 100),
      awayPct: Math.max(0, 100 - Math.round((pH / tot) * 100) - Math.round((pD / tot) * 100)),
      xgHome: xgH.toFixed(2),
      xgAway: xgA.toFixed(2),
      predictedScore: bestScore
    };
  }

  const DEMO_MATCHES = [
    { id: "M1", region: "EROPA", league: "Premier League", status: "LIVE 64'", isLive: true, home: "Arsenal", away: "Liverpool", hs: 2, as: 1, hr: 88, ar: 89, formH: "W-W-D-W-W", formA: "W-W-W-D-W", note: "Tempo tinggi; Arsenal unggul penguasaan bola di kandang." },
    { id: "M2", region: "EROPA", league: "La Liga", status: "LIVE 52'", isLive: true, home: "Real Madrid", away: "Barcelona", hs: 1, as: 1, hr: 91, ar: 89, formH: "W-W-W-W-D", formA: "W-W-L-W-W", note: "El Clasico ketat; transisi serangan balik kedua tim berbahaya." },
    { id: "M3", region: "EROPA", league: "Serie A", status: "20:45 CET", isLive: false, home: "Inter Milan", away: "AC Milan", hs: 0, as: 0, hr: 86, ar: 82, formH: "W-D-W-W-W", formA: "W-L-W-D-W", note: "Lini belakang Inter sangat solid di lima laga terakhir." },
    { id: "M4", region: "EROPA", league: "Bundesliga", status: "FT", isLive: false, home: "Bayern Munich", away: "Dortmund", hs: 3, as: 1, hr: 90, ar: 84, formH: "W-W-W-D-W", formA: "L-W-W-D-W", note: "Bayern mendominasi peluang emas di kotak penalti." },
    { id: "M5", region: "ASIA", league: "Liga 1 Indonesia", status: "LIVE 71'", isLive: true, home: "Persib Bandung", away: "Persija Jakarta", hs: 2, as: 0, hr: 79, ar: 77, formH: "W-W-D-W-W", formA: "D-W-L-W-D", note: "Dukungan penuh stadion & pressing cepat mengangkat peluang tuan rumah." },
    { id: "M6", region: "ASIA", league: "Liga 1 Indonesia", status: "19:30 WITA", isLive: false, home: "Bali United", away: "Persebaya", hs: 0, as: 0, hr: 77, ar: 76, formH: "W-D-W-L-W", formA: "W-W-D-W-L", note: "Pertemuan seimbang; bola mati berpotensi jadi pembeda." },
    { id: "M7", region: "ASIA", league: "AFC Champions League", status: "LIVE 38'", isLive: true, home: "Al-Hilal", away: "Yokohama F. Marinos", hs: 1, as: 0, hr: 85, ar: 78, formH: "W-W-W-W-W", formA: "W-D-W-L-W", note: "Kualitas lini depan tuan rumah memberi keunggulan xG signifikan." },
    { id: "M8", region: "ASIA", league: "Kualifikasi Asia", status: "20:00 WITA", isLive: false, home: "Indonesia", away: "Vietnam", hs: 0, as: 0, hr: 75, ar: 72, formH: "W-D-W-W-L", formA: "L-D-W-L-D", note: "Keunggulan kandang & progres skuad memberi peluang lebih baik bagi Indonesia." }
  ];

  async function fetchMatches() {
    const cfg = (window.APP_CONFIG && window.APP_CONFIG.SPORTS) || { PROVIDER: "demo" };
    if (cfg.PROVIDER === "api-football" && cfg.FOOTBALL_API_KEY) {
      try {
        const res = await fetch(`${cfg.API_FOOTBALL_HOST || "https://v3.football.api-sports.io"}/fixtures?live=all`, {
          headers: { "x-apisports-key": cfg.FOOTBALL_API_KEY }
        });
        const j = await res.json();
        const items = (j.response || []).slice(0, 16).map((m) => {
          const region = /AFC|Indonesia|Japan|Korea|Saudi|Qatar|Thailand|Vietnam|Asia/i.test(m.league.country + " " + m.league.name) ? "ASIA" : "EROPA";
          return {
            id: String(m.fixture.id),
            region,
            league: m.league.name,
            status: m.fixture.status.elapsed ? `LIVE ${m.fixture.status.elapsed}'` : m.fixture.status.short,
            isLive: ["1H", "2H", "HT", "ET"].includes(m.fixture.status.short),
            home: m.teams.home.name,
            away: m.teams.away.name,
            hs: Number(m.goals.home || 0),
            as: Number(m.goals.away || 0),
            hr: 78 + (m.goals.home || 0) * 3,
            ar: 76 + (m.goals.away || 0) * 3,
            formH: "Live Feed", formA: "Live Feed",
            note: `Stadion: ${m.fixture.venue?.name || "-"}`
          };
        });
        if (items.length > 0) return { mode: "live", matches: items };
      } catch (_) {}
    }
    return { mode: "demo", matches: DEMO_MATCHES };
  }

  return { fetchMatches, predictMatch };
})();

/**
 * =====================================================================
 *  GENERATOR QR CODE (ISO 18004, Byte Mode, EC-L, V1-V6) & CODE39 BARCODE
 *  100% Pure JavaScript — Tanpa CDN Eksternal!
 *  Dipakai di: Kuitansi PNG Canvas, Validasi Kuitansi, Kartu Pegawai, Print
 * =====================================================================
 */

(function (global) {
  // GF(256) exp/log tables with primitive polynomial 0x11d
  const EXP = new Uint8Array(512);
  const LOG = new Uint8Array(256);
  let x = 1;
  for (let i = 0; i < 255; i++) {
    EXP[i] = x;
    LOG[x] = i;
    x <<= 1;
    if (x & 0x100) x ^= 0x11d;
  }
  for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];

  function gfMul(a, b) {
    return (a === 0 || b === 0) ? 0 : EXP[LOG[a] + LOG[b]];
  }

  function rsGeneratorPoly(ecLen) {
    let poly = [1];
    for (let i = 0; i < ecLen; i++) {
      const next = new Array(poly.length + 1).fill(0);
      const factor = EXP[i];
      for (let j = 0; j < poly.length; j++) {
        next[j] ^= poly[j];
        next[j + 1] ^= gfMul(poly[j], factor);
      }
      poly = next;
    }
    return poly;
  }

  function rsRemainder(data, ecLen) {
    const gen = rsGeneratorPoly(ecLen);
    const res = new Uint8Array(ecLen);
    for (let i = 0; i < data.length; i++) {
      const factor = data[i] ^ res[0];
      for (let j = 0; j < ecLen - 1; j++) res[j] = res[j + 1];
      res[ecLen - 1] = 0;
      if (factor !== 0) {
        for (let j = 0; j < ecLen; j++) res[j] ^= gfMul(gen[j + 1], factor);
      }
    }
    return Array.from(res);
  }

  // ISO 18004 EC-L version specs (V1..V6)
  const VERSIONS = [
    null,
    { ver: 1, size: 21, totalData: 19,  ecPerBlk: 7,  blocks: [19],     align: [] },
    { ver: 2, size: 25, totalData: 34,  ecPerBlk: 10, blocks: [34],     align: [6, 18] },
    { ver: 3, size: 29, totalData: 55,  ecPerBlk: 15, blocks: [55],     align: [6, 22] },
    { ver: 4, size: 33, totalData: 80,  ecPerBlk: 20, blocks: [80],     align: [6, 26] },
    { ver: 5, size: 37, totalData: 108, ecPerBlk: 26, blocks: [108],    align: [6, 30] },
    { ver: 6, size: 41, totalData: 136, ecPerBlk: 18, blocks: [68, 68], align: [6, 34] }
  ];

  // Verified BCH(15,5) format bits for EC-L (01), masks 0..7
  const FORMAT_L = [0x77c4, 0x72f3, 0x7daa, 0x789d, 0x662f, 0x6318, 0x6c41, 0x6976];

  function toUtf8Bytes(str) {
    return Array.from(new TextEncoder().encode(String(str || "")));
  }

  function encodeQRMatrix(text) {
    let bytes = toUtf8Bytes(text);
    // Max V6-L byte mode payload is 134 bytes; trim gracefully if extremely long
    if (bytes.length > 134) bytes = bytes.slice(0, 134);

    let spec = null;
    for (let v = 1; v < VERSIONS.length; v++) {
      // 4 bit mode + 8 bit len + data*8 <= totalData*8
      if (12 + bytes.length * 8 <= VERSIONS[v].totalData * 8) {
        spec = VERSIONS[v];
        break;
      }
    }
    if (!spec) spec = VERSIONS[6];

    // Bit buffer
    const bits = [];
    const pushBits = (val, len) => {
      for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1);
    };
    pushBits(0b0100, 4); // Byte mode
    pushBits(bytes.length, 8);
    for (const b of bytes) pushBits(b, 8);

    const maxBits = spec.totalData * 8;
    const term = Math.min(4, maxBits - bits.length);
    for (let i = 0; i < term; i++) bits.push(0);
    while (bits.length % 8 !== 0) bits.push(0);

    const codewords = [];
    for (let i = 0; i < bits.length; i += 8) {
      let v = 0;
      for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j];
      codewords.push(v);
    }
    const padBytes = [0xec, 0x11];
    let p = 0;
    while (codewords.length < spec.totalData) {
      codewords.push(padBytes[p % 2]);
      p++;
    }

    // Split blocks & compute RS EC
    const dataBlocks = [];
    const ecBlocks = [];
    let offset = 0;
    for (const blen of spec.blocks) {
      const slice = codewords.slice(offset, offset + blen);
      offset += blen;
      dataBlocks.push(slice);
      ecBlocks.push(rsRemainder(slice, spec.ecPerBlk));
    }

    // Interleave
    const finalBytes = [];
    const maxDataLen = Math.max(...dataBlocks.map((b) => b.length));
    for (let i = 0; i < maxDataLen; i++) {
      for (const blk of dataBlocks) if (i < blk.length) finalBytes.push(blk[i]);
    }
    for (let i = 0; i < spec.ecPerBlk; i++) {
      for (const blk of ecBlocks) if (i < blk.length) finalBytes.push(blk[i]);
    }

    const size = spec.size;
    const mat = Array.from({ length: size }, () => Array(size).fill(0));
    const isFunc = Array.from({ length: size }, () => Array(size).fill(false));

    const setMod = (r, c, val, fn = true) => {
      if (r < 0 || r >= size || c < 0 || c >= size) return;
      mat[r][c] = val ? 1 : 0;
      if (fn) isFunc[r][c] = true;
    };

    // Finder patterns + separators
    const drawFinder = (r0, c0) => {
      for (let r = -1; r <= 7; r++) {
        for (let c = -1; c <= 7; c++) {
          const rr = r0 + r, cc = c0 + c;
          if (rr < 0 || rr >= size || cc < 0 || cc >= size) continue;
          const inOuter = (r >= 0 && r <= 6 && c >= 0 && c <= 6);
          const onBorder = (r === 0 || r === 6 || c === 0 || c === 6);
          const inCore = (r >= 2 && r <= 4 && c >= 2 && c <= 4);
          setMod(rr, cc, inOuter && (onBorder || inCore), true);
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    // Alignment patterns
    const pos = spec.align;
    for (const ar of pos) {
      for (const ac of pos) {
        if ((ar === 6 && ac === 6) || (ar === 6 && ac === size - 7) || (ar === size - 7 && ac === 6)) continue;
        for (let dr = -2; dr <= 2; dr++) {
          for (let dc = -2; dc <= 2; dc++) {
            const dist = Math.max(Math.abs(dr), Math.abs(dc));
            setMod(ar + dr, ac + dc, dist === 2 || dist === 0, true);
          }
        }
      }
    }

    // Timing patterns
    for (let i = 8; i < size - 8; i++) {
      setMod(6, i, i % 2 === 0, true);
      setMod(i, 6, i % 2 === 0, true);
    }

    // Dark module + reserve format info
    setMod(size - 8, 8, 1, true);
    for (let i = 0; i < 9; i++) {
      if (!isFunc[8][i]) setMod(8, i, 0, true);
      if (!isFunc[i][8]) setMod(i, 8, 0, true);
    }
    for (let i = 0; i < 8; i++) {
      setMod(8, size - 1 - i, 0, true);
      setMod(size - 1 - i, 8, 0, true);
    }

    // Place data bits zig-zag
    const dataBits = [];
    for (const b of finalBytes) {
      for (let i = 7; i >= 0; i--) dataBits.push((b >> i) & 1);
    }
    let bi = 0;
    let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const r = upward ? (size - 1 - vert) : vert;
        for (let j = 0; j < 2; j++) {
          const c = right - j;
          if (!isFunc[r][c]) {
            mat[r][c] = bi < dataBits.length ? dataBits[bi++] : 0;
          }
        }
      }
      upward = !upward;
    }

    // Apply Mask 0 ((r+c)%2==0) — clean & pick best among 0..3 for crisp scannability
    const masks = [
      (r, c) => (r + c) % 2 === 0,
      (r) => r % 2 === 0,
      (r, c) => c % 3 === 0,
      (r, c) => (r + c) % 3 === 0
    ];
    let bestMask = 0, bestScore = Infinity, bestMat = null;

    for (let m = 0; m < masks.length; m++) {
      const test = mat.map((row) => row.slice());
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (!isFunc[r][c] && masks[m](r, c)) test[r][c] ^= 1;
        }
      }
      // Write format bits
      const fmt = FORMAT_L[m];
      for (let i = 0; i <= 5; i++) test[8][i] = (fmt >> (14 - i)) & 1;
      test[8][7] = (fmt >> 8) & 1;
      test[8][8] = (fmt >> 7) & 1;
      test[7][8] = (fmt >> 6) & 1;
      for (let i = 0; i <= 5; i++) test[5 - i][8] = (fmt >> i) & 1;
      for (let i = 0; i <= 7; i++) test[8][size - 1 - i] = (fmt >> i) & 1;
      for (let i = 0; i <= 6; i++) test[size - 1 - i][8] = (fmt >> (14 - i)) & 1;

      // Simple balance + run penalty
      let score = 0;
      for (let r = 0; r < size; r++) {
        let run = 1;
        for (let c = 1; c < size; c++) {
          if (test[r][c] === test[r][c - 1]) { run++; if (run === 5) score += 3; else if (run > 5) score += 1; }
          else run = 1;
        }
      }
      if (score < bestScore) { bestScore = score; bestMask = m; bestMat = test; }
    }
    return bestMat;
  }

  function renderQRSVG(text, sizePx = 140, fg = "#111827", bg = "#ffffff") {
    const m = encodeQRMatrix(text);
    const n = m.length;
    const quiet = 3;
    const total = n + quiet * 2;
    let paths = "";
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (m[r][c]) paths += `M${c + quiet},${r + quiet}h1v1h-1z`;
      }
    }
    return `<svg viewBox="0 0 ${total} ${total}" width="${sizePx}" height="${sizePx}" xmlns="http://www.w3.org/2000/svg" shape-rendering="crispEdges"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${paths}" fill="${fg}"/></svg>`;
  }

  function drawQROnCanvas(ctx, text, x, y, sizePx, fg = "#111827", bg = "#ffffff") {
    const m = encodeQRMatrix(text);
    const n = m.length;
    const quiet = 3;
    const total = n + quiet * 2;
    const cell = sizePx / total;
    ctx.fillStyle = bg;
    ctx.fillRect(x, y, sizePx, sizePx);
    ctx.fillStyle = fg;
    for (let r = 0; r < n; r++) {
      for (let c = 0; c < n; c++) {
        if (m[r][c]) {
          ctx.fillRect(
            Math.floor(x + (c + quiet) * cell),
            Math.floor(y + (r + quiet) * cell),
            Math.ceil(cell),
            Math.ceil(cell)
          );
        }
      }
    }
  }

  // Code 39 Barcode Map (n=narrow 1, w=wide 3; bars/spaces alternate starting bar)
  const C39 = {
    "0":"nnnwwnwnn","1":"wnnwnnnnw","2":"nnwwnnnnw","3":"wnwwnnnnn","4":"nnnwwnnnw",
    "5":"wnnwwnnnn","6":"nnwwwnnnn","7":"nnnwnnwnw","8":"wnnwnnwnn","9":"nnwwnnwnn",
    "A":"wnnnnwnnw","B":"nnwnnwnnw","C":"wnwnnwnnn","D":"nnnnwwnnw","E":"wnnnwwnnn",
    "F":"nnwnwwnnn","G":"nnnnnwwnw","H":"wnnnnwwnn","I":"nnwnnwwnn","J":"nnnnwwwnn",
    "K":"wnnnnnnww","L":"nnwnnnnww","M":"wnwnnnnwn","N":"nnnnwnnww","O":"wnnnwnnwn",
    "P":"nnwnwnnwn","Q":"nnnnnnwww","R":"wnnnnnwwn","S":"nnwnnnwwn","T":"nnnnwnwwn",
    "U":"wwnnnnnnw","V":"nwwnnnnnw","W":"wwwnnnnnn","X":"nwnnwnnnw","Y":"wwnnwnnnn",
    "Z":"nwwnwnnnn","-":"nwnnnnwnw",".":"wwnnnnwnn"," ":"nwwnnnwnn","$":"nwnwnwnnn",
    "/":"nwnwnnnwn","+":"nwnnnwnwn","%":"nnnwnwnwn","*":"nwnnwnwnn"
  };

  function sanitizeC39(str) {
    return String(str || "").toUpperCase().replace(/[^0-9A-Z\-. $/+%]/g, "-");
  }

  function encodeC39Pattern(text) {
    const clean = "*" + sanitizeC39(text) + "*";
    const bars = [];
    for (const ch of clean) {
      const pat = C39[ch] || C39["-"];
      for (let i = 0; i < 9; i++) {
        bars.push({ isBar: i % 2 === 0, w: pat[i] === "w" ? 3 : 1 });
      }
      bars.push({ isBar: false, w: 1 }); // inter-char gap
    }
    return bars;
  }

  function renderBarcodeSVG(text, widthPx = 220, heightPx = 44, fg = "#111827") {
    const bars = encodeC39Pattern(text);
    const totalUnits = bars.reduce((s, b) => s + b.w, 0);
    let pos = 0, rects = "";
    for (const b of bars) {
      if (b.isBar) rects += `<rect x="${pos}" y="0" width="${b.w}" height="100" fill="${fg}"/>`;
      pos += b.w;
    }
    return `<svg viewBox="0 0 ${totalUnits} 100" width="${widthPx}" height="${heightPx}" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg">${rects}</svg>`;
  }

  function drawBarcodeOnCanvas(ctx, text, x, y, widthPx, heightPx, fg = "#111827") {
    const bars = encodeC39Pattern(text);
    const totalUnits = bars.reduce((s, b) => s + b.w, 0);
    const unit = widthPx / totalUnits;
    let pos = 0;
    ctx.fillStyle = fg;
    for (const b of bars) {
      if (b.isBar) ctx.fillRect(x + pos * unit, y, Math.max(1, b.w * unit), heightPx);
      pos += b.w;
    }
  }

  global.QRBarcode = {
    encodeQRMatrix,
    renderQRSVG,
    drawQROnCanvas,
    renderBarcodeSVG,
    drawBarcodeOnCanvas
  };
})(window);

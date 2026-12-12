// ==========================================================================
// Rafeeq | رفيق - Offline Deterministic SVG QR Matrix Renderer
// ==========================================================================
window.RafeeqQR = {
  renderSVG: function(payload, size = 160) {
    // Deterministic 21x21 QR-like finder + data matrix encoded from payload hash
    const modules = 21;
    let hash = 2166136261;
    for (let i = 0; i < payload.length; i++) {
      hash ^= payload.charCodeAt(i);
      hash = (hash * 16777619) >>> 0;
    }

    const isFinder = (r, c) => {
      const inTopLeft = r < 7 && c < 7;
      const inTopRight = r < 7 && c >= modules - 7;
      const inBottomLeft = r >= modules - 7 && c < 7;
      return inTopLeft || inTopRight || inBottomLeft;
    };

    const finderCell = (r, c) => {
      const lr = r < 7 ? r : r - (modules - 7);
      const lc = c < 7 ? c : c - (modules - 7);
      if (lr === 0 || lr === 6 || lc === 0 || lc === 6) return true;
      if (lr >= 2 && lr <= 4 && lc >= 2 && lc <= 4) return true;
      return false;
    };

    let rects = "";
    for (let r = 0; r < modules; r++) {
      for (let c = 0; c < modules; c++) {
        let dark = false;
        if (isFinder(r, c)) {
          dark = finderCell(r, c);
        } else if (r === 6 || c === 6) {
          dark = (r + c) % 2 === 0;
        } else {
          const idx = r * modules + c;
          const charCode = payload.charCodeAt(idx % payload.length) || 42;
          const bit = ((hash >>> (idx % 24)) ^ (charCode * (r + 3) + c * 7)) & 1;
          dark = bit === 1;
        }
        if (dark) {
          rects += `<rect x="${c + 2}" y="${r + 2}" width="1" height="1" fill="#0F172A"/>`;
        }
      }
    }

    const total = modules + 4;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${total} ${total}" width="${size}" height="${size}" style="background:#fff;border:2px solid #0F172A;border-radius:10px;display:block;">
      <rect width="${total}" height="${total}" fill="#FFFFFF"/>
      ${rects}
    </svg>`;
  }
};

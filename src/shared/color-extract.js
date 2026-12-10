(() => {
  const BI = globalThis.BetterInsta;
  if (!BI) return;

  function clamp(val, min, max) {
    return Math.min(max, Math.max(min, val));
  }

  function rgbToHsl(r, g, b) {
    const rn = r / 255;
    const gn = g / 255;
    const bn = b / 255;
    const max = Math.max(rn, gn, bn);
    const min = Math.min(rn, gn, bn);
    const d = max - min;
    const l = (max + min) / 2;

    if (d === 0) return { h: 0, s: 0, l };

    const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    let h = 0;
    if (max === rn) {
      h = (gn - bn) / d + (gn < bn ? 6 : 0);
    } else if (max === gn) {
      h = (bn - rn) / d + 2;
    } else {
      h = (rn - gn) / d + 4;
    }
    return { h: (h / 6) * 360, s, l };
  }

  function hslToRgb(h, s, l) {
    const hn = (((h % 360) + 360) % 360) / 360;
    if (s === 0) {
      const v = Math.round(l * 255);
      return { r: v, g: v, b: v };
    }
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    const hue2rgb = (t) => {
      let tn = t;
      if (tn < 0) tn += 1;
      if (tn > 1) tn -= 1;
      if (tn < 1 / 6) return p + (q - p) * 6 * tn;
      if (tn < 1 / 2) return q;
      if (tn < 2 / 3) return p + (q - p) * (2 / 3 - tn) * 6;
      return p;
    };
    return {
      r: Math.round(hue2rgb(hn + 1 / 3) * 255),
      g: Math.round(hue2rgb(hn) * 255),
      b: Math.round(hue2rgb(hn - 1 / 3) * 255)
    };
  }

  function rgbToHex(r, g, b) {
    const toHex = (n) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, "0");
    return `#${toHex(r)}${toHex(g)}${toHex(b)}`;
  }

  function hslToHex(h, s, l) {
    const { r, g, b } = hslToRgb(h, s, l);
    return rgbToHex(r, g, b);
  }

  function relativeLuminance(r, g, b) {
    const lin = (c) => {
      const v = c / 255;
      return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
    };
    return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
  }

  function pickContrastText(hex) {
    const clean = hex.replace("#", "");
    const r = parseInt(clean.slice(0, 2), 16);
    const g = parseInt(clean.slice(2, 4), 16);
    const b = parseInt(clean.slice(4, 6), 16);
    const lum = relativeLuminance(r, g, b);
    const whiteContrast = 1.05 / (lum + 0.05);
    const darkContrast = (lum + 0.05) / 0.055;
    return whiteContrast >= darkContrast ? "#ffffff" : "#111111";
  }

  function hueDistance(a, b) {
    const diff = Math.abs(a - b) % 360;
    return diff > 180 ? 360 - diff : diff;
  }

  function buildTonalPalette(h, s, l, label, variant = "primary") {
    let sentS = clamp(s, 0.5, 0.82);
    let sentL = clamp(l, 0.42, 0.55);
    let recvS = clamp(s * 0.45, 0.16, 0.3);
    let recvL = 0.17;

    if (variant === "soft") {
      sentS = clamp(s * 0.65, 0.28, 0.52);
      sentL = 0.46;
      recvS = clamp(s * 0.35, 0.12, 0.22);
      recvL = 0.16;
    } else if (variant === "deep") {
      sentS = clamp(s, 0.48, 0.76);
      sentL = 0.36;
      recvS = clamp(s * 0.4, 0.14, 0.26);
      recvL = 0.15;
    } else if (variant === "mono") {
      sentS = 0.04;
      sentL = 0.82;
      recvS = 0.04;
      recvL = 0.16;
    }

    const sentBg = hslToHex(h, sentS, sentL);
    const receivedBg = hslToHex(h, recvS, recvL);
    const sentText = pickContrastText(sentBg);
    const receivedText = "#f3f4f6";

    return {
      label,
      sentBg,
      sentText,
      receivedBg,
      receivedText
    };
  }

  function extractPalettesFromRgba(data) {
    const BUCKETS = 24; // 15-degree hue slices
    const buckets = Array.from({ length: BUCKETS }, () => ({
      count: 0,
      sinSum: 0,
      cosSum: 0,
      sSum: 0,
      lSum: 0
    }));

    let neutralCount = 0;

    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3];
      if (a < 128) continue;

      const { h, s, l } = rgbToHsl(data[i], data[i + 1], data[i + 2]);
      if (l < 0.07 || l > 0.93) continue;

      if (s < 0.13) {
        neutralCount++;
        continue;
      }

      const idx = Math.floor((h % 360) / (360 / BUCKETS));
      const b = buckets[idx];
      const rad = (h * Math.PI) / 180;
      b.count++;
      b.sinSum += Math.sin(rad);
      b.cosSum += Math.cos(rad);
      b.sSum += s;
      b.lSum += l;
    }

    const scored = [];
    for (const b of buckets) {
      if (b.count < 4) continue;
      const avgS = b.sSum / b.count;
      const avgL = b.lSum / b.count;
      const avgH = ((Math.atan2(b.sinSum, b.cosSum) * 180) / Math.PI + 360) % 360;
      // Material You–style score: balance prominence with chroma and balanced lightness
      const lightnessFactor = 1 - Math.abs(avgL - 0.5) * 0.75;
      const score = Math.pow(b.count, 0.65) * (0.35 + avgS * 1.45) * lightnessFactor;
      scored.push({ h: avgH, s: avgS, l: avgL, score });
    }

    scored.sort((a, b) => b.score - a.score);

    // Pick up to 3 distinct hues separated by at least 35 degrees
    const picked = [];
    for (const cand of scored) {
      if (picked.every((p) => hueDistance(p.h, cand.h) >= 35)) {
        picked.push(cand);
        if (picked.length >= 3) break;
      }
    }

    const palettes = [];
    if (picked.length === 0) {
      // Monochrome / grayscale wallpaper fallback
      palettes.push(buildTonalPalette(0, 0, 0.82, "Monochrome", "mono"));
      palettes.push(buildTonalPalette(220, 0.25, 0.45, "Cool Slate", "soft"));
      return palettes;
    }

    const names = ["Primary", "Secondary", "Accent"];
    picked.forEach((seed, idx) => {
      palettes.push(buildTonalPalette(seed.h, seed.s, seed.l, names[idx] || "Accent", "primary"));
    });

    // Always add a softer / deeper variation of the primary wallpaper hue
    const lead = picked[0];
    palettes.push(
      buildTonalPalette(
        lead.h,
        lead.s,
        lead.l,
        palettes.length < 4 ? "Soft Tonal" : "Deep Tonal",
        palettes.length < 4 ? "soft" : "deep"
      )
    );

    // If wallpaper is predominantly neutral, include a monochrome option too
    if (neutralCount > 1200 && palettes.length < 4) {
      palettes.push(buildTonalPalette(0, 0, 0.82, "Mono", "mono"));
    }

    return palettes.slice(0, 4);
  }

  function extractWallpaperPalettes(imageSrc) {
    return new Promise((resolve, reject) => {
      if (!imageSrc) {
        reject(new Error("No wallpaper image set"));
        return;
      }

      const img = new Image();
      if (!imageSrc.startsWith("data:")) {
        img.crossOrigin = "anonymous";
      }

      img.onload = () => {
        try {
          const size = 64;
          const canvas = document.createElement("canvas");
          canvas.width = size;
          canvas.height = size;
          const ctx = canvas.getContext("2d", { willReadFrequently: true });
          ctx.drawImage(img, 0, 0, size, size);
          const { data } = ctx.getImageData(0, 0, size, size);
          resolve(extractPalettesFromRgba(data));
        } catch (err) {
          reject(err);
        }
      };

      img.onerror = () => reject(new Error("Could not load image for color extraction"));
      img.src = imageSrc;
    });
  }

  BI.extractWallpaperPalettes = extractWallpaperPalettes;
  BI._extractPalettesFromRgba = extractPalettesFromRgba;
})();

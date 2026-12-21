export interface AdaptivePalette {
  mode: 'light' | 'dark';
  bgHex: string;
  accentHex: string;
  accentSoft: string;
  accentInk: string;
  surface: string;
  surfaceStrong: string;
  surfaceMuted: string;
  border: string;
  borderStrong: string;
  ink: string;
  inkMuted: string;
  scrim: string;
}

function clamp(n: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, n));
}

function rgbToHex(r: number, g: number, b: number): string {
  return (
    '#' +
    [r, g, b]
      .map((v) => clamp(Math.round(v), 0, 255).toString(16).padStart(2, '0'))
      .join('')
  );
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const full = clean.length === 3 ? clean.split('').map((c) => c + c).join('') : clean;
  const num = parseInt(full, 16);
  if (!Number.isFinite(num)) return [76, 109, 99];
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  const rn = r / 255;
  const gn = g / 255;
  const bn = b / 255;
  const max = Math.max(rn, gn, bn);
  const min = Math.min(rn, gn, bn);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  let h = 0;
  if (max === rn) h = (gn - bn) / d + (gn < bn ? 6 : 0);
  else if (max === gn) h = (bn - rn) / d + 2;
  else h = (rn - gn) / d + 4;
  return [h / 6, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  if (s === 0) {
    const v = Math.round(l * 255);
    return [v, v, v];
  }
  const hue2rgb = (p: number, q: number, t: number) => {
    let tt = t;
    if (tt < 0) tt += 1;
    if (tt > 1) tt -= 1;
    if (tt < 1 / 6) return p + (q - p) * 6 * tt;
    if (tt < 1 / 2) return q;
    if (tt < 2 / 3) return p + (q - p) * (2 / 3 - tt) * 6;
    return p;
  };
  const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
  const p = 2 * l - q;
  return [
    Math.round(hue2rgb(p, q, h + 1 / 3) * 255),
    Math.round(hue2rgb(p, q, h) * 255),
    Math.round(hue2rgb(p, q, h - 1 / 3) * 255),
  ];
}

function perceivedLuminance(r: number, g: number, b: number): number {
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

export function buildAdaptivePalette(
  bgHex: string,
  accentHex: string,
  mode: 'light' | 'dark',
  dimPercent: number
): AdaptivePalette {
  const [br, bg, bb] = hexToRgb(bgHex);
  const [bh] = rgbToHsl(br, bg, bb);

  const [ar, ag, ab] = hexToRgb(accentHex);
  const [ah, as] = rgbToHsl(ar, ag, ab);

  // Tamed sophisticated accent with guaranteed readability
  const safeSat = clamp(as, 0.20, 0.48);
  const accentRgb = mode === 'dark'
    ? hslToRgb(ah, safeSat, 0.72)
    : hslToRgb(ah, clamp(safeSat + 0.05, 0.24, 0.50), 0.36);

  const accentFinal = rgbToHex(accentRgb[0], accentRgb[1], accentRgb[2]);
  const accentLum = perceivedLuminance(accentRgb[0], accentRgb[1], accentRgb[2]);
  const accentInk = accentLum > 0.55 ? '#141a18' : '#f7f9f8';

  const dimAlpha = clamp(dimPercent / 100, 0.12, 0.78);

  if (mode === 'dark') {
    const [sr, sg, sb] = hslToRgb(bh, 0.11, 0.11);
    const [mr, mg, mb] = hslToRgb(bh, 0.10, 0.18);
    const [bkr, bkg, bkb] = hslToRgb(bh, 0.14, 0.08);
    return {
      mode,
      bgHex: rgbToHex(bkr, bkg, bkb),
      accentHex: accentFinal,
      accentSoft: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.18)`,
      accentInk,
      surface: `rgba(${sr}, ${sg}, ${sb}, 0.72)`,
      surfaceStrong: `rgba(${sr}, ${sg}, ${sb}, 0.90)`,
      surfaceMuted: `rgba(${mr}, ${mg}, ${mb}, 0.64)`,
      border: 'rgba(240, 245, 243, 0.12)',
      borderStrong: 'rgba(240, 245, 243, 0.24)',
      ink: '#f1f4f2',
      inkMuted: '#b3beb9',
      scrim: `rgba(${bkr}, ${bkg}, ${bkb}, ${dimAlpha.toFixed(2)})`,
    };
  }

  const [sr, sg, sb] = hslToRgb(bh, 0.12, 0.985);
  const [mr, mg, mb] = hslToRgb(bh, 0.10, 0.92);
  const [bkr, bkg, bkb] = hslToRgb(bh, 0.12, 0.94);
  const [ir, ig, ib] = hslToRgb(bh, 0.12, 0.15);
  const [imr, img, imb] = hslToRgb(bh, 0.08, 0.36);

  return {
    mode,
    bgHex: rgbToHex(bkr, bkg, bkb),
    accentHex: accentFinal,
    accentSoft: `rgba(${accentRgb[0]}, ${accentRgb[1]}, ${accentRgb[2]}, 0.14)`,
    accentInk,
    surface: `rgba(${sr}, ${sg}, ${sb}, 0.80)`,
    surfaceStrong: `rgba(${sr}, ${sg}, ${sb}, 0.93)`,
    surfaceMuted: `rgba(${mr}, ${mg}, ${mb}, 0.74)`,
    border: `rgba(${ir}, ${ig}, ${ib}, 0.10)`,
    borderStrong: `rgba(${ir}, ${ig}, ${ib}, 0.20)`,
    ink: rgbToHex(ir, ig, ib),
    inkMuted: rgbToHex(imr, img, imb),
    scrim: `rgba(${bkr}, ${bkg}, ${bkb}, ${dimAlpha.toFixed(2)})`,
  };
}

export function applyPaletteToDocument(palette: AdaptivePalette, blurPx: number) {
  const root = document.documentElement;
  if (palette.mode === 'dark') root.classList.add('dark');
  else root.classList.remove('dark');

  root.style.setProperty('--app-bg', palette.bgHex);
  root.style.setProperty('--app-surface', palette.surface);
  root.style.setProperty('--app-surface-strong', palette.surfaceStrong);
  root.style.setProperty('--app-surface-muted', palette.surfaceMuted);
  root.style.setProperty('--app-border', palette.border);
  root.style.setProperty('--app-border-strong', palette.borderStrong);
  root.style.setProperty('--app-ink', palette.ink);
  root.style.setProperty('--app-ink-muted', palette.inkMuted);
  root.style.setProperty('--app-accent', palette.accentHex);
  root.style.setProperty('--app-accent-soft', palette.accentSoft);
  root.style.setProperty('--app-accent-ink', palette.accentInk);
  root.style.setProperty('--app-scrim', palette.scrim);
  root.style.setProperty('--app-blur', `${clamp(blurPx, 4, 24)}px`);

  const metaTheme = document.querySelector('meta[name="theme-color"]');
  if (metaTheme) metaTheme.setAttribute('content', palette.bgHex);
}

/**
 * Extracts dominant background & accent colors from any image URL or dataURL
 * using an offscreen canvas so the entire UI harmonizes with uploaded gallery photos.
 */
export async function extractColorsFromImage(src: string): Promise<{
  bgHex: string;
  accentHex: string;
  suggestedMode: 'light' | 'dark';
}> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      try {
        const size = 48;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) throw new Error('no ctx');
        ctx.drawImage(img, 0, 0, size, size);
        const { data } = ctx.getImageData(0, 0, size, size);

        let totalR = 0;
        let totalG = 0;
        let totalB = 0;
        let count = 0;

        let bestSatScore = -1;
        let accentR = 92;
        let accentG = 122;
        let accentB = 112;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const a = data[i + 3];
          if (a < 180) continue;

          totalR += r;
          totalG += g;
          totalB += b;
          count++;

          const [, s, l] = rgbToHsl(r, g, b);
          // Favor balanced, tasteful mid-tone hues for accent
          const lightWeight = 1 - Math.abs(l - 0.5) * 1.6;
          const score = s * Math.max(0.1, lightWeight);
          if (score > bestSatScore) {
            bestSatScore = score;
            accentR = r;
            accentG = g;
            accentB = b;
          }
        }

        if (count === 0) throw new Error('empty');
        const avgR = totalR / count;
        const avgG = totalG / count;
        const avgB = totalB / count;
        const lum = perceivedLuminance(avgR, avgG, avgB);

        resolve({
          bgHex: rgbToHex(avgR, avgG, avgB),
          accentHex: rgbToHex(accentR, accentG, accentB),
          suggestedMode: lum < 0.52 ? 'dark' : 'light',
        });
      } catch {
        resolve({ bgHex: '#eceae4', accentHex: '#4c6d63', suggestedMode: 'light' });
      }
    };
    img.onerror = () => {
      resolve({ bgHex: '#eceae4', accentHex: '#4c6d63', suggestedMode: 'light' });
    };
    img.src = src;
  });
}

/**
 * Resizes uploaded gallery images so they fit comfortably in localStorage.
 */
export async function compressImageFile(file: File, maxDim = 1280, quality = 0.78): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл'));
    reader.onload = () => {
      const src = String(reader.result);
      const img = new Image();
      img.onerror = () => resolve(src);
      img.onload = () => {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const w = Math.max(1, Math.round(img.width * scale));
        const h = Math.max(1, Math.round(img.height * scale));
        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(src);
          return;
        }
        ctx.drawImage(img, 0, 0, w, h);
        resolve(canvas.toDataURL('image/jpeg', quality));
      };
      img.src = src;
    };
    reader.readAsDataURL(file);
  });
}

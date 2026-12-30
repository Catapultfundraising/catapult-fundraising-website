import { safeColor } from "./onboarding";

/** Fit real PNG/JPEG pixel dimensions without changing the uploaded logo's aspect ratio. */
export function logoDimensions(data?: string): { width: number; height: number } {
  const fit = (w: number, h: number) => { const scale = Math.min(180 / w, 60 / h); return { width: w * scale, height: h * scale }; };
  try {
    const raw = atob((data ?? "").split(",")[1]), bytes = Uint8Array.from(raw, c => c.charCodeAt(0));
    const view = new DataView(bytes.buffer);
    if (raw.slice(1, 4) === "PNG" && bytes.length >= 24) {
      const w = view.getUint32(16), h = view.getUint32(20);
      if (w > 0 && h > 0) return fit(w, h);
    }
    if (view.getUint16(0) === 0xffd8) {
      for (let i = 2; i + 8 < bytes.length;) {
        if (bytes[i++] !== 0xff) break;
        const marker = bytes[i++], length = view.getUint16(i);
        if ([0xc0, 0xc1, 0xc2, 0xc3, 0xc5, 0xc6, 0xc7, 0xc9, 0xca, 0xcb, 0xcd, 0xce, 0xcf].includes(marker)) {
          const h = view.getUint16(i + 3), w = view.getUint16(i + 5);
          if (w > 0 && h > 0) return fit(w, h);
        }
        if (length < 2) break;
        i += length;
      }
    }
  } catch { /* An unreadable image never distorts or blocks the report. */ }
  return { width: 120, height: 40 };
}

export function contrastInk(color: string): string { const c=safeColor(color); const rgb=[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)/255).map(n=>n<=.04045?n/12.92:((n+.055)/1.055)**2.4); return rgb[0]*.2126+rgb[1]*.7152+rgb[2]*.0722>.179?"#0E1E31":"#FFFFFF"; }

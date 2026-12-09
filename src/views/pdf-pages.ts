/*! Copyright (c) 2016 Tony Kuzub. All rights reserved. Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). Distribution and reuse, in part or in any form, is strictly frowned upon; usage and permissions: 1@like.audio */
/**
 * A PDF of pictures, one a page, with no library: every page a JPEG (DCTDecode) laid on a landscape 17 × 11 in
 * (B size, the schematic sheets' size) page, centred, as big as it fits. Used by the SCHEMATIC's "download as PDF"
 * (schematic-view.ts) to write the whole set of sheets as one file.
 */

export interface PdfPage { jpeg: Uint8Array; w: number; h: number }

/** an SVG document (its own <style>) drawn to a JPEG `scale` times its size */
export async function svgToJpeg(svg: string, w: number, h: number, scale = 1.5, quality = 0.9): Promise<PdfPage> {
  const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  try {
    const img = new Image();
    img.decoding = 'async';
    img.src = url;
    await img.decode();
    const c = document.createElement('canvas');
    c.width = Math.round(w * scale); c.height = Math.round(h * scale);
    const g = c.getContext('2d')!;
    g.fillStyle = '#ffffff'; g.fillRect(0, 0, c.width, c.height);
    g.drawImage(img, 0, 0, c.width, c.height);
    const blob = await new Promise<Blob>((ok, no) => c.toBlob((b) => (b ? ok(b) : no(new Error('toBlob'))), 'image/jpeg', quality));
    return { jpeg: new Uint8Array(await blob.arrayBuffer()), w: c.width, h: c.height };
  } finally { URL.revokeObjectURL(url); }
}

/** the pages as one PDF (landscape 17 × 11 in) */
export function pdfOf(pages: PdfPage[], title = ''): Blob {
  const PW = 1224, PH = 792, M = 18;
  const enc = new TextEncoder();
  const parts: Uint8Array[] = [];
  const offs: number[] = [];
  let len = 0;
  const put = (b: Uint8Array | string) => { const u = typeof b === 'string' ? enc.encode(b) : b; parts.push(u); len += u.length; };
  const obj = (n: number, body: () => void) => { offs[n] = len; put(`${n} 0 obj\n`); body(); put('\nendobj\n'); };
  put('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  // 1 catalog, 2 pages, 3 info, then per page: page, content, image
  const first = 4, kids = pages.map((_, i) => `${first + i * 3} 0 R`).join(' ');
  obj(1, () => put('<< /Type /Catalog /Pages 2 0 R >>'));
  obj(2, () => put(`<< /Type /Pages /Kids [${kids}] /Count ${pages.length} >>`));
  const pdfStr = (s: string) => `(${s.replace(/[\\()]/g, (c) => `\\${c}`).replace(/[^\x20-\x7E]/g, '')})`;
  obj(3, () => put(`<< /Title ${pdfStr(title)} /Author (Tony Kuzub) /Creator (Ward-Beck Systems XTM) >>`));
  pages.forEach((p, i) => {
    const n = first + i * 3;
    const k = Math.min((PW - 2 * M) / p.w, (PH - 2 * M) / p.h), w = p.w * k, h = p.h * k;
    const draw = `q ${w.toFixed(2)} 0 0 ${h.toFixed(2)} ${((PW - w) / 2).toFixed(2)} ${((PH - h) / 2).toFixed(2)} cm /Im0 Do Q`;
    obj(n, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${PW} ${PH}] /Resources << /XObject << /Im0 ${n + 2} 0 R >> >> /Contents ${n + 1} 0 R >>`));
    obj(n + 1, () => put(`<< /Length ${draw.length} >>\nstream\n${draw}\nendstream`));
    obj(n + 2, () => {
      put(`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpeg.length} >>\nstream\n`);
      put(p.jpeg); put('\nendstream');
    });
  });
  const count = first + pages.length * 3;
  const xref = len;
  put(`xref\n0 ${count}\n0000000000 65535 f \n`);
  for (let n = 1; n < count; n++) put(`${String(offs[n]).padStart(10, '0')} 00000 n \n`);
  put(`trailer\n<< /Size ${count} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${xref}\n%%EOF\n`);
  return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}

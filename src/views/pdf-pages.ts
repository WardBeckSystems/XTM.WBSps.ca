/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The "download as PDF" of the SCHEMATIC: all the sheets as one clean vector file.
 *
 * Why a separate file: the PDF writer loads two large libraries. This file loads them only when the user asks for
 * a PDF. schematic-view.ts uses it.
 */

/**
 * The ink properties that the classes of a sheet set.
 *
 * Why: the vector writer reads attributes, not CSS. The function writes these properties onto each element.
 */
const INK = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity',
  'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'visibility', 'display'];

/**
 * Gives SVG sheets (each with its own <style>) as one clean vector PDF.
 *
 * Why: the user asked for clean PDFs (user, 2026-12-09: "the downloaded PDFs should be clean not stylized", "clean
 * vector with clean graphics"). Lines stay lines and text stays text. Each page is landscape 17 × 11 in. Each sheet
 * is centred and as large as the page allows. A sheet too big to read on 17 × 11 (the SIGNAL MAP) gets a page of its
 * own size instead, at KMIN points a unit, up to the PDF's 200 in (user, 2026-12-14: "make it a huge canvas if
 * needed"). The function loads jsPDF and svg2pdf.js only when it runs.
 */
export async function vectorPdfOf(sheets: { svg: string; w: number; h: number }[], title = '', step?: (n: number, of: number) => void): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const PW = 1224, PH = 792, M = 18, KMIN = 0.5, PMAX = 14400;
  /** The page of a sheet: 17 × 11 in, or bigger for a sheet that would print smaller than KMIN there. */
  const pageOf = (w: number, h: number): [number, number, number] => {
    const k = Math.min((PW - 2 * M) / w, (PH - 2 * M) / h);
    if (k >= KMIN) return [PW, PH, k];
    const kk = Math.min(KMIN, (PMAX - 2 * M) / w, (PMAX - 2 * M) / h);
    return [Math.max(PW, w * kk + 2 * M), Math.max(PH, h * kk + 2 * M), kk];
  };
  const first = sheets[0] ? pageOf(sheets[0].w, sheets[0].h) : [PW, PH, 1];
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [first[0], first[1]], compress: true });
  pdf.setProperties({ title, creator: 'XTM · Ward-Beck Systems' });
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-100000px;top:0;width:0;height:0;overflow:hidden';
  document.body.appendChild(host);
  try {
    for (let i = 0; i < sheets.length; i++) {
      step?.(i + 1, sheets.length);
      const { svg, w, h } = sheets[i]!;
      host.innerHTML = svg;
      const el = host.querySelector('svg')!;
      // Write the look of the classes onto the elements. Then remove the styles.
      // layout-ok: off the page, one time for each PDF; a child reads the font that its parent got just before
      el.querySelectorAll<SVGElement>('*').forEach((e) => {
        if (e.closest('defs, style')) return;
        const cs = getComputedStyle(e);
        for (const k of INK) { const v = cs.getPropertyValue(k); if (v) e.setAttribute(k, v); }
        // Use the built-in fonts of the PDF: Courier for monospaced text, Helvetica for all other text. Never use a serif fallback.
        if (e.tagName === 'text' || e.tagName === 'tspan') { const f = /mono|courier/i.test(cs.fontFamily) ? 'courier' : 'helvetica'; e.setAttribute('font-family', f); e.style.setProperty('font-family', f); const b = +cs.fontWeight >= 600 || cs.fontWeight === 'bold' ? 'bold' : 'normal'; e.setAttribute('font-weight', b); e.style.setProperty('font-weight', b); if (e.closest('.sc-note')) e.setAttribute('letter-spacing', '0'); }
        if (cs.display === 'none') e.remove();
      });
      el.querySelectorAll('style').forEach((s) => s.remove());
      // The built-in fonts of the PDF are WinAnsi. Replace the few signs that they do not have with letters that they have.
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) n.nodeValue = n.nodeValue!.replace(/[−–]/g, '-').replace(/→/g, '->').replace(/←/g, '<-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[✕✗]/g, 'x').replace(/√/g, 'sqrt');
      const [pw, ph, k] = pageOf(w, h);
      if (i) pdf.addPage([pw, ph], pw >= ph ? 'landscape' : 'portrait');
      await svg2pdf(el, pdf, { x: (pw - w * k) / 2, y: (ph - h * k) / 2, width: w * k, height: h * k });
    }
  } finally { host.remove(); }
  return pdf.output('blob');
}

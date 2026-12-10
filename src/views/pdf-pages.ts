/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (1@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The SCHEMATIC's "download as PDF" (schematic-view.ts): the whole set of sheets as one clean vector file.
 */

/** the inked properties a sheet's classes set, written onto each element (the vector writer reads attributes) */
const INK = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity',
  'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'visibility', 'display'];

/**
 * SVG sheets (each its own <style>) as one clean vector PDF (user, 2026-12-09: "the downloaded PDFs should be clean
 * not stylized", "clean vector with clean graphics"): lines as lines and text as text, landscape 17 × 11 in, each sheet
 * centred and as big as it fits. jsPDF + svg2pdf.js, loaded only when asked for.
 */
export async function vectorPdfOf(sheets: { svg: string; w: number; h: number }[], title = '', step?: (n: number, of: number) => void): Promise<Blob> {
  const [{ jsPDF }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const PW = 1224, PH = 792, M = 18;
  const pdf = new jsPDF({ orientation: 'landscape', unit: 'pt', format: [PW, PH], compress: true });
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
      // the classes' look onto the elements themselves, then the styles out
      el.querySelectorAll<SVGElement>('*').forEach((e) => {
        if (e.closest('defs, style')) return;
        const cs = getComputedStyle(e);
        for (const k of INK) { const v = cs.getPropertyValue(k); if (v) e.setAttribute(k, v); }
        // the PDF's own fonts: Helvetica, Courier for the monospaced (never a serif fallback)
        if (e.tagName === 'text' || e.tagName === 'tspan') { const f = /mono|courier/i.test(cs.fontFamily) ? 'courier' : 'helvetica'; e.setAttribute('font-family', f); e.style.setProperty('font-family', f); const b = +cs.fontWeight >= 600 || cs.fontWeight === 'bold' ? 'bold' : 'normal'; e.setAttribute('font-weight', b); e.style.setProperty('font-weight', b); if (e.closest('.sc-note')) e.setAttribute('letter-spacing', '0'); }
        if (cs.display === 'none') e.remove();
      });
      el.querySelectorAll('style').forEach((s) => s.remove());
      // the PDF's own fonts are WinAnsi: the few signs it lacks, in letters it has
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
      for (let n = walk.nextNode(); n; n = walk.nextNode()) n.nodeValue = n.nodeValue!.replace(/[−–]/g, '-').replace(/→/g, '->').replace(/←/g, '<-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[✕✗]/g, 'x').replace(/√/g, 'sqrt');
      if (i) pdf.addPage([PW, PH], 'landscape');
      const k = Math.min((PW - 2 * M) / w, (PH - 2 * M) / h);
      await svg2pdf(el, pdf, { x: (PW - w * k) / 2, y: (PH - h * k) / 2, width: w * k, height: h * k });
    }
  } finally { host.remove(); }
  return pdf.output('blob');
}

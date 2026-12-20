/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The "download as PDF (Portable Document Format)" of the SCHEMATIC: all the sheets as one clean vector file.
 *
 * Why a separate file: the PDF writer loads two large libraries. This file loads them only when the user asks for
 * a PDF. schematic-view.ts uses it.
 */

/**
 * The ink properties that the classes of a sheet set.
 *
 * Why: the vector writer reads attributes, not CSS (Cascading Style Sheets). The function writes these properties onto each element.
 */
const INK = ['fill', 'stroke', 'stroke-width', 'stroke-dasharray', 'stroke-linecap', 'stroke-linejoin', 'opacity', 'fill-opacity',
  'stroke-opacity', 'font-family', 'font-size', 'font-weight', 'font-style', 'letter-spacing', 'text-anchor', 'dominant-baseline', 'visibility', 'display'];

/**
 * Gives SVG (Scalable Vector Graphics) sheets (each with its own <style>) as one clean vector PDF.
 *
 * Why: the user asked for clean PDFs (user, 2026-12-09: "the downloaded PDFs should be clean not stylized", "clean
 * vector with clean graphics"). Lines stay lines and text stays text. Each page is landscape 17 × 11 in. Each sheet
 * is centred and as large as the page allows. A sheet too big to read on 17 × 11 (the SIGNAL MAP) gets a page of its
 * own size instead, at KMIN points a unit, up to the PDF's 200 in (user, 2026-12-14: "make it a huge canvas if
 * needed"). The function loads jsPDF and svg2pdf.js only when it runs.
 */
export async function vectorPdfOf(sheets: { svg: string; width: number; height: number }[], title = '', step?: (sheetNumber: number, of: number) => void): Promise<Blob> {
  const [{ jsPDF: PortableDocumentWriter }, { svg2pdf }] = await Promise.all([import('jspdf'), import('svg2pdf.js')]);
  const PAGE_WIDTH = 1224, PAGE_HEIGHT = 792, MARGIN = 18, SMALLEST_SCALE = 0.5, LARGEST_PAGE = 14400;
  /** The page of a sheet: 17 × 11 in, or bigger for a sheet that would print smaller than KMIN there. */
  const pageOf = (width: number, height: number): [number, number, number] => {
    const scale = Math.min((PAGE_WIDTH - 2 * MARGIN) / width, (PAGE_HEIGHT - 2 * MARGIN) / height);
    if (scale >= SMALLEST_SCALE) return [PAGE_WIDTH, PAGE_HEIGHT, scale];
    const largeScale = Math.min(SMALLEST_SCALE, (LARGEST_PAGE - 2 * MARGIN) / width, (LARGEST_PAGE - 2 * MARGIN) / height);
    return [Math.max(PAGE_WIDTH, width * largeScale + 2 * MARGIN), Math.max(PAGE_HEIGHT, height * largeScale + 2 * MARGIN), largeScale];
  };
  const first = sheets[0] ? pageOf(sheets[0].width, sheets[0].height) : [PAGE_WIDTH, PAGE_HEIGHT, 1];
  const pdf = new PortableDocumentWriter({ orientation: 'landscape', unit: 'pt', format: [first[0], first[1]], compress: true });
  pdf.setProperties({ title, creator: 'XTM · Ward-Beck Systems' });
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-100000px;top:0;width:0;height:0;overflow:hidden';
  document.body.appendChild(host);
  try {
    for (let sheetIndex = 0; sheetIndex < sheets.length; sheetIndex++) {
      step?.(sheetIndex + 1, sheets.length);
      const { svg, width: width, height: height } = sheets[sheetIndex]!;
      host.innerHTML = svg;
      const svgElement = host.querySelector('svg')!;
      // Write the look of the classes onto the elements. Then remove the styles.
      // layout-ok: off the page, one time for each PDF; a child reads the font that its parent got just before
      svgElement.querySelectorAll<SVGElement>('*').forEach((part) => {
        if (part.closest('defs, style')) return;
        const computedStyle = getComputedStyle(part);
        for (const property of INK) { const value = computedStyle.getPropertyValue(property); if (value) part.setAttribute(property, value); }
        // Use the built-in fonts of the PDF: Courier for monospaced text, Helvetica for all other text. Never use a serif fallback.
        if (part.tagName === 'text' || part.tagName === 'tspan') { const fontFamily = /mono|courier/i.test(computedStyle.fontFamily) ? 'courier' : 'helvetica'; part.setAttribute('font-family', fontFamily); part.style.setProperty('font-family', fontFamily); const fontWeight = +computedStyle.fontWeight >= 600 || computedStyle.fontWeight === 'bold' ? 'bold' : 'normal'; part.setAttribute('font-weight', fontWeight); part.style.setProperty('font-weight', fontWeight); if (part.closest('.sc-note')) part.setAttribute('letter-spacing', '0'); }
        if (computedStyle.display === 'none') part.remove();
      });
      svgElement.querySelectorAll('style').forEach((styleElement) => styleElement.remove());
      // The built-in fonts of the PDF are WinAnsi. Replace the few signs that they do not have with letters that they have.
      const walk = document.createTreeWalker(svgElement, NodeFilter.SHOW_TEXT);
      for (let textNode = walk.nextNode(); textNode; textNode = walk.nextNode()) textNode.nodeValue = textNode.nodeValue!.replace(/[−–]/g, '-').replace(/→/g, '->').replace(/←/g, '<-').replace(/≤/g, '<=').replace(/≥/g, '>=').replace(/[✕✗]/g, 'x').replace(/√/g, 'sqrt');
      const [pageWidth, pageHeight, scale] = pageOf(width, height);
      if (sheetIndex) pdf.addPage([pageWidth, pageHeight], pageWidth >= pageHeight ? 'landscape' : 'portrait');
      await svg2pdf(svgElement, pdf, { x: (pageWidth - width * scale) / 2, y: (pageHeight - height * scale) / 2, width: width * scale, height: height * scale });
    }
  } finally { host.remove(); }
  return pdf.output('blob');
}

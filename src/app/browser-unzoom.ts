/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The footer and the menus keep their size when the browser zooms in.
 *
 * Why: user, 2026-12-25: "when the window zoome, nothing on the menues of in the footer should grow". No page is told its
 * zoom, so it is read two ways and the smaller one is taken: the window over the page width (a browser side panel alone
 * also raises it) and the device pixel ratio (a fine screen alone also raises it). css/components/footer-bar.css shrinks
 * the footer, the view menu and the side menus by `--browser-unzoom`. Used by: src/app.ts.
 */

/** Below this much zoom nothing changes: the borders of a window are not a zoom. */
const LEAST_ZOOM = 1.05;

/** Writes `--browser-unzoom` on the page now and at each change of size (a browser zoom is one). */
export function initialiseBrowserUnzoom(): void {
  const paint = (): void => {
    const byWidth = window.outerWidth ? window.outerWidth / window.innerWidth : 1;
    const zoom = Math.min(byWidth, window.devicePixelRatio || 1);
    // only with a mouse: a phone zooms by two fingers, and that does not change the page width
    const zoomed = zoom > LEAST_ZOOM && matchMedia('(pointer: fine)').matches;
    document.documentElement.style.setProperty('--browser-unzoom', zoomed ? (1 / zoom).toFixed(3) : '1');
  };
  addEventListener('resize', paint);
  paint();
}

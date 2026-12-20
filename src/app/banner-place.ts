/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The place of the banners at the bottom of the window: above the footer, one above the other.
 *
 * Why it is a separate file: the memory question (consent-banner.ts, #152) and "Install page as app" (pwa-install.ts,
 * #156) must each leave the footer keys free, and must not cover each other. Used by: those two files.
 */

/** The space between the footer and a banner, and between two banners, in pixels. */
const GAP = 8;
/** The banners, the lowest first. */
const banners: HTMLElement[] = [];
const footer = () => document.querySelector('#auxDrawer .drawer-toggle');

/**
 * Gives each banner that shows its distance from the bottom of the window, in --banner-up.
 *
 * Why: the footer's height is different for each look and window size (and 0 when it is hidden), and a banner's height
 * depends on its text and the window's width. A hidden banner has no height and takes no place. It reads all the sizes
 * first, then writes.
 */
function place(): void {
  let up = footer()?.getBoundingClientRect().height ?? 0;
  const at = banners.map((banner) => {
    const height = banner.getBoundingClientRect().height;
    const mine = up + GAP;
    if (height) up = mine + height;
    return mine;
  });
  banners.forEach((banner, bannerIndex) => banner.style.setProperty('--banner-up', `${at[bannerIndex]}px`));
}

const sizes = new ResizeObserver(place);

/**
 * Keeps a banner above the footer and above the banners given before it, while it shows.
 *
 * Why: the observer reports each new size of the footer and of a banner, and a banner that shows or goes (its size is
 * then 0), so a caller only sets the banner's display.
 */
export function keepAboveFooter(banner: HTMLElement): void {
  if (banners.includes(banner)) return;
  banners.push(banner);
  const footerElement = footer();
  if (footerElement) sizes.observe(footerElement);
  sizes.observe(banner, { box: 'border-box' });
}

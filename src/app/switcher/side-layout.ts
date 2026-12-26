/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Lower Console Bay, initialise part 12 of 16: the place of the side panels and what each says.
 *
 * Why: initialiseLowerUnitSwitcher is made of parts, one job in each file, that share one Switcher (context.ts). They run in order.
 * Acronyms: XTM (Ward-Beck XTM console), VU (Volume Unit).
 */

import { fitSideKeys, fitSideRows, themeClasses, sideTitleSizes } from './side-fit';
import { measure, mutate } from '../frame-batch';
import type { Switcher, Slot, Row } from './context';

/** Makes the place of the side panels and what each says. Why: initialiseLowerUnitSwitcher calls the parts in order. */
export function buildSideLayout(switcher: Switcher): void {
  const { sides, makeSide, menu, slotOf } = switcher;
  /** APK.audio's grid: per monitor a rack column and its side panels, each column from that monitor's left edge */
  function apkGrid(starts: number[], three = false, meters = false, pod = false): void {
    const stack = document.querySelector<HTMLElement>('.meter-stack');
    if (!stack) return;
    /* Each monitor's two panels, made where one is missing. Counted by place, not by how many panels there are: the
     * quadrants keep panels of their own in the same list, and the middle one of three monitors then got none
     * (user, 2026-12-25: "sometimes when it span 3 monitors it does not make it 6 buckets"). */
    for (let segment = 0; segment < starts.length; segment++) for (const row of ['a', 'b'] as const) {
      if (!sides.some((panel) => panel.dataset.seg === String(segment) && panel.dataset.row === row)) makeSide(row, segment);
    }
    document.documentElement.classList.toggle('xtm-apk-meters-on', meters);
    document.documentElement.classList.toggle('xtm-apk-pod-on', pod);
    requestAnimationFrame(fitSideKeys);
    // a panel placed by the quadrants or the one rack (readQuadSides: left / top / height of its rack) is a grid cell
    // here: those places off (a bug report, 2026-12-13: "the top rack's controller sometimes doesn't show up"; from
    // quadrants into APK.audio the panels kept their absolute left and sat off the screen)
    // Only in APK.audio: in quadrants and with one rack this runs too, and a place cleared there stood the panel
    // somewhere else until readQuadSides measured again: two layout shifts of 0.055 at launch (XTM#292)
    const apkLayout = document.documentElement.classList.contains('xtm-apk');
    sides.forEach((panel) => {
      panel.hidden = +panel.dataset.seg! >= starts.length || (three && panel.dataset.seg === '1' && panel.dataset.row === 'b');
      if (apkLayout) panel.style.left = panel.style.top = panel.style.height = '';
    });
    // (Like.audio: a row for the POD-22 over the racks, across every monitor's racks and panels)
    stack.style.gridTemplateRows = pod ? 'auto minmax(0, 1fr) minmax(0, 1fr)' : '';
    if (starts.length < 2) { stack.style.gridTemplateColumns = ''; stack.style.gridTemplateAreas = pod ? '"pod pod" "a sa" "b sb"' : ''; return; }
    // four racks high in the same space (two starts at 0: APK.audio quad): a, b, then a1, b1 under them
    if (starts.length === 2 && starts[1] === 0) {
      stack.style.gridTemplateColumns = 'minmax(0, 1fr) var(--apk-side-w, 96px)';
      // three racks: a, b, a1; with the meters: the XTM meter bridge and the POD-22 over them (css/components/apk-layout.css)
      stack.style.gridTemplateRows = meters ? 'auto auto repeat(3, minmax(0, 1fr))' : `repeat(${three ? 3 : 4}, minmax(0, 1fr))`;
      stack.style.gridTemplateAreas = (meters ? '"vis vis" "pod pod" ' : '') + (three ? '"a sa" "b sb" "a1 sa1"' : '"a sa" "b sb" "a1 sa1" "b1 sb1"');
      return;
    }
    const stackWidth = stack.clientWidth || window.innerWidth;
    const side = 'var(--apk-side-w, 96px)';
    stack.style.gridTemplateColumns = starts.map((start, startIndex) => `calc(${(starts[startIndex + 1] ?? stackWidth) - start}px - ${side}) ${side}`).join(' ');
    const row = (rowName: 'a' | 'b') => `"${starts.map((_, startIndex) => (startIndex ? `${rowName}${startIndex} s${rowName}${startIndex}` : `${rowName} s${rowName}`)).join(' ')}"`;
    stack.style.gridTemplateAreas = `${pod ? `"${starts.map(() => 'pod pod').join(' ')}" ` : ''}${row('a')} ${row('b')}`;
  }
  switcher.apkGrid = apkGrid;
  document.addEventListener('click', () => document.querySelectorAll('.apk-side-group.open').forEach((group) => group.classList.remove('open')));
  /**
   * Quadrants (the meters and the loudness up top, two racks side by side under them, each on its monitor): the same
   * side panel at the right end of each rack (user, 2026-12-06: "we should have the side selectors like the apk audio
   * racks", "per page... per monitor"); the rack gives up the panel's width (css/components/quad.css), the panel sits
   * in it, as tall as its rack.
   */
  const quadResizeObserver = new ResizeObserver(() => readQuadSides()?.());
  let quadSeen: Element[] = [];
  /**
   * Reads the boxes of the racks and gives the write that places the side panels, or null when no panel shows.
   *
   * Why: the read and the write are apart, so that a caller can run the read in the read phase of a frame and the
   * write in its write phase (frame-batch.ts, #40). The ResizeObserver runs both at once: its layout is fresh.
   */
  function readQuadSides(): (() => void) | null {
    const stack = document.querySelector<HTMLElement>('.meter-stack');
    const one = document.documentElement.classList.contains('xtm-side1');
    if (!stack || !(one || document.documentElement.classList.contains('xtm-quad'))) return null;
    const box = stack.getBoundingClientRect();
    const racks = one ? { a: stack.querySelector<HTMLElement>(':scope > .side-a'), b: null, l: null, m: null }
      : { a: stack.querySelector<HTMLElement>(':scope > .quad-a'), b: stack.querySelector<HTMLElement>(':scope > .quad-b'), l: stack.querySelector<HTMLElement>(':scope > .quad-l'), m: stack.querySelector<HTMLElement>(':scope > .quad-m') };
    // Read every rack's box first, then write the panels: a write between two reads lays out the page again (#40).
    const scrollLeft = stack.scrollLeft, scrollTop = stack.scrollTop;
    const place = sides.filter((panel) => panel.dataset.seg === '0').map((panel) => {
      const rack = racks[panel.dataset.row as Row];
      // the top left with METERS: the meter panel where it is (the VU meters down to the POD-22), not a bucket of its own
      if (!rack && !one && panel.dataset.row === 'm' && switcher.topLeftRack === 'meterpanel') {
        const upper = document.querySelector('.meter-stack > #visualizerStage')?.getBoundingClientRect(), lower = document.querySelector('.meter-stack > #pod22Wrap')?.getBoundingClientRect();
        return { panel, rackBox: upper && lower ? new DOMRect(upper.x, upper.y, upper.width, lower.bottom - upper.y) : null };
      }
      return { panel, rackBox: rack ? rack.getBoundingClientRect() : null };
    });
    const now = [stack, racks.a, racks.b, racks.l, racks.m].filter(Boolean) as Element[];
    return () => {
      // the layout changed between the read and this write (into APK.audio): the panels are grid cells there
      if (!document.documentElement.classList.contains(one ? 'xtm-side1' : 'xtm-quad')) return;
      if (now.some((element, elementIndex) => element !== quadSeen[elementIndex]) || now.length !== quadSeen.length) {
        quadResizeObserver.disconnect(); now.forEach((element) => quadResizeObserver.observe(element)); quadSeen = now;
      }
      for (const { panel, rackBox } of place) {
        panel.hidden = !rackBox;
        if (!rackBox) continue;
        panel.style.left = `${rackBox.right - box.left + scrollLeft}px`;
        panel.style.top = `${rackBox.top - box.top + scrollTop}px`;
        panel.style.height = `${rackBox.height}px`;
      }
      fitSideRows(); // a short quadrant: its keys closer, or in two columns
    };
  }
  /** each panel names its row's view and lights its group */
  switcher.paintSides = () => {
    if (!menu) return;
    if (document.documentElement.classList.contains('xtm-quad') || document.documentElement.classList.contains('xtm-side1')) measure(() => { const place = readQuadSides(); if (place) mutate(place); });
    sides.forEach((panel) => {
      if (panel.hidden) return;
      // one rack under the meters: the view showing there (the loudness too), not the last rack picked
      const [view, page] = document.documentElement.classList.contains('xtm-side1') ? [switcher.currentMode, switcher.currentPage] as Slot : slotOf(+panel.dataset.seg!, panel.dataset.row as Row);
      const key = menu.querySelector<HTMLElement>(`[data-view="${view}"]${page ? `[data-page="${page}"]` : ':not([data-page])'}`);
      const groupName = key?.closest<HTMLElement>('.fv-group')?.dataset.group ?? '';
      const name = (key?.querySelector('.footer-view-name')?.textContent ?? (view === 'clocks2' ? 'CLOCK' : view)).toUpperCase();
      // a long name wraps between its words; a word wider than the panel (SYNCHRONIZATION) is set smaller, never broken
      const title = panel.querySelector<HTMLElement>('.apk-side-now')!;
      if (title.textContent !== name) {
        title.textContent = name;
        // measured one time for each name in each panel (by its classes and the window), then taken from the sizes kept
        const sized = `${name}|${panel.className}|${document.documentElement.className}|${themeClasses()}|${document.documentElement.lang}|${innerWidth}x${innerHeight}`, known = sideTitleSizes.get(sized);
        title.style.fontSize = known ?? '';
        if (known === undefined && title.clientWidth) {
          if (title.scrollWidth > title.clientWidth) title.style.fontSize = `${Math.floor(100 * parseFloat(getComputedStyle(title).fontSize) * (title.clientWidth - 8) / (title.scrollWidth - 8)) / 100}px`;
          if (sideTitleSizes.size >= 300) sideTitleSizes.clear();
          sideTitleSizes.set(sized, title.style.fontSize);
        }
      }
      panel.querySelectorAll<HTMLElement>('.apk-side-group').forEach((group) => {
        const on = group.dataset.group === groupName;
        group.classList.toggle('on', on);
      });
    });
  };
}

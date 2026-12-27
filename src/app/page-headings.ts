/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The hidden headings of the racks: one level 2 heading before each rack that shows, with its name.
 *
 * Why: a screen reader user jumps between the areas of the page by their headings (WCAG (Web Content Accessibility
 * Guidelines) 1.3.1, issue #337). The headings of the bridges and the footer are in index.html; a rack changes with
 * the view, so its heading is written here. The heading is a sibling of the rack: a view that draws its rack again
 * does not remove it.
 *
 * Used by: app/lower-unit-switcher.ts.
 */

/** A rack that shows now: its element and the name of its view. */
export interface ShownRack { element: HTMLElement | null; name: string }

/** Writes the headings of the racks that show now, and removes those of the racks that do not. */
export function nameRacks(racks: ShownRack[]): void {
  document.querySelectorAll('.rack-heading').forEach((heading) => heading.remove());
  for (const { element, name } of racks) {
    if (!element) continue;
    const heading = document.createElement('h2');
    heading.className = 'page-heading rack-heading';
    heading.textContent = `Bucket: ${name}`;
    element.before(heading);
  }
}

/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Writes the name of a view's key in the footer's menu, and gives the key its lamp and name spans with its first name.
 *
 * Why: the keys of the shows, the performers' groups and the bench's instruments are made at launch and most are
 * never named; two empty spans in each were near 200 elements of the launch (XTM (Ward-Beck XTM console) issue 292). Used by:
 * lower-unit-switcher.ts, performer-buckets.ts, bench-buckets.ts.
 */

/** Sets the key's name. An empty name on a key that never had one adds nothing. */
export function setKeyName(key: Element, name: string): void {
  let span = key.querySelector('.footer-view-name');
  if (!span) {
    if (!name) return;
    key.insertAdjacentHTML('afterbegin', '<span class="footer-view-led"></span><span class="footer-view-name"></span>');
    span = key.querySelector('.footer-view-name')!;
  }
  span.textContent = name;
}

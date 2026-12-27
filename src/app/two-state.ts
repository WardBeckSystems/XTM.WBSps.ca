/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Words a two-state control on the hover card as the face does: ON or OFF (issue #307).
 *
 * The modules give the range as the values that are sent ("true | false"). Only the words of the card change here: the
 * request body and the Application Programming Interface keep true and false. Why one place: api-hover.ts draws every card.
 */

/** A range with `true | false` or `true / false` as `ON | OFF`; a note after it stays. */
export function wordedRange(range: string): string {
  return range.replace(/\btrue\s*[|/]\s*false\b/g, 'ON | OFF');
}

/** A value that is only `true` or `false` as `ON` or `OFF`; each other value as it is. */
export function wordedValue(value: string): string {
  if (value === 'true') return 'ON';
  if (value === 'false') return 'OFF';
  return value;
}

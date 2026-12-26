/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The one escape for text put into HTML (HyperText Markup Language) or SVG (Scalable Vector Graphics) markup, in element content and in quoted
 * attributes of either kind (WardBeckSystems/WBSps.ca-Site-building-tools#48). Every view and module face takes it
 * from here; tools/check-shared-escape.mjs fails on a second one.
 */
const CHARACTER_REFERENCES: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };

/** Nothing (null or undefined) gives an empty string. */
export const escapeMarkup = (value: unknown): string =>
  String(value ?? '').replace(/[&<>"']/g, (character) => CHARACTER_REFERENCES[character]!);

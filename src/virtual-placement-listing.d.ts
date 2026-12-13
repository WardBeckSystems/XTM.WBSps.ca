/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The type of `virtual:placement-listing` (tools/placement-listing-plugin.mjs): the light list of the picked places.
 *
 * Why: the TypeScript check must know the module that the Vite plugin makes at build time (#100).
 */
declare module 'virtual:placement-listing' {
  /** One rack's drop-up: its columns and, for each field, its key, name, column and title, in the order of index.json. */
  const listing: Record<'sports' | 'places', { columns: string[]; fields: { key: string; name: string; col: string; what: string }[] }>;
  export default listing;
}

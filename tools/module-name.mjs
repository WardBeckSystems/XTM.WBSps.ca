/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-name.mjs: finds a module repository by the name that a person types: "Trim", "Trim.WBSps.ca", its folder, or its path.
 *
 * Why: the folders got the prefix "SUB MODULE - ", which holds spaces. A command in a README must work without quotes.
 *
 * Used by: module-readme.mjs, module-test.mjs, module-readme/parts.mjs.
 */
const PREFIX = 'SUB MODULE - ', ENDING = '.WBSps.ca';

/** The name of a module repository without the folder prefix: "a/SUB MODULE - Trim.WBSps.ca" → "Trim.WBSps.ca". */
export function shortName(path) {
  const folder = path.replace(/\/$/, '').split('/').pop();
  return folder.startsWith(PREFIX) ? folder.slice(PREFIX.length) : folder;
}

/** The path in `paths` that `name` means, or undefined. The whole path goes first, then the folder, then the short name in any letter case. */
export function findModule(paths, name) {
  const wanted = name.replace(/\/$/, ''), low = shortName(wanted).toLowerCase();
  return paths.find((path) => path === wanted) ?? paths.find((path) => path.split('/').pop() === wanted)
    ?? paths.find((path) => shortName(path).toLowerCase() === low) ?? paths.find((path) => shortName(path).toLowerCase() === `${low}${ENDING}`.toLowerCase());
}

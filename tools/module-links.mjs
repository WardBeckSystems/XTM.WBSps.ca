#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * module-links.mjs: the link check of a module repository where the workspace's qc_links.py is not (a fresh clone, an
 * outside author). Each relative link of the tracked Markdown and HTML (HyperText Markup Language) goes to a path that exists in this letter case.
 * It does not check #anchors, outside hosts or a link that a script fills in (`${…}`); the repository's CI (continuous integration) link workflow does the hosts.
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, relative, resolve, sep } from 'node:path';

/** True when the path is there with exactly these letters (a case-blind file system says yes to more). */
const exact = (root, target) => relative(root, target).split(sep).filter(Boolean).every((part, depth, parts) => {
  const directory = resolve(root, ...parts.slice(0, depth));
  return part === '..' || (existsSync(directory) && readdirSync(directory).includes(part));
});

/** The broken relative links of these pages: `page → link`. Links that leave the repository are not judged. */
export function brokenLinks(root, pages) {
  const broken = [];
  for (const page of pages) {
    const text = readFileSync(page, 'utf8').replace(/```[\s\S]*?```|`[^`\n]*`/g, '');
    for (const match of text.matchAll(/\]\(\s*<?([^)\s>]+)>?[^)]*\)|(?:href|src)="([^"]+)"/g)) {
      const link = (match[1] ?? match[2]).split(/[#?]/)[0];
      if (!link || link.includes('${') || /^([a-z][a-z0-9+.-]*:|\/\/|\/)/i.test(link)) continue;
      const target = resolve(dirname(page), decodeURIComponent(link));
      if (relative(root, target).startsWith('..')) continue;
      if (!existsSync(target) || !exact(root, target)) broken.push(`${relative(root, page)} → ${link}`);
    }
  }
  return broken;
}

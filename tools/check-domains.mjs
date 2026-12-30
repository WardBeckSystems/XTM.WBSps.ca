#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks that the domains' shapes of the XTM (Ward-Beck XTM console) (src/core/domains.ts) and of the Tap (Ward-Beck-Audio-Tap
 * core/plugin/src/shape.rs, Domain::shape) are the same: the bucket a user sees and the SDP (Session Description Protocol) another machine reads must
 * show one shape. Exit 1 on a difference. When the Tap's clone is not beside this repository: 0 with a note,
 * but 1 in continuous integration (the CI variable set).
 *
 * Usage: node tools/check-domains.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const shapePath = join(here, '..', 'SUB MODULE - ONLINE - Ward-Beck-Audio-Tap', 'SUB MODULE - core', 'plugin', 'src', 'shape.rs');
if (!existsSync(shapePath)) {
  // continuous integration puts the file there (.github/workflows/ci.yml): a skip there would be a silent pass (#303)
  if (process.env.CI) { console.error(`check-domains: ${shapePath} is missing`); process.exit(1); }
  console.log('check-domains: no Tap clone beside the XTM, skipped'); process.exit(0);
}
const domainsSource = readFileSync(join(here, 'src', 'core', 'domains.ts'), 'utf8');
const xtm = Object.fromEntries([...domainsSource.matchAll(/^\s+'?([A-Z]+(?: [A-Z]+)*)'?: \[(\d+), '(\w+)', '(#[0-9a-f]{6})'\]/gm)].map((match) => [match[1], `${match[2]} ${match[3]} ${match[4]}`]));
const shapeSource = readFileSync(shapePath, 'utf8');
const names = Object.fromEntries([...shapeSource.matchAll(/^\s+(\w+) => "([A-Z]+(?: [A-Z]+)*)",/gm)].map((match) => [match[1], match[2]]));
const tap = Object.fromEntries([...shapeSource.matchAll(/^\s+(\w+) => \((\d+), (\w+), "(#[0-9a-f]{6})"\),/gm)].map((match) => [names[match[1]], `${match[2]} ${match[3].toLowerCase()} ${match[4]}`]));
const bad = [...new Set([...Object.keys(xtm), ...Object.keys(tap)])].filter((domain) => xtm[domain] !== tap[domain]).map((domain) => `${domain}: XTM ${xtm[domain] ?? 'none'} · Tap ${tap[domain] ?? 'none'}`);
if (Object.keys(xtm).length < 20) bad.push(`read only ${Object.keys(xtm).length} domains from domains.ts`);
if (bad.length) { console.error(`check-domains: the shapes differ\n${bad.join('\n')}`); process.exit(1); }
console.log(`check-domains: ${Object.keys(xtm).length} domains, one shape each, the same in the XTM and the Tap`);

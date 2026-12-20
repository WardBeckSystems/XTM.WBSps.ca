#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Checks that the domains' shapes of the XTM (src/core/domains.ts) and of the Tap (Ward-Beck-Audio-Tap
 * plugin/src/shape.rs, Domain::shape) are the same: the bucket a user sees and the SDP another machine reads must
 * show one shape. Exit 1 on a difference; 0 (with a note) when the Tap's clone is not beside this repo.
 *
 * Usage: node tools/check-domains.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = join(dirname(fileURLToPath(import.meta.url)), '..');
const rs = join(here, '..', 'Ward-Beck-Audio-Tap', 'plugin', 'src', 'shape.rs');
if (!existsSync(rs)) { console.log('check-domains: no Tap clone beside the XTM, skipped'); process.exit(0); }
const ts = readFileSync(join(here, 'src', 'core', 'domains.ts'), 'utf8');
const xtm = Object.fromEntries([...ts.matchAll(/^\s+([A-Z]+): \[(\d+), '(\w+)', '(#[0-9a-f]{6})'\]/gm)].map((m) => [m[1], `${m[2]} ${m[3]} ${m[4]}`]));
const src = readFileSync(rs, 'utf8');
const names = Object.fromEntries([...src.matchAll(/^\s+(\w+) => "([A-Z]+)",/gm)].map((m) => [m[1], m[2]]));
const tap = Object.fromEntries([...src.matchAll(/^\s+(\w+) => \((\d+), (\w+), "(#[0-9a-f]{6})"\),/gm)].map((m) => [names[m[1]], `${m[2]} ${m[3].toLowerCase()} ${m[4]}`]));
const bad = [...new Set([...Object.keys(xtm), ...Object.keys(tap)])].filter((k) => xtm[k] !== tap[k]).map((k) => `${k}: XTM ${xtm[k] ?? 'none'} · Tap ${tap[k] ?? 'none'}`);
if (Object.keys(xtm).length < 20) bad.push(`read only ${Object.keys(xtm).length} domains from domains.ts`);
if (bad.length) { console.error(`check-domains: the shapes differ\n${bad.join('\n')}`); process.exit(1); }
console.log(`check-domains: ${Object.keys(xtm).length} domains, one shape each, the same in the XTM and the Tap`);

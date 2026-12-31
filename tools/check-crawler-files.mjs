#!/usr/bin/env node
/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-crawler-files.mjs: what a search engine or another crawler reads of wbsps.ca, and where it is sent (XTM
 * (Ward-Beck XTM console) issue 359: guide crawlers from wbsps.ca to the Ward-Beck Systems archive).
 *
 *   robots    public/robots.txt lets every crawler read everything and names the sitemap
 *   sitemap   public/sitemap.xml lists each page of the build one time, by its address on wbsps.ca, and no page that is gone
 *   llms      public/llms.txt names the archive, its repository and the organisation
 *   head      index.html has one title, the canonical address, a description that names the archive, the link preview
 *             tags, and structured data (JSON-LD: JavaScript Object Notation for Linked Data) that parses and names the
 *             publisher, the site and the archive
 *   links     the page holds plain links to the archive and to its repository, which a crawler can follow with no script
 *   verify    html/head/site-verification.html holds nothing but the verification tags of the search engines
 *
 * It reads the source (the page with its parts, public/), so it needs no build and no network. It does not tell whether a
 * search engine has read the site: that is seen in its own console.
 *
 * Usage: node tools/check-crawler-files.mjs      Exit 1 on any fault.
 */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { test } from 'node:test';
import { readPage } from './page-parts.mjs';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SITE = 'https://wbsps.ca/';
const ARCHIVE = 'https://wardbecksystems.github.io/WBSps.ca/';
const ARCHIVE_REPOSITORY = 'https://github.com/WardBeckSystems/WBSps.ca';
const read = (path) => readFileSync(join(ROOT, path), 'utf8');
/** The pages that Vite builds from the root (vite.config.ts `input`); every page of public/ is copied as it is. */
const BUILT_PAGES = ['index.html', 'controls.html', 'automation.html'];
const page = readPage(ROOT);
const head = page.slice(0, page.indexOf('</head>'));

test('robots.txt: every crawler may read everything, and the sitemap is named', () => {
  const lines = read('public/robots.txt').split('\n').map((line) => line.trim()).filter((line) => line && !line.startsWith('#'));
  assert.deepEqual(lines, ['User-agent: *', 'Allow: /', `Sitemap: ${SITE}sitemap.xml`]);
});

test('sitemap.xml: each page of the build, one time, and no page that is gone', () => {
  const sitemap = read('public/sitemap.xml');
  assert.match(sitemap, /^<\?xml version="1\.0" encoding="UTF-8"\?>\n/);
  assert.match(sitemap, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/);
  const listed = [...sitemap.matchAll(/<loc>([^<]*)<\/loc>/g)].map((found) => found[1]);
  assert.equal(new Set(listed).size, listed.length, 'an address is listed two times');
  for (const address of listed) assert.ok(address.startsWith(SITE), `${address} is not an address of ${SITE}`);
  const pages = [...BUILT_PAGES, ...readdirSync(join(ROOT, 'public')).filter((name) => name.endsWith('.html'))];
  const wanted = pages.map((name) => (name === 'index.html' ? SITE : SITE + name)).sort();
  assert.deepEqual(listed.toSorted(), wanted, 'the sitemap and the pages of the build differ');
  for (const name of BUILT_PAGES) assert.ok(existsSync(join(ROOT, name)), `${name} is not a page of the build any more`);
});

test('llms.txt: the archive, its repository and the organisation', () => {
  const text = read('public/llms.txt');
  for (const address of [ARCHIVE, ARCHIVE_REPOSITORY, 'https://github.com/WardBeckSystems', `${ARCHIVE}sitemap.xml`, SITE]) assert.ok(text.includes(`(${address})`), `no link to ${address}`);
  assert.match(text, /^# .+\n\n> .+/, 'the title and the summary come first');
});

test('the head: one title, the canonical address, the description, the link preview tags', () => {
  assert.equal([...head.matchAll(/<title>/g)].length, 1, 'more than one title in the head');
  assert.ok(head.includes(`<link rel="canonical" href="${SITE}">`));
  const description = head.match(/<meta name="description" content="([^"]*)">/)?.[1] ?? '';
  assert.match(description, /archive/i, 'the description does not name the archive');
  assert.ok(description.length <= 300, 'the description is longer than a search result shows');
  const preview = Object.fromEntries([...head.matchAll(/<meta property="og:([a-z_]+)" content="([^"]*)">/g)].map((found) => [found[1], found[2]]));
  assert.deepEqual(Object.keys(preview).sort(), ['description', 'image', 'site_name', 'title', 'type', 'url']);
  assert.equal(preview.url, SITE);
  assert.ok(existsSync(join(ROOT, 'public', preview.image.slice(SITE.length))), `${preview.image} is not a file of the build`);
});

test('the structured data parses and names the publisher, the site and the archive', () => {
  const blocks = [...head.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((found) => JSON.parse(found[1]));
  assert.equal(blocks.length, 1);
  assert.equal(blocks[0]['@context'], 'https://schema.org');
  const byType = Object.fromEntries(blocks[0]['@graph'].map((entry) => [entry['@type'], entry]));
  assert.deepEqual(Object.keys(byType).sort(), ['CollectionPage', 'Organization', 'WebApplication', 'WebSite']);
  assert.equal(byType.Organization.url, SITE);
  assert.ok(byType.Organization.sameAs.includes(ARCHIVE) && byType.Organization.sameAs.includes('https://github.com/WardBeckSystems'));
  assert.ok(existsSync(join(ROOT, 'public', byType.Organization.logo.slice(SITE.length))), 'the logo is not a file of the build');
  assert.equal(byType.WebSite.url, SITE);
  assert.equal(byType.WebApplication.url, SITE);
  assert.equal(byType.CollectionPage.url, ARCHIVE);
  assert.ok(byType.CollectionPage.sameAs.includes(ARCHIVE_REPOSITORY));
  // each reference points at an entry of this block
  const identities = new Set(blocks[0]['@graph'].map((entry) => entry['@id']));
  for (const entry of blocks[0]['@graph']) for (const field of ['publisher', 'isPartOf']) if (entry[field]) assert.ok(identities.has(entry[field]['@id']), `${entry['@type']}.${field} points at nothing`);
});

test('plain links to the archive and to its repository are in the page itself', () => {
  for (const address of [ARCHIVE, ARCHIVE_REPOSITORY]) assert.match(page, new RegExp(`<a [^>]*href="${address.replaceAll('.', '\\.')}"`), `no plain link to ${address}`);
});

test('the verification part holds only the tags of the search engines', () => {
  const part = read('html/head/site-verification.html').replace(/<!--[\s\S]*?-->/g, '');
  const tags = part.split('\n').map((line) => line.trim()).filter(Boolean);
  for (const tag of tags) assert.match(tag, /^<meta name="(google-site-verification|msvalidate\.01)" content="[A-Za-z0-9_-]{8,}" ?\/?>$/, `not a verification tag: ${tag}`);
  assert.ok(tags.length <= 2);
  assert.ok(head.includes('include') === false && page.includes('Site verification for the search engines'), 'the part is not in the head of the page');
});

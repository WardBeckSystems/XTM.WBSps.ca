/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * stand-in-tap.mjs: serves a build of the console and stands in for the Audio Tap behind it, for the checks of the
 * console features that need a Tap which keeps what the page sends (the pinned strips, the auxiliary sends, the
 * operator's own controls).
 *
 * What: GET /api/faders answers a console state that the check can change; POST /api/faders is kept in `posts` and
 * written into that state as the Tap does for the fields the faces send. GET /api/params answers the registry the check
 * gives (with `rev`, `path` and `since`); POST /api/params is kept in `parameterPosts` and sets the value. Every other
 * /api call answers 404, but /api/version: a Tap new enough for any page. The page is told this server is its Tap (`xtm.tap`); the ports of a real Tap are shut in Chrome.
 *
 * Reads:   the build folder
 * Writes:  nothing
 * Used by: tools/check-pinned-bucket.mjs, tools/check-auxiliary-sends.mjs, tools/check-own-controls.mjs
 */
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, resolve, sep } from 'node:path';

const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.wasm': 'application/wasm', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.woff2': 'font/woff2', '.woff': 'font/woff', '.ttf': 'font/ttf' };
const POLICY = "default-src 'self' data: blob: 'unsafe-inline' 'unsafe-eval'";

/** Gives one auxiliary send at its start: off level, after the fader, ON. */
const freshSend = () => ({ level_db: -60, pre: false, on: true, pan: null, rear: 0 });
/** Gives channel `channelNumber` as a Tap answers it at its start, with `changes` over it. */
export const standInChannel = (channelNumber, changes = {}) => ({
  ch: channelNumber, stereo: false, flow: `flow-${channelNumber}`, label: `SOURCE ${channelNumber}`, sens_db: 0, filt: true, comp: false, filt_module: '', comp_module: '', ins: false, ins_send: '', ins_ret: '', ins_label: '',
  level_db: 0, pan: 0, push: 0, pull: 0, on: true, solo: false, m1: true, m2: true, subs: Array(8).fill(false), gca: 0, aux: Array.from({ length: 8 }, freshSend), dbfs: [-120], ...changes,
});
/** Gives the state of a Tap with `channelCount` channels, eight group masters and `sendCount` auxiliary masters. */
export function standInState(channelCount = 128, sendCount = 8) {
  return {
    channels: Array.from({ length: channelCount }, (_, channelIndex) => ({ ...standInChannel(channelIndex + 1), aux: Array.from({ length: sendCount }, freshSend) })),
    groups: [], aux_masters: Array.from({ length: sendCount }, () => ({ level_db: 0, on: true, dbfs: [-120] })),
    gcas: Array.from({ length: 8 }, (_, amplifierIndex) => ({ gca: amplifierIndex + 1, level_db: 0, on: true, strips: [] })),
    buses: { master: { flow: 'wbs-faders-master', dbfs: [-120, -120] }, sub: { flow: 'wbs-faders-sub', dbfs: [] }, aux: { flow: 'wbs-faders-aux', dbfs: [] } }, outs: [], error: '',
  };
}

/** Writes a POST body of /api/faders into the state: a channel, one of its sends, a group master, an auxiliary master. */
function applyFaders(state, body) {
  const { ch: channelNumber, aux: sendNumber, gca: amplifierNumber, aux_master: masterNumber, ...rest } = body;
  if (channelNumber === undefined && amplifierNumber !== undefined) { const amplifier = state.gcas?.find((entry) => entry.gca === amplifierNumber); if (amplifier) Object.assign(amplifier, rest); return; }
  if (masterNumber !== undefined) { if (state.aux_masters[masterNumber - 1]) Object.assign(state.aux_masters[masterNumber - 1], rest); return; }
  const channel = state.channels.find((entry) => entry.ch === channelNumber);
  if (!channel) return;
  if (sendNumber !== undefined) { if (channel.aux[sendNumber - 1]) Object.assign(channel.aux[sendNumber - 1], rest); }
  else Object.assign(channel, amplifierNumber === undefined ? rest : { ...rest, gca: amplifierNumber });
}

/** Answers GET /api/params from the registry: all, or what is under `path`, or only what changed after `since`. */
function answerParameters(standIn, url) {
  // as the Tap: `path` is a list with commas and finds only what is under a path; `since` 0 (or none) gives all
  const under = url.searchParams.get('path')?.split(',').filter(Boolean), since = +(url.searchParams.get('since') ?? 0);
  const listed = standIn.parameters.filter((parameter) => (!under || under.some((prefix) => parameter.path.startsWith(`${prefix}/`))) && (since <= 0 || (parameter.rev ?? 0) > since));
  return { rev: standIn.revision, params: listed };
}

/** Sets a parameter from a POST of /api/params `{path, value}`; gives the answer and its status. */
function setParameter(standIn, body) {
  const parameter = standIn.parameters.find((entry) => entry.path === body.path);
  if (!parameter) return [404, { error: `no parameter ${body.path}` }];
  if (standIn.refuse?.(body)) return [400, { error: 'refused' }];
  parameter.value = body.value;
  parameter.rev = ++standIn.revision;
  return [200, { ok: true, rev: standIn.revision }];
}

/**
 * Starts the server on a free port of this computer. Gives { server, base, state, posts, parameters, parameterPosts,
 * revision, gets, close() }: the check changes `state` and `parameters` as it likes.
 */
export async function startStandInTap(buildDirectory) {
  const root = resolve(buildDirectory);
  const standIn = { state: standInState(), posts: [], parameters: [], parameterPosts: [], revision: 1, gets: [], refuse: null, parametersGone: false };
  const body = (request) => new Promise((done) => { let text = ''; request.on('data', (chunk) => { text += chunk; }); request.on('end', () => { try { done(JSON.parse(text)); } catch { done(null); } }); });
  const json = (answer, status, value) => { answer.writeHead(status, { 'content-type': 'application/json', 'cache-control': 'no-store' }); answer.end(JSON.stringify(value)); };
  const server = createServer(async (request, answer) => {
    const url = new URL(request.url, 'http://stand-in');
    if (url.pathname === '/api/faders') {
      if (request.method === 'GET') return json(answer, 200, standIn.state);
      const sent = await body(request);
      if (sent) { standIn.posts.push(sent); applyFaders(standIn.state, sent); }
      return json(answer, 200, {});
    }
    if (url.pathname === '/api/params' && !standIn.parametersGone) {
      if (request.method === 'GET') { standIn.gets.push(url.search); return json(answer, 200, answerParameters(standIn, url)); }
      const sent = await body(request);
      if (!sent) return json(answer, 400, { error: 'no body' });
      standIn.parameterPosts.push(sent);
      const [status, value] = setParameter(standIn, sent);
      return json(answer, status, value);
    }
    // a Tap new enough for any page, so that no REPLACE THE TAP question covers the racks
    if (url.pathname === '/api/version') return json(answer, 200, { tap_version: '99.12.31' });
    if (url.pathname.startsWith('/api/')) { answer.writeHead(404); return answer.end(); }
    const filePath = resolve(root, `.${decodeURIComponent(url.pathname)}`.replace(/\/$/, '/index.html'));
    const found = request.method === 'GET' && filePath.startsWith(root + sep) && existsSync(filePath) && statSync(filePath).isFile();
    answer.writeHead(found ? 200 : 404, { 'content-type': TYPES[extname(filePath)] ?? 'application/octet-stream', 'content-security-policy': POLICY });
    answer.end(found ? readFileSync(filePath) : '');
  });
  await new Promise((listening) => server.listen(0, '127.0.0.1', listening));
  return Object.assign(standIn, { server, base: `http://127.0.0.1:${server.address().port}/`, close: () => server.close() });
}

/** The script a page runs before it loads: this server is its Tap, and `stores` are in its stores (only keys not yet set, so a reload keeps the page's own). */
export const pageStores = ({ local = {}, session = {} } = {}) => `try { if (window === top) { localStorage.setItem('xtm.tap', location.origin); for (const [key, value] of Object.entries(${JSON.stringify(local)})) if (localStorage.getItem(key) === null) localStorage.setItem(key, value); for (const [key, value] of Object.entries(${JSON.stringify(session)})) if (sessionStorage.getItem(key) === null) sessionStorage.setItem(key, value); } } catch { /* the blank page has no storage */ }`;

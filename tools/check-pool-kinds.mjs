/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * check-pool-kinds.mjs: the POOL MANAGER's M (microphones), V (video sources) and C (cameras) hold what they should.
 *
 * Why: these groupings are rules over flow ids, labels and the TAP (Audio Tap)'s answers (src/views/xtm/lib/pool-kinds.ts,
 * XTM.WBSps.ca#207, #209, #210). The answers here are stand-ins in the shapes the TAP gives.
 *
 *     node tools/check-pool-kinds.mjs     # exit 1: a flow stands in the wrong group
 */
import assert from 'node:assert/strict';
import { kindOfFlow, noKnowledge, readVideo } from '../src/views/xtm/lib/pool-kinds.ts';

const knowledge = noKnowledge();
const kind = (id, label = id) => kindOfFlow(id, label, undefined, knowledge);

// M: every flow a person speaks into; nothing that is a mix
for (const id of ['wbs-coms-mic1', 'wbs-coms-pnl1rx', 'wbs-coms-pnl8rx', 'wbs-microcom-rx-2', 'wbs-flow-browser-mic', 'wbs-arena-mic-3'])
  assert.equal(kind(id), 'MICROPHONES', id);
assert.equal(kind('wbs-rack-m467-41', 'M7886 ANNOUNCER 1 MIC · Gated'), 'MICROPHONES');
for (const id of ['wbs-coms-pnl1', 'wbs-coms-stn1', 'wbs-coms-line1rx', 'wbs-coms-party', 'wbs-faders-master', 'wbs-arena-mix'])
  assert.notEqual(kind(id), 'MICROPHONES', id);
// an input on a channel that has a microphone chosen is that microphone; a bus or a mix on such a channel is not
knowledge.channelMicrophones = new Set(['wbs-in-card-1', 'wbs-rx1', 'wbs-faders-master', 'wbs-arena-mix']);
assert.equal(kind('wbs-in-card-1'), 'MICROPHONES');
assert.equal(kind('wbs-rx1'), 'MICROPHONES');
assert.equal(kind('wbs-in-card-2'), 'SOUND CARDS');
assert.equal(kind('wbs-faders-master'), 'CONSOLE');
assert.equal(kind('wbs-arena-mix'), 'PLACES');
knowledge.channelMicrophones = new Set();

// V and C: the test player's write, an unnamed module's video flow, cameras by engine, name and gateway input
const flow = (flow_id, extra = {}) => ({ flow_id, media_type: 'video/v210', writer: {}, ...extra });
const answers = {
  matrix: { domains: { local: { label: 'LOCAL', flows: [
    flow('player-flow'), flow('11111111-aaaa-bbbb-cccc-000000000001', { label: 'PROGRAMME OUT' }), flow('engine-flow', { label: 'JIB NORTH', source_id: 's1' }),
    flow('engine-proxy', { source_id: 's1' }), flow('named-flow', { label: 'CAM 4' }), flow('wide-shot', { label: 'WIDE SHOT' }),
    { flow_id: 'captions', media_type: 'video/smpte291', format: 'urn:x-nmos:format:data' },
  ] } } },
  plugins: [{ devices: [{ kind: 'video-player', writes: ['mxl:player-flow'] }, { kind: 'camera', writes: ['module-camera'] }] }],
  ptz: { cameras: [{ flow_id: 'engine-flow', pgm: true, pvw: false }, { flow_id: null }] },
  gateways: { sdi: [{ flow_id: 'wide-shot', direction: 'ingest', label: 'SDI 1' }, { flow_id: 'sdi-two', direction: 'ingest', source_label: 'CAM 2' }], srt: [{ flow_id: 'sent', direction: 'egress', label: 'CAM SEND' }] },
};
readVideo(knowledge, answers, {});
for (const id of ['player-flow', '11111111-aaaa-bbbb-cccc-000000000001', 'wide-shot']) assert.equal(kind(id), 'VIDEO SOURCES', id);
for (const id of ['engine-flow', 'engine-proxy', 'named-flow', 'module-camera', 'sdi-two']) assert.equal(kind(id), 'CAMERAS', id);
assert.ok(![...knowledge.video].some((id) => knowledge.cameras.has(id)), 'no flow is in both');
assert.equal(knowledge.tally.get('engine-flow'), 'pgm');
assert.ok(!knowledge.cameras.has('sent') && !knowledge.video.has('captions'));
assert.ok(knowledge.gatewayInputs.has('wide-shot') && !knowledge.gatewayInputs.has('sent'));

// the user's word wins: a camera with any name is a camera, and a flow named as one can be said not to be
readVideo(knowledge, answers, { 'wide-shot': true, 'named-flow': false, 'wbs-cam-9': false });
assert.equal(kind('wide-shot'), 'CAMERAS');
assert.equal(kind('named-flow'), 'VIDEO SOURCES');
assert.notEqual(kind('wbs-cam-9'), 'CAMERAS');
console.log('pool kinds: M, V and C hold what they should');

/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * Tests src/audio/engine/sources/xmxl-aoip-flows.ts and xmxl-cbc-flows.ts: the discovery lists only the devices,
 * flows and formats that the TAP and the CBC (Canadian Broadcasting Corporation) containers report (issue #96).
 *
 * Why: the discovery showed a MoipBuddy gateway, four fixed Dante groups, a fixed RAVENNA (RAVENNA audio-over-IP technology) address, fixed "2ch L24"
 * SAP (Session Announcement Protocol) sessions and fixed CBC flow ids. A user who picked one got no audio.
 *
 * Usage: node tools/check-xmxl-aoip.mjs (Node 22.6+ strips the TypeScript types).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { avahiUnescape, danteInstances, ravennaInstances, sapInstance } from '../src/audio/engine/sources/xmxl-aoip-flows.ts';
import { generatorFlows, playerFlows } from '../src/audio/engine/sources/xmxl-cbc-flows.ts';

const device = { name: 'Dev-A', ip: '10.0.0.5', port: 4440, manufacturer: 'Maker' };
const channelEntry = (channelNumber, deviceName = 'Dev-A') => ({ channel: `Ch${channelNumber}@${deviceName}`, sample_rate: 96000, bit_depth: 24, ip: '10.0.0.5' });

test('Dante: one flow per device with its own channel count and rate', () => {
  const aoip = { dante: { devices: [device, device], channels: [channelEntry(1), channelEntry(2), channelEntry(3), channelEntry(1), channelEntry(1, 'Other')] } };
  const list = danteInstances(aoip, 0);
  assert.equal(list.length, 1);
  assert.equal(list[0].flows.length, 1);
  assert.equal(list[0].flows[0].channelCount, 3);
  assert.equal(list[0].flows[0].sampleRate, 96000);
  assert.equal(list[0].flows[0].label, 'Dev-A Ch 1-3 (3ch L24 @ 96000Hz)');
});

test('Dante: a device with no channels has no flow', () => {
  assert.deepEqual(danteInstances({ dante: { devices: [device], channels: [] } }, 0)[0].flows, []);
});

test('RAVENNA: one instance per host, its own RTSP address, format from the heard SDP or unknown', () => {
  const aoip = {
    ravenna: {
      streams: [
        { name: 'Desk\\032preMO', host: 'H1.local', ip: '10.0.0.7', port: 554, url: 'rtsp://10.0.0.7:554/Desk\\032preMO' },
        { name: 'Other', host: 'H1.local', ip: '10.0.0.7', port: 554, url: 'rtsp://10.0.0.7:554/Other' },
        { name: 'Other', host: 'H1.local', ip: '10.0.0.7', port: 554, url: 'rtsp://10.0.0.7:554/Other' },
      ],
    },
  };
  const wild = [{ protocol: 'ravenna', name: 'Desk preMO', origin_ip: '10.0.0.7', channels: 2, sample_rate: 48000, encoding: 'L24' }];
  const list = ravennaInstances(aoip, wild, 0);
  assert.equal(list.length, 1);
  assert.equal(list[0].baseUrl, 'rtsp://10.0.0.7:554');
  assert.equal(list[0].flows.length, 2);
  assert.equal(list[0].flows[0].label, 'Desk preMO (2ch L24 @ 48000Hz)');
  assert.equal(list[0].flows[1].label, 'Other (format unknown)');
  assert.equal(list[0].flows[1].channelCount, 0);
});

test('SAP: sessions only from the heard list, with their SDP format', () => {
  assert.equal(sapInstance({}, [], 0), null);
  const instance = sapInstance({}, [{ protocol: 'sap', name: 'LTC', channels: 1, sample_rate: 48000, encoding: 'L24' }], 0);
  assert.equal(instance.flows.length, 1);
  assert.equal(instance.flows[0].label, 'LTC (1ch L24 @ 48000Hz)');
});

test('no MoipBuddy or fixed entry from an empty TAP answer', () => {
  const all = [...danteInstances({}, 0), ...ravennaInstances({}, [], 0), sapInstance({}, [], 0)].filter(Boolean);
  assert.deepEqual(all, []);
});

test('avahi escapes', () => {
  assert.equal(avahiUnescape('Digital\\032inputs\\0321-8\\032\\04042-06-A2\\041'), 'Digital inputs 1-8 (42-06-A2)');
});

test('CBC generator and player: only the flow UUIDs in /pipeline/status', () => {
  const generator = generatorFlows({ flow_uuids: { video: 'v', audio1: 'a1', audio2: 'a2' }, audio1: { channels: 2, pattern: '1 kHz tone' }, audio2: { channels: 2 } });
  assert.deepEqual(generator.map((flow) => flow.flowId), ['a1', 'a2']);
  assert.equal(generator[0].channelCount, 2);
  assert.deepEqual(generatorFlows({}), []);
  const player = playerFlows({ file: 'x.ts', flow_uuids: { video: 'v', audio: 'a' }, streams: { streams: [{ type: 'audio', channels: 1, sample_rate: 48000 }] } });
  assert.deepEqual(player.map((flow) => [flow.flowId, flow.channelCount, flow.sampleRate]), [['a', 1, 48000]]);
  assert.deepEqual(playerFlows({ flow_uuids: { video: 'v' } }), []);
});

/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The words of the SDP (Session Description Protocol) key of `CH PATH`: each hop of a channel's path in signal order,
 * what it takes, what it does, and what it inherits from the hop before (channels, application, domain).
 *
 * Why: user, 2026-12-29: "i want an SDP button here that explains the flow --- and the signal inheritance".
 *
 * Pure (no DOM (Document Object Model)). Used by: channel-path-view.ts.
 */

import { sdpAddress, sdpTags, type PathHop } from './channel-path';

/** One step of the story. */
export interface StoryStep {
  /** Its name: the flow's label, or the module. */
  name: string;
  /** What the hop is (SOURCE, INSERT, FADER …). */
  role: string;
  /** Label and text, in the order shown. */
  facts: [label: string, text: string][];
}

/** Gives a count of channels in words. */
const channelWords = (count: number): string => (count === 1 ? 'mono' : count === 2 ? 'stereo' : count === 6 ? '5.1' : `${count} channels`);

/** Gives the steps of `hops`. A fact that a hop does not declare itself is told as inherited, with the hop it came from. */
export function pathStory(channel: number, hops: PathHop[]): StoryStep[] {
  let channels: { count: number; from: string } | null = null;
  let application: { words: string; from: string } | null = null;
  return hops.map((hop): StoryStep => {
    const facts: StoryStep['facts'] = [];
    const node = hop.kind === 'flow' || hop.kind === 'equaliser' ? hop.node : null;
    const name = hop.kind === 'fader' ? `M470F CH ${channel}` : hop.kind === 'group' ? `M473 SUB-GROUP ${hop.group}` : hop.kind === 'auxiliary' ? `M479 AUX ${hop.auxiliaries.join(', ')}`
      : hop.kind === 'sender' ? hop.sender.name : hop.kind === 'gap' ? hop.title : hop.kind === 'origin' ? 'OUTSIDE THE TAP' : hop.kind === 'more' ? `${hop.ids.length} MORE` : node!.label || node!.id;
    if (node) {
      facts.push(['FLOW', node.id]);
      const inputs = (node.inputs ?? []).map((input) => input.flow ?? input.origin ?? '').filter(Boolean);
      if (inputs.length) facts.push(['TAKES', inputs.join(', ')]);
      const steps = (node.steps ?? []).map((step) => step.what);
      if (steps.length) facts.push(['DOES', hop.kind === 'flow' && hop.line ? `CH: ${hop.line}` : steps.join(' · ')]);
      const count = (node as { channel_count?: number }).channel_count;
      if (count) {
        facts.push(['CHANNELS', !channels ? `${channelWords(count)}: set here` : channels.count === count ? `${channelWords(count)}: inherited from ${channels.from}` : `${channelWords(count)}: changed here from ${channelWords(channels.count)}`]);
        if (!channels || channels.count !== count) channels = { count, from: name };
      }
    }
    if (hop.kind === 'origin') facts.push(['FROM', hop.words]);
    if (hop.kind === 'group') facts.push(['DOES', hop.line]);
    if (hop.kind === 'gap' || hop.kind === 'more') facts.push(['NOTE', hop.why]);
    if (hop.kind === 'sender') {
      const { session, address } = sdpAddress(hop.sender.sdp);
      facts.push(['SDP', `s=${session || '(none)'} · c=${address || '(none)'}`]);
    }
    const sdp = hop.kind === 'sender' ? hop.sender.sdp : hop.kind === 'flow' ? hop.senders.map((sender) => sender.sdp).find((text) => sdpTags(text)) : null;
    const tags = sdpTags(sdp);
    if (tags) {
      const words = `${tags.model} ${tags.name}`.trim() + (tags.domain ? ` · ${tags.domain}` : '');
      facts.push(['APPLICATION', `${words}: declared by its SDP`]);
      application = { words, from: name };
    } else if (node && application) facts.push(['APPLICATION', `${application.words}: inherited from ${application.from} (no SDP of its own)`]);
    return { name, role: hop.role.toUpperCase(), facts };
  });
}

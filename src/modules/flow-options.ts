/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The red flow pickers' options (insert racks, the console's channels and SUB GROUPs, INTERCOM receivers, a place's
 * positions): the TAP's MXL flows less the picker's own, built once per list and shared by every picker of `key`
 * (src/views/xtm/lib/lazy-options.ts, #65). A picker holds its picked flow alone until it opens.
 */
import { racks, type RackFlow } from '../audio/engine/racks';
import { sharedOptions } from '../views/xtm/lib/lazy-options';

const esc = (v: unknown) => String(v ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));

export interface FlowPickLook {
  /** the option's tooltip (default: domain · channels ch) */
  title?: (f: RackFlow) => string;
  /** before the label (the gate's KEY picker: "KEY ") */
  prefix?: string;
}

/** `{ attr, opts }` for a picker of the TAP's flows less `skip`, `cur` picked (see sharedOptions). */
export function flowOptions(key: string, skip: (f: RackFlow) => boolean, cur: string | undefined, look: FlowPickLook = {}, not = ''): { attr: string; opts: string } {
  const all = racks.flows;
  const title = look.title ?? ((f: RackFlow) => `${f.domain} · ${f.channels} ch`);
  const sig = all.map((f) => `${f.id}\u0001${f.label}\u0001${f.channels}\u0001${f.domain}\u0001${f.rate}`).join('\u0002');
  return sharedOptions(key, () => all.filter((f) => !skip(f)).map((f) => ({
    value: f.id,
    html: `<option value="${esc(f.id)}" title="${esc(title(f))}">${esc(look.prefix ?? '')}${esc(f.label)} (${f.channels})</option>`,
  })), sig, cur, not);
}

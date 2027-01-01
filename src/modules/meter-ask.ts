/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * A click on a meter of any module asks: monitor its flow on the XTM (Ward-Beck XTM console) meters?
 *
 * Why: the user asked for it (user, 2027-01-01: "clicking any meter on the panel should ask the user if they want to
 * monitor this one on the XTM meters as a flow"). One listener for the page, so a face needs no code of its own.
 *
 * Where the flow comes from, in order:
 * - The face says it: data-meter-flow, or one of the older attributes in NAMED, on the meter or around it.
 * - Else the card of the module names its device, and GET /api/plugins tells what the device writes (or, when it writes
 *   nothing, what it reads). More than one flow: the question has a list.
 *
 * The INPUT 1-4 keys keep their inputs: like a pick in the device list, the flow is on the meters with no INPUT key lit,
 * and an INPUT key brings its own input back.
 *
 * - A control over a meter keeps its click, and so does a meter that plays its input already (the inputs of the ROUTER).
 * - The keyboard reaches the same flows in the list of an INPUT key.
 *
 * Used by: src/app.ts.
 */
import { tapBase } from '../core/tap-base';
import { deviceOf, type Device } from './board-meters';

/** The meters of the faces: needles, vanes and bars. */
const METERS = '.ir-vusq, .ir-vu, [data-ir-vu], [data-meter-flow], .nl-vu, .mb-vu, .bridge-meter, .bw-vu, .sg-auxvu, .obs-vu-cell, .strip-bars, .rc-tx-bars, .rc-tx-meter, .wr-chbars, .bs-meter, .rc-arp-vu, .rc-shep-bars, .rc-pod-vu, .tcrc-vu, .m460-vu-svg, .m460-cr-meter-box';
/** What keeps its own click: a control, the board behind a module, an input of the ROUTER (its click plays it). */
const KEEPS = 'button, input, select, textarea, a, label, dialog, [role="slider"], [role="button"], .pcb-host, .wr-in-meter';
/** The attributes that hold the identity of a flow. */
const NAMED = ['data-meter-flow', 'data-obs-vu-flow', 'data-tx-bars', 'data-bs-flow', 'data-shep-flow', 'data-flow-ring', 'data-flow'];

/** One flow that the question offers. */
export interface MeterFlow { id: string; label: string }
/** What a meter carries: its flows, or why there is none. */
export interface Carried { flows: MeterFlow[]; why: string }

/** Gives the meter under a click, or null when something else keeps the click. */
export function meterAt(target: Element): Element | null {
  const meter = target.closest(METERS), keeper = target.closest(KEEPS);
  if (!meter || (keeper && !keeper.contains(meter)) || (keeper && keeper.matches('.pcb-host, .wr-in-meter, dialog, button, a, label'))) return null;
  // The meter of a transmitter opens and closes its details: only the click that opens them asks.
  return meter.closest('[aria-expanded="false"]') ? null : meter;
}

/** Gives the flow that the face itself says, '' for none. */
export function namedFlow(meter: Element): string {
  for (const attribute of NAMED) {
    const flow = (meter.querySelector(`[${attribute}]`) ?? meter.closest(`[${attribute}]`))?.getAttribute(attribute);
    if (flow) return flow;
  }
  // The bunch of meters: the flow that its list shows.
  return meter.closest('.mb-mod')?.querySelector<HTMLSelectElement>('.mb-source')?.value ?? '';
}

/** Gives the flows of a device: what it writes, else what it reads. */
export function flowsOf(device: Device | undefined): string[] {
  const flows = device?.writes.length ? device.writes : device?.reads ?? [];
  return [...new Set(flows.map((flow) => flow.replace(/^mine:/, '')))];
}

const get = async <Answer>(path: string): Promise<Answer | null> => {
  const response = await fetch(`${tapBase()}${path}`, { cache: 'no-store' });
  return response.ok ? response.json() as Promise<Answer> : null;
};

/** Finds what the meter carries: the flow that the face says, else the flows of the device of its module. */
async function carriedBy(meter: Element): Promise<Carried> {
  try {
    const listed = (await get<{ flows: MeterFlow[] }>('/api/racks/flows'))?.flows ?? [];
    const named = namedFlow(meter);
    let flows = named ? [named] : [];
    if (!named) {
      const engine = (await (await import('./module-board')).cardUnder(meter))?.engine;
      if (!engine) return { flows: [], why: 'This meter is in the page only: it has no flow.' };
      const plugins = await get<{ name: string; devices: Device[] }[]>(`/api/plugins?plugin=${encodeURIComponent(engine.plugin)}`);
      flows = flowsOf(deviceOf(plugins?.find((plugin) => plugin.name === engine.plugin)?.devices ?? [], engine.device, engine.copy));
    }
    return { flows: flows.map((id) => ({ id, label: listed.find((flow) => flow.id === id)?.label ?? id })), why: flows.length ? '' : 'Nothing is routed to this meter.' };
  } catch {
    return { flows: [], why: 'There is no Audio Tap: a meter has a flow only with one.' };
  }
}

/** Asks the question. Gives the flow to monitor, or null. */
export function askMonitor({ flows, why }: Carried): Promise<string | null> {
  return new Promise((resolve) => {
    document.querySelector('.meter-ask')?.remove();
    const dialog = document.createElement('dialog'), form = document.createElement('form'), title = document.createElement('p'), what = document.createElement('p');
    dialog.className = 'meter-ask';
    form.method = 'dialog';
    title.textContent = flows.length ? 'Monitor this on the XTM meters?' : 'No flow to monitor';
    title.id = 'meterAskTitle';
    dialog.setAttribute('aria-labelledby', title.id);
    what.className = 'meter-ask-flow';
    const list = document.createElement('select');
    list.setAttribute('aria-label', 'Flow');
    list.append(...flows.map((flow) => new Option(flow.label, flow.id)));
    if (flows.length > 1) what.append(list);
    else what.textContent = flows[0]?.label ?? why;
    const key = (text: string, value: string) => {
      const button = document.createElement('button');
      button.className = 'wbs-key';
      button.value = value;
      button.textContent = text;
      return button;
    };
    form.append(title, what, ...(flows.length ? [key('MONITOR', 'yes'), key('CANCEL', '')] : [key('CLOSE', '')]));
    dialog.append(form);
    dialog.addEventListener('close', () => { dialog.remove(); resolve(dialog.returnValue === 'yes' ? list.value : null); });
    document.body.append(dialog);
    dialog.showModal();
  });
}

/** Starts the listener. `monitor` puts a flow on the XTM meters. Why: src/app.ts calls it one time. */
export function initialiseMeterAsk(monitor: (flow: string) => void): void {
  let asking = false;
  document.addEventListener('click', (clickEvent) => {
    const meter = clickEvent.target instanceof Element && !clickEvent.defaultPrevented ? meterAt(clickEvent.target) : null;
    if (!meter || asking) return;
    asking = true;
    void carriedBy(meter).then(askMonitor).then((flow) => { if (flow) monitor(flow); }).finally(() => { asking = false; });
  });
}

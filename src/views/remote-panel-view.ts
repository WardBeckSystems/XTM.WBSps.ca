/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * REMOTE: a bucket that reads the tree of a device found on the network, over the control protocol that the device
 * speaks, and builds a touch panel from it, as well as it can.
 *
 * Why: user, 2026-12-23: "a new bucket that sees a device tree and control protocol and builds a touch panel of its best
 * effort".
 *
 * The Tap does the protocol work: GET / POST /api/ember (Ember+) and /api/is12 (NMOS (Networked Media Open
 * Specifications) IS-12). Here both become one shape: controls with a place in a tree. The kind of a control picks its
 * widget: true or false → a key; a number with a range → a fader; a number → a field with − and +; a list of choices →
 * keys; words → a field; an action → a key; read only → a readout.
 */

import './remote-panel.css';
import { ShownTimer } from '../modules/visible-loop';
import { tapBase } from '../core/tap-base';

const DAEMON = tapBase();
/** The most controls on one panel. */
const MOST = 200;

type Protocol = 'ember' | 'is12';
interface Device { protocol: Protocol; address: string; name: string }
interface Control {
  place: string[];
  name: string;
  kind: 'switch' | 'number' | 'choice' | 'words' | 'action';
  value: unknown;
  fixed: boolean;
  minimum?: number;
  maximum?: number;
  step?: number;
  choices?: string[];
  write: (value: unknown) => unknown;
}

const escapeHtml = (value: unknown) =>
  String(value ?? '').replace(/[&<>"]/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[character]!));

/** The controls of an Ember+ provider's elements. Its closed nodes are asked for by `expand`. */
function emberControls(address: string, elements: any[]): Control[] {
  const names = new Map<string, string>(elements.map((element) => [element.path.join('.'), element.identifier || element.description || String(element.path.at(-1))]));
  return elements.filter((element) => element.kind === 'parameter' || element.kind === 'function').map((element) => {
    const path = element.path.join('.');
    const place = element.path.slice(0, -1).map((_: number, depth: number) => names.get(element.path.slice(0, depth + 1).join('.')) ?? '');
    const name = names.get(path)!;
    if (element.kind === 'function') {
      return { place, name, kind: 'action', value: null, fixed: Boolean(element.arguments?.length), write: () => ({ invoke: { addr: address, path, arguments: [] } }) };
    }
    // Ember+ parameter types: 1 integer, 2 real, 4 boolean, 5 trigger, 6 enumeration; access 2 and 3 can be written
    const choices = typeof element.enumeration === 'string' ? element.enumeration.split('\n') : undefined;
    const kind = element.type === 4 ? 'switch' : element.type === 5 ? 'action' : element.type === 6 && choices ? 'choice' : typeof element.value === 'number' ? 'number' : 'words';
    return {
      place, name, kind, value: element.value, fixed: !(element.access >= 2), choices,
      minimum: element.minimum ?? undefined, maximum: element.maximum ?? undefined, step: element.step ?? (element.type === 1 ? 1 : undefined),
      write: (value) => ({ set: { addr: address, path, value } }),
    };
  });
}

/** The controls of an IS-12 device's objects: the properties that can be written, the readings and its own methods. */
function is12Controls(address: string, objects: any[]): Control[] {
  const controls: Control[] = [];
  // the managers describe the device; they are not controls
  for (const object of objects.filter((candidate) => !candidate.className.endsWith('Manager'))) {
    const property = (name: string) => object.props.find((candidate: any) => candidate.name === name);
    const place: string[] = object.path.slice(1, -1);
    const title = property('label')?.value || object.description || object.role;
    const hasValue = Boolean(property('value'));
    // the properties that every object has are not controls
    for (const candidate of object.props) {
      const isValue = candidate.name === 'value';
      // a parameter object is its value alone
      if (candidate.sequence || (!isValue && (hasValue || candidate.readOnly || candidate.id.level === 1))) continue;
      const kind = candidate.typeName === 'NcBoolean' ? 'switch' : typeof candidate.value === 'number' ? 'number' : 'words';
      controls.push({
        place: isValue ? place : [...place, title], name: isValue ? title : candidate.name, kind, value: candidate.value, fixed: candidate.readOnly,
        write: (value) => ({ set: { href: address, oid: object.oid, id: candidate.id, value } }),
      });
    }
    // level 1 holds the methods that every object has
    for (const method of object.methods ?? []) {
      if (method.id.level === 1 || method.params?.length) continue;
      controls.push({ place: [...place, title], name: method.name, kind: 'action', value: null, fixed: false, write: () => ({ invoke: { href: address, oid: object.oid, methodId: method.id, arguments: {} } }) });
    }
  }
  return controls;
}

export class RemotePanelView {
  private devices: Device[] = [];
  private device: Device | null = null;
  private controls: Control[] = [];
  private shown: Control[] = [];
  private branch = '';
  private expand = new Set<string>();
  private drawn = '';

  constructor(private element: HTMLElement) {}

  build(): this {
    this.element.innerHTML = `<div class="remote">
      <nav class="remote-devices" aria-label="Devices found"></nav>
      <nav class="remote-tree" aria-label="The device's tree"></nav>
      <section class="remote-panel" aria-label="The touch panel"></section>
      <p class="remote-say" role="status"></p></div>`;
    this.element.addEventListener('click', (clickEvent) => this.click(clickEvent.target as HTMLElement));
    this.element.addEventListener('change', (changeEvent) => this.change(changeEvent.target as HTMLInputElement));
    new ShownTimer(1500, () => void this.poll()).watch(this.element);
    return this;
  }

  private find(selector: string): HTMLElement { return this.element.querySelector<HTMLElement>(selector)!; }

  private say(words: string): void { this.find('.remote-say').textContent = words; }

  private async read(path: string): Promise<any> {
    const response = await fetch(`${DAEMON}/api/${path}`, { cache: 'no-store' });
    if (!response.ok) throw new Error(`${path}: ${response.status}`);
    return response.json();
  }

  private async poll(): Promise<void> {
    const device = this.device;
    const query = (protocol: Protocol) => (device?.protocol !== protocol ? protocol
      : protocol === 'ember' ? `ember?open=${encodeURIComponent(device.address)}&expand=${encodeURIComponent([...this.expand].join(','))}`
        : `is12?open=${encodeURIComponent(device.address)}`);
    const [ember, is12] = await Promise.all([this.read(query('ember')).catch(() => null), this.read(query('is12')).catch(() => null)]);
    if (device !== this.device) return;
    this.devices = [
      ...(ember?.receive.providers ?? []).map((provider: any) => ({ protocol: 'ember' as const, address: provider.addr, name: provider.name })),
      ...(is12?.receive.endpoints ?? []).map((endpoint: any) => ({ protocol: 'is12' as const, address: endpoint.href, name: endpoint.label })),
    ];
    const open = (device?.protocol === 'ember' ? ember : is12)?.receive.open;
    if (device?.protocol === 'ember') {
      // walk the whole tree, level by level
      for (const element of open?.elements ?? []) if (element.kind === 'node' && this.expand.size < 500) this.expand.add(element.path.join('.'));
      this.controls = emberControls(device.address, open?.elements ?? []);
    } else if (device) this.controls = is12Controls(device.address, open?.objects ?? []);
    this.say(!ember && !is12 ? 'NO TAP' : device ? open?.error || `${open?.state ?? 'opening'} · ${this.controls.length} controls` : 'pick a device');
    this.render();
  }

  private render(): void {
    this.find('.remote-devices').innerHTML = this.devices.map((device, index) =>
      `<button type="button" class="wbs-key dv-key${this.device?.address === device.address ? ' dv-on' : ''}" data-remote-device="${index}" aria-pressed="${this.device?.address === device.address}">${escapeHtml(device.name)}<small>${device.protocol === 'ember' ? 'EMBER+' : 'IS-12'}</small></button>`).join('') || 'no device found';
    const branches = [...new Set(this.controls.map((control) => control.place.join(' / ')))];
    if (!branches.includes(this.branch)) this.branch = branches[0] ?? '';
    this.find('.remote-tree').innerHTML = branches.map((branch) =>
      `<button type="button" class="wbs-key dv-key${branch === this.branch ? ' dv-on' : ''}" data-remote-branch="${escapeHtml(branch)}" aria-pressed="${branch === this.branch}">${escapeHtml(branch || '(top)')}</button>`).join('');
    this.shown = this.controls.filter((control) => control.place.join(' / ') === this.branch).slice(0, MOST);
    const markup = this.shown.map((control, index) => this.widget(control, index)).join('');
    // never redraw under a finger or a caret
    if (markup !== this.drawn && !this.find('.remote-panel').contains(document.activeElement?.matches('input') ? document.activeElement : null)) {
      this.find('.remote-panel').innerHTML = this.drawn = markup;
    }
  }

  private widget(control: Control, index: number): string {
    const value = control.value ?? '';
    const at = `data-remote-control="${index}"`;
    let body: string;
    if (control.fixed) body = `<output>${escapeHtml(value)}</output>`;
    else if (control.kind === 'switch') body = `<button type="button" class="wbs-key remote-key" ${at} aria-pressed="${value === true}">${value === true ? 'ON' : 'OFF'}</button>`;
    else if (control.kind === 'action') body = `<button type="button" class="wbs-key remote-key" ${at}>GO</button>`;
    else if (control.kind === 'choice') body = control.choices!.map((choice, chosen) => `<button type="button" class="wbs-key remote-key" ${at} data-remote-value="${chosen}" aria-pressed="${value === chosen}">${escapeHtml(choice)}</button>`).join('');
    else if (control.kind === 'number' && control.minimum !== undefined && control.maximum !== undefined) body = `<input type="range" ${at} min="${control.minimum}" max="${control.maximum}" step="${control.step ?? 'any'}" value="${escapeHtml(value)}"><output>${escapeHtml(value)}</output>`;
    else if (control.kind === 'number') body = `<button type="button" class="wbs-key remote-key" ${at} data-remote-nudge="-1">−</button><input type="number" ${at} step="${control.step ?? 'any'}" value="${escapeHtml(value)}"><button type="button" class="wbs-key remote-key" ${at} data-remote-nudge="1">+</button>`;
    else body = `<input type="text" ${at} value="${escapeHtml(value)}">`;
    return `<div class="remote-control remote-${control.kind}"><span>${escapeHtml(control.name)}</span><div>${body}</div></div>`;
  }

  private click(target: HTMLElement): void {
    const chosen = target.closest<HTMLElement>('[data-remote-device]');
    if (chosen) {
      this.device = this.devices[Number(chosen.dataset.remoteDevice)];
      this.controls = [];
      this.expand.clear();
      this.render();
      void this.poll();
      return;
    }
    const branch = target.closest<HTMLElement>('[data-remote-branch]');
    if (branch) { this.branch = branch.dataset.remoteBranch!; this.render(); return; }
    const key = target.closest<HTMLButtonElement>('button[data-remote-control]');
    if (!key) return;
    const control = this.shown[Number(key.dataset.remoteControl)];
    if (control.kind === 'switch') this.send(control, control.value !== true);
    else if (key.dataset.remoteNudge) this.send(control, Number(control.value) + Number(key.dataset.remoteNudge) * (control.step ?? 1));
    else this.send(control, key.dataset.remoteValue === undefined ? null : Number(key.dataset.remoteValue));
  }

  private change(input: HTMLInputElement): void {
    const control = this.shown[Number(input.dataset.remoteControl)];
    if (!control) return;
    this.send(control, input.type === 'text' ? input.value : Number(input.value));
    input.blur();
  }

  private send(control: Control, value: unknown): void {
    const protocol = this.device!.protocol;
    fetch(`${DAEMON}/api/${protocol}`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(control.write(value)) })
      .then(async (response) => {
        if (!response.ok) throw new Error((await response.json()).error);
        await this.poll();
      })
      .catch((failure) => this.say(String(failure.message ?? failure)));
  }
}

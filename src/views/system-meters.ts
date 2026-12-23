/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The computer in the POD-22 once the coffee cup is gone (user, 2026-12-17: "when the cup goes away these should be
 * indicators of the cpu and the cores usage", "C becomes CPU (Central Processing Unit) and LFE (Low-Frequency Effects) becomes RAM and Ls and Rs become other audio
 * things"). It reads the Tap's GET /api/computer (the CM444 COMPUTER's data) each second while it shows, and gives:
 *   - four levels for the 5.1 strip's C, LFE, Ls, Rs: CPU, RAM, LOAD (the 1-minute load for each core), SWAP (of RAM);
 *   - a bar for each core, in the cup's place.
 * A percent is drawn on the strip's range: 0 % at its foot (−36), 100 % at its top (+6).
 *
 * Used by: src/views/xtm-view.ts. Style: css/components/meter-stack.css (.p22-cores).
 */
import { tapBase } from '../core/tap-base';

/** What the Tap last said: CPU, RAM, LOAD, SWAP and each core, in percent. Null: no Tap. */
let last: { four: number[]; cores: number[] } | null = null;
let timer: ReturnType<typeof setInterval> | undefined;
let busy = false;

/** Reads GET /api/computer one time. */
async function read(): Promise<void> {
  if (busy || document.hidden) return;
  busy = true;
  try {
    const response = await fetch(`${tapBase()}/api/computer`, { cache: 'no-store' });
    const reply = response.ok ? await response.json() : null;
    const machine = reply?.machine;
    if (!machine) { last = null; return; }
    const cores: number[] = Array.isArray(machine.cores) ? machine.cores : [];
    const coreCount = Math.max(1, cores.length);
    const percent = (value: unknown) => Math.max(0, Math.min(100, Number(value) || 0));
    last = {
      four: [percent(machine.cpu), percent(machine.mem_pct), percent(((machine.load?.[0] ?? 0) / coreCount) * 100), percent(machine.mem_total_mb ? ((machine.swap_used_mb ?? 0) / machine.mem_total_mb) * 100 : 0)],
      cores: cores.map(percent),
    };
  } catch {
    last = null;
  } finally {
    busy = false;
  }
}

/** Starts or stops the reads. Why: only while the computer shows. */
export function systemReads(on: boolean): void {
  if (on && !timer) { void read(); timer = setInterval(() => void read(), 1000); }
  if (!on && timer) { clearInterval(timer); timer = undefined; last = null; }
}

/** Gives a percent as a level on the strip's range, in dBFS. */
const asDecibels = (percentUsed: number): number => -36 + (percentUsed / 100) * 42;

/** Gives the strip's six levels in dBFS: L and R as they are, then CPU, RAM, LOAD, SWAP; or null without the Tap. */
export function systemLevels(left: number, right: number): number[] | null {
  return last ? [left, right, ...last.four.map(asDecibels)] : null;
}

/** Draws a bar for each core in `host` (made once per core count). */
export function paintCores(host: HTMLElement): void {
  const cores = last?.cores ?? [];
  if (host.childElementCount !== cores.length) {
    host.replaceChildren(...cores.map(() => document.createElement('i')));
    host.title = `${cores.length} cores of this computer, from the TAP`;
  }
  cores.forEach((percentUsed, coreIndex) => {
    const bar = host.children[coreIndex] as HTMLElement;
    const label = `${percentUsed.toFixed(0)}%`;
    if (bar.style.getPropertyValue('--core') !== label) {
      bar.style.setProperty('--core', label);
      bar.classList.toggle('hot', percentUsed >= 90);
    }
  });
}

/**
 * Makes the computer's bars open the CM444 COMPUTER: a push on the bars of the cores, or on the 5.1 strip while it shows CPU, RAM, LOAD
 * and SWAP, goes to the DATA view and brings the CM444 into sight (user, 2026-12-22: "pushing the cpu graph should open the CM444 modules rack").
 *
 * Why: the graph says how loaded the machine is, and the CM444 says why. Used by: src/app.ts (once).
 */
export function installComputerLink(): void {
  document.addEventListener('click', (clickEvent) => {
    const target = clickEvent.target as HTMLElement | null;
    if (!target?.closest('.p22-cores, [title^="L / R: the sound. CPU"]')) return;
    (document.getElementById('btnViewData') as HTMLButtonElement | null)?.click();
    let attempts = 0;
    const find = window.setInterval(() => {
      const computerModule = document.querySelector<HTMLElement>('.cm444');
      if (computerModule || ++attempts > 30) {
        window.clearInterval(find);
        // the CM444 is on a later tab of the DATA rack: the address names the tab (#data-2 …), the switcher shows it
        const tab = +(computerModule?.closest<HTMLElement>('[data-rack-page]')?.dataset.rackPage ?? 0);
        if (tab > 0) location.hash = `data-${tab + 1}`;
        computerModule?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
        computerModule?.animate([{ outline: '2px solid #f59e0b' }, { outline: '2px solid transparent' }], { duration: 1600 });
      }
    }, 100);
  });
}

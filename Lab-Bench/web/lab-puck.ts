/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The bucket's modules of a six-axis puck (user, 2026-12-24: "i see a space navigatoer there too", "we should connect and
 * capture it"): its axes and buttons as they move, read from the lab host, and a capture of the motion.
 */

/** The host's API (Application Programming Interface), on the loopback only. */
const HOST = 'http://127.0.0.1:8791/api/lab';
const AXES = ['x', 'y', 'z', 'pitch', 'roll', 'yaw'] as const;
const POLL_MILLISECONDS = 50;
/** The longest capture: ten minutes at the pace above. */
const MOST_SAMPLES = 12000;

interface Puck { present: boolean; axes?: Record<(typeof AXES)[number], number>; buttons?: boolean[]; moving?: boolean }

export const puckHtml = (moduleHtml: (units: number, name: string, body: string) => string): string =>
  `${moduleHtml(4, 'MOTION', `<div class="bench-host" role="status">CONNECTING</div>
    <div class="bench-axes">${AXES.map((axis) => `<label><span>${axis.toUpperCase()}</span><meter data-axis="${axis}" min="-1" max="1" value="0"></meter><output>0.00</output></label>`).join('')}</div>
    <div class="bench-puck-buttons"><i data-button="0"></i>LEFT <i data-button="1"></i>RIGHT</div>`)}
  ${moduleHtml(3, 'CAPTURE', `<div class="bench-queries"><button type="button" class="wbs-key bench-key" data-capture aria-pressed="false">CAPTURE</button>
    <button type="button" class="wbs-key bench-key" data-save disabled>SAVE</button></div><div class="bench-host" data-count>0 SAMPLES</div>`)}`;

/** Reads the puck while its bucket shows or a capture runs. */
export function wirePuck(stage: HTMLElement): void {
  const status = stage.querySelector<HTMLElement>('[role="status"]')!;
  const capture = stage.querySelector<HTMLButtonElement>('[data-capture]')!, save = stage.querySelector<HTMLButtonElement>('[data-save]')!;
  const count = stage.querySelector<HTMLElement>('[data-count]')!;
  let samples: (number | string)[][] = [];
  let capturing = false, started = 0, reading = false;
  const read = async (): Promise<void> => {
    if (reading || (!capturing && (stage.offsetParent === null || document.hidden))) return;
    reading = true;
    try {
      const puck = await (await fetch(`${HOST}/puck`, { cache: 'no-store' })).json() as Puck;
      status.textContent = puck.present ? (puck.moving ? 'MOVING' : 'CONNECTED') : puck.present === false ? 'NOT PLUGGED IN' : 'UPDATE THE HOST';
      if (puck.axes && puck.buttons) {
        for (const axis of AXES) {
          const meter = stage.querySelector<HTMLMeterElement>(`[data-axis="${axis}"]`)!;
          meter.value = puck.axes[axis];
          (meter.nextElementSibling as HTMLOutputElement).value = puck.axes[axis].toFixed(2);
        }
        stage.querySelectorAll<HTMLElement>('[data-button]').forEach((lamp) => lamp.classList.toggle('lit', puck.buttons![Number(lamp.dataset.button)]));
        if (capturing) {
          samples.push([Math.round(performance.now() - started), ...AXES.map((axis) => puck.axes![axis]), ...puck.buttons.map(Number)]);
          count.textContent = `${samples.length} SAMPLES`;
          if (samples.length >= MOST_SAMPLES) capture.click();
        }
      }
    } catch { status.textContent = 'NO LAB HOST ON THIS COMPUTER'; }
    reading = false;
  };
  capture.addEventListener('click', () => {
    capturing = !capturing;
    if (capturing) { samples = []; started = performance.now(); count.textContent = '0 SAMPLES'; }
    capture.textContent = capturing ? 'STOP' : 'CAPTURE';
    capture.setAttribute('aria-pressed', String(capturing));
    save.disabled = capturing || !samples.length;
  });
  save.addEventListener('click', () => {
    const lines = [['milliseconds', ...AXES, 'left', 'right'], ...samples].map((cells) => cells.join(','));
    const link = document.createElement('a');
    link.href = URL.createObjectURL(new Blob([`${lines.join('\n')}\n`], { type: 'text/csv' }));
    link.download = 'space-navigator-capture.csv';
    link.click();
    URL.revokeObjectURL(link.href);
  });
  const timer = window.setInterval(() => { if (!status.isConnected) window.clearInterval(timer); else void read(); }, POLL_MILLISECONDS);
}

/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The microphone watchdog of the device selector.
 *
 * Why it is a separate file: it is one job with its own state (the device under watch). device-selector.ts starts it
 * when the browser refuses a device. Used by: device-selector.ts.
 */
import { onTapDownload } from './no-tap';

/** The device under watch and the function that ends the watch, or null. */
let watched: { id: string; done: () => void } | null = null;
/**
 * Watches a device that the browser refused. It asks for the device again on the next click or key (the prompt needs
 * a gesture). It selects the device again when the permission changes to granted (the padlock, or that prompt).
 *
 * Why: user, 2026-12-06: "dont fail", "watchdog this", "if there.... watch it". The watch has one device at a time.
 * A manual selection of another input ends it.
 */
export function microphoneWatchdog(id: string, select: HTMLSelectElement): void {
  watched?.done();
  let status: PermissionStatus | null = null;
  const back = () => {
    if (watched?.id !== id) return;
    watched.done();
    select.value = id;
    select.dispatchEvent(new Event('change'));
  };
  const ask = async (clickEvent: Event) => {
    if (watched?.id !== id || onTapDownload(clickEvent)) return; // The way to the download first (#151).
    removeEventListener('pointerdown', ask, true);
    removeEventListener('keydown', ask, true);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((track) => track.stop());
      back();
    } catch { /* Still refused: the permission watch continues. */ }
  };
  const onPick = () => { if (select.value !== id && select.value !== '__WBS_LINUX_HOST__') watched?.done(); };
  watched = {
    id,
    done: () => {
      if (status) status.onchange = null;
      removeEventListener('pointerdown', ask, true);
      removeEventListener('keydown', ask, true);
      select.removeEventListener('change', onPick);
      watched = null;
    },
  };
  addEventListener('pointerdown', ask, true);
  addEventListener('keydown', ask, true);
  select.addEventListener('change', onPick);
  navigator.permissions?.query({ name: 'microphone' as PermissionName }).then((st) => {
    if (watched?.id !== id) return;
    status = st;
    st.onchange = () => { if (st.state === 'granted') back(); };
  }).catch(() => { /* No Permissions API (Application Programming Interface): the next gesture asks. */ });
}

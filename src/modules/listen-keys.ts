/**
 * The listen keys of the console, for a module that is not the Faders module (XTM (Ward-Beck XTM console) issue 404).
 *
 * Why: SOLO CLEAR on a monitor module names the keys that it will clear, in the same words as every other clear key.
 * The words are made in the Faders module (web/listen-clear.ts). A module does not import another module, so the shell
 * hands them on here.
 */
export { clearKeyName, listenKeysLit } from '../../SUB MODULE - Faders.WBSps.ca/web/listen-clear';

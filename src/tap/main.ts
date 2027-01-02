/*! Copyright (c) 2016 Tony Kuzub, contributor and maintainer (i@like.audio). Licensed under the Apache License, Version 2.0 (http://www.apache.org/licenses/LICENSE-2.0). Ward-Beck Systems is a trademark (Ward-Beck.com - Ward-Beck.ca). */
/**
 * The Vite entry of the Tap page (tap.html): the TAP's rack and the CBC (Canadian Broadcasting Corporation) rack, in the wbs-ca theme.
 *
 * Why: Ward-Beck-Audio-Tap docs/INSTALL-PROFILES.md § 3 (Tap installs item 15, XTM (Ward-Beck XTM console).WBSps.ca#48): the Tap's own page
 * is built here, where the faces and the theme live, as one rack of ten with the real faces. The owner folded the
 * Tap's /CBC test-set page into it as a second rack (2026-12-11).
 * - The TAP rack: TX-8, the M452S Bit Spitter SET, the M452M ARP, the sound server, the Profile, then blanks
 *   to ten. No RX-8: the console's receivers tab dropped it (WebRouter 4ee66a7, XTM.WBSps.ca#148). The SET's pair modules and the arpeggio's rolls stay in the XTM (GENERATORS, ARPEGGIO).
 * - The CBC rack: the five live checks and the four applications of the CBC test set.
 * - Each rack fits the height (src/app/rack-ratio.ts): a rack of ten, or two rows of five on a narrow window.
 * - Each face reads the Tap only while it shows (lazy off screen).
 * - It imports only the theme and the module CSS (Cascading Style Sheets), not css/xtm.css, so that the single file stays small
 *   (vite.tap.config.ts).
 * Used by: tap.html.
 */
import '../../css/base/tokens.css';
import '../../css/base/reset.css';
import '../../css/components/panel-hardware.css';
import '../../css/components/wbs-modules.css';
import '../../css/components/dot-name.css';
import '../../SUB MODULE - WebRouter/src/web-router.css';
import '../../SUB MODULE - Generators.WBSps.ca/web/generators-bitset.css';
import '../../SUB MODULE - Generators.WBSps.ca/web/arpeggio.css';
import '../../SUB MODULE - Ward-Beck-OBS-Plugin/web/obs.css';
import '../../css/themes/wbs-ca.css';
import './cbc.css';
import './tap.css';
import { installLocalNetworkFetch } from '../core/local-network';
import { initialiseRackRatio } from '../app/rack-ratio';
import { transmit8Module, Transmit8 } from '../../SUB MODULE - WebRouter/src/tx8';
import { SoundFace } from '../../SUB MODULE - WebRouter/src/sound-face';
import { ProfileFace } from '../../SUB MODULE - WebRouter/src/profile-face';
import { BitSpitterSetPanel } from '../../SUB MODULE - Generators.WBSps.ca/web/views/bit-spitter-set-panel';
import { ArpeggioPanel } from '../../SUB MODULE - Generators.WBSps.ca/web/views/arpeggio-panel';
import { CbcChecks } from './cbc-checks';
import { CbcApps } from './cbc-apps';
import { initialiseRackKeys } from './pages';
import { mountSacnTapFace } from '../../SUB MODULE - Meter-sACN.WBSps.ca/web';
import { racks } from '../audio/engine/racks';
import { patchRack } from '../modules/rack-patch';
import { ObsChannelMeterPoller, installObsVuDefs, renderObsMeterModules } from '../../SUB MODULE - Ward-Beck-OBS-Plugin/web/meters';

/**
 * Builds the two racks into the stage, mounts the faces and starts the fit and the rack keys.
 *
 * Why: the page runs it once, when the document is ready.
 */
function boot(): void {
  installLocalNetworkFetch();
  const stage = document.getElementById('tapStage')!;
  const set = new BitSpitterSetPanel(), arpeggio = new ArpeggioPanel();
  stage.innerHTML = `
    <div class="wbs-bay tap-bay" data-tap-rack="tap" aria-label="The TAP">
      <div class="wbs-contents" data-slot="tx8">${transmit8Module(0)}</div>
      ${set.html()}
      ${arpeggio.html()}
      <div class="wbs-contents" data-slot="sound"></div>
      <div class="wbs-contents" data-slot="profile"></div>
      <div class="wbs-contents" data-slot="sacn"></div>
    </div>
    <div class="wbs-bay tap-bay" data-tap-rack="cbc" data-rack-break="page" aria-label="CBC test set">
      <div class="wbs-contents" data-slot="checks"></div>
      <div class="wbs-contents" data-slot="cbc"></div>
    </div>
    <div class="wbs-bay tap-bay obs-bay" data-tap-rack="obs" data-rack-break="page" aria-label="OBS channel VU meters"></div>`;
  const slot = (slotName: string) => stage.querySelector<HTMLElement>(`[data-slot="${slotName}"]`)!;
  const tapBay = stage.querySelector<HTMLElement>('[data-tap-rack="tap"]')!;
  const cbcBay = stage.querySelector<HTMLElement>('[data-tap-rack="cbc"]')!;
  const obsBay = stage.querySelector<HTMLElement>('[data-tap-rack="obs"]')!;
  // One TX-8 (the first eight transmitters). It is not a group here: the page names its tabs (pages.ts).
  const transmitterBank = slot('tx8').querySelector<HTMLElement>('[data-tx8-bank="0"]')!;
  transmitterBank.removeAttribute('data-rack-group');
  transmitterBank.removeAttribute('data-rack-group-name');
  new Transmit8(slot('tx8'), { banks: 1, shownBy: transmitterBank });
  set.bind(tapBay);
  arpeggio.bind(tapBay);
  new SoundFace(slot('sound'));
  new ProfileFace(slot('profile'));
  // METERS AS sACN: the SACN (Streaming Architecture for Control Networks) DMX (Digital Multiplex lighting control) OUTPUT key (user, 2026-12-19: "the tap should talk about this", "there should be a
  // button for sacn dmx output"): lit = on, the lamp blinks and the screen shows packets / s while it sends.
  mountSacnTapFace(slot('sacn'));
  new CbcChecks(slot('checks'));
  new CbcApps(slot('cbc'));
  // OBS tab on the Tap page: small square VU meters for all Console → OBS and OBS → Tap channels.
  const obsPoller = new ObsChannelMeterPoller(obsBay);
  const renderObsBay = () => {
    installObsVuDefs();
    const { html, flowIds } = renderObsMeterModules();
    obsPoller.setFlows(flowIds);
    patchRack(obsBay, html);
  };
  racks.onChange(renderObsBay);
  racks.watch(obsBay);
  renderObsBay();
  initialiseRackRatio();
  initialiseRackKeys(stage, document.getElementById('tapKeys')!, [
    { bay: tapBay, name: 'TAP', hash: 'tap' },
    { bay: cbcBay, name: 'CBC', hash: 'cbc' },
    { bay: obsBay, name: 'OBS', hash: 'obs' },
  ]);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot, { once: true });
else boot();
